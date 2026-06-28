import { and, eq, lt, or, sql } from "drizzle-orm";
import { db, newsTable } from "@workspace/db";
import { fetchFinalsiteHeadlines } from "./finalsite-headlines";
import { fetchNewsdayArticles } from "./newsday-rss";
import { fetchNews12Articles } from "./news12-rss";
import { logger } from "./logger";

const HHS_URL = "https://hhs.hempsteadschools.org/school-information/headlines";
const ABGSMS_URL = "https://abgsms.hempsteadschools.org/school-information/headlines";

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface SyncResult {
  inserted: number;
  updated: number;
  skipped: number;
}

export const STALE_SOURCES = ["newsday:", "news12:"] as const;

// ---------------------------------------------------------------------------
// Compile-time guard — prevents any entry in STALE_SOURCES from starting with
// a school prefix.  If someone adds "hhs:..." or "abgsms:..." the type of
// _staleSources_prefixGuard resolves to `never`, turning the assignment below
// into a compile error before the code can ship.
// ---------------------------------------------------------------------------
type _HasForbiddenPrefix<T> = T extends `hhs${string}` | `abgsms${string}`
  ? true
  : never;
type _StaleSources_NoPrefixCheck = [
  _HasForbiddenPrefix<(typeof STALE_SOURCES)[number]>,
] extends [never]
  ? true
  : never;
const _staleSources_prefixGuard: _StaleSources_NoPrefixCheck = true;
void _staleSources_prefixGuard;

const STALE_DAYS = 90;

export async function pruneStaleNews(): Promise<{ pruned: number }> {
  const cutoff = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000);

  const deleted = await db
    .delete(newsTable)
    .where(
      and(
        or(
          ...STALE_SOURCES.map((prefix) =>
            sql`source_id like ${prefix + "%"}`,
          ),
        ),
        lt(newsTable.publishedAt, cutoff),
      ),
    )
    .returning({ id: newsTable.id });

  const pruned = deleted.length;
  logger.info({ pruned, cutoff }, "News pruning complete");
  return { pruned };
}

export async function syncHHSNews(): Promise<SyncResult> {
  logger.info({ url: HHS_URL }, "HHS: starting sync");
  const headlines = await fetchFinalsiteHeadlines(HHS_URL, "hhs");
  logger.info({ count: headlines.length }, "HHS: fetched headlines");

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const h of headlines) {
    const existing = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.sourceId, h.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;
      const changed = row.title !== h.title || row.imageUrl !== h.imageUrl;
      if (changed) {
        await db
          .update(newsTable)
          .set({ title: h.title, imageUrl: h.imageUrl })
          .where(eq(newsTable.sourceId, h.sourceId));
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    await db.insert(newsTable).values({
      title: h.title,
      summary: h.summary,
      body: h.body,
      category: "Education",
      author: "HHS Headlines",
      imageUrl: h.imageUrl ?? undefined,
      status: "approved",
      sourceId: h.sourceId,
      sourceUrl: h.isInternal ? null : h.link,
    });
    inserted++;
  }

  logger.info({ inserted, updated, skipped }, "HHS: sync complete");
  return { inserted, updated, skipped };
}

export async function syncABGSMSNews(): Promise<SyncResult> {
  logger.info({ url: ABGSMS_URL }, "ABGSMS: starting sync");
  const headlines = await fetchFinalsiteHeadlines(ABGSMS_URL, "abgsms");
  logger.info({ count: headlines.length }, "ABGSMS: fetched headlines");

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const h of headlines) {
    const existing = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.sourceId, h.sourceId));

    if (existing.length > 0) {
      const row = existing[0]!;
      const changed = row.title !== h.title || row.imageUrl !== h.imageUrl;
      if (changed) {
        await db
          .update(newsTable)
          .set({ title: h.title, imageUrl: h.imageUrl })
          .where(eq(newsTable.sourceId, h.sourceId));
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    await db.insert(newsTable).values({
      title: h.title,
      summary: h.summary,
      body: h.body,
      category: "Education",
      author: "ABGSMS Headlines",
      imageUrl: h.imageUrl ?? undefined,
      status: "approved",
      sourceId: h.sourceId,
      sourceUrl: h.isInternal ? null : h.link,
    });
    inserted++;
  }

  logger.info({ inserted, updated, skipped }, "ABGSMS: sync complete");
  return { inserted, updated, skipped };
}

export async function syncNewsdayNews(): Promise<SyncResult> {
  logger.info("Newsday: starting sync");
  const articles = await fetchNewsdayArticles();

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const a of articles) {
    const existing = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.sourceId, a.sourceId));

    if (existing.length > 0) {
      skipped++;
      continue;
    }

    await db.insert(newsTable).values({
      title: a.title,
      summary: a.summary,
      body: "",
      category: "Community",
      author: "Newsday",
      status: "approved",
      sourceId: a.sourceId,
      sourceUrl: a.link,
      publishedAt: a.publishedAt,
    });
    inserted++;
  }

  logger.info({ inserted, updated, skipped }, "Newsday: sync complete");
  return { inserted, updated, skipped };
}

export async function syncNews12News(): Promise<SyncResult> {
  logger.info("News12: starting sync");
  const articles = await fetchNews12Articles();

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const a of articles) {
    const existing = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.sourceId, a.sourceId));

    if (existing.length > 0) {
      skipped++;
      continue;
    }

    await db.insert(newsTable).values({
      title: a.title,
      summary: a.summary,
      body: "",
      category: "Community",
      author: "News 12 Long Island",
      status: "approved",
      sourceId: a.sourceId,
      sourceUrl: a.link,
      publishedAt: a.publishedAt,
    });
    inserted++;
  }

  logger.info({ inserted, updated, skipped }, "News12: sync complete");
  return { inserted, updated, skipped };
}

export function startNewsSyncScheduler(): void {
  const run = async () => {
    logger.info("News sync starting (HHS, ABGSMS, Newsday, News12)");

    const results = await Promise.allSettled([
      syncHHSNews().catch((err) => {
        logger.error({ err }, "HHS news sync failed");
        throw err;
      }),
      syncABGSMSNews().catch((err) => {
        logger.error({ err }, "ABGSMS news sync failed");
        throw err;
      }),
      syncNewsdayNews().catch((err) => {
        logger.error({ err }, "Newsday news sync failed");
        throw err;
      }),
      syncNews12News().catch((err) => {
        logger.error({ err }, "News12 news sync failed");
        throw err;
      }),
    ]);

    const sources = ["HHS", "ABGSMS", "Newsday", "News12"];
    for (const [i, result] of results.entries()) {
      if (result.status === "fulfilled") {
        logger.info(result.value, `${sources[i]} sync complete`);
      } else {
        logger.error({ err: result.reason }, `${sources[i]} news sync failed`);
      }
    }

    try {
      await pruneStaleNews();
    } catch (err) {
      logger.error({ err }, "News pruning failed");
    }

    logger.info("News sync run finished");
  };

  run();

  setInterval(run, SYNC_INTERVAL_MS);

  logger.info(
    { intervalHours: SYNC_INTERVAL_MS / (60 * 60 * 1000) },
    "News sync scheduler started",
  );
}
