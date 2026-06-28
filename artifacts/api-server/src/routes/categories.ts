import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, businessesTable } from "@workspace/db";
import { ListCategoriesResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/categories", async (_req, res) => {
  const rows = await db
    .select({
      name: businessesTable.category,
      count: sql<number>`count(*)::int`,
    })
    .from(businessesTable)
    .groupBy(businessesTable.category)
    .orderBy(businessesTable.category);
  const data = ListCategoriesResponse.parse(rows);
  res.json(data);
});

export default router;
