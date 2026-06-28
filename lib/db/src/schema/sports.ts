import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const sportsTable = pgTable("sports", {
  id: serial("id").primaryKey(),
  sport: text("sport").notNull(),
  league: text("league"),
  homeTeam: text("home_team").notNull(),
  awayTeam: text("away_team").notNull(),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  location: text("location"),
  date: timestamp("date", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("scheduled"),
});

export const insertSportSchema = createInsertSchema(sportsTable).omit({
  id: true,
});
export type InsertSport = z.infer<typeof insertSportSchema>;
export type SportEvent = typeof sportsTable.$inferSelect;
