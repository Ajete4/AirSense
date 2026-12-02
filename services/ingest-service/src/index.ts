
import express from "express";
import { Pool } from "pg";
import { createEventChannel, publishMeasurement } from "../../../shared/src/rabbit.js";
import type { MeasurementReceived } from "../../../shared/src/events.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const databaseUrl = process.env.DATABASE_URL;
const rabbitUrl = process.env.RABBITMQ_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : undefined;
const localMeasurements = new Map<string, MeasurementReceived>();
let dispatching = false;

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

async function dispatchOutbox() {
  if (!pool || !rabbitUrl || dispatching) return;
  dispatching = true;
  try {
    const { channel, close } = await createEventChannel(rabbitUrl);
    const events = await pool.query<{ event_id: string; payload: MeasurementReceived }>(
      "SELECT event_id, payload FROM outbox WHERE published_at IS NULL ORDER BY created_at LIMIT 50"
    );
    for (const event of events.rows) {
      await publishMeasurement(channel, event.payload);
      await pool.query("UPDATE outbox SET published_at = now() WHERE event_id = $1", [event.event_id]);
    }
    await close();
  } catch (error) {
    console.error("outbox dispatcher will retry:", error instanceof Error ? error.message : error);
  } finally {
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
app.listen(port, () => console.log(`ingest-service listening on http://localhost:${port}`));
