import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessesTable = pgTable("businesses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull().default(""),
  address: text("address").notNull(),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  hours: text("hours"),
  imageUrl: text("image_url"),
  logoUrl: text("logo_url"),
  services: text("services").array().notNull().default([]),
  priceRange: text("price_range"),
  plan: text("plan").notNull().default("free"),
  claimed: boolean("claimed").notNull().default(false),
  verified: boolean("verified").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  rating: real("rating").notNull().default(0),
  reviewCount: integer("review_count").notNull().default(0),
  profileViews: integer("profile_views").notNull().default(0),
  ownerId: integer("owner_id"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  chamberSourceId: text("chamber_source_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertBusinessSchema = createInsertSchema(businessesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertBusiness = z.infer<typeof insertBusinessSchema>;
export type Business = typeof businessesTable.$inferSelect;
