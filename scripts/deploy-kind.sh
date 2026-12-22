#!/usr/bin/env bash
set -euo pipefail

KIND="${KIND:-kind}"
DOCKER="${DOCKER:-docker}"
KUBECTL="${KUBECTL:-kubectl}"

CLUSTER_NAME="airsense"

echo "==> Kontrollimi i programeve..."
"$KIND" version
"$DOCKER" version --format "{{.Client.Version}}"
"$KUBECTL" version --client

echo "==> Kontrollimi i cluster-it..."
if ! "$KIND" get clusters | grep -qx "$CLUSTER_NAME"; then
  "$KIND" create cluster --name "$CLUSTER_NAME"
fi

"$KUBECTL" config use-context "kind-$CLUSTER_NAME"

echo "==> Kontrollimi i Secret..."
if ! "$KUBECTL" get secret airsense-secrets >/dev/null 2>&1; then
  : "${INGEST_DATABASE_URL:?Mungon INGEST_DATABASE_URL}"
  : "${ALERT_DATABASE_URL:?Mungon ALERT_DATABASE_URL}"
  : "${POSTGRES_PASSWORD:?Mungon POSTGRES_PASSWORD}"

  "$KUBECTL" create secret generic airsense-secrets \
    --from-literal=INGEST_DATABASE_URL="$INGEST_DATABASE_URL" \
    --from-literal=ALERT_DATABASE_URL="$ALERT_DATABASE_URL" \
    --from-literal=POSTGRES_PASSWORD="$POSTGRES_PASSWORD"
fi

echo "==> Ndertimi i imazheve..."
"$DOCKER" build -t airsense-ingest-service:f3 \
  -f services/ingest-service/Dockerfile .

"$DOCKER" build -t airsense-alert-service:f3 \
  -f services/alert-service/Dockerfile .

"$DOCKER" build -t airsense-dashboard-service:f3 \
  -f services/dashboard-service/Dockerfile .

echo "==> Ngarkimi i imazheve ne kind..."
"$KIND" load docker-image \
  airsense-ingest-service:f3 \
  airsense-alert-service:f3 \
  airsense-dashboard-service:f3 \
  postgres:16-alpine \
  rabbitmq:4-management-alpine \
  --name "$CLUSTER_NAME"

echo "==> Aplikimi i manifesteve..."
"$KUBECTL" apply -f k8s

echo "==> Pritja e Deployment-eve..."
for deployment in postgres rabbitmq ingest-service alert-service dashboard-service; do
  "$KUBECTL" rollout status "deployment/$deployment" --timeout=180s
done

echo "==> Pods:"
"$KUBECTL" get pods

echo "==> Services:"
"$KUBECTL" get services

echo "==> Deploy perfundoi me sukses."
