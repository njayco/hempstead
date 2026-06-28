import { Router, type IRouter } from "express";
import { eq, and, ilike, desc, sql } from "drizzle-orm";
import {
  db,
  businessesTable,
  reviewsTable,
  intentsTable,
  usersTable,
  promotionsTable,
} from "@workspace/db";
import {
  ListBusinessesQueryParams,
  ListBusinessesResponse,
  CreateBusinessBody,
  CreateBusinessResponse,
  GetBusinessResponse,
  UpdateBusinessBody,
  UpdateBusinessResponse,
  ClaimBusinessBody,
  ClaimBusinessResponse,
  SubscribeBusinessBody,
  SubscribeBusinessResponse,
  RecordIntentBody,
  RecordIntentResponse,
  ListReviewsResponse,
  CreateReviewBody,
  CreateReviewResponse,
  GetBusinessDashboardResponse,
} from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

async function recomputeRating(businessId: number): Promise<void> {
  const [agg] = await db
    .select({
      avg: sql<number>`coalesce(avg(rating), 0)::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(reviewsTable)
    .where(eq(reviewsTable.businessId, businessId));
  await db
    .update(businessesTable)
    .set({
      rating: Math.round((agg?.avg ?? 0) * 10) / 10,
      reviewCount: agg?.count ?? 0,
    })
    .where(eq(businessesTable.id, businessId));
}

router.get("/businesses", async (req, res) => {
  const q = ListBusinessesQueryParams.parse(req.query);
  const conditions = [];
  if (q.search) conditions.push(ilike(businessesTable.name, `%${q.search}%`));
  if (q.category) conditions.push(eq(businessesTable.category, q.category));
  if (q.featured !== undefined)
    conditions.push(eq(businessesTable.featured, q.featured));
  if (q.claimed !== undefined)
    conditions.push(eq(businessesTable.claimed, q.claimed));
  if (q.ownerId !== undefined)
    conditions.push(eq(businessesTable.ownerId, q.ownerId));

  const rows = await db
    .select()
    .from(businessesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(businessesTable.featured), businessesTable.name);
  const data = ListBusinessesResponse.parse(rows);
  res.json(data);
});

router.post("/businesses", requireUser, async (req: AuthedRequest, res) => {
  const parsed = CreateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(businessesTable)
    .values({
      ...parsed.data,
      services: parsed.data.services ?? [],
      ownerId: req.appUser!.id,
      claimed: true,
    })
    .returning();
  if (req.appUser!.role === "resident") {
    await db
      .update(usersTable)
      .set({ role: "business_owner" })
      .where(eq(usersTable.id, req.appUser!.id));
  }
  const data = CreateBusinessResponse.parse(created);
  res.status(201).json(data);
});

router.get("/businesses/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [biz] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, id));
  if (!biz) {
    res.status(404).json({ error: "Business not found" });
    return;
  }
  await db
    .update(businessesTable)
    .set({ profileViews: biz.profileViews + 1 })
    .where(eq(businessesTable.id, id));
  const data = GetBusinessResponse.parse({
    ...biz,
    profileViews: biz.profileViews + 1,
  });
  res.json(data);
});

router.patch("/businesses/:id", requireUser, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const parsed = UpdateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [biz] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, id));
  if (!biz) {
    res.status(404).json({ error: "Business not found" });
    return;
  }
  if (
    req.appUser!.role !== "admin" &&
    biz.ownerId !== req.appUser!.id
  ) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const [updated] = await db
    .update(businessesTable)
    .set(parsed.data)
    .where(eq(businessesTable.id, id))
    .returning();
  const data = UpdateBusinessResponse.parse(updated);
  res.json(data);
});

router.post(
  "/businesses/:id/claim",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = ClaimBusinessBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [existing] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Business not found" });
      return;
    }
    if (existing.claimed && existing.ownerId !== req.appUser!.id) {
      res
        .status(409)
        .json({ error: "This business has already been claimed." });
      return;
    }
    // Claiming establishes ownership; verification remains an admin action.
    const [updated] = await db
      .update(businessesTable)
      .set({ claimed: true, ownerId: req.appUser!.id })
      .where(eq(businessesTable.id, id))
      .returning();
    if (req.appUser!.role === "resident") {
      await db
        .update(usersTable)
        .set({ role: "business_owner" })
        .where(eq(usersTable.id, req.appUser!.id));
    }
    const data = ClaimBusinessResponse.parse(updated);
    res.json(data);
  },
);

router.post(
  "/businesses/:id/subscribe",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = SubscribeBusinessBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [existing] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Business not found" });
      return;
    }
    if (
      req.appUser!.role !== "admin" &&
      existing.ownerId !== req.appUser!.id
    ) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const featured =
      parsed.data.plan === "professional" || parsed.data.plan === "premium";
    const [updated] = await db
      .update(businessesTable)
      .set({ plan: parsed.data.plan, featured })
      .where(eq(businessesTable.id, id))
      .returning();
    const data = SubscribeBusinessResponse.parse(updated);
    res.json(data);
  },
);

router.post("/businesses/:id/intent", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = RecordIntentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(intentsTable)
    .values({ businessId: id, type: parsed.data.type })
    .returning();
  const data = RecordIntentResponse.parse(created);
  res.status(201).json(data);
});

router.get("/businesses/:id/reviews", async (req, res) => {
  const id = Number(req.params.id);
  const rows = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.businessId, id))
    .orderBy(desc(reviewsTable.createdAt));
  const data = ListReviewsResponse.parse(rows);
  res.json(data);
});

router.post("/businesses/:id/reviews", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(reviewsTable)
    .values({ businessId: id, ...parsed.data })
    .returning();
  await recomputeRating(id);
  const data = CreateReviewResponse.parse(created);
  res.status(201).json(data);
});

router.get(
  "/businesses/:id/dashboard",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const [biz] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, id));
    if (!biz) {
      res.status(404).json({ error: "Business not found" });
      return;
    }
    if (req.appUser!.role !== "admin" && biz.ownerId !== req.appUser!.id) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const intentRows = await db
      .select({
        type: intentsTable.type,
        count: sql<number>`count(*)::int`,
      })
      .from(intentsTable)
      .where(eq(intentsTable.businessId, id))
      .groupBy(intentsTable.type);
    const recentReviews = await db
      .select()
      .from(reviewsTable)
      .where(eq(reviewsTable.businessId, id))
      .orderBy(desc(reviewsTable.createdAt))
      .limit(5);
    const countOf = (type: string) =>
      intentRows
        .filter((r) => r.type === type)
        .reduce((s, r) => s + r.count, 0);
    const plannedVisits = countOf("interested");
    const checkIns = countOf("visiting");
    const purchases = countOf("ready_to_buy");
    const leads = countOf("contacted") + purchases;
    const promotions = await db
      .select()
      .from(promotionsTable)
      .where(eq(promotionsTable.businessId, id))
      .orderBy(desc(promotionsTable.createdAt));
    const data = GetBusinessDashboardResponse.parse({
      businessId: biz.id,
      name: biz.name,
      plan: biz.plan,
      profileViews: biz.profileViews,
      plannedVisits,
      checkIns,
      purchases,
      leads,
      reviewCount: biz.reviewCount,
      avgRating: biz.rating,
      intentBreakdown: intentRows,
      recentReviews,
      promotions,
    });
    res.json(data);
  },
);

export default router;
