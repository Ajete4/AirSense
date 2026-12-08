#!/usr/bin/env bash
set -euo pipefail

INGEST_URL="${INGEST_URL:-http://127.0.0.1:3001}"
DASHBOARD_URL="${DASHBOARD_URL:-http://127.0.0.1:3003}"

EVENT_ID="${EVENT_ID:-airsense-smoke-$(date -u +%Y%m%dT%H%M%S)-${RANDOM}}"
SENSOR_ID="sensor-mit-ci"
TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "Starting AirSense end-to-end smoke test..."
echo "Event ID: $EVENT_ID"

PAYLOAD="$(jq -n \
  --arg eventId "$EVENT_ID" \
  --arg sensorId "$SENSOR_ID" \
  --arg timestamp "$TIMESTAMP" \
  '{
    eventId: $eventId,
    sensorId: $sensorId,
    timestamp: $timestamp,
    pm25: 85.5,
    pm10: 110.0
  }')"

RESPONSE="$(curl -fsS \
  -X POST "$INGEST_URL/measurements" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD")"

echo "$RESPONSE" | jq -e \
  --arg eventId "$EVENT_ID" \
  '.accepted == true and .eventId == $eventId' >/dev/null

echo "OK: Ingest accepted the measurement."

for attempt in $(seq 1 30); do
  if ALERTS="$(curl -fsS "$DASHBOARD_URL/alerts" 2>/dev/null)"; then
    if echo "$ALERTS" | jq -e \
      --arg eventId "$EVENT_ID" \
      'type == "array" and any(
        .[];
        .eventId == $eventId and
        .pollutant == "pm25" and
        .value == 85.5
      )' >/dev/null; then

      echo "OK: Alert received through Dashboard."
      echo "PASS: Complete AirSense path verified."
      exit 0
    fi
  fi

  echo "Waiting for alert... ($attempt/30)"
  sleep 2
done

echo "FAIL: Expected alert was not found in Dashboard."
exit 1