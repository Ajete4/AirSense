import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(express.json());

app.get("/health", (_request, response) => {
  response.status(200).json({ service: "ingest-service", status: "ok" });
});

app.post("/measurements", (request, response) => {
  const { eventId, sensorId, timestamp, pm25, pm10 } = request.body ?? {};
  const isValid = [eventId, sensorId, timestamp].every(Boolean)
    && [pm25, pm10].every((value) => typeof value === "number" && value >= 0);

  if (!isValid) {
    response.status(400).json({ error: "eventId, sensorId, timestamp, pm25 and pm10 are required" });
    return;
  }

  response.status(202).json({ accepted: true, eventId });
});

app.listen(port, () => {
  console.log(`ingest-service listening on http://localhost:${port}`);
});
