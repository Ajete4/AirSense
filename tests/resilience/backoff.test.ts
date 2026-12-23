import assert from "node:assert/strict";
import test from "node:test";
import { calculateBackoffDelay } from "../../shared/src/backoff.js";

test("backoff-i rritet në mënyrë eksponenciale dhe mbetet i kufizuar", () => {
  const options = { initialDelayMs: 500, maxDelayMs: 5_000, jitterMs: 250 };

  assert.equal(calculateBackoffDelay(0, options, () => 0.5), 625);
  assert.equal(calculateBackoffDelay(1, options, () => 0.5), 1_125);
  assert.equal(calculateBackoffDelay(10, options, () => 0.5), 5_000);
});
