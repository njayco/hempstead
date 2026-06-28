import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import {
  db,
  rewardsTable,
  rewardActivitiesTable,
  usersTable,
} from "@workspace/db";
import {
  ListRewardsResponse,
  GetRewardsDashboardResponse,
  RedeemRewardResponse,
} from "@workspace/api-zod";
import { requireUser, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

async function buildDashboard(userId: number) {
  const [[user], activities, rewards] = await Promise.all([
    db.select().from(usersTable).where(eq(usersTable.id, userId)),
    db
      .select()
      .from(rewardActivitiesTable)
      .where(eq(rewardActivitiesTable.userId, userId))
      .orderBy(desc(rewardActivitiesTable.createdAt))
      .limit(20),
    db.select().from(rewardsTable).orderBy(rewardsTable.pointsCost),
  ]);
  return {
    points: user?.points ?? 0,
    activities: activities.map((a) => ({
      id: a.id,
      action: a.action,
      points: a.points,
      createdAt: a.createdAt,
    })),
    rewards,
  };
}

router.get("/rewards", async (_req, res) => {
  const rows = await db
    .select()
    .from(rewardsTable)
    .orderBy(rewardsTable.pointsCost);
  const data = ListRewardsResponse.parse(rows);
  res.json(data);
});

router.get(
  "/rewards/dashboard",
  requireUser,
  async (req: AuthedRequest, res) => {
    const dashboard = await buildDashboard(req.appUser!.id);
    const data = GetRewardsDashboardResponse.parse(dashboard);
    res.json(data);
  },
);

router.post(
  "/rewards/:id/redeem",
  requireUser,
  async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const [reward] = await db
      .select()
      .from(rewardsTable)
      .where(eq(rewardsTable.id, id));
    if (!reward) {
      res.status(404).json({ error: "Reward not found" });
      return;
    }
    if (req.appUser!.points < reward.pointsCost) {
      res.status(400).json({ error: "Not enough points" });
      return;
    }
    const newPoints = req.appUser!.points - reward.pointsCost;
    await db
      .update(usersTable)
      .set({ points: newPoints })
      .where(eq(usersTable.id, req.appUser!.id));
    await db.insert(rewardActivitiesTable).values({
      userId: req.appUser!.id,
      action: `Redeemed: ${reward.title}`,
      points: -reward.pointsCost,
    });
    const dashboard = await buildDashboard(req.appUser!.id);
    const data = RedeemRewardResponse.parse(dashboard);
    res.json(data);
  },
);

export default router;
