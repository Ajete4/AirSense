import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import { ALERT_QUEUE, EVENTS_EXCHANGE, FAILED_ALERT_QUEUE, MEASUREMENT_RECEIVED } from "./events.js";

const FAILED_MESSAGE_PUBLISH_TIMEOUT_MS = 3_000;
const ALERT_CONSUMER_PREFETCH = 10;
const CONFIRM_CHANNEL_LISTENER_LIMIT = ALERT_CONSUMER_PREFETCH + 2;

export async function createEventChannel(url: string): Promise<{ channel: ConfirmChannel; close: () => Promise<void> }> {
  const connection = await amqp.connect(url, {
  timeout: 3000
});
  // ConfirmChannel mundëson Publisher Confirms para se outbox-i të shënohet si i publikuar.
  const channel = await connection.createConfirmChannel();
  // Exchange-i durable ruan konfigurimin e tij pas rinisjes së broker-it.
  await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
  // Queue-ja durable ruan metadata-n; mesazhet kërkojnë edhe storage persistent në broker.
  await channel.assertQueue(ALERT_QUEUE, { durable: true });
  await channel.bindQueue(ALERT_QUEUE, EVENTS_EXCHANGE, MEASUREMENT_RECEIVED);
  // Prefetch kufizon paralelizmin; limiti lokal mbulon këto publikime dhe listener-at e lifecycle-it të channel-it.
  channel.setMaxListeners(CONFIRM_CHANNEL_LISTENER_LIMIT);
  await channel.prefetch(ALERT_CONSUMER_PREFETCH);
  return { channel, close: () => connection.close() };
}

export async function assertFailureQueue(channel: ConfirmChannel) {
  // Failure Queue deklarohet vetëm nga alert-service; ingest-service nuk varet nga kjo rrjedhë diagnostikuese.
  await channel.assertQueue(FAILED_ALERT_QUEUE, { durable: true });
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

export type FailedMessageDetails = {
  reason: string;
  eventId?: string;
};

export function publishFailedMessage(
  channel: ConfirmChannel,
  message: ConsumeMessage,
  details: FailedMessageDetails
): Promise<void> {
  return new Promise((resolve, reject) => {
    // messageId lidh basic.return me publikimin përkatës edhe kur disa Poison Messages përpunohen paralelisht.
    const failureMessageId = crypto.randomUUID();
    const headers: Record<string, string> = {
      "x-airsense-failure-reason": details.reason,
      "x-airsense-failed-at": new Date().toISOString(),
      "x-airsense-original-exchange": message.fields.exchange,
      "x-airsense-original-routing-key": message.fields.routingKey
    };
    if (details.eventId) headers["x-airsense-event-id"] = details.eventId;
    if (message.properties.messageId) headers["x-airsense-original-message-id"] = message.properties.messageId;

    let completed = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const finish = (error?: Error) => {
      if (completed) return;
      completed = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const cleanup = () => {
      if (timeout) clearTimeout(timeout);
      channel.removeListener("return", onReturned);
      channel.removeListener("error", onChannelError);
      channel.removeListener("close", onChannelClosed);
    };
    const onReturned = (returned: ConsumeMessage) => {
      if (returned.properties.messageId === failureMessageId) {
        finish(new Error("failure queue routing was rejected"));
      }
    };
    const onChannelError = () => finish(new Error("failure queue channel error"));
    const onChannelClosed = () => finish(new Error("failure queue channel closed"));

    channel.on("return", onReturned);
    channel.once("error", onChannelError);
    channel.once("close", onChannelClosed);
    timeout = setTimeout(() => finish(new Error("failure queue publish timed out")), FAILED_MESSAGE_PUBLISH_TIMEOUT_MS);

    try {
      // mandatory zbulon routing-un e dështuar; Publisher Confirm provon pranimin nga broker-i para ACK-ut të originalit.
      channel.publish(
        "",
        FAILED_ALERT_QUEUE,
        message.content,
        {
          persistent: true,
          mandatory: true,
          contentType: message.properties.contentType ?? "application/octet-stream",
          messageId: failureMessageId,
          headers
        },
        (error: Error | null) => {
          if (error) {
            finish(new Error("failure queue publisher confirm failed"));
            return;
          }
          // RabbitMQ e dërgon basic.return për routing të dështuar para confirm-it në të njëjtin channel; timeout-i vetëm ndalon pritjen, jo publikimin në broker.
          setImmediate(() => finish());
        }
      );
    } catch {
      finish(new Error("failure queue publish could not start"));
    }
  });
}

export function parseMessage(message: ConsumeMessage): unknown {
  return JSON.parse(message.content.toString("utf8"));
}
