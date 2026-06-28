import { eq, desc, inArray } from "drizzle-orm";
import { db, athleticsResultsTable, eventsTable, newsTable, athleticsSyncLogTable } from "@workspace/db";
import { scrapeAthleticsSchedule } from "./athletics-scraper";
import { logger } from "./logger";

export interface AthleticsSyncResult {
  upcomingInserted: number;
  upcomingUpdated: number;
  upcomingSkipped: number;
  completedInserted: number;
  completedUpdated: number;
  completedSkipped: number;
  newsInserted: number;
  eventsDeleted: number;
}

const REGISTRATION_URL =
  "https://www.hempsteadschools.org/departments/athletics/register-to-play-sports";
const SCHEDULE_URL =
  "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php";

async function recordSyncResult(success: boolean, result?: AthleticsSyncResult, error?: string) {
  try {
    await db.insert(athleticsSyncLogTable).values({
      success,
      upcomingInserted: result?.upcomingInserted ?? 0,
      upcomingUpdated: result?.upcomingUpdated ?? 0,
      completedInserted: result?.completedInserted ?? 0,
      completedUpdated: result?.completedUpdated ?? 0,
      newsInserted: result?.newsInserted ?? 0,
      error: error ?? null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to record athletics sync result");
  }
}

export async function getLastAthleticsSyncStatus() {
  const rows = await db
    .select()
    .from(athleticsSyncLogTable)
    .orderBy(desc(athleticsSyncLogTable.syncedAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function syncAthletics(): Promise<AthleticsSyncResult> {
  let upcoming: Awaited<ReturnType<typeof scrapeAthleticsSchedule>>["upcoming"];
  let completed: Awaited<ReturnType<typeof scrapeAthleticsSchedule>>["completed"];

  try {
    ({ upcoming, completed } = await scrapeAthleticsSchedule());
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ err, url: SCHEDULE_URL }, `Athletics scraper fetch failed: ${message}`);
    await recordSyncResult(false, undefined, message);
    throw err;
  }

  let upcomingInserted = 0;
  let upcomingUpdated = 0;
  let upcomingSkipped = 0;
  let completedInserted = 0;
  let completedUpdated = 0;
  let completedSkipped = 0;
  let newsInserted = 0;
  let eventsDeleted = 0;

  for (const game of upcoming) {
    const homeAway = game.isHome ? "Home" : "Away";
    const title = `${game.sport}: Hempstead vs. ${game.opponent} (${homeAway})`;
    const description = [
      `Hempstead High School ${game.sport} — ${homeAway} game vs. ${game.opponent}.`,
      `Location: ${game.location}`,
      `View the full schedule at: ${SCHEDULE_URL}`,
    ].join("\n");

    const existing = await db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.sourceId, game.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;
      const changed =
        row.title !== title ||
        row.location !== game.location ||
        row.startDate.toISOString() !== game.gameDate.toISOString();

      if (changed) {
        await db
          .update(eventsTable)
          .set({
            title,
            description,
            location: game.location,
            startDate: game.gameDate,
          })
          .where(eq(eventsTable.sourceId, game.sourceId));
        upcomingUpdated++;
      } else {
        upcomingSkipped++;
      }
      continue;
    }

    await db.insert(eventsTable).values({
      title,
      description,
      category: "Sports",
      organization: "Hempstead High School Athletics",
      location: game.location,
      startDate: game.gameDate,
      sourceId: game.sourceId,
      status: "approved",
    });
    upcomingInserted++;
  }

  for (const game of completed) {
    const existing = await db
      .select()
      .from(athleticsResultsTable)
      .where(eq(athleticsResultsTable.sourceId, game.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;
      const changed =
        row.homeScore !== game.homeScore ||
        row.awayScore !== game.awayScore ||
        row.result !== game.result;
      if (changed) {
        await db
          .update(athleticsResultsTable)
          .set({
            homeScore: game.homeScore,
            awayScore: game.awayScore,
            result: game.result,
          })
          .where(eq(athleticsResultsTable.sourceId, game.sourceId));
        completedUpdated++;
      } else {
        completedSkipped++;
      }
      continue;
    }

    const resultWord = game.result === "win" ? "Win" : game.result === "loss" ? "Loss" : "Tie";
    const hempScore = game.isHome ? game.homeScore : game.awayScore;
    const oppScore = game.isHome ? game.awayScore : game.homeScore;
    const newsTitle = `HHS ${game.sport}: ${resultWord} vs. ${game.opponent} (${hempScore}–${oppScore})`;
    const newsBody = [
      `Hempstead High School ${game.sport} recorded a ${resultWord.toLowerCase()} against ${game.opponent}.`,
      `Final Score: Hempstead ${hempScore}, ${game.opponent} ${oppScore}.`,
      `Game Date: ${game.gameDate.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.`,
      `For more results and the full schedule, visit: ${SCHEDULE_URL}`,
      `Student-athlete registration: ${REGISTRATION_URL}`,
    ].join("\n\n");

    const [newsRow] = await db
      .insert(newsTable)
      .values({
        title: newsTitle,
        summary: `HHS ${game.sport} ${resultWord.toLowerCase()}s against ${game.opponent}, ${hempScore}–${oppScore}.`,
        body: newsBody,
        category: "Sports",
        author: "Hempstead Athletics",
        status: "approved",
      })
      .returning({ id: newsTable.id });

    const newsPostId = newsRow?.id ?? null;

    await db.insert(athleticsResultsTable).values({
      sport: game.sport,
      opponent: game.opponent,
      isHome: game.isHome,
      homeScore: game.homeScore,
      awayScore: game.awayScore,
      result: game.result,
      gameDate: game.gameDate,
      sourceId: game.sourceId,
      newsPostId,
    });

    completedInserted++;
    if (newsPostId) newsInserted++;
  }

  // Remove any upcoming-game event rows that have since become completed results.
  // The scraper moves a game from the upcoming list to the completed list once
  // it has a final score, so any event whose sourceId appears in the completed
  // set is now stale and should not show on the calendar.
  const completedSourceIds = completed.map((g) => g.sourceId);
  if (completedSourceIds.length > 0) {
    const deleted = await db
      .delete(eventsTable)
      .where(inArray(eventsTable.sourceId, completedSourceIds))
      .returning({ id: eventsTable.id });
    eventsDeleted = deleted.length;
    if (eventsDeleted > 0) {
      logger.info({ eventsDeleted, sourceIds: completedSourceIds }, "Removed stale upcoming-game events for completed games");
    }
  }

  const result: AthleticsSyncResult = {
    upcomingInserted,
    upcomingUpdated,
    upcomingSkipped,
    completedInserted,
    completedUpdated,
    completedSkipped,
    newsInserted,
    eventsDeleted,
  };

  await recordSyncResult(true, result);
  return result;
}

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function startAthleticsSyncScheduler(): void {
  const run = async () => {
    logger.info("Scheduled athletics sync starting");
    try {
      const result = await syncAthletics();
      logger.info(result, "Scheduled athletics sync complete");
    } catch (err) {
      logger.error({ err }, "Scheduled athletics sync failed");
    }
  };

  run();
  setInterval(run, SYNC_INTERVAL_MS);

  logger.info(
    { intervalHours: SYNC_INTERVAL_MS / (60 * 60 * 1000) },
    "Athletics sync scheduler started",
  );
}
