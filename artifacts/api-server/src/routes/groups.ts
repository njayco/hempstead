import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, groupsTable } from "@workspace/db";
import {
  ListGroupsQueryParams,
  ListGroupsResponse,
  CreateGroupBody,
  CreateGroupResponse,
  GetGroupResponse,
  JoinGroupResponse,
} from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/groups", async (req, res) => {
  const q = ListGroupsQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(groupsTable)
    .where(q.category ? eq(groupsTable.category, q.category) : undefined)
    .orderBy(groupsTable.name);
  const data = ListGroupsResponse.parse(rows);
  res.json(data);
});

router.post("/groups", requireUser, async (req: AuthedRequest, res) => {
  const parsed = CreateGroupBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(groupsTable)
    .values({ ...parsed.data, memberCount: 1 })
    .returning();
  const data = CreateGroupResponse.parse(created);
  res.status(201).json(data);
});

router.get("/groups/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [group] = await db
    .select()
    .from(groupsTable)
    .where(eq(groupsTable.id, id));
  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }
  const data = GetGroupResponse.parse(group);
  res.json(data);
});

router.post("/groups/:id/join", requireUser, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const [updated] = await db
    .update(groupsTable)
    .set({ memberCount: sql`${groupsTable.memberCount} + 1` })
    .where(eq(groupsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Group not found" });
    return;
  }
  const data = JoinGroupResponse.parse(updated);
  res.json(data);
});

export default router;
