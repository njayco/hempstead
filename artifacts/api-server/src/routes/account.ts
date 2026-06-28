import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { GetMeResponse, UpdateMyRoleBody, UpdateMyRoleResponse } from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/me", requireUser, async (req: AuthedRequest, res) => {
  const data = GetMeResponse.parse(req.appUser);
  res.json(data);
});

router.patch("/me/role", requireUser, async (req: AuthedRequest, res) => {
  const parsed = UpdateMyRoleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({ role: parsed.data.role })
    .where(eq(usersTable.id, req.appUser!.id))
    .returning();
  const data = UpdateMyRoleResponse.parse(updated);
  res.json(data);
});

export default router;
