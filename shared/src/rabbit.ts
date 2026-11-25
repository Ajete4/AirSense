import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import { ALERT_QUEUE, EVENTS_EXCHANGE, MEASUREMENT_RECEIVED } from "./events.js";

export async function createEventChannel(url: string): Promise<{ channel: ConfirmChannel; close: () => Promise<void> }> {
  const connection = await amqp.connect(url);
  const channel = await connection.createConfirmChannel();
  await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
  await channel.assertQueue(ALERT_QUEUE, { durable: true });
  await channel.bindQueue(ALERT_QUEUE, EVENTS_EXCHANGE, MEASUREMENT_RECEIVED);
  await channel.prefetch(10);
  return { channel, close: () => connection.close() };
}

export async function publishMeasurement(channel: ConfirmChannel, payload: unknown): Promise<void> {
  channel.publish(
    EVENTS_EXCHANGE,
    MEASUREMENT_RECEIVED,
    Buffer.from(JSON.stringify(payload)),
    { persistent: true, contentType: "application/json" }
  );
  await channel.waitForConfirms();
}

export function parseMessage(message: ConsumeMessage): unknown {
  return JSON.parse(message.content.toString("utf8"));
}
