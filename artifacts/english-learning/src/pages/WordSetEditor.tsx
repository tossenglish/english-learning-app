import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-fetch";

interface WordItem {
  en: string;
  ko: string;
}

interface Folder {
  id: number;
  parentId: number | null;
  depth: number;
  name: string;
}

interface SetSummary {
  id: string;
  title: string;
  folderId: number;
  wordCount: number;
}

interface Draft {
  id: string;
  title: string;
  folderId: number | null;
  rawText: string;
}

const BASE = "/api/library/words";
const LEVELS = ["최상위 폴더", "상위 폴더", "하위 폴더", "최하위 폴더 (선택)"];
const fieldStyle = { width: "100%", padding: "8px", fontSize: "16px" } as const;
const labelStyle = { display: "block", fontWeight: "bold", marginBottom: "6px" } as const;
const buttonStyle = (color: string) => ({
  padding: "10px 16px",
  backgroundColor: color,
  color: "white",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  fontWeight: "bold",
});

// "영어|한글뜻" 줄바꿈 텍스트를 단어 목록으로
const parseWords = (text: string): WordItem[] =>
  text
    .split("\n")
    .map((line) => {
      const [en, ...rest] = line.split("|");
      return { en: en.trim(), ko: rest.join("|").trim() };
    })
    .filter((w) => w.en && w.ko);

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await apiFetch(path, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `서버 오류 (${res.status})`);
  return data as T;
}

export default function WordSetEditor() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [sets, setSets] = useState<SetSummary[]>([]);
  const [path, setPath] = useState<number[]>([]); // 고른 폴더 (1~4단계)
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [canEdit, setCanEdit] = useState(true);
  const [status, setStatus] = useState("");

  const load = async () => {
    const data = await request<{ folders: Folder[]; items: SetSummary[]; canEdit: boolean }>(BASE);
    setFolders(data.folders);
    setSets(data.items);
    setCanEdit(data.canEdit);
  };

  useEffect(() => {
    load().catch((e) => setStatus(`오류: ${e.message}`));
  }, []);

  const pathOf = (folderId: number | null) => {
    const out: number[] = [];
    for (let f = folders.find((x) => x.id === folderId); f; f = folders.find((x) => x.id === f!.parentId)) {
      out.unshift(f.id);
    }
    return out;
  };

  const leafId = path.length >= 3 ? path[path.length - 1] : null;
  const setsHere = sets.filter((s) => s.folderId === leafId);
  const confirmLeave = () => !dirty || window.confirm("저장하지 않은 변경 내용이 있어요. 버릴까요?");

  const choosePath = (level: number, value: string) => {
    const next = value ? [...path.slice(0, level), Number(value)] : path.slice(0, level);
    setPath(next);
    setStatus("");
  };

  const openSet = async (id: string) => {
    if (!confirmLeave()) return;
    if (!id) {
      setDraft(null);
      setDirty(false);
      return;
    }
    try {
      const item = await request<{ id: string; title: string; folderId: number; data: { words?: WordItem[] } }>(
        `${BASE}/items/${encodeURIComponent(id)}`,
      );
      setDraft({
        id: item.id,
        title: item.title,
        folderId: item.folderId,
        rawText: (item.data.words || []).map((w) => `${w.en}|${w.ko}`).join("\n"),
      });
      setDirty(false);
      setStatus("");
    } catch (e) {
      setStatus(`오류: ${(e as Error).message}`);
    }
  };

  const addSet = () => {
    if (!leafId || !confirmLeave()) return;
    setDraft({ id: `set-${Date.now()}`, title: "새 단어장", folderId: leafId, rawText: "" });
    setDirty(true);
    setStatus("편집한 뒤 [저장하기]를 눌러주세요.");
  };

  const edit = (patch: Partial<Draft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  };

  const save = async () => {
    if (!draft) return;
    setStatus("저장 중...");
    try {
      const result = await request<{ wordCount: number }>(`${BASE}/items/${encodeURIComponent(draft.id)}`, "PUT", {
        folderId: draft.folderId,
        title: draft.title,
        data: { words: parseWords(draft.rawText) },
      });
      setDirty(false);
      await load();
      setPath(pathOf(draft.folderId));
      setStatus(`저장 완료! (단어 ${result.wordCount}개)`);
    } catch (e) {
      setStatus(`오류: ${(e as Error).message}`);
    }
  };

  const remove = async () => {
    if (!draft || !window.confirm(`"${draft.title}" 단어장을 정말 삭제할까요?`)) return;
    try {
      await request(`${BASE}/items/${encodeURIComponent(draft.id)}`, "DELETE");
      setDraft(null);
      setDirty(false);
      await load();
      setStatus("삭제했어요.");
    } catch (e) {
      setStatus(`오류: ${(e as Error).message}`);
    }
  };

  const leaves = folders
    .filter((f) => f.depth >= 3)
    .map((f) => ({
      id: f.id,
      name: pathOf(f.id).map((id) => folders.find((x) => x.id === id)!.name).join(" > "),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));

  return (
    <div style={{ maxWidth: "760px", margin: "40px auto", padding: "20px" }}>
      <h2>단어장 관리 및 직접 편집</h2>
      <p style={{ marginTop: "6px", fontSize: "14px" }}>
        폴더 만들기·이름 변경·이동은 <b>단어 연습장</b> 메뉴에서 할 수 있어요.
      </p>

      {!canEdit && (
        <p style={{ color: "#dc2626", fontWeight: "bold", marginTop: "8px" }}>
          ※ 현재 관리자 권한이 확인되지 않아 저장할 수 없습니다.
        </p>
      )}

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", margin: "16px 0" }}>
        {LEVELS.map((label, level) => (
          <label key={label} style={{ flex: "1 1 180px" }}>
            <span style={labelStyle}>{label}</span>
            <select
              value={path[level] ?? ""}
              disabled={level > path.length}
              onChange={(e) => choosePath(level, e.target.value)}
              style={fieldStyle}
            >
              <option value="">선택</option>
              {level <= path.length &&
                folders
                  .filter((f) => f.parentId === (level === 0 ? null : path[level - 1]))
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
            </select>
          </label>
        ))}
      </div>

      {leafId && (
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <select
            aria-label="편집할 단어장"
            value={setsHere.some((s) => s.id === draft?.id) ? draft!.id : ""}
            onChange={(e) => openSet(e.target.value)}
            style={{ ...fieldStyle, flex: 1 }}
          >
            <option value="">이 폴더의 단어장 {setsHere.length}개 중에서 선택</option>
            {setsHere.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.wordCount}단어)
              </option>
            ))}
          </select>
          <button onClick={addSet} style={buttonStyle("#10b981")}>
            + 새 단어장
          </button>
        </div>
      )}

      {draft && (
        <>
          <div style={{ marginBottom: "16px" }}>
            <label style={labelStyle}>저장할 폴더</label>
            <select
              value={draft.folderId ?? ""}
              onChange={(e) => edit({ folderId: Number(e.target.value) })}
              style={fieldStyle}
            >
              {leaves.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label style={labelStyle}>단어장 제목</label>
            <input type="text" value={draft.title} onChange={(e) => edit({ title: e.target.value })} style={fieldStyle} />
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label style={labelStyle}>단어 목록 (한 줄에 하나씩 &quot;영어|뜻&quot; 형식)</label>
            <textarea
              rows={15}
              value={draft.rawText}
              onChange={(e) => edit({ rawText: e.target.value })}
              placeholder={"apple|사과\nbanana|바나나"}
              style={{ width: "100%", padding: "12px", fontSize: "15px", lineHeight: "1.6", fontFamily: "monospace" }}
            />
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button onClick={save} style={buttonStyle("#2563eb")}>
              저장하기
            </button>
            <button onClick={remove} style={buttonStyle("#ef4444")}>
              삭제
            </button>
          </div>
        </>
      )}

      {status && <p style={{ marginTop: "14px", fontWeight: "bold", color: "#16a34a" }}>{status}</p>}
    </div>
  );
}
