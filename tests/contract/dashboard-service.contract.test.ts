
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("dashboard-service OpenAPI contract exposes health, readiness, map and alerts endpoints", async () => {
  const contract = JSON.parse(
    await readFile("contracts/dashboard-service.openapi.json", "utf8")
  );

  assert.equal(contract.openapi, "3.0.3");

  assert.ok(contract.paths["/health"]?.get, "GET /health must exist");
  assert.ok(contract.paths["/metrics"]?.get, "GET /metrics must exist");
  assert.ok(contract.paths["/ready"]?.get, "GET /ready must exist");
  assert.ok(contract.paths["/map"]?.get, "GET /map must exist");
  assert.ok(contract.paths["/alerts"]?.get, "GET /alerts must exist");

  assert.ok(contract.paths["/ready"].get.responses["200"]);
  assert.ok(contract.paths["/ready"].get.responses["503"]);

  const required = contract.components.schemas.MapReading.required;

  for (const field of [
    "sensorId",
    "minute",
    "pm25Average",
    "pm10Average"
  ]) {
    assert.ok(required.includes(field), `MapReading must require ${field}`);
  }
});
