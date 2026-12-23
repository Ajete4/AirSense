
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const contract = JSON.parse(
  readFileSync(
    join(process.cwd(), "contracts/ingest-service.openapi.json"),
    "utf8"
  )
);

test("ingest-service OpenAPI contract exposes health, readiness and measurements endpoints", () => {
  assert.equal(contract.openapi, "3.0.3");

  assert.ok(contract.paths["/health"]?.get);
  assert.ok(contract.paths["/metrics"]?.get);
  assert.ok(contract.paths["/ready"]?.get);
  assert.ok(contract.paths["/measurements"]?.post);

  assert.ok(contract.paths["/ready"].get.responses["200"]);
  assert.ok(contract.paths["/ready"].get.responses["503"]);

  assert.ok(contract.components.schemas.Measurement);
  assert.deepEqual(
    contract.components.schemas.Measurement.required,
    ["eventId", "sensorId", "timestamp", "pm25", "pm10"]
  );
});
