import { contentFoldersTable as folders, contentItemsTable as items, db } from "@workspace/db";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";

import { isAdmin } from "../lib/auth";
import { ensureSection, ITEM_MIN_DEPTH, MAX_DEPTH, type Section } from "../lib/content-library";

const router: IRouter = Router();
const MAX_WORDS = 2000;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function checkAdmin(req: Request): Promise<boolean> {
  try {
    return await isAdmin(req);
  } catch {
    return false;
  }
}

// 공통 처리: 섹션 확인, 관리자 확인, 첫 실행 준비, 오류 응답
function handle(
  adminOnly: boolean,
  fn: (req: Request, res: Response, section: Section) => Promise<unknown>,
) {
  return async (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    try {
      const section = req.params.section;
      if (section !== "books" && section !== "words") throw new HttpError(404, "없는 메뉴예요.");
      if (adminOnly && !(await checkAdmin(req))) throw new HttpError(403, "관리자 계정으로 로그인해야 해요.");
      await ensureSection(section);
      res.json(await fn(req, res, section));
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      req.log.error({ error }, "Content library request failed");
      res.status(500).json({ error: "처리하지 못했어요. 잠시 후 다시 시도해 주세요." });
    }
  };
}

function cleanName(value: unknown): string {
  const name = String(value ?? "").trim();
  if (!name || name.length > 60) throw new HttpError(400, "폴더 이름은 1~60자로 입력해 주세요.");
  return name;
}

async function findFolder(section: Section, value: unknown) {
  const id = Number(value);
  const [folder] = Number.isSafeInteger(id) && id > 0
    ? await db.select().from(folders).where(and(eq(folders.id, id), eq(folders.section, section)))
    : [];
  if (!folder) throw new HttpError(404, "폴더를 찾을 수 없어요. 새로고침해 주세요.");
  return folder;
}

async function findLeaf(section: Section, value: unknown) {
  const folder = await findFolder(section, value);
  if (folder.depth < ITEM_MIN_DEPTH) throw new HttpError(400, "자료는 3단계나 4단계 폴더에만 넣을 수 있어요.");
  return folder;
}

const siblingsOf = (section: Section, parentId: number | null) =>
  and(eq(folders.section, section), parentId === null ? isNull(folders.parentId) : eq(folders.parentId, parentId));

async function assertNameFree(section: Section, parentId: number | null, name: string, selfId?: number) {
  const siblings = await db.select().from(folders).where(siblingsOf(section, parentId));
  if (siblings.some((f) => f.name === name && f.id !== selfId)) {
    throw new HttpError(409, "같은 위치에 같은 이름의 폴더가 있어요.");
  }
  return siblings;
}

const nextPosition = (rows: { position: number }[]) => rows.reduce((max, r) => Math.max(max, r.position + 1), 0);

// 목록: 폴더 전체와 자료의 요약만 보내요. 본문은 열 때 따로 받아요.
router.get("/library/:section", handle(false, async (req, _res, section) => {
  const [folderRows, itemRows] = await Promise.all([
    db.select().from(folders).where(eq(folders.section, section)).orderBy(asc(folders.position), asc(folders.id)),
    db
      .select({
        id: items.id,
        folderId: items.folderId,
        title: items.title,
        author: sql<string | null>`${items.data}->>'author'`,
        level: sql<string | null>`${items.data}->>'level'`,
        wordCount: sql<number>`CASE WHEN jsonb_typeof(${items.data}->'words') = 'array' THEN jsonb_array_length(${items.data}->'words') ELSE 0 END`,
      })
      .from(items)
      .where(eq(items.section, section))
      .orderBy(asc(items.position), asc(items.id)),
  ]);
  return { folders: folderRows, items: itemRows, canEdit: await checkAdmin(req) };
}));

router.get("/library/:section/items/:id", handle(false, async (req, _res, section) => {
  const [item] = await db.select().from(items).where(and(eq(items.section, section), eq(items.id, String(req.params.id))));
  if (!item) throw new HttpError(404, "자료를 찾을 수 없어요.");
  return { id: item.id, folderId: item.folderId, title: item.title, data: item.data };
}));

router.post("/library/:section/folders", handle(true, async (req, _res, section) => {
  const name = cleanName(req.body?.name);
  const parent = req.body?.parentId == null ? null : await findFolder(section, req.body.parentId);
  if (parent && parent.depth >= MAX_DEPTH) throw new HttpError(400, "폴더는 4단계까지만 만들 수 있어요.");
  const siblings = await assertNameFree(section, parent?.id ?? null, name);
  const [created] = await db
    .insert(folders)
    .values({ section, name, parentId: parent?.id ?? null, depth: (parent?.depth ?? 0) + 1, position: nextPosition(siblings) })
    .returning();
  return created;
}));

// 이름 변경(name), 순서 변경(direction), 다른 폴더로 이동(parentId)
router.patch("/library/:section/folders/:folderId", handle(true, async (req, _res, section) => {
  const folder = await findFolder(section, req.params.folderId);
  const { name, direction, parentId } = req.body ?? {};
  if (name !== undefined) {
    const clean = cleanName(name);
    await assertNameFree(section, folder.parentId, clean, folder.id);
    await db.update(folders).set({ name: clean }).where(eq(folders.id, folder.id));
  } else if (direction === "up" || direction === "down") {
    await db.transaction(async (tx) => {
      const siblings = await tx.select().from(folders).where(siblingsOf(section, folder.parentId)).orderBy(asc(folders.position), asc(folders.id));
      const from = siblings.findIndex((f) => f.id === folder.id);
      const to = from + (direction === "up" ? -1 : 1);
      if (to < 0 || to >= siblings.length) return;
      [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
      for (const [position, f] of siblings.entries()) {
        await tx.update(folders).set({ position }).where(eq(folders.id, f.id));
      }
    });
  } else if (parentId !== undefined) {
    const parent = await findFolder(section, parentId);
    // 같은 단계끼리만 이동하므로 폴더 단계가 깨지지 않아요.
    if (parent.depth !== folder.depth - 1) throw new HttpError(400, "한 단계 위의 폴더로만 옮길 수 있어요.");
    if (parent.id === folder.parentId) return { ok: true };
    const siblings = await assertNameFree(section, parent.id, folder.name);
    await db.update(folders).set({ parentId: parent.id, position: nextPosition(siblings) }).where(eq(folders.id, folder.id));
  } else {
    throw new HttpError(400, "바꿀 내용이 없어요.");
  }
  return { ok: true };
}));

router.delete("/library/:section/folders/:folderId", handle(true, async (req, _res, section) => {
  const folder = await findFolder(section, req.params.folderId);
  const [child] = await db.select({ id: folders.id }).from(folders).where(eq(folders.parentId, folder.id)).limit(1);
  const [item] = await db.select({ id: items.id }).from(items).where(eq(items.folderId, folder.id)).limit(1);
  if (child || item) throw new HttpError(409, "안에 있는 폴더나 자료를 먼저 옮기거나 삭제해 주세요.");
  await db.delete(folders).where(eq(folders.id, folder.id));
  return { ok: true };
}));

function cleanData(section: Section, data: unknown): Record<string, unknown> {
  const source = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  if (section === "books") {
    const text = String(source.text ?? "").trim();
    if (!text) throw new HttpError(400, "책 본문이 비어 있어요.");
    return {
      author: String(source.author ?? "").trim().slice(0, 200),
      level: String(source.level ?? "").trim().slice(0, 100),
      text,
      custom: true,
    };
  }
  const words: { en: string; ko: string }[] = [];
  const seen = new Set<string>();
  for (const w of Array.isArray(source.words) ? source.words : []) {
    const en = String(w?.en ?? "").trim().slice(0, 100);
    const ko = String(w?.ko ?? "").trim().slice(0, 200);
    if (!en || !ko || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    words.push({ en, ko });
  }
  // 넘치는 단어를 몰래 버리지 않고 알려줘요.
  if (words.length > MAX_WORDS) throw new HttpError(400, `한 단어장에는 ${MAX_WORDS}개까지 저장할 수 있어요.`);
  return { words };
}

// 자료 하나만 저장 (새로 만들기 + 수정)
router.put("/library/:section/items/:id", handle(true, async (req, _res, section) => {
  const id = String(req.params.id).trim();
  if (!id || id.length > 200) throw new HttpError(400, "잘못된 ID예요.");
  const folder = await findLeaf(section, req.body?.folderId);
  const title = String(req.body?.title ?? "").trim().slice(0, 200) || "제목 없음";
  const data = cleanData(section, req.body?.data);
  // 새 책은 맨 앞에, 새 단어장은 맨 뒤에
  const edge = section === "books"
    ? sql<number>`coalesce(min(${items.position}), 1) - 1`
    : sql<number>`coalesce(max(${items.position}), -1) + 1`;
  const [{ position }] = await db.select({ position: edge.mapWith(Number) }).from(items).where(eq(items.section, section));
  await db
    .insert(items)
    .values({ section, id, folderId: folder.id, title, data, position })
    .onConflictDoUpdate({
      target: [items.section, items.id],
      set: { folderId: folder.id, title, data, updatedAt: new Date() },
    });
  return { ok: true, wordCount: Array.isArray(data.words) ? data.words.length : 0 };
}));

router.delete("/library/:section/items/:id", handle(true, async (req, _res, section) => {
  await db.delete(items).where(and(eq(items.section, section), eq(items.id, String(req.params.id))));
  return { ok: true };
}));

// 여러 자료를 한 번에 이동
router.post("/library/:section/move", handle(true, async (req, _res, section) => {
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  if (!ids.length) throw new HttpError(400, "옮길 자료를 선택해 주세요.");
  const folder = await findLeaf(section, req.body?.folderId);
  await db.update(items).set({ folderId: folder.id }).where(and(eq(items.section, section), inArray(items.id, ids)));
  return { ok: true };
}));

export default router;
