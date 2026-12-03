import { integer, jsonb, pgTable, timestamp } from "drizzle-orm/pg-core";

export type ClassroomPreset = {
  title: string;
  text: string;
  gloss: string;
};

export const classroomContentTable = pgTable("classroom_content", {
  id: integer("id").primaryKey(),
  presets: jsonb("presets").$type<ClassroomPreset[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
