import type { RequestHandler } from "express";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export function createHttpMetrics(service: string): {
  middleware: RequestHandler;
  handler: RequestHandler;
  setRabbitConsumerConnected: (connected: boolean) => void;
} {
  const register = new Registry();
  collectDefaultMetrics({ register, prefix: "airsense_" });

  const requests = new Counter({
    name: "airsense_http_requests_total",
    help: "Numri i kërkesave HTTP të përfunduara",
    labelNames: ["service", "method", "route", "status_class"],
    registers: [register]
  });
  const duration = new Histogram({
    name: "airsense_http_request_duration_seconds",
    help: "Kohëzgjatja e kërkesave HTTP në sekonda",
    labelNames: ["service", "method", "route", "status_class"],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [register]
  });
  const rabbitConsumerConnected = new Gauge({
    name: "airsense_rabbitmq_consumer_connected",
    help: "Gjendja e lidhjes së RabbitMQ consumer-it: 1 i lidhur, 0 i shkëputur",
    labelNames: ["service"],
    registers: [register]
  });

  const middleware: RequestHandler = (request, response, next) => {
    // Scrape-i nuk numërohet si trafik biznesor dhe route përdor vetëm template statike.
    if (request.path === "/metrics") return next();

    const startedAt = process.hrtime.bigint();
    response.once("finish", () => {
      const route = request.route?.path ?? "unmatched";
      const statusClass = `${Math.floor(response.statusCode / 100)}xx`;
      const labels = { service, method: request.method, route, status_class: statusClass };
      const seconds = Number(process.hrtime.bigint() - startedAt) / 1_000_000_000;

      requests.inc(labels);
      duration.observe(labels, seconds);
    });
    next();
  };

  const handler: RequestHandler = async (_request, response, next) => {
    try {
      response.setHeader("Content-Type", register.contentType);
      response.end(await register.metrics());
    } catch (error) {
      next(error);
    }
  };

  return {
    middleware,
    handler,
    setRabbitConsumerConnected: (connected) => rabbitConsumerConnected.set({ service }, connected ? 1 : 0)
  };
}
