import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, alertsTable } from "@workspace/db";
import {
  ListAlertsQueryParams,
  ListAlertsResponse,
  CreateAlertBody,
  CreateAlertResponse,
  UpdateAlertBody,
  UpdateAlertResponse,
} from "@workspace/api-zod";
import { requireRole, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/alerts", async (req, res) => {
  const q = ListAlertsQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(alertsTable)
    .where(q.active !== undefined ? eq(alertsTable.active, q.active) : undefined)
    .orderBy(desc(alertsTable.createdAt));
  const data = ListAlertsResponse.parse(rows);
  res.json(data);
});

router.post(
  "/alerts",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const parsed = CreateAlertBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [created] = await db
      .insert(alertsTable)
      .values(parsed.data)
      .returning();
    const data = CreateAlertResponse.parse(created);
    res.status(201).json(data);
  },
);

router.patch(
  "/alerts/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = UpdateAlertBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(alertsTable)
      .set(parsed.data)
      .where(eq(alertsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Alert not found" });
      return;
    }
    const data = UpdateAlertResponse.parse(updated);
    res.json(data);
  },
);

export default router;
