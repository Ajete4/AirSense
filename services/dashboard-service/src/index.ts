
import express from "express";
import { CircuitBreaker, CircuitOpenError, retryTransient } from "./resilience.js";
import { createHttpMetrics } from "../../../shared/src/metrics.js";
import { createLogger } from "../../../shared/src/logger.js";
import { initialiseTracing, injectTraceHeaders, tracingMiddleware } from "../../../shared/src/tracing.js";
// Inicializimi i OpenTelemetry përmes modulit të përbashkët të gjurmimit.
initialiseTracing("dashboard-service");
const app = express();
const metrics = createHttpMetrics("dashboard-service");
const logger = createLogger("dashboard-service");
app.use(tracingMiddleware("dashboard-service", logger));
app.use(metrics.middleware);
const port = Number(process.env.PORT ?? 3003);
const alertServiceUrl = process.env.ALERT_SERVICE_URL ?? "http://localhost:3002";
const ALERT_SERVICE_TIMEOUT_MS = 1000;
const ALERT_RETRY_ATTEMPTS = 3;
const ALERT_RETRY_INITIAL_DELAY_MS = 100;
const ALERT_RETRY_MAX_DELAY_MS = 500;
const ALERT_RETRY_JITTER_MS = 100;
const ALERT_CIRCUIT_FAILURE_THRESHOLD = 3;
const ALERT_CIRCUIT_RESET_TIMEOUT_MS = 5_000;
const alertServiceCircuit = new CircuitBreaker(
  ALERT_CIRCUIT_FAILURE_THRESHOLD,
  ALERT_CIRCUIT_RESET_TIMEOUT_MS
);

class AlertServiceResponseError extends Error {
  constructor(readonly status: number) {
    super(`alert-service returned ${status}`);
    this.name = "AlertServiceResponseError";
  }
}

function isTransientAlertFailure(error: unknown): boolean {
  if (error instanceof AlertServiceResponseError) {
    return error.status === 408 || error.status === 429 || error.status >= 500;
  }

  return error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")
    || error instanceof TypeError;
}

async function getAlertsFromAlertService(traceContext: import("@opentelemetry/api").Context): Promise<unknown> {
  return alertServiceCircuit.execute(() => retryTransient(async () => {
    const headers = new Headers();
    injectTraceHeaders(headers, traceContext);
    const upstream = await fetch(`${alertServiceUrl}/alerts`, {
      headers,
      signal: AbortSignal.timeout(ALERT_SERVICE_TIMEOUT_MS)
    });

    if (!upstream.ok) throw new AlertServiceResponseError(upstream.status);
    return upstream.json();
  }, {
    maxAttempts: ALERT_RETRY_ATTEMPTS,
    initialDelayMs: ALERT_RETRY_INITIAL_DELAY_MS,
    maxDelayMs: ALERT_RETRY_MAX_DELAY_MS,
    jitterMs: ALERT_RETRY_JITTER_MS,
    shouldRetry: isTransientAlertFailure
  }));
}

app.get("/health", (_request, response) => {
  response.status(200).json({
    service: "dashboard-service",
    status: "ok"
  });
});

app.get("/metrics", metrics.handler);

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

// Vetëm kërkesa business merr retry; health/readiness mbeten kontrolle të shpejta pa retry.
app.get("/alerts", async (_request, response) => {
  try {
    response.status(200).json(await getAlertsFromAlertService(response.locals.traceContext));
  } catch (error) {
    response.status(503).json({
      error: error instanceof CircuitOpenError
        ? "alert-service circuit is open"
        : "alert-service unavailable or timed out"
    });
  }
});

app.listen(port, () => {
  logger.info(`dashboard-service listening on http://localhost:${port}`);
});
