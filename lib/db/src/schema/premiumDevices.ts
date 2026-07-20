import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const premiumDevices = pgTable("premium_devices", {
  deviceId:        text("device_id").primaryKey(),
  stripeSessionId: text("stripe_session_id"),
  expiresAt:       timestamp("expires_at").notNull(),
  createdAt:       timestamp("created_at").defaultNow().notNull(),
});

export type PremiumDevice       = typeof premiumDevices.$inferSelect;
export type InsertPremiumDevice = typeof premiumDevices.$inferInsert;
