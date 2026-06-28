import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, reportsTable } from "@workspace/db";
import {
  ListReportsQueryParams,
  ListReportsResponse,
  CreateReportBody,
  CreateReportResponse,
  UpdateReportBody,
  UpdateReportResponse,
} from "@workspace/api-zod";
import { requireRole, requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/reports", requireRole("admin"), async (req, res) => {
  const q = ListReportsQueryParams.parse(req.query);
  const conditions = [];
  if (q.status) conditions.push(eq(reportsTable.status, q.status));
  const rows = await db
    .select()
    .from(reportsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(reportsTable.createdAt));
  const data = ListReportsResponse.parse(rows);
  res.json(data);
});

router.post("/reports", requireUser, async (req: AuthedRequest, res) => {
  const parsed = CreateReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(reportsTable)
    .values({
      ...parsed.data,
      reporterName: parsed.data.reporterName ?? req.appUser!.name,
    })
    .returning();
  const data = CreateReportResponse.parse(created);
  res.status(201).json(data);
});

router.patch(
  "/reports/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = UpdateReportBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(reportsTable)
      .set(parsed.data)
      .where(eq(reportsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    const data = UpdateReportResponse.parse(updated);
    res.json(data);
  },
);

export default router;
