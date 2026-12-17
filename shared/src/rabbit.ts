import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import { ALERT_QUEUE, EVENTS_EXCHANGE, MEASUREMENT_RECEIVED } from "./events.js";

export async function createEventChannel(url: string): Promise<{ channel: ConfirmChannel; close: () => Promise<void> }> {
  const connection = await amqp.connect(url);
  // ConfirmChannel mundëson Publisher Confirms para se outbox-i të shënohet si i publikuar.
  const channel = await connection.createConfirmChannel();
  // Exchange-i durable ruan konfigurimin e tij pas rinisjes së broker-it.
  await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
  // Queue-ja durable ruan metadata-n; mesazhet kërkojnë edhe storage persistent në broker.
  await channel.assertQueue(ALERT_QUEUE, { durable: true });
  await channel.bindQueue(ALERT_QUEUE, EVENTS_EXCHANGE, MEASUREMENT_RECEIVED);
  // Prefetch(10) kufizon numrin e mesazheve të pakonfirmuara që merr një consumer njëkohësisht.
  await channel.prefetch(10);
  return { channel, close: () => connection.close() };
}

export async function publishMeasurement(channel: ConfirmChannel, payload: unknown): Promise<void> {
  channel.publish(
    EVENTS_EXCHANGE,
    MEASUREMENT_RECEIVED,
    Buffer.from(JSON.stringify(payload)),
    // Mesazhi persistent kërkon ruajtje në disk nga broker-i; volume-i i qëndrueshëm e mbron edhe pas rikrijimit.
    { persistent: true, contentType: "application/json" }
  );
  // Confirm garanton pranimin nga broker-i, jo përpunimin e suksesshëm ose ACK-un e consumer-it.
  await channel.waitForConfirms();
}

export function parseMessage(message: ConsumeMessage): unknown {
  return JSON.parse(message.content.toString("utf8"));
}
