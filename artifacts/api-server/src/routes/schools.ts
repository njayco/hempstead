import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, schoolsTable } from "@workspace/db";
import { ListSchoolsResponse, GetSchoolResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/schools", async (_req, res) => {
  const rows = await db.select().from(schoolsTable).orderBy(schoolsTable.name);
  const data = ListSchoolsResponse.parse(rows);
  res.json(data);
});

router.get("/schools/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.id, id));
  if (!school) {
    res.status(404).json({ error: "School not found" });
    return;
  }
  const data = GetSchoolResponse.parse(school);
  res.json(data);
});

export default router;
