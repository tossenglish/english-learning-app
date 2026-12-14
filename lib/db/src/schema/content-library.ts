import { type AnyPgColumn, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

// TOSS BOOKS("books")와 단어 연습장("words")의 4단계 폴더와 자료
export const contentFoldersTable = pgTable("content_folders", {
  id: serial("id").primaryKey(),
  section: text("section").notNull(),
  parentId: integer("parent_id").references((): AnyPgColumn => contentFoldersTable.id, { onDelete: "restrict" }),
  depth: integer("depth").notNull(), // 1 최상위, 2 상위, 3 하위, 4 최하위
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
});

// 책 한 권, 단어 세트 하나가 각각 한 줄
export const contentItemsTable = pgTable(
  "content_items",
  {
    section: text("section").notNull(),
    id: text("id").notNull(),
    folderId: integer("folder_id").notNull().references(() => contentFoldersTable.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    position: integer("position").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.section, table.id] }),
    index("content_items_folder_idx").on(table.folderId),
  ],
);

// 예전 자료를 한 번만 옮기기 위한 표시
export const contentMigrationsTable = pgTable("content_migrations", {
  section: text("section").primaryKey(),
  migratedAt: timestamp("migrated_at", { withTimezone: true }).notNull().defaultNow(),
});
