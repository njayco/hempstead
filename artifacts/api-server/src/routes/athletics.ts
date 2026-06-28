import { Router, type IRouter } from "express";
import { eq, desc, count } from "drizzle-orm";
import { db, athleticsResultsTable } from "@workspace/db";
import { ListAthleticsResultsQueryParams, ListAthleticsResultsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/athletics/results", async (req, res) => {
  const q = ListAthleticsResultsQueryParams.parse(req.query);
  const limit = q.limit ?? 50;
  const offset = q.offset ?? 0;

  const where = q.sport ? eq(athleticsResultsTable.sport, q.sport) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(athleticsResultsTable)
      .where(where)
      .orderBy(desc(athleticsResultsTable.gameDate))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: count() })
      .from(athleticsResultsTable)
      .where(where),
  ]);

  const data = ListAthleticsResultsResponse.parse({
    results: rows,
    total: totalRows[0]?.count ?? 0,
  });
  res.json(data);
});

export default router;
