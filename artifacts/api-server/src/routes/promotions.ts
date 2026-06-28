import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, promotionsTable, businessesTable } from "@workspace/db";
import {
  ListPromotionsResponse,
  CreatePromotionBody,
  CreatePromotionResponse,
  UpdatePromotionBody,
  UpdatePromotionResponse,
} from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

async function canManageBusiness(
  businessId: number,
  req: AuthedRequest,
): Promise<boolean> {
  if (req.appUser!.role === "admin") return true;
  const [biz] = await db
    .select({ ownerId: businessesTable.ownerId })
    .from(businessesTable)
    .where(eq(businessesTable.id, businessId));
  return !!biz && biz.ownerId === req.appUser!.id;
}

router.get("/businesses/:id/promotions", async (req, res) => {
  const businessId = Number(req.params.id);
  const rows = await db
    .select()
    .from(promotionsTable)
    .where(eq(promotionsTable.businessId, businessId))
    .orderBy(desc(promotionsTable.createdAt));
  const data = ListPromotionsResponse.parse(rows);
  res.json(data);
});

router.post(
  "/businesses/:id/promotions",
  requireUser,
  async (req: AuthedRequest, res) => {
    const businessId = Number(req.params.id);
    if (!(await canManageBusiness(businessId, req))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = CreatePromotionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [created] = await db
      .insert(promotionsTable)
      .values({ ...parsed.data, businessId })
      .returning();
    const data = CreatePromotionResponse.parse(created);
    res.status(201).json(data);
  },
);

router.patch(
  "/promotions/:id",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(promotionsTable)
      .where(eq(promotionsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Promotion not found" });
      return;
    }
    if (!(await canManageBusiness(existing.businessId, req))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = UpdatePromotionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(promotionsTable)
      .set(parsed.data)
      .where(eq(promotionsTable.id, id))
      .returning();
    const data = UpdatePromotionResponse.parse(updated);
    res.json(data);
  },
);

router.delete(
  "/promotions/:id",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(promotionsTable)
      .where(eq(promotionsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Promotion not found" });
      return;
    }
    if (!(await canManageBusiness(existing.businessId, req))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    await db.delete(promotionsTable).where(eq(promotionsTable.id, id));
    res.status(204).end();
  },
);

export default router;
