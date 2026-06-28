import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import {
  db,
  usersTable,
  businessesTable,
  eventsTable,
  newsTable,
  jobsTable,
  alertsTable,
  groupsTable,
  villageSyncLogTable,
} from "@workspace/db";
import {
  GetAdminSummaryResponse,
  ListUsersResponse,
  AdminUpdateUserBody,
  AdminUpdateUserResponse,
} from "@workspace/api-zod";
import { requireRole, type AuthedRequest } from "../lib/auth";
import { syncVillageEvents, getLastVillageSyncStatus } from "../lib/sync-village-events";
import { syncLibraryEvents } from "../lib/sync-library-events";
import { syncHpsEvents } from "../lib/sync-hps-events";
import { syncNccEvents, syncHofstraEvents, syncAdelphiEvents } from "../lib/sync-college-events";
import { syncChamber, getLastChamberSyncStatus } from "../lib/sync-chamber";
import { syncHHSNews, syncABGSMSNews, syncNewsdayNews, syncNews12News, pruneStaleNews } from "../lib/sync-news";

const router: IRouter = Router();

router.get(
  "/admin/summary",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const [
      [users],
      [biz],
      [claimed],
      [pendingEvents],
      [news],
      [jobs],
      [activeAlerts],
      [groups],
      planBreakdown,
      lastVillageSync,
      lastChamberSync,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(usersTable),
      db.select({ c: sql<number>`count(*)::int` }).from(businessesTable),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(businessesTable)
        .where(eq(businessesTable.claimed, true)),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(eventsTable)
        .where(eq(eventsTable.status, "pending")),
      db.select({ c: sql<number>`count(*)::int` }).from(newsTable),
      db.select({ c: sql<number>`count(*)::int` }).from(jobsTable),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(alertsTable)
        .where(eq(alertsTable.active, true)),
      db.select({ c: sql<number>`count(*)::int` }).from(groupsTable),
      db
        .select({
          name: businessesTable.plan,
          count: sql<number>`count(*)::int`,
        })
        .from(businessesTable)
        .groupBy(businessesTable.plan),
      getLastVillageSyncStatus(),
      getLastChamberSyncStatus(),
    ]);

    const data = GetAdminSummaryResponse.parse({
      userCount: users.c,
      businessCount: biz.c,
      claimedBusinessCount: claimed.c,
      pendingEvents: pendingEvents.c,
      newsCount: news.c,
      jobCount: jobs.c,
      activeAlerts: activeAlerts.c,
      groupCount: groups.c,
      planBreakdown,
      lastVillageSync: lastVillageSync
        ? {
            syncedAt: lastVillageSync.syncedAt,
            success: lastVillageSync.success,
            inserted: lastVillageSync.inserted,
            skipped: lastVillageSync.skipped,
            skippedBadData: lastVillageSync.skippedBadData,
            error: lastVillageSync.error ?? null,
          }
        : undefined,
      lastChamberSync: lastChamberSync
        ? {
            syncedAt: lastChamberSync.syncedAt,
            success: lastChamberSync.success,
            inserted: lastChamberSync.inserted,
            updated: lastChamberSync.updated,
            skipped: lastChamberSync.skipped,
            error: lastChamberSync.error ?? null,
          }
        : undefined,
    });
    res.json(data);
  },
);

router.get(
  "/admin/village-sync-history",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const rows = await db
      .select()
      .from(villageSyncLogTable)
      .orderBy(desc(villageSyncLogTable.syncedAt))
      .limit(30);
    res.json(rows);
  },
);

router.get(
  "/admin/users",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const rows = await db
      .select()
      .from(usersTable)
      .orderBy(usersTable.createdAt);
    const data = ListUsersResponse.parse(rows);
    res.json(data);
  },
);

router.patch(
  "/admin/users/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = AdminUpdateUserBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(usersTable)
      .set(parsed.data)
      .where(eq(usersTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const data = AdminUpdateUserResponse.parse(updated);
    res.json(data);
  },
);

router.post(
  "/admin/sync-village-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    try {
      const result = await syncVillageEvents();
      await db.insert(villageSyncLogTable).values({
        success: true,
        inserted: result.inserted,
        skipped: result.skipped,
        skippedBadData: result.skippedBadData,
        error: null,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.insert(villageSyncLogTable).values({
        success: false,
        inserted: 0,
        skipped: 0,
        skippedBadData: 0,
        error: message,
      });
      throw err;
    }
  },
);

router.post(
  "/admin/sync-library-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const result = await syncLibraryEvents();
    res.json(result);
  },
);

router.post(
  "/admin/sync-hps-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const result = await syncHpsEvents();
    res.json(result);
  },
);

router.post(
  "/admin/sync-ncc-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const result = await syncNccEvents();
    res.json(result);
  },
);

router.post(
  "/admin/sync-hofstra-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const result = await syncHofstraEvents();
    res.json(result);
  },
);

router.post(
  "/admin/sync-adelphi-events",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const result = await syncAdelphiEvents();
    res.json(result);
  },
);

router.post(
  "/admin/sync-chamber",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    try {
      const result = await syncChamber();
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  },
);

router.post(
  "/admin/news/sync",
  requireRole("admin"),
  async (_req: AuthedRequest, res) => {
    const sources = [
      { name: "hhs", fn: syncHHSNews },
      { name: "abgsms", fn: syncABGSMSNews },
      { name: "newsday", fn: syncNewsdayNews },
      { name: "news12", fn: syncNews12News },
    ] as const;

    const report: Record<
      string,
      { inserted: number; updated: number; skipped: number; error?: string }
    > = {};

    await Promise.all(
      sources.map(async ({ name, fn }) => {
        try {
          report[name] = await fn();
        } catch (err) {
          report[name] = {
            inserted: 0,
            updated: 0,
            skipped: 0,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      }),
    );

    let pruned = 0;
    let pruneError: string | undefined;
    try {
      const result = await pruneStaleNews();
      pruned = result.pruned;
    } catch (err) {
      pruneError = err instanceof Error ? err.message : String(err);
    }

    res.json({ ok: true, report, pruned, ...(pruneError ? { pruneError } : {}) });
  },
);

export default router;
