import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, reviewsTable, businessesTable } from "@workspace/db";
import { RespondToReviewBody, RespondToReviewResponse } from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.post(
  "/reviews/:id/response",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const parsed = RespondToReviewBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [review] = await db
      .select()
      .from(reviewsTable)
      .where(eq(reviewsTable.id, id));
    if (!review) {
      res.status(404).json({ error: "Review not found" });
      return;
    }
    const [biz] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, review.businessId));
    if (
      req.appUser!.role !== "admin" &&
      biz?.ownerId !== req.appUser!.id
    ) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const [updated] = await db
      .update(reviewsTable)
      .set({ ownerResponse: parsed.data.response })
      .where(eq(reviewsTable.id, id))
      .returning();
    const data = RespondToReviewResponse.parse(updated);
    res.json(data);
  },
);

export default router;
