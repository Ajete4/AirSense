import assert from "node:assert/strict";
import test from "node:test";
import { createChannelLifecycle } from "../../services/alert-service/src/channel-lifecycle.js";

test("recovery fillon vetëm një herë dhe bllokon ACK", () => {
  let closeRequests = 0;
  let acknowledgements = 0;
  const lifecycle = createChannelLifecycle(() => {
    closeRequests += 1;
  });
  const acknowledgeIfCurrent = () => {
    if (lifecycle.canAcknowledge()) acknowledgements += 1;
  };

  acknowledgeIfCurrent();
  assert.equal(lifecycle.beginRecovery(), true);
  acknowledgeIfCurrent();

  assert.equal(lifecycle.beginRecovery(), false);
  assert.equal(closeRequests, 1);
  assert.equal(acknowledgements, 1);
  assert.equal(lifecycle.canAcknowledge(), false);
});

test("callback-et e channel-it të vjetër nuk bllokojnë channel-in e rilidhur", () => {
  const oldLifecycle = createChannelLifecycle(() => undefined);
  oldLifecycle.markClosed();

  const reconnectedLifecycle = createChannelLifecycle(() => undefined);

  assert.equal(oldLifecycle.canAcknowledge(), false);
  assert.equal(reconnectedLifecycle.canAcknowledge(), true);
});
