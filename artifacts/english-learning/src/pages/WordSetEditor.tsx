import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-fetch";

interface WordItem {
  en: string;
  ko: string;
}

interface WordSet {
  id: string;
  title: string;
  words: WordItem[];
  year?: number;
  month?: number;
}

const THIS_YEAR = new Date().getFullYear();
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

// 폴더에 없는 세트는 뒤로, 나머지는 최신 연도·월이 앞으로
const folderOrder = (s: WordSet) => (s.year && s.month ? s.year * 100 + s.month : 0);
const folderName = (s: WordSet) =>
  s.year && s.month ? `모의고사단어장 > ${s.year}년 > ${s.month}월` : "폴더 없음";

export default function WordSetEditor() {
  const [sets, setSets] = useState<WordSet[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [canEdit, setCanEdit] = useState<boolean>(false);
  const [status, setStatus] = useState("");

  // 1. 서버에서 전체 단어 세트 목록 및 관리자 권한 확인
  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/word-sets", {
          credentials: "include",
        });
        const data = await res.json();
        setCanEdit(Boolean(data.canEdit));

        const loadedSets: WordSet[] = data.sets || [];
        setSets(loadedSets);
        if (loadedSets.length > 0) {
          selectSet(loadedSets[0]);
        }
      } catch {
        setStatus("오류: 단어장 목록을 불러오지 못했습니다.");
      }
    })();
  }, []);

  // 2. 단어 세트 선택 시 "영어|한글뜻" 줄바꿈 텍스트로 변환
  const selectSet = (set: WordSet) => {
    setSelectedId(set.id);
    setTitle(set.title);
    setRawText((set.words || []).map((w) => `${w.en}|${w.ko}`).join("\n"));
    setStatus("");
  };

  // 입력창 내용을 WordItem 배열로 파싱
  const parseWords = (text: string): WordItem[] => {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.includes("|"))
      .map((line) => {
        const [en, ...rest] = line.split("|");
        return { en: en.trim(), ko: rest.join("|").trim() };
      })
      .filter((w) => w.en && w.ko);
  };

  // 선택한 단어장의 변경 내용을 바로 목록에 반영 (다른 단어장을 골라도 유지돼요)
  const updateSelected = (patch: Partial<WordSet>) => {
    setSets((prev) => prev.map((s) => (s.id === selectedId ? { ...s, ...patch } : s)));
  };

  const selected = sets.find((s) => s.id === selectedId);
  const folders = [...new Set([...sets].sort((a, b) => folderOrder(b) - folderOrder(a)).map(folderName))];
  const years = [...new Set([...Array.from({ length: 6 }, (_, i) => THIS_YEAR + 1 - i), ...(selected?.year ? [selected.year] : [])])].sort((a, b) => b - a);

  // 3. 새 단어장 추가
  const handleAddSet = () => {
    const newId = `set-${Date.now()}`;
    const newSet: WordSet = {
      id: newId,
      title: "새 단어장",
      words: [{ en: "apple", ko: "사과" }],
      // 지금 보고 있는 폴더에 만들어요.
      year: selected ? selected.year : THIS_YEAR,
      month: selected ? selected.month : new Date().getMonth() + 1,
    };
    const nextSets = [...sets, newSet];
    setSets(nextSets);
    selectSet(newSet);
    setStatus("새 단어장이 추가되었습니다. 편집 후 [전체 저장하기]를 눌러주세요.");
  };

  // 4. 현재 선택한 단어장 삭제
  const handleDeleteSet = () => {
    if (!selectedId) return;
    if (!window.confirm(`"${title}" 단어장을 정말 삭제할까요?`)) return;

    const nextSets = sets.filter((s) => s.id !== selectedId);
    setSets(nextSets);
    if (nextSets.length > 0) {
      selectSet(nextSets[0]);
    } else {
      setSelectedId("");
      setTitle("");
      setRawText("");
    }
    setStatus("목록에서 제거되었습니다. [전체 저장하기]를 눌러야 서버에 최종 반영됩니다.");
  };

  // 5. 전체 세트 목록을 서버(PUT /api/word-sets)에 통째로 저장
  const handleSaveAll = async () => {
    setStatus("저장 중...");
    const updatedSets = sets.map((s) => ({ ...s, title: s.title.trim() || s.id }));

    try {
      const res = await apiFetch("/api/word-sets", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ sets: updatedSets }),
      });

      if (res.status === 403) {
        setStatus("권한 오류: 관리자(Admin) 계정으로 로그인해야 저장할 수 있습니다.");
        return;
      }
      if (!res.ok) throw new Error("Save failed");

      const result = await res.json();
      setSets(updatedSets);
      setStatus(`저장 완료! (총 ${result.count}개 단어장이 DB에 반영되었습니다.)`);
    } catch {
      setStatus("오류: 저장에 실패했습니다.");
    }
  };

  return (
    <div style={{ maxWidth: "760px", margin: "40px auto", padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>단어장 관리 및 직접 편집</h2>
        <button
          onClick={handleAddSet}
          style={{
            padding: "8px 14px",
            backgroundColor: "#10b981",
            color: "white",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold",
          }}
        >
          + 새 단어장 추가
        </button>
      </div>

      {!canEdit && (
        <p style={{ color: "#dc2626", fontWeight: "bold", marginTop: "8px" }}>
          ※ 현재 관리자 권한이 확인되지 않았습니다. 저장 시 403 오류가 발생할 수 있습니다.
        </p>
      )}

      {/* 단어장 선택 */}
      <div style={{ marginTop: "16px", marginBottom: "16px" }}>
        <label style={{ display: "block", fontWeight: "bold", marginBottom: "6px" }}>
          편집할 단어장 선택
        </label>
        <div style={{ display: "flex", gap: "8px" }}>
          <select
            value={selectedId}
            onChange={(e) => {
              const found = sets.find((s) => s.id === e.target.value);
              if (found) selectSet(found);
            }}
            style={{ flex: 1, padding: "8px", fontSize: "16px" }}
          >
            {sets.length === 0 && <option value="">등록된 단어장이 없습니다</option>}
            {folders.map((folder) => (
              <optgroup key={folder} label={folder}>
                {sets
                  .filter((s) => folderName(s) === folder)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.words.length}단어)
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {selectedId && (
            <button
              onClick={handleDeleteSet}
              style={{
                padding: "8px 14px",
                backgroundColor: "#ef4444",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
              }}
            >
              삭제
            </button>
          )}
        </div>
      </div>

      {/* 단어장 제목 */}
      {selectedId && (
        <>
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontWeight: "bold", marginBottom: "6px" }}>
              폴더 (모의고사단어장 &gt; 연도 &gt; 월)
            </label>
            <div style={{ display: "flex", gap: "8px" }}>
              <select
                aria-label="연도"
                value={selected?.year ?? ""}
                onChange={(e) => {
                  const year = Number(e.target.value);
                  updateSelected(
                    year
                      ? { year, month: selected?.month ?? new Date().getMonth() + 1 }
                      : { year: undefined, month: undefined }
                  );
                }}
                style={{ flex: 1, padding: "8px", fontSize: "16px" }}
              >
                <option value="">폴더 없음</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
              <select
                aria-label="월"
                value={selected?.month ?? ""}
                disabled={!selected?.year}
                onChange={(e) => updateSelected({ month: Number(e.target.value) })}
                style={{ flex: 1, padding: "8px", fontSize: "16px" }}
              >
                {!selected?.year && <option value="">-</option>}
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}월
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontWeight: "bold", marginBottom: "6px" }}>
              단어장 제목
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                updateSelected({ title: e.target.value });
              }}
              style={{ width: "100%", padding: "8px", fontSize: "16px" }}
            />
          </div>

          {/* 단어 목록 일괄 편집 */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontWeight: "bold", marginBottom: "6px" }}>
              단어 목록 (한 줄에 하나씩 &quot;영어|뜻&quot; 형식)
            </label>
            <textarea
              rows={15}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                updateSelected({ words: parseWords(e.target.value) });
              }}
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
        </>
      )}

      <button
        onClick={handleSaveAll}
        style={{
          padding: "12px 24px",
          fontSize: "16px",
          fontWeight: "bold",
          backgroundColor: "#2563eb",
          color: "white",
          border: "none",
          borderRadius: "6px",
          cursor: "pointer",
        }}
      >
        전체 저장하기 (DB 반영)
      </button>

      {status && (
        <p style={{ marginTop: "14px", fontWeight: "bold", color: "#16a34a" }}>
          {status}
        </p>
      )}
    </div>
  );
}