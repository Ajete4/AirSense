import assert from "node:assert/strict";
import test from "node:test";
import {
  CircuitBreaker,
  CircuitOpenError,
  retryTransient
} from "../../services/dashboard-service/src/resilience.js";

test("retry provon përsëri një timeout të përkohshëm me vonesa të përcaktuara", async () => {
  let attempts = 0;
  const delays: number[] = [];

  const result = await retryTransient(async () => {
    attempts += 1;
    if (attempts < 3) {
      const timeout = new Error("timed out");
      timeout.name = "TimeoutError";
      throw timeout;
    }
    return "ok";
  }, {
    maxAttempts: 3,
    initialDelayMs: 100,
    maxDelayMs: 500,
    jitterMs: 100,
    shouldRetry: (error) => error instanceof Error && error.name === "TimeoutError",
    sleep: async (delay) => { delays.push(delay); },
    random: () => 0.5
  });

  assert.equal(result, "ok");
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [150, 250]);
});

test("retry nuk përsërit gabimet e përhershme", async () => {
  let attempts = 0;

  await assert.rejects(retryTransient(async () => {
    attempts += 1;
    throw new Error("invalid request");
  }, {
    maxAttempts: 3,
    initialDelayMs: 100,
    maxDelayMs: 500,
    jitterMs: 100,
    shouldRetry: () => false,
    sleep: async () => undefined
  }), /invalid request/);

  assert.equal(attempts, 1);
});

test("Circuit Breaker kalon Closed, Open, Half-Open dhe rikuperohet", async () => {
  let now = 0;
  const circuit = new CircuitBreaker(3, 5_000, () => now);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    await assert.rejects(circuit.execute(async () => { throw new Error("upstream unavailable"); }));
  }
  assert.equal(circuit.getState(), "open");

  let blockedOperationCalls = 0;
  await assert.rejects(
    circuit.execute(async () => { blockedOperationCalls += 1; return "unexpected"; }),
    CircuitOpenError
  );
  assert.equal(blockedOperationCalls, 0);

  now = 5_000;
  assert.equal(circuit.getState(), "half_open");
  assert.equal(await circuit.execute(async () => "recovered"), "recovered");
  assert.equal(circuit.getState(), "closed");
});

test("Half-Open lejon vetëm një kërkesë prove në të njëjtën kohë", async () => {
  let now = 0;
  const circuit = new CircuitBreaker(1, 5_000, () => now);
  await assert.rejects(circuit.execute(async () => { throw new Error("upstream unavailable"); }));

  now = 5_000;
  let releaseTrial: (value: string) => void = () => undefined;
  const trial = circuit.execute(() => new Promise<string>((resolve) => {
    releaseTrial = resolve;
  }));

  await assert.rejects(
    circuit.execute(async () => "second trial"),
    CircuitOpenError
  );

  releaseTrial("recovered");
  assert.equal(await trial, "recovered");
  assert.equal(circuit.getState(), "closed");
});
