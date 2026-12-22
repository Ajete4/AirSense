import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";
import { publishFailedMessage } from "../../shared/src/rabbit.js";

type PublishOutcome = "success" | "confirm_failure" | "unroutable" | "timeout" | "channel_error" | "channel_close";

class FakeConfirmChannel extends EventEmitter {
  readonly publications: Array<{ messageId: string; outcome: PublishOutcome }> = [];

  constructor(private readonly outcomes: PublishOutcome[]) {
    super();
    // Mock-u përfaqëson ConfirmChannel-in e konfiguruar një herë nga createEventChannel().
    this.setMaxListeners(12);
  }

  publish(
    _exchange: string,
    _routingKey: string,
    _content: Buffer,
    options: { messageId?: string },
    callback: (error: Error | null) => void
  ) {
    const outcome = this.outcomes.shift() ?? "success";
    const messageId = options.messageId ?? "missing-message-id";
    this.publications.push({ messageId, outcome });

    if (outcome === "success") queueMicrotask(() => callback(null));
    if (outcome === "confirm_failure") queueMicrotask(() => callback(new Error("confirm failed")));
    if (outcome === "unroutable") {
      queueMicrotask(() => {
        this.emit("return", { properties: { messageId } });
        callback(null);
      });
    }
    if (outcome === "channel_error") queueMicrotask(() => this.emit("error", new Error("channel failed")));
    if (outcome === "channel_close") queueMicrotask(() => this.emit("close"));
    // "timeout" intentionally does not call callback and does not emit an event.
    return true;
  }
}

function sourceMessage(index = 1): ConsumeMessage {
  return {
    content: Buffer.from(`invalid-${index}`),
    fields: { exchange: "airsense.events", routingKey: "measurement.received", deliveryTag: index, redelivered: false },
    properties: { contentType: "application/json", headers: {} }
  } as ConsumeMessage;
}

function publish(channel: FakeConfirmChannel, index = 1) {
  return publishFailedMessage(
    channel as unknown as ConfirmChannel,
    sourceMessage(index),
    { reason: "invalid_json", eventId: `event-${index}` }
  );
}

function assertNoTemporaryListeners(channel: FakeConfirmChannel) {
  assert.equal(channel.listenerCount("return"), 0);
  assert.equal(channel.listenerCount("error"), 0);
  assert.equal(channel.listenerCount("close"), 0);
}

test("publikimi i suksesshëm konfirmohet dhe pastron listeners", async () => {
  const channel = new FakeConfirmChannel(["success"]);

  await publish(channel);

  assert.match(channel.publications[0].messageId, /^[0-9a-f-]{36}$/i);
  assertNoTemporaryListeners(channel);
});

test("publisher confirm i dështuar nuk raportohet si transferim i suksesshëm", async () => {
  const channel = new FakeConfirmChannel(["confirm_failure"]);

  await assert.rejects(publish(channel), /publisher confirm failed/);

  assertNoTemporaryListeners(channel);
});

test("mesazhi unroutable nuk raportohet si transferim i suksesshëm", async () => {
  const channel = new FakeConfirmChannel(["unroutable"]);

  await assert.rejects(publish(channel), /routing was rejected/);

  assertNoTemporaryListeners(channel);
});

test("channel error dhe close refuzojnë publikimin", async () => {
  const errorChannel = new FakeConfirmChannel(["channel_error"]);
  await assert.rejects(publish(errorChannel), /channel error/);
  assertNoTemporaryListeners(errorChannel);

  const closeChannel = new FakeConfirmChannel(["channel_close"]);
  await assert.rejects(publish(closeChannel), /channel closed/);
  assertNoTemporaryListeners(closeChannel);
});

test("timeout nuk e raporton publikimin si transferim të konfirmuar", { timeout: 4_000 }, async () => {
  const channel = new FakeConfirmChannel(["timeout"]);

  await assert.rejects(publish(channel), /publish timed out/);

  assertNoTemporaryListeners(channel);
});

test("dhjetë publikime paralele mbajnë korrelacionin individual të messageId", async () => {
  const outcomes: PublishOutcome[] = [
    "success", "confirm_failure", "unroutable", "success", "success",
    "unroutable", "confirm_failure", "success", "success", "confirm_failure"
  ];
  const channel = new FakeConfirmChannel(outcomes);

  const publications = Array.from({ length: 10 }, (_value, index) => publish(channel, index + 1));

  // Publikimet nisen paralelisht; messageId individual mban korrelacionin pa serializim global.
  assert.equal(channel.publications.length, 10);

  const results = await Promise.allSettled(publications);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 5);
  assert.equal(results.filter((result) => result.status === "rejected").length, 5);
  assert.equal(new Set(channel.publications.map((publication) => publication.messageId)).size, 10);
  assertNoTemporaryListeners(channel);
});

test("seritë paralele rikthejnë listener-at në nivelin fillestar", async () => {
  const channel = new FakeConfirmChannel(Array.from({ length: 30 }, () => "success"));

  for (let series = 0; series < 3; series += 1) {
    const publications = Array.from({ length: 10 }, (_value, index) => publish(channel, series * 10 + index + 1));

    assert.equal(channel.getMaxListeners(), 12);
    await Promise.all(publications);
    assertNoTemporaryListeners(channel);
  }
});
