import { Router, type IRouter } from "express";
import { eq, and, asc } from "drizzle-orm";
import { db, eventsTable } from "@workspace/db";
import {
  ListEventsQueryParams,
  ListEventsResponse,
  CreateEventBody,
  CreateEventResponse,
  GetEventResponse,
  UpdateEventBody,
  UpdateEventResponse,
} from "@workspace/api-zod";
import {
  requireUser,
  getOrCreateUser,
  type AuthedRequest,
} from "../lib/auth";

const router: IRouter = Router();

router.get("/events", async (req, res) => {
  const q = ListEventsQueryParams.parse(req.query);
  const conditions = [];
  if (q.category) conditions.push(eq(eventsTable.category, q.category));
  if (q.featured !== undefined)
    conditions.push(eq(eventsTable.featured, q.featured));
  // Public listing only shows approved events. Non-approved statuses (the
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
  conditions.push(eq(eventsTable.status, status));
  const rows = await db
    .select()
    .from(eventsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(eventsTable.startDate));
  const data = ListEventsResponse.parse(rows);
  res.json(data);
});

router.post("/events", requireUser, async (req: AuthedRequest, res) => {
  const parsed = CreateEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const status = req.appUser!.role === "admin" ? "approved" : "pending";
  const [created] = await db
    .insert(eventsTable)
    .values({ ...parsed.data, status })
    .returning();
  const data = CreateEventResponse.parse(created);
  res.status(201).json(data);
});

router.get("/events/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [evt] = await db
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.id, id));
  if (!evt) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  // Non-approved events are only visible to admins.
  if (evt.status !== "approved") {
    const user = await getOrCreateUser(req);
    if (!user || user.role !== "admin") {
      res.status(404).json({ error: "Event not found" });
      return;
    }
  }
  const data = GetEventResponse.parse(evt);
  res.json(data);
});

router.patch("/events/:id", requireUser, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (req.appUser!.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = UpdateEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(eventsTable)
    .set(parsed.data)
    .where(eq(eventsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  const data = UpdateEventResponse.parse(updated);
  res.json(data);
});

export default router;
