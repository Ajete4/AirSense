
import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3003);
const alertServiceUrl = process.env.ALERT_SERVICE_URL ?? "http://localhost:3002";
const ALERT_SERVICE_TIMEOUT_MS = 1000;

app.get("/health", (_request, response) => {
  response.status(200).json({
    service: "dashboard-service",
    status: "ok"
  });
});

app.get("/ready", async (_request, response) => {
  try {
    const upstream = await fetch(`${alertServiceUrl}/ready`, {
      signal: AbortSignal.timeout(ALERT_SERVICE_TIMEOUT_MS)
    });

    if (!upstream.ok) {
      response.status(503).json({
        service: "dashboard-service",
        status: "not_ready",
        reason: "alert_service_not_ready"
      });
      return;
    }

    response.status(200).json({
      service: "dashboard-service",
      status: "ready",
      dependency: "alert-service"
    });
  } catch {
    response.status(503).json({
      service: "dashboard-service",
      status: "not_ready",
      reason: "alert_service_unavailable_or_timed_out"
    });
  }
});

app.get("/map", (_request, response) => {
  response.status(200).json([]);
});

// F2 synchronous communication: dashboard calls alert-service with a bounded timeout.
app.get("/alerts", async (_request, response) => {
  try {
    const upstream = await fetch(`${alertServiceUrl}/alerts`, {
      signal: AbortSignal.timeout(ALERT_SERVICE_TIMEOUT_MS)
    });

    if (!upstream.ok) throw new Error(`alert-service returned ${upstream.status}`);

    response.status(200).json(await upstream.json());
  } catch {
    response.status(503).json({
      error: "alert-service unavailable or timed out"
    });
  }
});

app.listen(port, () => {
  console.log(`dashboard-service listening on http://localhost:${port}`);
});
