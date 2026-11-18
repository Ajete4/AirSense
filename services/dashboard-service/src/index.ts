import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3003);

app.get("/health", (_request, response) => {
  response.status(200).json({ service: "dashboard-service", status: "ok" });
});

app.get("/map", (_request, response) => {
  response.status(200).json([]);
});

app.get("/alerts", (_request, response) => {
  response.status(200).json([]);
});

app.listen(port, () => {
  console.log(`dashboard-service listening on http://localhost:${port}`);
});
