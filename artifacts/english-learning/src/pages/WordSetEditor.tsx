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
const SET_MIN_DEPTH = 3; // 단어장은 3단계 이하 폴더에만 담을 수 있어요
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
const rowStyle = (active: boolean, indent: number) => ({
  display: "block",
  width: "100%",
  textAlign: "left" as const,
  padding: "7px 8px",
  paddingLeft: `${8 + indent * 14}px`,
  background: active ? "#dbeafe" : "transparent",
  color: "inherit",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: active ? "bold" : "normal",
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
  const [expanded, setExpanded] = useState<number[]>([]); // 펼쳐진 폴더
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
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

  const confirmLeave = () => !dirty || window.confirm("저장하지 않은 변경 내용이 있어요. 버릴까요?");
  const childrenOf = (parentId: number | null) => folders.filter((f) => f.parentId === parentId);

  // 폴더 경로를 "A > B > C" 형태로
  const pathText = (folderId: number | null) => {
    const names: string[] = [];
    for (let f = folders.find((x) => x.id === folderId); f; f = folders.find((x) => x.id === f!.parentId)) {
      names.unshift(f.name);
    }
    return names.join(" > ");
  };

  const clickFolder = (folder: Folder) => {
    const isOpen = expanded.includes(folder.id);
    if (selectedFolderId === folder.id) {
      // 이미 고른 폴더를 다시 누르면 접기/펼치기만
      setExpanded(isOpen ? expanded.filter((id) => id !== folder.id) : [...expanded, folder.id]);
      return;
    }
    if (!confirmLeave()) return;
    setSelectedFolderId(folder.id);
    if (!isOpen) setExpanded([...expanded, folder.id]);
    setDraft(null);
    setDirty(false);
    setStatus("");
  };

  const openSet = async (id: string) => {
    if (draft?.id === id || !confirmLeave()) return;
    try {
      const item = await request<{ id: string; title: string; folderId: number; data: { words?: WordItem[] } }>(
        `${BASE}/items/${encodeURIComponent(id)}`,
      );
      setSelectedFolderId(item.folderId);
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

  const addSet = (folderId: number) => {
    if (!confirmLeave()) return;
    setSelectedFolderId(folderId);
    setDraft({ id: `set-${Date.now()}`, title: "새 단어장", folderId, rawText: "" });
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

  const renderFolder = (folder: Folder) => {
    const kids = childrenOf(folder.id);
    const holdsSets = folder.depth >= SET_MIN_DEPTH;
    const folderSets = holdsSets ? sets.filter((s) => s.folderId === folder.id) : [];
    const open = expanded.includes(folder.id);
    const arrow = kids.length || holdsSets ? (open ? "▾" : "▸") : "•";

    return (
      <li key={folder.id}>
        <button
          onClick={() => clickFolder(folder)}
          style={rowStyle(selectedFolderId === folder.id && !draft, folder.depth - 1)}
        >
          {arrow} 📁 {folder.name}
          {holdsSets && <span style={{ color: "#6b7280", fontWeight: "normal" }}> ({folderSets.length})</span>}
        </button>
        {open && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {kids.map(renderFolder)}
            {folderSets.map((s) => (
              <li key={s.id}>
                <button onClick={() => openSet(s.id)} style={rowStyle(draft?.id === s.id, folder.depth)}>
                  📄 {s.title} <span style={{ color: "#6b7280", fontWeight: "normal" }}>({s.wordCount})</span>
                </button>
              </li>
            ))}
            {holdsSets && canEdit && (
              <li>
                <button onClick={() => addSet(folder.id)} style={{ ...rowStyle(false, folder.depth), color: "#059669" }}>
                  + 새 단어장
                </button>
              </li>
            )}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div style={{ maxWidth: "980px", margin: "40px auto", padding: "20px" }}>
      <h2>단어장 관리 및 직접 편집</h2>
      <p style={{ marginTop: "6px", fontSize: "14px" }}>
        폴더 만들기·이름 변경·이동은 <b>단어 연습장</b> 메뉴에서 할 수 있어요.
      </p>

      {!canEdit && (
        <p style={{ color: "#dc2626", fontWeight: "bold", marginTop: "8px" }}>
          ※ 현재 관리자 권한이 확인되지 않아 저장할 수 없습니다.
        </p>
      )}

      <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", marginTop: "16px", alignItems: "flex-start" }}>
        {/* 왼쪽: 폴더 트리 + 단어장 목록 */}
        <nav
          aria-label="폴더와 단어장"
          style={{
            flex: "1 1 260px",
            maxHeight: "70vh",
            overflowY: "auto",
            border: "1px solid #d1d5db",
            borderRadius: "8px",
            padding: "8px",
          }}
        >
          {folders.length === 0 ? (
            <p style={{ padding: "8px", color: "#6b7280" }}>폴더가 없어요.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{childrenOf(null).map(renderFolder)}</ul>
          )}
        </nav>

        {/* 오른쪽: 편집 영역 */}
        <section style={{ flex: "2 1 400px", minWidth: 0 }}>
          {!draft ? (
            <p style={{ color: "#6b7280", padding: "12px 0" }}>
              {selectedFolderId
                ? `${pathText(selectedFolderId)} — 단어장을 고르거나 "+ 새 단어장"을 눌러주세요.`
                : "왼쪽에서 폴더를 열어 단어장을 선택하세요."}
            </p>
          ) : (
            <>
              <p style={{ fontSize: "14px", color: "#4b5563", marginBottom: "12px" }}>
                📁 {pathText(draft.folderId)}
              </p>

              <div style={{ marginBottom: "16px" }}>
                <label style={labelStyle}>단어장 제목</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => edit({ title: e.target.value })}
                  style={fieldStyle}
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={labelStyle}>단어 목록 (한 줄에 하나씩 &quot;영어|뜻&quot; 형식)</label>
                <textarea
                  rows={15}
                  value={draft.rawText}
                  onChange={(e) => edit({ rawText: e.target.value })}
                  placeholder={"apple|사과\nbanana|바나나"}
                  style={{
                    width: "100%",
                    padding: "12px",
                    fontSize: "15px",
                    lineHeight: "1.6",
                    fontFamily: "monospace",
                  }}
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
        </section>
      </div>
    </div>
  );
}