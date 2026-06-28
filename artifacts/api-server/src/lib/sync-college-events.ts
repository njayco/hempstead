import { eq } from "drizzle-orm";
import { db, eventsTable } from "@workspace/db";
import { fetchNccEvents } from "./ncc-calendar";
import { fetchHofstraEvents } from "./hofstra-events";
import { fetchAdelphiEvents } from "./adelphi-events";
import { logger } from "./logger";

export interface CollegeSyncResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: number;
}

interface CollegeEvent {
  title: string;
  description: string;
  category: string;
  organization: string;
  location: string;
  startDate: Date;
  endDate: Date | null;
  imageUrl: string | null;
  sourceId: string;
}

async function upsertEvents(events: CollegeEvent[]): Promise<CollegeSyncResult> {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const evt of events) {
    try {
      const existing = await db
        .select()
        .from(eventsTable)
        .where(eq(eventsTable.sourceId, evt.sourceId));

      if (existing.length > 0) {
        const row = existing[0]!;
        const changed =
          row.title !== evt.title ||
          row.description !== evt.description ||
          row.location !== evt.location ||
          row.startDate.toISOString() !== new Date(evt.startDate).toISOString() ||
          (evt.imageUrl !== null && row.imageUrl !== evt.imageUrl);

        if (changed) {
          await db
            .update(eventsTable)
            .set({
              title: evt.title,
              description: evt.description,
              location: evt.location,
              startDate: evt.startDate,
              endDate: evt.endDate ?? undefined,
              imageUrl: evt.imageUrl ?? undefined,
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
    } catch (err) {
      logger.error({ err, sourceId: evt.sourceId }, "Error upserting college event");
      errors++;
    }
  }

  return { inserted, updated, skipped, errors };
}

export async function syncNccEvents(): Promise<CollegeSyncResult> {
  const events = await fetchNccEvents();
  if (events.length === 0) {
    logger.warn({ source: "NCC" }, "NCC fetcher returned 0 events — feed may have changed or be unavailable");
  }
  const result = await upsertEvents(events);
  logger.info({ ...result, source: "NCC" }, "NCC events sync complete");
  return result;
}

export async function syncHofstraEvents(): Promise<CollegeSyncResult> {
  const events = await fetchHofstraEvents();
  if (events.length === 0) {
    logger.warn({ source: "Hofstra" }, "Hofstra fetcher returned 0 events — API or RSS feed may be unavailable");
  }
  const result = await upsertEvents(events);
  logger.info({ ...result, source: "Hofstra" }, "Hofstra events sync complete");
  return result;
}

export async function syncAdelphiEvents(): Promise<CollegeSyncResult> {
  const events = await fetchAdelphiEvents();
  if (events.length === 0) {
    logger.warn({ source: "Adelphi" }, "Adelphi fetcher returned 0 events — site structure may have changed");
  }
  const result = await upsertEvents(events);
  logger.info({ ...result, source: "Adelphi" }, "Adelphi events sync complete");
  return result;
}

export async function syncAllCollegeEvents(): Promise<{
  ncc: CollegeSyncResult | null;
  hofstra: CollegeSyncResult | null;
  adelphi: CollegeSyncResult | null;
}> {
  let ncc: CollegeSyncResult | null = null;
  let hofstra: CollegeSyncResult | null = null;
  let adelphi: CollegeSyncResult | null = null;

  logger.info("Scheduled NCC events sync starting");
  try {
    ncc = await syncNccEvents();
  } catch (err) {
    logger.error({ err }, "Scheduled NCC events sync failed");
  }

  logger.info("Scheduled Hofstra events sync starting");
  try {
    hofstra = await syncHofstraEvents();
  } catch (err) {
    logger.error({ err }, "Scheduled Hofstra events sync failed");
  }

  logger.info("Scheduled Adelphi events sync starting");
  try {
    adelphi = await syncAdelphiEvents();
  } catch (err) {
    logger.error({ err }, "Scheduled Adelphi events sync failed");
  }

  return { ncc, hofstra, adelphi };
}
