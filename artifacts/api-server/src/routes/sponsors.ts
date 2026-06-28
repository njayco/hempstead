import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, sponsorsTable } from "@workspace/db";
import {
  ListSponsorsResponse,
  CreateSponsorBody,
  CreateSponsorResponse,
  UpdateSponsorBody,
  UpdateSponsorResponse,
} from "@workspace/api-zod";
import { requireRole, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/sponsors", async (_req, res) => {
  const rows = await db
    .select()
    .from(sponsorsTable)
    .orderBy(desc(sponsorsTable.createdAt));
  const data = ListSponsorsResponse.parse(rows);
  res.json(data);
});

router.post(
  "/sponsors",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const parsed = CreateSponsorBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [created] = await db
      .insert(sponsorsTable)
      .values(parsed.data)
      .returning();
    const data = CreateSponsorResponse.parse(created);
    res.status(201).json(data);
  },
);

router.patch(
  "/sponsors/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = UpdateSponsorBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(sponsorsTable)
      .set(parsed.data)
      .where(eq(sponsorsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Sponsor not found" });
      return;
    }
    const data = UpdateSponsorResponse.parse(updated);
    res.json(data);
  },
);

router.delete(
  "/sponsors/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const [deleted] = await db
      .delete(sponsorsTable)
      .where(eq(sponsorsTable.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Sponsor not found" });
      return;
    }
    res.status(204).end();
  },
);

export default router;
