import { pgTable, serial, boolean, integer, text, timestamp } from "drizzle-orm/pg-core";

export const villageSyncLogTable = pgTable("village_sync_log", {
  id: serial("id").primaryKey(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  success: boolean("success").notNull(),
  inserted: integer("inserted").notNull().default(0),
  skipped: integer("skipped").notNull().default(0),
  skippedBadData: integer("skipped_bad_data").notNull().default(0),
  error: text("error"),
});

export type VillageSyncLog = typeof villageSyncLogTable.$inferSelect;
