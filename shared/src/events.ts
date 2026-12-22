export type MeasurementReceived = {
  eventId: string;
  sensorId: string;
  timestamp: string;
  pm25: number;
  pm10: number;
};

export const EVENTS_EXCHANGE = "airsense.events";
export const MEASUREMENT_RECEIVED = "measurement.received";
export const ALERT_QUEUE = "alert-service.measurements";
export const FAILED_ALERT_QUEUE = "alert-service.failed";
