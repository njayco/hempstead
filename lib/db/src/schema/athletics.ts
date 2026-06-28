import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { newsTable } from "./news";

export const athleticsResultsTable = pgTable("athletics_results", {
  id: serial("id").primaryKey(),
  sport: text("sport").notNull(),
  opponent: text("opponent").notNull(),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  isHome: boolean("is_home").notNull().default(true),
  result: text("result"),
  gameDate: timestamp("game_date", { withTimezone: true }).notNull(),
  sourceId: text("source_id").notNull().unique(),
  newsPostId: integer("news_post_id").references(() => newsTable.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertAthleticsResultSchema = createInsertSchema(athleticsResultsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAthleticsResult = z.infer<typeof insertAthleticsResultSchema>;
export type AthleticsResult = typeof athleticsResultsTable.$inferSelect;
