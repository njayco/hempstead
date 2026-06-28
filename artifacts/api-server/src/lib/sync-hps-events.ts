import { and, eq, gte, lt, like } from "drizzle-orm";
import { db, eventsTable } from "@workspace/db";
import { fetchHpsEvents } from "./hps-calendar";
import { logger } from "./logger";

export interface HpsSyncResult {
  inserted: number;
  updated: number;
  skipped: number;
  deleted: number;
}

export async function syncHpsEvents(): Promise<HpsSyncResult> {
  const { events, successfulMonthStarts } = await fetchHpsEvents();
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let deleted = 0;

  const scrapedSourceIds = new Set<string>(events.map((e) => e.sourceId));

  for (const evt of events) {
    const existing = await db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.sourceId, evt.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;
      const changed =
        row.title !== evt.title ||
        row.startDate.toISOString() !== new Date(evt.startDate).toISOString();

      if (changed) {
        await db
          .update(eventsTable)
          .set({
            title: evt.title,
            description: evt.description,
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

    const occurId = evt.sourceId.slice("hps:occur:".length);
    const eventId = occurId.split("_")[0]!;
    const oldSourceId = `hps:occur:${eventId}`;

    const legacyExisting = await db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.sourceId, oldSourceId));

    if (legacyExisting.length > 0) {
      const row = legacyExisting[0]!;
      const changed =
        row.title !== evt.title ||
        row.startDate.toISOString() !== new Date(evt.startDate).toISOString();

      await db
        .update(eventsTable)
        .set({
          sourceId: evt.sourceId,
          ...(changed
            ? {
                title: evt.title,
                description: evt.description,
                startDate: evt.startDate,
                endDate: evt.endDate ?? undefined,
              }
            : {}),
        })
        .where(eq(eventsTable.sourceId, oldSourceId));

      if (changed) {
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

  // Prune orphans only within months that were successfully scraped.
  // Months that failed to fetch are skipped entirely — we never delete events
  // from a window we did not actually observe.
  for (const monthStart of successfulMonthStarts) {
    const monthEnd = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth() + 1,
      1,
    );

    const windowRows = await db
      .select({ sourceId: eventsTable.sourceId })
      .from(eventsTable)
      .where(
        and(
          like(eventsTable.sourceId, "hps:%"),
          gte(eventsTable.startDate, monthStart),
          lt(eventsTable.startDate, monthEnd),
        ),
      );

    // Safety guard: if the DB already had HPS events for this month but the
    // scrape returned none, the parser may have silently failed (markup drift,
    // unexpected 200 response, etc.). Skip pruning to avoid mass-deletion and
    // log a warning so the issue can be investigated.
    const scrapedInMonth = events.filter(
      (e) => e.startDate >= monthStart && e.startDate < monthEnd,
    ).length;

    if (scrapedInMonth === 0 && windowRows.length > 0) {
      logger.warn(
        {
          month: monthStart.toISOString().slice(0, 7),
          existingCount: windowRows.length,
        },
        "HPS prune skipped: scrape returned no events for month but DB has existing rows — possible parser drift",
      );
      continue;
    }

    const orphans = windowRows
      .map((r) => r.sourceId!)
      .filter((sid) => sid && !scrapedSourceIds.has(sid));

    for (const sid of orphans) {
      await db.delete(eventsTable).where(eq(eventsTable.sourceId, sid));
      deleted++;
    }
  }

  logger.info({ inserted, updated, skipped, deleted }, "HPS events sync complete");
  return { inserted, updated, skipped, deleted };
}
