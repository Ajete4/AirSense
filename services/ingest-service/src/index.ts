
import express from "express";
import { Pool } from "pg";
import { createEventChannel, publishMeasurement } from "../../../shared/src/rabbit.js";
import type { MeasurementReceived } from "../../../shared/src/events.js";
import { createHttpMetrics } from "../../../shared/src/metrics.js";
import { createLogger } from "../../../shared/src/logger.js";
import { initialiseTracing, tracingMiddleware } from "../../../shared/src/tracing.js";
// Inicializimi i OpenTelemetry përmes modulit të përbashkët të gjurmimit.
initialiseTracing("ingest-service");
const app = express();
const metrics = createHttpMetrics("ingest-service");
const logger = createLogger("ingest-service");
app.use(tracingMiddleware("ingest-service", logger));
app.use(metrics.middleware);
const port = Number(process.env.PORT ?? 3001);
const databaseUrl = process.env.DATABASE_URL;
const rabbitUrl = process.env.RABBITMQ_URL;
const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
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
const localMeasurements = new Map<string, MeasurementReceived>();
let dispatching = false;

const OUTBOX_BATCH_SIZE = 50;
const RABBITMQ_OPERATION_TIMEOUT_MS = 3_000;
const RABBITMQ_CLOSE_TIMEOUT_MS = 1_000;

app.use(express.json());

async function initialiseDatabase() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS raw_measurements (
      event_id TEXT PRIMARY KEY, sensor_id TEXT NOT NULL, measured_at TIMESTAMPTZ NOT NULL,
      pm25 DOUBLE PRECISION NOT NULL, pm10 DOUBLE PRECISION NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS outbox (
      event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, payload JSONB NOT NULL,
      published_at TIMESTAMPTZ NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

function isMeasurement(value: unknown): value is MeasurementReceived {
  const item = value as Partial<MeasurementReceived>;
  return Boolean(item?.eventId && item.sensorId && item.timestamp)
    && typeof item.pm25 === "number" && item.pm25 >= 0
    && typeof item.pm10 === "number" && item.pm10 >= 0;
}

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number, name: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${name} timed out after ${timeoutMs} ms`)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function createBoundedEventChannel(url: string) {
  const pendingChannel = createEventChannel(url);

  try {
    return await withTimeout(pendingChannel, RABBITMQ_OPERATION_TIMEOUT_MS, "RabbitMQ connection");
  } catch (error) {
    // Nëse lidhja përfundon pas timeout-it, mbyllet menjëherë që të mos mbetet connection i pambikëqyrur.
    void pendingChannel.then(({ close }) => close()).catch(() => undefined);
    throw error;
  }
}

async function dispatchOutbox() {
  if (!pool || !rabbitUrl || dispatching) return;

  // Transactional Outbox ruan eventin bashkë me matjen; kështu broker-i nuk është kusht për pranimin e kërkesës.
  // dispatching pengon mbivendosjen në këtë proces, por jo në replica të tjera të ingest-service.
  dispatching = true;
  let close: (() => Promise<void>) | undefined;

  try {
    // Lidhja me RabbitMQ bëhet para BEGIN, që pritja e rrjetit të mos mbajë locks të databazës.
    const eventChannel = await createBoundedEventChannel(rabbitUrl);
    const { channel } = eventChannel;
    close = eventChannel.close;

    for (let index = 0; index < OUTBOX_BATCH_SIZE; index += 1) {
      // Client-i i dedikuar mban të njëjtin transaksion dhe row lock deri te COMMIT ose ROLLBACK.
      const client = await pool.connect();
      let transactionOpen = false;
      let discardClient = false;

      try {
        // PostgreSQL mban transaksionin dhe row lock-un deri te COMMIT ose ROLLBACK; RabbitMQ është operacion i jashtëm.
        // ROLLBACK nuk e zhbën publikimin, prandaj consumer idempotency mbetet e nevojshme.
        await client.query("BEGIN");
        transactionOpen = true;

        const result = await client.query<{ event_id: string; payload: MeasurementReceived }>(
          `SELECT event_id, payload
           FROM outbox
           WHERE published_at IS NULL
           ORDER BY created_at
           FOR UPDATE SKIP LOCKED
           LIMIT 1`
        );
        const event = result.rows[0];

        // published_at IS NULL gjen vetëm eventet për retry; SKIP LOCKED lë replica të tjera të marrin rreshta të ndryshëm.
        if (!event) {
          await client.query("COMMIT");
          transactionOpen = false;
          break;
        }

        // Eventi shënohet i publikuar vetëm pas Publisher Confirm; timeout-i kufizon kohën e lock-ut gjatë pritjes së rrjetit.
        await withTimeout(
          publishMeasurement(channel, event.payload),
          RABBITMQ_OPERATION_TIMEOUT_MS,
          "RabbitMQ publisher confirm"
        );
        await client.query(
          "UPDATE outbox SET published_at = now() WHERE event_id = $1 AND published_at IS NULL",
          [event.event_id]
        );
        // COMMIT ruan që ky event është publikuar; eventet e tjera të batch-it claimohen në transaksione të shkurtra.
        await client.query("COMMIT");
        transactionOpen = false;
      } catch (error) {
        if (transactionOpen) {
          // ROLLBACK e lë eventin pending kur publish/confirm dështon, që dispatcher-i ta provojë përsëri më vonë.
          try {
            await client.query("ROLLBACK");
            transactionOpen = false;
          } catch {
            logger.error("outbox dispatcher rollback failed; discarding PostgreSQL client");
            discardClient = true;
          }
        } else {
          // Nëse BEGIN dështoi, gjendja e transaksionit nuk dihet me siguri dhe client-i hiqet nga pool-i.
          discardClient = true;
        }
        throw error;
      } finally {
        // Client-i me cleanup të pasigurt nuk kthehet për ripërdorim në pool.
        client.release(discardClient ? new Error("discarding client after transaction cleanup failure") : undefined);
      }
    }
  } catch (error) {
    logger.error("outbox dispatcher will retry", {
      error: error instanceof Error ? error.message : String(error)
    });
  } finally {
    if (close) {
      await withTimeout(close(), RABBITMQ_CLOSE_TIMEOUT_MS, "RabbitMQ connection close")
        .catch(() => undefined);
    }
    // Consumer idempotency mbetet e domosdoshme: crash-i pas confirm por para COMMIT mund të sjellë publikim të përsëritur.
    dispatching = false;
  }
}

app.get("/health", (_request, response) => {
  response.status(200).json({
    service: "ingest-service",
    status: "ok",
    outbox: pool ? "postgres" : "memory"
  });
});

app.get("/metrics", metrics.handler);

app.get("/ready", async (_request, response) => {
  if (!pool) {
    response.status(200).json({
      service: "ingest-service",
      status: "ready",
      storage: "memory"
    });
    return;
  }

  try {
    await pool.query("SELECT 1");
    response.status(200).json({
      service: "ingest-service",
      status: "ready",
      storage: "postgres"
    });
  } catch {
    response.status(503).json({
      service: "ingest-service",
      status: "not_ready",
      reason: "database_unavailable"
    });
  }
});

app.post("/measurements", async (request, response) => {
  if (!isMeasurement(request.body)) {
    response.status(400).json({ error: "eventId, sensorId, timestamp, pm25 and pm10 are required" });
    return;
  }
  const measurement = request.body as MeasurementReceived;

  if (!pool) {
    const duplicate = localMeasurements.has(measurement.eventId);
    localMeasurements.set(measurement.eventId, measurement);
    response.status(202).json({ accepted: true, duplicate, eventId: measurement.eventId });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO raw_measurements (event_id, sensor_id, measured_at, pm25, pm10)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`,
      [measurement.eventId, measurement.sensorId, measurement.timestamp, measurement.pm25, measurement.pm10]
    );
    if (inserted.rowCount) {
      await client.query(
        "INSERT INTO outbox (event_id, event_type, payload) VALUES ($1, $2, $3)",
        [measurement.eventId, "measurement.received", measurement]
      );
    }
    await client.query("COMMIT");
    response.status(202).json({ accepted: true, duplicate: !inserted.rowCount, eventId: measurement.eventId });
    void dispatchOutbox();
  } catch {
    await client.query("ROLLBACK");
    response.status(500).json({ error: "measurement could not be saved" });
  } finally {
    client.release();
  }
});

// Demonstration endpoint for F2: republishes one persisted event to prove consumer idempotency.
app.post("/outbox/:eventId/replay", async (request, response) => {
  if (!pool || !rabbitUrl) {
    response.status(409).json({ error: "RabbitMQ and PostgreSQL are required for replay" });
    return;
  }
  const event = await pool.query<{ payload: MeasurementReceived }>(
    "SELECT payload FROM outbox WHERE event_id = $1", [request.params.eventId]
  );
  if (!event.rowCount) {
    response.status(404).json({ error: "outbox event not found" });
    return;
  }
  const { channel, close } = await createEventChannel(rabbitUrl);
  try {
    await publishMeasurement(channel, event.rows[0].payload);
    response.status(202).json({ replayed: true, eventId: request.params.eventId });
  } finally {
    await close();
  }
});

await initialiseDatabase();
setInterval(() => void dispatchOutbox(), 1000);
app.listen(port, () => logger.info(`ingest-service listening on http://localhost:${port}`));
