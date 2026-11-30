import { NextResponse } from "next/server";
import { questions } from "@/data/questions";

type Body = {
  name?: string;
  answers?: Record<string, number>;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const name = (body.name ?? "").toString().trim().slice(0, 30);
  const answers = body.answers ?? {};
  if (!name) {
    return NextResponse.json({ error: "이름을 입력해 주세요." }, { status: 400 });
  }

  // 서버에서 채점 (정답이 브라우저에 노출되지 않음)
  const results = questions.map((q) => {
    const picked = Number.isInteger(answers[q.id]) ? answers[q.id] : -1;
    return {
      id: q.id,
      picked,
      correctIndex: q.answer,
      correct: picked === q.answer,
      explanation: q.explanation ?? "",
    };
  });
  const score = results.filter((r) => r.correct).length;
  const total = questions.length;

  // 구글 시트에 기록 (실패해도 아이에게는 채점 결과를 보여줍니다)
  let saved = false;
  const url = process.env.GOOGLE_SCRIPT_URL;
  if (url) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          secret: process.env.GOOGLE_SCRIPT_SECRET ?? "",
          name,
          score,
          total,
          picked: results.map((r) => r.picked + 1).join(","), // 1번~ 으로 저장
        }),
        redirect: "follow",
      });
      const data = await res.json().catch(() => ({}));
      saved = res.ok && data.ok === true;
    } catch {
      saved = false;
    }
  }

  return NextResponse.json({ score, total, results, saved });
}
