import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const intentsTable = pgTable("intents", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertIntentSchema = createInsertSchema(intentsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertIntent = z.infer<typeof insertIntentSchema>;
export type Intent = typeof intentsTable.$inferSelect;
