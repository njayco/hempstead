import { eq, desc } from "drizzle-orm";
import { db, businessesTable, chamberSyncLogTable } from "@workspace/db";
import { scrapeChamberDirectory } from "./chamber-scraper";
import { logger } from "./logger";

export interface ChamberSyncResult {
  inserted: number;
  updated: number;
  skipped: number;
}

async function recordSyncResult(
  success: boolean,
  result?: ChamberSyncResult,
  error?: string,
) {
  try {
    await db.insert(chamberSyncLogTable).values({
      success,
      inserted: result?.inserted ?? 0,
      updated: result?.updated ?? 0,
      skipped: result?.skipped ?? 0,
      error: error ?? null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to record chamber sync result");
  }
}

export async function getLastChamberSyncStatus() {
  const rows = await db
    .select()
    .from(chamberSyncLogTable)
    .orderBy(desc(chamberSyncLogTable.syncedAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function syncChamber(): Promise<ChamberSyncResult> {
  let members: Awaited<ReturnType<typeof scrapeChamberDirectory>>;

  try {
    members = await scrapeChamberDirectory();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ err }, `Chamber scraper failed: ${message}`);
    await recordSyncResult(false, undefined, message);
    throw err;
  }

  if (members.length === 0) {
    const msg = "Chamber scraper returned 0 members — possible site change or block";
    logger.warn(msg);
    await recordSyncResult(false, undefined, msg);
    throw new Error(msg);
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const member of members) {
    const existing = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.chamberSourceId, member.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;

      if (row.claimed) {
        skipped++;
        continue;
      }

      const changed =
        row.name !== member.name ||
        row.category !== member.category ||
        row.description !== member.description ||
        row.address !== member.address ||
        row.phone !== member.phone ||
        row.email !== member.email ||
        row.website !== member.website ||
        row.logoUrl !== member.logoUrl;

      if (changed) {
        await db
          .update(businessesTable)
          .set({
            name: member.name,
            category: member.category,
            description: member.description,
            address: member.address,
            phone: member.phone ?? undefined,
            email: member.email ?? undefined,
            website: member.website ?? undefined,
            logoUrl: member.logoUrl ?? undefined,
          })
          .where(eq(businessesTable.chamberSourceId, member.sourceId));
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    await db.insert(businessesTable).values({
      name: member.name,
      category: member.category,
      description: member.description || "Hempstead Chamber of Commerce member business.",
      address: member.address || "Hempstead, NY",
      phone: member.phone ?? undefined,
      email: member.email ?? undefined,
      website: member.website ?? undefined,
      logoUrl: member.logoUrl ?? undefined,
      chamberSourceId: member.sourceId,
      services: [],
      plan: "free",
    });
    inserted++;
  }

  const result: ChamberSyncResult = { inserted, updated, skipped };
  await recordSyncResult(true, result);
  return result;
}

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function startChamberSyncScheduler(): void {
  const run = async () => {
    logger.info("Scheduled chamber sync starting");
    try {
      const result = await syncChamber();
      logger.info(result, "Scheduled chamber sync complete");
    } catch (err) {
      logger.error({ err }, "Scheduled chamber sync failed");
    }
  };

  run();
  setInterval(run, SYNC_INTERVAL_MS);

  logger.info(
    { intervalHours: SYNC_INTERVAL_MS / (60 * 60 * 1000) },
    "Chamber sync scheduler started",
  );
}
