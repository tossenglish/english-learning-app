"use client";

import { useEffect, useState } from "react";

type PublicQuestion = { id: string; text: string; choices: string[] };
type Result = {
  id: string;
  picked: number;
  correctIndex: number;
  correct: boolean;
  explanation: string;
};
type Graded = { score: number; total: number; results: Result[]; saved: boolean };

export default function QuizPage() {
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [name, setName] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [graded, setGraded] = useState<Graded | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/quiz")
      .then((r) => r.json())
      .then((d) => setQuestions(d.questions))
      .catch(() => setError("문제를 불러오지 못했어요."));
  }, []);

  const allAnswered =
    questions.length > 0 && questions.every((q) => answers[q.id] !== undefined);

  async function submit() {
    setError("");
    if (!name.trim()) return setError("이름을 입력해 주세요.");
    if (!allAnswered) return setError("모든 문제에 답을 골라 주세요.");
    setLoading(true);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "채점에 실패했어요.");
      setGraded(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "오류가 발생했어요.");
    } finally {
      setLoading(false);
    }
  }

  function retry() {
    setAnswers({});
    setGraded(null);
  }

  const resultOf = (id: string) => graded?.results.find((r) => r.id === id);

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 20, fontSize: 18 }}>
      <h1>📝 문제 풀기</h1>

      {graded && (
        <div style={{ padding: 16, borderRadius: 12, background: "#eef6ff", marginBottom: 20 }}>
          <h2 style={{ margin: 0 }}>
            {name}님 점수: {graded.score} / {graded.total}
          </h2>
          {!graded.saved && (
            <p style={{ color: "#a15c00", marginBottom: 0 }}>
              ※ 점수 저장이 안 되었을 수 있어요. 선생님께 알려 주세요.
            </p>
          )}
          <button onClick={retry} style={{ marginTop: 12, padding: "8px 16px" }}>
            다시 풀기
          </button>
        </div>
      )}

      <label>
        이름{" "}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!!graded}
          maxLength={30}
          style={{ padding: 8, fontSize: 18 }}
        />
      </label>

      {questions.map((q, qi) => {
        const r = resultOf(q.id);
        return (
          <section key={q.id} style={{ margin: "28px 0" }}>
            <h3>
              {qi + 1}. {q.text}
            </h3>
            {q.choices.map((c, ci) => {
              const selected = answers[q.id] === ci;
              let bg = selected ? "#e8f0fe" : "#fff";
              if (r && ci === r.correctIndex) bg = "#d9f7e3";
              else if (r && ci === r.picked && !r.correct) bg = "#fde1e1";
              return (
                <label
                  key={ci}
                  style={{
                    display: "block",
                    padding: "10px 12px",
                    margin: "6px 0",
                    border: "1px solid #ccc",
                    borderRadius: 8,
                    background: bg,
                    cursor: graded ? "default" : "pointer",
                  }}
                >
                  <input
                    type="radio"
                    name={q.id}
                    checked={selected}
                    disabled={!!graded}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: ci }))}
                  />{" "}
                  {ci + 1}) {c}
                </label>
              );
            })}
            {r && (
              <p>
                {r.correct ? "⭕ 정답!" : "❌ 틀렸어요."} {r.explanation}
              </p>
            )}
          </section>
        );
      })}

      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {!graded && (
        <button
          onClick={submit}
          disabled={loading}
          style={{ padding: "12px 24px", fontSize: 18 }}
        >
          {loading ? "채점 중..." : "제출하고 채점하기"}
        </button>
      )}
    </main>
  );
}
