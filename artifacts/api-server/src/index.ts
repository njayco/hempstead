import app from "./app";
import { logger } from "./lib/logger";
import { runStartupMigrations } from "./lib/migrate";
import { startVillageEventsSyncScheduler } from "./lib/sync-village-events";
import { startAthleticsSyncScheduler } from "./lib/sync-athletics";
import { startNewsSyncScheduler } from "./lib/sync-news";
import { startWeatherRefreshScheduler } from "./routes/weather";
import { startChamberSyncScheduler } from "./lib/sync-chamber";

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

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  await runStartupMigrations();
  startVillageEventsSyncScheduler();
  startAthleticsSyncScheduler();
  startNewsSyncScheduler();
  startWeatherRefreshScheduler();
  startChamberSyncScheduler();
});
