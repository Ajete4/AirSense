
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("alert-service OpenAPI contract exposes health, readiness and alerts endpoints", async () => {
  const contract = JSON.parse(
    await readFile("contracts/alert-service.openapi.json", "utf8")
  );

  assert.equal(contract.openapi, "3.0.3");

  assert.ok(contract.paths["/health"]?.get, "GET /health must exist");
  assert.ok(contract.paths["/metrics"]?.get, "GET /metrics must exist");
  assert.ok(contract.paths["/ready"]?.get, "GET /ready must exist");
  assert.ok(contract.paths["/alerts"]?.get, "GET /alerts must exist");

  assert.ok(
    contract.paths["/ready"].get.responses["200"],
    "GET /ready must document HTTP 200"
  );

  assert.ok(
    contract.paths["/ready"].get.responses["503"],
    "GET /ready must document HTTP 503"
  );

  assert.equal(
    contract.paths["/alerts"].get.responses["200"].description,
    "Lista e alarmeve"
  );

  const required = contract.components.schemas.Alert.required;

  for (const field of [
    "id",
    "eventId",
    "sensorId",
    "pollutant",
    "value",
    "createdAt"
  ]) {
    assert.ok(required.includes(field), `Alert must require ${field}`);
  }
});
