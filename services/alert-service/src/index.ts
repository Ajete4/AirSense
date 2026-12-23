
import express from "express";
import { Pool } from "pg";
import type { ConsumeMessage } from "amqplib";
import {
  assertFailureQueue,
  createEventChannel,
  parseMessage,
  publishFailedMessage
} from "../../../shared/src/rabbit.js";
import { createChannelLifecycle } from "./channel-lifecycle.js";
import { ALERT_QUEUE } from "../../../shared/src/events.js";
import type { MeasurementReceived } from "../../../shared/src/events.js";
import { calculateBackoffDelay } from "../../../shared/src/backoff.js";
import { createHttpMetrics } from "../../../shared/src/metrics.js";
import { createLogger } from "../../../shared/src/logger.js";
import { initialiseTracing, tracingMiddleware } from "../../../shared/src/tracing.js";
// Inicializimi i OpenTelemetry përmes modulit të përbashkët të gjurmimit.
initialiseTracing("alert-service");
const app = express();
const metrics = createHttpMetrics("alert-service");
const logger = createLogger("alert-service");
app.use(tracingMiddleware("alert-service", logger));
app.use(metrics.middleware);
const port = Number(process.env.PORT ?? 3002);

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 3000,
      statement_timeout: 5000,
      query_timeout: 6000
    })
  : undefined;

if (pool) {
  // Gabimi i një lidhjeje idle në pool trajtohet që procesi të mos mbyllet kur PostgreSQL bie përkohësisht.
  pool.on("error", (error) => {
    logger.error("PostgreSQL pool error", { error: error.message });
  });
}
const rabbitUrl = process.env.RABBITMQ_URL;
const localAlerts: unknown[] = [];
const RABBIT_RECONNECT_BACKOFF = {
  initialDelayMs: 500,
  maxDelayMs: 5_000,
  jitterMs: 250
};

let reconnecting = false;
let consumerTag: string | undefined;
metrics.setRabbitConsumerConnected(false);

class PermanentMessageError extends Error {
  constructor(readonly reason: string, readonly eventId?: string) {
    super(reason);
    this.name = "PermanentMessageError";
  }
}

async function initialiseDatabase() {
  if (!pool) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS processed_events (
      event_id TEXT PRIMARY KEY,
      processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id BIGSERIAL PRIMARY KEY,
      event_id TEXT UNIQUE NOT NULL,
      sensor_id TEXT NOT NULL,
      pollutant TEXT NOT NULL,
      value DOUBLE PRECISION NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

function validateMeasurement(value: unknown): value is MeasurementReceived {
  const item = value as Partial<MeasurementReceived>;

  return typeof item?.eventId === "string" && item.eventId.trim().length > 0
    && typeof item.sensorId === "string" && item.sensorId.trim().length > 0
    && typeof item.timestamp === "string" && !Number.isNaN(Date.parse(item.timestamp))
    && typeof item.pm25 === "number" && Number.isFinite(item.pm25) && item.pm25 >= 0
    && typeof item.pm10 === "number" && Number.isFinite(item.pm10) && item.pm10 >= 0;
}

function eventIdFrom(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const eventId = (value as { eventId?: unknown }).eventId;
  return typeof eventId === "string" && eventId.trim().length > 0 ? eventId : undefined;
}

async function processMessage(message: ConsumeMessage) {
  let event: unknown;
  try {
    event = parseMessage(message);
  } catch {
    // JSON i prishur është Poison Message: riprovimi nuk e korrigjon payload-in.
    throw new PermanentMessageError("invalid_json");
  }

  if (!validateMeasurement(event)) {
    // Gabimet e kontratës izolohen në Failure Queue; gabimet e infrastrukturës mbeten për retry të kontrolluar.
    throw new PermanentMessageError("invalid_measurement", eventIdFrom(event));
  }
  if (!pool) throw new Error("database unavailable");

  const client = await pool.connect();
  let transactionOpen = false;
  let discardClient = false;

  try {
    await client.query("BEGIN");
    transactionOpen = true;

    const processed = await client.query(
      `INSERT INTO processed_events (event_id)
       VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id`,
      [event.eventId]
    );

    if (processed.rowCount) {
      const pollutant = event.pm25 >= 35
        ? "pm25"
        : event.pm10 >= 50
          ? "pm10"
          : undefined;

      const value = pollutant === "pm25" ? event.pm25 : event.pm10;

      if (pollutant) {
        await client.query(
          `INSERT INTO alerts (event_id, sensor_id, pollutant, value)
           VALUES ($1, $2, $3, $4)`,
          [event.eventId, event.sensorId, pollutant, value]
        );
      }
    }

    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
        transactionOpen = false;
      } catch {
        logger.error("alert-service rollback failed; discarding PostgreSQL client");
        discardClient = true;
      }
    } else {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient ? new Error("discarding client after transaction cleanup failure") : undefined);
  }
}

async function startConsumer() {
  if (!pool || !rabbitUrl || reconnecting) return;

  reconnecting = true;
  let reconnectAttempt = 0;

  while (true) {
    let close: (() => Promise<void>) | undefined;

    try {
      logger.info("Connecting to RabbitMQ");

      const result = await createEventChannel(rabbitUrl);
      const eventChannel = result.channel;
      close = result.close;
      await assertFailureQueue(eventChannel);

      const lifecycle = createChannelLifecycle(() => {
        logger.error("consumer-i i alarmeve do të rikuperohet përmes reconnect-it të channel-it");
        void eventChannel.close().catch(() => undefined);
      });
      const handleMessageFailure = async (message: ConsumeMessage, error: unknown) => {
        if (error instanceof PermanentMessageError) {
          if (!lifecycle.canAcknowledge()) return;

          try {
            // Bytes origjinale ruhen për analizë; ACK ndodh vetëm pasi routing-u dhe confirm-i i Failure Queue janë të suksesshëm.
            await publishFailedMessage(eventChannel, message, { reason: error.reason, eventId: error.eventId });
            if (!lifecycle.canAcknowledge()) return;
            eventChannel.ack(message);
            logger.warn("mesazhi i pavlefshëm u zhvendos te alert-service.failed", { eventId: error.eventId });
          } catch {
            // Nëse ruajtja dështoi, originali nuk ACK-ohet dhe rikuperimi e ruan semantikën at-least-once.
            logger.error("mesazhi i dështuar nuk u ruajt; rikuperimi i kontrolluar do ta provojë përsëri", { eventId: error.eventId });
            lifecycle.beginRecovery();
          }
          return;
        }

        // Gabimet e panjohura nuk hidhen në Failure Queue automatikisht; ato mund të jenë dështime të përkohshme të infrastrukturës.
        logger.error("consumer-i pati dështim të përkohshëm ose të panjohur; rikuperimi i kontrolluar do ta provojë përsëri");
        lifecycle.beginRecovery();
      };

      const consumer = await eventChannel.consume(ALERT_QUEUE, async (message) => {
        if (!message) return;

        try {
          await processMessage(message);
          // ACK përdor vetëm channel-in që e dorëzoi mesazhin; gjatë recovery mesazhi lihet pa ACK për redelivery të sigurt.
          if (!lifecycle.canAcknowledge()) return;
          eventChannel.ack(message);
        } catch (error) {
          await handleMessageFailure(message, error);
        }
      });

      consumerTag = consumer.consumerTag;
      metrics.setRabbitConsumerConnected(true);
      reconnectAttempt = 0;

      logger.info(`RabbitMQ consumer connected: ${consumerTag}`);

      await new Promise<void>((resolve) => {
        const endLifecycle = () => {
          lifecycle.markClosed();
          resolve();
        };

        eventChannel.on("close", endLifecycle);
        eventChannel.on("error", (error) => {
          logger.error("RabbitMQ channel error", { error: error.message });
          endLifecycle();
        });
      });

      logger.warn("RabbitMQ connection lost. Reconnecting");
    } catch (error) {
      logger.error("RabbitMQ consumer connection failed", {
        error: error instanceof Error ? error.message : String(error)
      });
    } finally {
      consumerTag = undefined;
      metrics.setRabbitConsumerConnected(false);

      if (close) {
        try {
          await close();
        } catch {
          // Connection may already be closed.
        }
      }
    }

    // Dështimet e njëpasnjëshme presin më gjatë, por kufiri i mban rikuperimet të parashikueshme.
    const reconnectDelay = calculateBackoffDelay(reconnectAttempt, RABBIT_RECONNECT_BACKOFF);
    reconnectAttempt += 1;
    await new Promise((resolve) => setTimeout(resolve, reconnectDelay));
  }
}

app.get("/health", (_request, response) => {
  response.status(200).json({
    service: "alert-service",
    status: "ok",
    idempotency: "processed_events",
    consumer: consumerTag ? "connected" : "disconnected"
  });
});

app.get("/metrics", metrics.handler);

app.get("/ready", async (_request, response) => {
  if (!pool || !rabbitUrl) {
    response.status(503).json({
      service: "alert-service",
      status: "not_ready",
      reason: "database_or_rabbitmq_not_configured"
    });
    return;
  }

  try {
    await pool.query("SELECT 1");

    if (!consumerTag) {
      response.status(503).json({
        service: "alert-service",
        status: "not_ready",
        reason: "rabbitmq_consumer_disconnected"
      });
      return;
    }

    response.status(200).json({
      service: "alert-service",
      status: "ready",
      database: "connected",
      consumer: "connected"
    });
  } catch {
    response.status(503).json({
      service: "alert-service",
      status: "not_ready",
      reason: "database_unavailable"
    });
  }
});

app.get("/alerts", async (_request, response) => {
  if (!pool) return response.status(200).json(localAlerts);

  const alerts = await pool.query(
    `SELECT id, event_id AS "eventId",
     sensor_id AS "sensorId", pollutant, value,
     created_at AS "createdAt"
     FROM alerts ORDER BY id`
  );

  response.status(200).json(alerts.rows);
});

await initialiseDatabase();

void startConsumer();

app.listen(port, () => {
  logger.info(`alert-service listening on http://localhost:${port}`);
});
