import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, eventsTable, newsTable, groupsTable, sportsTable } from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/health", async (_req, res) => {
  try {
    const [eventsRows, newsRows, groupsRows, sportsRows] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(eventsTable),
      db.select({ c: sql<number>`count(*)::int` }).from(newsTable),
      db.select({ c: sql<number>`count(*)::int` }).from(groupsTable),
      db.select({ c: sql<number>`count(*)::int` }).from(sportsTable),
    ]);

    const data = HealthCheckResponse.parse({
      status: "ok",
      tables: {
        events: eventsRows[0]?.c ?? 0,
        news: newsRows[0]?.c ?? 0,
        groups: groupsRows[0]?.c ?? 0,
        sports: sportsRows[0]?.c ?? 0,
      },
    });

    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const data = HealthCheckResponse.parse({
      status: "error",
      error: message,
    });
    res.status(503).json(data);
  }
});

export default router;
