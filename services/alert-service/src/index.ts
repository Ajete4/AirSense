
import express from "express";
import { Pool } from "pg";
import type { ConsumeMessage } from "amqplib";
import { createEventChannel, parseMessage } from "../../../shared/src/rabbit.js";
import { ALERT_QUEUE } from "../../../shared/src/events.js";
import type { MeasurementReceived } from "../../../shared/src/events.js";

const app = express();
const port = Number(process.env.PORT ?? 3002);
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : undefined;
const rabbitUrl = process.env.RABBITMQ_URL;
const localAlerts: unknown[] = [];

let reconnecting = false;
let consumerTag: string | undefined;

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

  return Boolean(item?.eventId && item.sensorId && item.timestamp)
    && typeof item.pm25 === "number" && item.pm25 >= 0
    && typeof item.pm10 === "number" && item.pm10 >= 0;
}

async function processMessage(message: ConsumeMessage) {
  const event = parseMessage(message);

  if (!validateMeasurement(event) || !pool) {
    throw new Error("invalid measurement event");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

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
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function startConsumer() {
  if (!pool || !rabbitUrl || reconnecting) return;

  reconnecting = true;

  while (true) {
    let close: (() => Promise<void>) | undefined;

    try {
      console.log("Connecting to RabbitMQ...");

      const result = await createEventChannel(rabbitUrl);
      const { channel } = result;
      close = result.close;

      const consumer = await channel.consume(ALERT_QUEUE, async (message) => {
        if (!message) return;

        try {
          await processMessage(message);
          channel.ack(message);
        } catch (error) {
          console.error(
            "alert consumer rejected event:",
            error instanceof Error ? error.message : error
          );
          channel.nack(message, false, true);
        }
      });

      consumerTag = consumer.consumerTag;

      console.log("RabbitMQ consumer connected:", consumerTag);

      await new Promise<void>((resolve) => {
        channel.on("close", resolve);
        channel.on("error", (error) => {
          console.error("RabbitMQ channel error:", error.message);
          resolve();
        });
      });

      console.warn("RabbitMQ connection lost. Reconnecting...");
    } catch (error) {
      console.error(
        "RabbitMQ consumer connection failed:",
        error instanceof Error ? error.message : error
      );
    } finally {
      consumerTag = undefined;

      if (close) {
        try {
          await close();
        } catch {
          // Connection may already be closed.
        }
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 5000));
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
  console.log(`alert-service listening on http://localhost:${port}`);
});
