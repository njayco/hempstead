import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const newsTable = pgTable("news", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  category: text("category").notNull(),
  author: text("author").notNull(),
  imageUrl: text("image_url"),
  featured: boolean("featured").notNull().default(false),
  status: text("status").notNull().default("approved"),
  publishedAt: timestamp("published_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  sourceId: text("source_id").unique(),
  sourceUrl: text("source_url"),
});

export const insertNewsSchema = createInsertSchema(newsTable).omit({
  id: true,
  publishedAt: true,
});
export type InsertNews = z.infer<typeof insertNewsSchema>;
export type NewsPost = typeof newsTable.$inferSelect;
