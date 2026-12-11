import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";

export const tossBooksTable = pgTable("toss_books", {
  key: text("key").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});