// Export your models here. Add one export per file
// export * from "./posts";
//
// Each model/table should ideally be split into different files.
// Each model/table should define a Drizzle table, insert schema, and types:
//
//   import { pgTable, text, serial } from "drizzle-orm/pg-core";
//   import { createInsertSchema } from "drizzle-zod";
//   import { z } from "zod/v4";
//
//   export const postsTable = pgTable("posts", {
//     id: serial("id").primaryKey(),
//     title: text("title").notNull(),
//   });
//
//   export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true });
//   export type InsertPost = z.infer<typeof insertPostSchema>;
//   export type Post = typeof postsTable.$inferSelect;

export * from "./assignments";
export * from "./assignment-progress";
export * from "./assignment-folders";
export * from "./library-materials";
export * from "./learning-content";
export * from "./member-courses";
export * from "./member-classes";
export * from "./home-video-settings";
export * from "./reading-passages";
export * from "./classroom-content";
export * from "./member-contacts";
export * from "./attendance-records";
export * from "./assignment-notifications";
export * from "./shared-words";
export * from "./toss-books";

export * from "./content-library";
export * from "./learning-evaluations";