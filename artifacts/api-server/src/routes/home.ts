import { Router, type IRouter } from "express";
import { desc, asc, eq, gte, and, sql } from "drizzle-orm";
import {
  db,
  businessesTable,
  eventsTable,
  newsTable,
  jobsTable,
  groupsTable,
  alertsTable,
} from "@workspace/db";
import { GetHomeSummaryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/home/summary", async (_req, res) => {
  const now = new Date();
  const [
    [biz],
    [evt],
    [nws],
    [job],
    [grp],
    activeAlerts,
    featuredBusinesses,
    upcomingEvents,
    latestNews,
  ] = await Promise.all([
    db.select({ c: sql<number>`count(*)::int` }).from(businessesTable),
    db
      .select({ c: sql<number>`count(*)::int` })
      .from(eventsTable)
      .where(eq(eventsTable.status, "approved")),
    db.select({ c: sql<number>`count(*)::int` }).from(newsTable),
    db.select({ c: sql<number>`count(*)::int` }).from(jobsTable),
    db.select({ c: sql<number>`count(*)::int` }).from(groupsTable),
    db.select().from(alertsTable).where(eq(alertsTable.active, true)),
    db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.featured, true))
      .limit(6),
    db
      .select()
      .from(eventsTable)
      .where(
        and(eq(eventsTable.status, "approved"), gte(eventsTable.startDate, now)),
      )
      .orderBy(asc(eventsTable.startDate))
      .limit(6),
    db.select().from(newsTable).orderBy(desc(newsTable.publishedAt)).limit(4),
  ]);

  const data = GetHomeSummaryResponse.parse({
    businessCount: biz.c,
    eventCount: evt.c,
    newsCount: nws.c,
    jobCount: job.c,
    groupCount: grp.c,
    activeAlerts,
    featuredBusinesses,
    upcomingEvents,
    latestNews,
  });
  res.json(data);
});

export default router;
