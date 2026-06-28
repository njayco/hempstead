import { Router, type IRouter } from "express";
import { eq, and, ilike, desc } from "drizzle-orm";
import { db, jobsTable } from "@workspace/db";
import {
  ListJobsQueryParams,
  ListJobsResponse,
  CreateJobBody,
  CreateJobResponse,
  GetJobResponse,
} from "@workspace/api-zod";
import { requireRole, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/jobs", async (req, res) => {
  const q = ListJobsQueryParams.parse(req.query);
  const conditions = [];
  if (q.type) conditions.push(eq(jobsTable.type, q.type));
  if (q.search) conditions.push(ilike(jobsTable.title, `%${q.search}%`));
  const rows = await db
    .select()
    .from(jobsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(jobsTable.featured), desc(jobsTable.postedAt));
  const data = ListJobsResponse.parse(rows);
  res.json(data);
});

router.post(
  "/jobs",
  requireRole("admin", "business_owner"),
  async (req: AuthedRequest, res) => {
    const parsed = CreateJobBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [created] = await db.insert(jobsTable).values(parsed.data).returning();
    const data = CreateJobResponse.parse(created);
    res.status(201).json(data);
  },
);

router.get("/jobs/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }
  const data = GetJobResponse.parse(job);
  res.json(data);
});

export default router;
