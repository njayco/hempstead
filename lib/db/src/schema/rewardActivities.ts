import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const rewardActivitiesTable = pgTable("reward_activities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  action: text("action").notNull(),
  points: integer("points").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertRewardActivitySchema = createInsertSchema(
  rewardActivitiesTable,
).omit({ id: true, createdAt: true });
export type InsertRewardActivity = z.infer<typeof insertRewardActivitySchema>;
export type RewardActivity = typeof rewardActivitiesTable.$inferSelect;
