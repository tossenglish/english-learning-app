import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { getUserId } from "../lib/auth";

const router: IRouter = Router();

let initialized = false;
async function ensureVocabularyTable() {
  if (initialized) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS user_vocabulary (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      word TEXT NOT NULL,
      meaning TEXT NOT NULL,
      example_sentence TEXT DEFAULT '',
      source TEXT DEFAULT 'learn',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_id, word)
    )
  `);
  initialized = true;
}

// 내 단어장 목록 조회
router.get("/vocabulary", async (req: Request, res: Response): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await ensureVocabularyTable();
  const result = await db.execute(sql`
    SELECT id, word, meaning, example_sentence AS "exampleSentence", source, created_at AS "createdAt"
    FROM user_vocabulary
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `);

  res.json(result.rows ?? result);
});

// 내 단어장에 단어 저장
router.post("/vocabulary", async (req: Request, res: Response): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const body = req.body as {
    word?: unknown;
    meaning?: unknown;
    exampleSentence?: unknown;
    source?: unknown;
  };
  const word = typeof body.word === "string" ? body.word.trim() : "";
  const meaning = typeof body.meaning === "string" ? body.meaning.trim() : "";
  const exampleSentence = typeof body.exampleSentence === "string" ? body.exampleSentence.trim() : "";
  const source = typeof body.source === "string" ? body.source.trim() : "learn";

  if (!word || !meaning) {
    res.status(400).json({ error: "단어와 뜻이 필요합니다." });
    return;
  }

  await ensureVocabularyTable();
  const result = await db.execute(sql`
    INSERT INTO user_vocabulary (user_id, word, meaning, example_sentence, source)
    VALUES (${userId}, ${word}, ${meaning}, ${exampleSentence}, ${source})
    ON CONFLICT (user_id, word)
    DO UPDATE SET
      meaning = EXCLUDED.meaning,
      example_sentence = CASE
        WHEN EXCLUDED.example_sentence <> '' THEN EXCLUDED.example_sentence
        ELSE user_vocabulary.example_sentence
      END,
      source = EXCLUDED.source,
      created_at = NOW()
    RETURNING id, word, meaning, example_sentence AS "exampleSentence", source, created_at AS "createdAt"
  `);

  const rows = (result.rows ?? result) as unknown[];
  res.status(201).json(rows[0]);
});

// 내 단어장에서 단어 삭제
router.delete("/vocabulary/:id", async (req: Request, res: Response): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid word ID" });
    return;
  }

  await ensureVocabularyTable();
  await db.execute(sql`
    DELETE FROM user_vocabulary
    WHERE id = ${id} AND user_id = ${userId}
  `);

  res.sendStatus(204);
});

export default router;