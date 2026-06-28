import { eq, desc } from "drizzle-orm";
import { db, eventsTable, villageSyncLogTable } from "@workspace/db";
import { fetchVillageEvents } from "./village-rss";
import { syncLibraryEvents } from "./sync-library-events";
import { syncHpsEvents } from "./sync-hps-events";
import { syncAllCollegeEvents } from "./sync-college-events";
import { logger } from "./logger";

export interface SyncResult {
  inserted: number;
  updated: number;
  skipped: number;
  skippedBadData: number;
}

async function recordSyncResult(success: boolean, result?: SyncResult, error?: string) {
  try {
    await db.insert(villageSyncLogTable).values({
      success,
      inserted: result?.inserted ?? 0,
      skipped: result?.skipped ?? 0,
      skippedBadData: result?.skippedBadData ?? 0,
      error: error ?? null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to record sync result");
  }
}

export async function getLastVillageSyncStatus() {
  const rows = await db
    .select()
    .from(villageSyncLogTable)
    .orderBy(desc(villageSyncLogTable.syncedAt))
    .limit(1);
  return rows[0] ?? null;
}

async function fetchWithRetry(): Promise<ReturnType<typeof fetchVillageEvents>> {
  try {
    return await fetchVillageEvents();
  } catch (firstErr) {
    const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    logger.warn({ err: firstErr }, `Village RSS fetch failed (attempt 1/2): ${firstMsg} — retrying`);
    try {
      return await fetchVillageEvents();
    } catch (secondErr) {
      const secondMsg = secondErr instanceof Error ? secondErr.message : String(secondErr);
      throw new Error(`Village RSS fetch failed after 2 attempts. Last error: ${secondMsg}`);
    }
  }
}

function isValidEvent(evt: { title: string; location: string; startDate: Date | null }): boolean {
  if (!evt.title || !evt.title.trim()) return false;
  if (!evt.location || !evt.location.trim()) return false;
  if (!evt.startDate || isNaN(evt.startDate.getTime())) return false;
  return true;
}

export async function syncVillageEvents(): Promise<SyncResult> {
  const events = await fetchWithRetry();
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let skippedBadData = 0;

  for (const evt of events) {
    if (!isValidEvent(evt)) {
      logger.warn(
        { sourceId: evt.sourceId, title: evt.title, location: evt.location },
        "Skipping village event with missing required fields (bad data guard)",
      );
      skippedBadData++;
      continue;
    }

    const existing = await db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.sourceId, evt.sourceId));

    if (existing.length > 0) {
      const row = existing[0];
      const changed =
        row.title !== evt.title ||
        row.description !== evt.description ||
        row.location !== evt.location ||
        row.startDate.toISOString() !== new Date(evt.startDate).toISOString();

      if (changed) {
        await db
          .update(eventsTable)
          .set({
            title: evt.title,
            description: evt.description,
            location: evt.location,
            startDate: evt.startDate,
            endDate: evt.endDate ?? undefined,
          })
          .where(eq(eventsTable.sourceId, evt.sourceId));
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    await db.insert(eventsTable).values({
      title: evt.title,
      description: evt.description,
      category: evt.category,
      organization: evt.organization,
      location: evt.location,
      startDate: evt.startDate,
      endDate: evt.endDate ?? undefined,
      imageUrl: evt.imageUrl ?? undefined,
      sourceId: evt.sourceId,
      status: "approved",
    });
    inserted++;
  }

  return { inserted, updated, skipped, skippedBadData };
}

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function startVillageEventsSyncScheduler(): void {
  const run = async () => {
    logger.info("Scheduled village events sync starting");
    try {
      const result = await syncVillageEvents();
      await recordSyncResult(true, result);
      logger.info(result, "Scheduled village events sync complete");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await recordSyncResult(false, undefined, message);
      logger.error({ err }, "Scheduled village events sync failed");
    }

    logger.info("Scheduled library events sync starting");
    try {
      await syncLibraryEvents();
    } catch (err) {
      logger.error({ err }, "Scheduled library events sync failed");
    }

    logger.info("Scheduled HPS events sync starting");
    try {
      await syncHpsEvents();
    } catch (err) {
      logger.error({ err }, "Scheduled HPS events sync failed");
    }

    logger.info("Scheduled college events sync starting");
    try {
      await syncAllCollegeEvents();
    } catch (err) {
      logger.error({ err }, "Scheduled college events sync failed");
    }
  };

  run();

  setInterval(run, SYNC_INTERVAL_MS);

  logger.info(
    { intervalHours: SYNC_INTERVAL_MS / (60 * 60 * 1000) },
    "Village events sync scheduler started",
  );
}
