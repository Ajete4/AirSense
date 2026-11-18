import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3002);

app.get("/health", (_request, response) => {
  response.status(200).json({ service: "alert-service", status: "ok" });
});

app.get("/alerts", (_request, response) => {
  response.status(200).json([]);
});

app.listen(port, () => {
  console.log(`alert-service listening on http://localhost:${port}`);
});
