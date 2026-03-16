import app from "./app";
import { initScheduler } from "./lib/agent-engine";
import { seedInvestorsIfEmpty } from "./lib/seed";

process.on("uncaughtException", (err: any) => {
  if (err?.code === "EPIPE" || err?.code === "ECONNRESET" || err?.code === "ERR_STREAM_WRITE_AFTER_END") {
    console.warn(`[server] Ignored stream error: ${err.code}`);
    return;
  }
  console.error("[server] Uncaught exception:", err);
  process.exit(1);
});

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  seedInvestorsIfEmpty().then(() => {
    return initScheduler();
  }).catch((err) => {
    console.error("Startup init failed:", err);
  });
});
