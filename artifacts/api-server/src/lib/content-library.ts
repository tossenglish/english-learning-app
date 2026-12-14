import { contentFoldersTable, contentItemsTable, contentMigrationsTable, db, tossBooksTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

export type Section = "books" | "words";
export const MAX_DEPTH = 4; // 폴더는 4단계까지
export const ITEM_MIN_DEPTH = 3; // 자료는 3, 4단계 폴더에 저장

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : []);

async function createTables(tx: Tx) {
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS content_folders (
      id serial PRIMARY KEY,
      section text NOT NULL,
      parent_id integer CONSTRAINT content_folders_parent_id_content_folders_id_fk
        REFERENCES content_folders(id) ON DELETE RESTRICT,
      depth integer NOT NULL,
      name text NOT NULL,
      position integer NOT NULL DEFAULT 0
    )`);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS content_items (
      section text NOT NULL,
      id text NOT NULL,
      folder_id integer NOT NULL CONSTRAINT content_items_folder_id_content_folders_id_fk
        REFERENCES content_folders(id) ON DELETE RESTRICT,
      title text NOT NULL,
      data jsonb NOT NULL,
      position integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT content_items_section_id_pk PRIMARY KEY (section, id)
    )`);
  await tx.execute(sql`CREATE INDEX IF NOT EXISTS content_items_folder_idx ON content_items (folder_id)`);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS content_migrations (
      section text PRIMARY KEY,
      migrated_at timestamptz NOT NULL DEFAULT now()
    )`);
  // 예전 자료가 있는 표 (새 DB에서도 오류가 나지 않게)
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS toss_books (
      key text PRIMARY KEY,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
}

// 예전 자료(toss_books 표)를 폴더 구조로 "복사"해요. 원본은 지우거나 바꾸지 않아요.
async function migrate(tx: Tx, section: Section) {
  const done = await tx.select().from(contentMigrationsTable).where(eq(contentMigrationsTable.section, section));
  if (done.length) return;

  const key = section === "books" ? "library" : "word-sets";
  const [row] = await tx.select().from(tossBooksTable).where(eq(tossBooksTable.key, key));
  const legacy = (isObject(row?.data) ? row.data : {}) as Json;

  const folderIds = new Map<string, number>();
  const childCounts = new Map<number, number>();
  async function folderFor(names: [string, string, string]) {
    let parentId: number | null = null;
    for (let i = 0; i < names.length; i++) {
      const path = JSON.stringify(names.slice(0, i + 1));
      let id: number | undefined = folderIds.get(path);
      if (id === undefined) {
        const position: number = childCounts.get(parentId ?? 0) ?? 0;
        childCounts.set(parentId ?? 0, position + 1);
        const [created]: { id: number }[] = await tx
          .insert(contentFoldersTable)
          .values({ section, parentId, depth: i + 1, name: names[i], position })
          .returning({ id: contentFoldersTable.id });
        id = created.id as number;
        folderIds.set(path, id);
      }
      parentId = id;
    }
    return parentId as number;
  }
  const unsorted: [string, string, string] = ["미분류", "미분류", "미분류"];
  const used = new Set<string>();
  async function add(rawId: unknown, title: unknown, folder: [string, string, string], data: Json, position: number) {
    let id = String(rawId ?? "").trim() || `legacy-${position}`;
    while (used.has(id)) id = `${id}-${position}`; // ID가 겹쳐도 잃어버리지 않게
    used.add(id);
    await tx.insert(contentItemsTable).values({
      section,
      id,
      folderId: await folderFor(folder),
      title: String(title ?? "").trim() || "제목 없음",
      data,
      position,
    });
  }

  if (section === "books") {
    const shelves = list(legacy.shelves);
    const map = isObject(legacy.bookShelfMap) ? legacy.bookShelfMap : {};
    const names = new Map(shelves.map((s) => [String(s.id), String(s.name ?? "").trim() || "이름 없는 책장"]));
    // 빈 책장도 폴더로 남겨요.
    for (const name of names.values()) await folderFor(["기존 자료", "책장", name]);
    for (const [position, book] of list(legacy.books).entries()) {
      const { shelfId, ...data } = book;
      const shelf = names.get(String(map[String(book.id)] || shelfId || ""));
      await add(book.id, book.title, shelf ? ["기존 자료", "책장", shelf] : unsorted, data, position);
    }
  } else {
    const sets = list(legacy.sets);
    // 최신 연도·월이 앞에 오도록 폴더를 먼저 만들어요.
    const dated = sets
      .filter((s) => s.year && s.month)
      .sort((a, b) => Number(b.year) * 100 + Number(b.month) - (Number(a.year) * 100 + Number(a.month)));
    const mock = (s: Json): [string, string, string] => ["모의고사단어장", `${s.year}년`, `${s.month}월`];
    for (const s of dated) await folderFor(mock(s));
    for (const [position, set] of sets.entries()) {
      await add(set.id, set.title || set.id, set.year && set.month ? mock(set) : unsorted, { words: list(set.words) }, position);
    }
  }
  await tx.insert(contentMigrationsTable).values({ section });
}

const ready = new Map<Section, Promise<void>>();

export function ensureSection(section: Section): Promise<void> {
  let promise = ready.get(section);
  if (!promise) {
    promise = db
      .transaction(async (tx) => {
        // 여러 요청이 동시에 와도 한 번만 옮기도록 잠금
        await tx.execute(sql`SELECT pg_advisory_xact_lock(727001)`);
        await createTables(tx);
        await migrate(tx, section);
      })
      .catch((error) => {
        ready.delete(section);
        throw error;
      });
    ready.set(section, promise);
  }
  return promise;
}
