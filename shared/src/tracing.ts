import type { RequestHandler } from "express";
import { context, propagation, SpanStatusCode, trace, type Context } from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";

export function initialiseTracing(serviceName: string): void {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;
  const provider = new NodeTracerProvider({
    resource: resourceFromAttributes({ "service.name": serviceName }),
    spanProcessors: endpoint
      ? [new BatchSpanProcessor(new OTLPTraceExporter({ url: endpoint }))]
      : []
  });

  provider.register();
}

export function tracingMiddleware(
  serviceName: string,
  logger: { info: (message: string) => void }
): RequestHandler {
  const tracer = trace.getTracer(serviceName);

  return (request, response, next) => {
    if (request.path === "/metrics") return next();

    const parentContext = extractTraceContext(request.headers);
    const span = tracer.startSpan(`${request.method} ${request.path}`, undefined, parentContext);
    const traceContext = trace.setSpan(parentContext, span);
    response.locals.traceContext = traceContext;

    response.once("finish", () => {
      span.setAttribute("http.response.status_code", response.statusCode);

      if (response.statusCode >= 500) {
        span.setStatus({ code: SpanStatusCode.ERROR });
      }

      context.with(traceContext, () => {
        logger.info(`${request.method} ${request.path} ${response.statusCode}`);
      });

      span.end();
    });

    context.with(traceContext, next);
  };
}
export function injectTraceHeaders(headers: Headers, traceContext: Context): void {
  propagation.inject(traceContext, headers, {
    set: (carrier, key, value) => carrier.set(key, value)
  });
}

export function extractTraceContext(headers: Record<string, string | string[] | undefined>): Context {
  return propagation.extract(context.active(), headers);
}

export function currentTraceId(): string {
  return trace.getSpan(context.active())?.spanContext().traceId ?? "none";
}
