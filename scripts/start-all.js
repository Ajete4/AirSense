import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const services = [
  ["ingest-service", "3001"],
  ["alert-service", "3002"],
  ["dashboard-service", "3003"]
];

const children = services.map(([name, port]) => {
  const entry = path.join(root, "services", name, "src", "index.ts");
  const child = spawn(process.execPath, [tsx, entry], {
    cwd: root,
    env: { ...process.env, PORT: port },
    stdio: "inherit"
  });
  child.on("exit", (code) => console.log(`${name} stopped with code ${code}`));
  return child;
});

const stopAll = () => children.forEach((child) => child.kill("SIGTERM"));
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
