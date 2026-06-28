import { pgTable, serial, boolean, integer, text, timestamp } from "drizzle-orm/pg-core";

export const athleticsSyncLogTable = pgTable("athletics_sync_log", {
  id: serial("id").primaryKey(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  success: boolean("success").notNull(),
  upcomingInserted: integer("upcoming_inserted").notNull().default(0),
  upcomingUpdated: integer("upcoming_updated").notNull().default(0),
  completedInserted: integer("completed_inserted").notNull().default(0),
  completedUpdated: integer("completed_updated").notNull().default(0),
  newsInserted: integer("news_inserted").notNull().default(0),
  error: text("error"),
});

export type AthleticsSyncLog = typeof athleticsSyncLogTable.$inferSelect;
