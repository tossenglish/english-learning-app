import { db, tossBooksTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";

import { isAdmin } from "../lib/auth";

// 단어 세트는 책과 같은 표(toss_books)에 "word-sets"라는 이름으로 따로 저장해요.
const router: IRouter = Router();
const SETS_KEY = "word-sets";
const MAX_SETS = 200;
const MAX_WORDS = 2000;

type Word = { en: string; ko: string };
// year, month가 있으면 "모의고사단어장 > 연도 > 월" 폴더에 들어가요.
type WordSet = {
  id: string;
  title: string;
  words: Word[];
  year?: number;
  month?: number;
};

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

function cleanSets(list: unknown): WordSet[] {
  const out: WordSet[] = [];
  const seenIds = new Set<string>();
  for (const item of Array.isArray(list) ? list : []) {
    const id = String(item?.id ?? "").trim().slice(0, 100);
    const title = String(item?.title ?? "").trim().slice(0, 100) || id;
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const words: Word[] = [];
    const seenWords = new Set<string>();
    for (const w of Array.isArray(item?.words) ? item.words : []) {
      const en = String(w?.en ?? "").trim().slice(0, 100);
      const ko = String(w?.ko ?? "").trim().slice(0, 200);
      if (!en || !ko) continue;
      const key = en.toLowerCase();
      if (seenWords.has(key)) continue;
      seenWords.add(key);
      words.push({ en, ko });
      if (words.length >= MAX_WORDS) break;
    }
    const year = Number(item?.year);
    const month = Number(item?.month);
    const inFolder =
      Number.isInteger(year) &&
      year >= 2000 &&
      year <= 2100 &&
      Number.isInteger(month) &&
      month >= 1 &&
      month <= 12;
    out.push({ id, title, words, ...(inFolder ? { year, month } : {}) });
    if (out.length >= MAX_SETS) break;
  }
  return out;
}

async function readSets(): Promise<WordSet[]> {
  await ensureTable();
  const rows = await db
    .select()
    .from(tossBooksTable)
    .where(eq(tossBooksTable.key, SETS_KEY))
    .limit(1);
  const data = (rows[0]?.data ?? {}) as { sets?: unknown };
  return cleanSets(data.sets);
}

// 누구나: 세트 목록 (JSON)
router.get("/word-sets", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    res.json({ sets: await readSets(), canEdit: await checkAdmin(req) });
  } catch (error) {
    req.log.error({ error }, "Failed to read word sets");
    res.status(500).json({ error: "Failed to read word sets" });
  }
});

// 누구나: 세트 목록 (<script>로 불러 쓰는 형태)
// 서버에 세트가 있으면 window.FC_SETS를 서버 것으로 바꿔요.
// 비어 있으면 flashcards/words.js의 세트를 그대로 써요.
router.get("/word-sets.js", async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.type("application/javascript");
  try {
    const json = JSON.stringify(await readSets()).replace(/</g, "\\u003c");
    res.send(
      `window.FC_SETS_SERVER = ${json};\n` +
        `if (window.FC_SETS_SERVER.length) window.FC_SETS = window.FC_SETS_SERVER;\n`,
    );
  } catch (error) {
    req.log.error({ error }, "Failed to read word sets");
    res.send("/* word sets unavailable */\n");
  }
});

// 관리자만: 세트 목록 통째로 저장
router.put("/word-sets", async (req, res) => {
  if (!(await checkAdmin(req))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  if (!Array.isArray(req.body?.sets)) {
    res.status(400).json({ error: "sets must be an array" });
    return;
  }
  const sets = cleanSets(req.body.sets);
  try {
    await ensureTable();
    const data = { sets };
    await db
      .insert(tossBooksTable)
      .values({ key: SETS_KEY, data })
      .onConflictDoUpdate({
        target: tossBooksTable.key,
        set: { data, updatedAt: new Date() },
      });
    res.json({ ok: true, count: sets.length });
  } catch (error) {
    req.log.error({ error }, "Failed to save word sets");
    res.status(500).json({ error: "Failed to save word sets" });
  }
});

export default router;