import assert from "node:assert/strict";
import test from "node:test";
import { context, trace } from "@opentelemetry/api";
import {
  extractTraceContext,
  initialiseTracing,
  injectTraceHeaders
} from "../../shared/src/tracing.js";

test("traceparent ruan të njëjtin traceId ndërmjet shërbimeve", () => {
  initialiseTracing("tracing-test");
  const span = trace.getTracer("tracing-test").startSpan("GET /alerts");
  const sourceContext = trace.setSpan(context.active(), span);
  const headers = new Headers();

  injectTraceHeaders(headers, sourceContext);
  const propagated = extractTraceContext(Object.fromEntries(headers.entries()));

  assert.ok(headers.get("traceparent"), "traceparent duhet të injektohet");
  assert.equal(
    trace.getSpan(propagated)?.spanContext().traceId,
    span.spanContext().traceId
  );
  span.end();
});
