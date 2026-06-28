import { eq } from "drizzle-orm";
import { db, eventsTable } from "@workspace/db";
import { fetchLibraryEvents } from "./library-libcal";
import { logger } from "./logger";

export interface LibrarySyncResult {
  inserted: number;
  updated: number;
  skipped: number;
}

export async function syncLibraryEvents(): Promise<LibrarySyncResult> {
  const events = await fetchLibraryEvents();
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const evt of events) {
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

  logger.info({ inserted, updated, skipped }, "Library events sync complete");
  return { inserted, updated, skipped };
}
