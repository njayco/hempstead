import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, sportsTable } from "@workspace/db";
import { ListSportsQueryParams, ListSportsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sports", async (req, res) => {
  const q = ListSportsQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(sportsTable)
    .where(q.sport ? eq(sportsTable.sport, q.sport) : undefined)
    .orderBy(desc(sportsTable.date));
  const data = ListSportsResponse.parse(rows);
  res.json(data);
});

export default router;
