import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, newsTable } from "@workspace/db";
import {
  ListNewsQueryParams,
  ListNewsResponse,
  CreateNewsBody,
  CreateNewsResponse,
  GetNewsResponse,
  UpdateNewsBody,
  UpdateNewsResponse,
} from "@workspace/api-zod";
import {
  requireRole,
  requireUser,
  getOrCreateUser,
  type AuthedRequest,
} from "../lib/auth";

const router: IRouter = Router();

router.get("/news", async (req, res) => {
  const q = ListNewsQueryParams.parse(req.query);
  // Public listing only shows approved posts. Non-approved statuses (the
  // moderation queue) require an admin caller.
  let status = "approved";
  if (q.status && q.status !== "approved") {
    const user = await getOrCreateUser(req);
    if (!user || user.role !== "admin") {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    status = q.status;
  }
  const conditions = [eq(newsTable.status, status)];
  if (q.category) conditions.push(eq(newsTable.category, q.category));
  const rows = await db
    .select()
    .from(newsTable)
    .where(and(...conditions))
    .orderBy(desc(newsTable.publishedAt));
  const data = ListNewsResponse.parse(rows);
  res.json(data);
});

router.post("/news", requireUser, async (req: AuthedRequest, res) => {
  const parsed = CreateNewsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  // Admin submissions publish immediately; resident submissions await review.
  const status = req.appUser!.role === "admin" ? "approved" : "pending";
  const [created] = await db
    .insert(newsTable)
    .values({ ...parsed.data, status })
    .returning();
  const data = CreateNewsResponse.parse(created);
  res.status(201).json(data);
});

router.get("/news/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [post] = await db.select().from(newsTable).where(eq(newsTable.id, id));
  if (!post) {
    res.status(404).json({ error: "News post not found" });
    return;
  }
  // Non-approved posts are only visible to admins.
  if (post.status !== "approved") {
    const user = await getOrCreateUser(req);
    if (!user || user.role !== "admin") {
      res.status(404).json({ error: "News post not found" });
      return;
    }
  }
  const data = GetNewsResponse.parse(post);
  res.json(data);
});

router.patch(
  "/news/:id",
  requireRole("admin"),
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = UpdateNewsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(newsTable)
      .set(parsed.data)
      .where(eq(newsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "News post not found" });
      return;
    }
    const data = UpdateNewsResponse.parse(updated);
    res.json(data);
  },
);

export default router;
