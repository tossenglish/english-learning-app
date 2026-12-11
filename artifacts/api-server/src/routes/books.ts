import { db, tossBooksTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";

import { isAdmin } from "../lib/auth";

const router: IRouter = Router();
const LIBRARY_KEY = "library";

// 표가 없으면 자동으로 만들기 (처음 한 번만)
let tableReady: Promise<unknown> | null = null;
function ensureTable() {
  if (!tableReady) {
    tableReady = db
      .execute(sql`
        CREATE TABLE IF NOT EXISTS toss_books (
          key text PRIMARY KEY,
          data jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `)
      .catch((error) => {
        tableReady = null;
        throw error;
      });
  }
  return tableReady;
}

async function checkAdmin(req: Parameters<typeof isAdmin>[0]): Promise<boolean> {
  try {
    return await isAdmin(req);
  } catch {
    return false;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// 누구나: 책 목록 + 책장 목록 + 책-책장 연결 정보 받기
router.get("/books", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    await ensureTable();
    const rows = await db
      .select()
      .from(tossBooksTable)
      .where(eq(tossBooksTable.key, LIBRARY_KEY))
      .limit(1);
    const data = (rows[0]?.data ?? {}) as {
      books?: unknown;
      shelves?: unknown;
      bookShelfMap?: unknown;
    };
    res.json({
      books: Array.isArray(data.books) ? data.books : [],
      shelves: Array.isArray(data.shelves) ? data.shelves : [],
      bookShelfMap: isPlainObject(data.bookShelfMap) ? data.bookShelfMap : {},
      canEdit: await checkAdmin(req),
    });
  } catch (error) {
    req.log.error({ error }, "Failed to read books");
    res.status(500).json({ error: "Failed to read books" });
  }
});

// 관리자만: 전체 서재(책 + 책장 + 연결 정보)를 통째로 저장
router.put("/books", async (req, res) => {
  if (!(await checkAdmin(req))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  const books = Array.isArray(req.body?.books) ? req.body.books : null;
  const shelves = Array.isArray(req.body?.shelves) ? req.body.shelves : [];
  const bookShelfMap = isPlainObject(req.body?.bookShelfMap) ? req.body.bookShelfMap : {};
  if (!books) {
    res.status(400).json({ error: "books must be an array" });
    return;
  }
  try {
    await ensureTable();
    const data = { books, shelves, bookShelfMap };
    await db
      .insert(tossBooksTable)
      .values({ key: LIBRARY_KEY, data })
      .onConflictDoUpdate({
        target: tossBooksTable.key,
        set: { data, updatedAt: new Date() },
      });
    res.json({ ok: true, count: books.length });
  } catch (error) {
    req.log.error({ error }, "Failed to save books");
    res.status(500).json({ error: "Failed to save books" });
  }
});

export default router;