import { currentTraceId } from "./tracing.js";

type LogContext = { eventId?: string; error?: string };

export function createLogger(service: string) {
  const backgroundCorrelationId = crypto.randomUUID();

  const prefix = (context?: LogContext) => {
    const traceId = currentTraceId();
    const event = context?.eventId ? ` eventId=${context.eventId}` : "";
    const error = context?.error ? ` error=${context.error}` : "";
    // Job-et në background nuk kanë HTTP span; UUID-ja e qëndrueshme i lidh logjet e tyre.
    const correlationId = traceId === "none" ? backgroundCorrelationId : traceId;
    return `[service=${service} traceId=${traceId} correlationId=${correlationId}${event}${error}]`;
  };

  return {
    info: (message: string, context?: LogContext) => console.log(prefix(context), message),
    warn: (message: string, context?: LogContext) => console.warn(prefix(context), message),
    error: (message: string, context?: LogContext) => console.error(prefix(context), message)
  };
}
