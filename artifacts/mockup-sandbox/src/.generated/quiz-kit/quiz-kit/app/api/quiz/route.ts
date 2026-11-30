import { NextResponse } from "next/server";
import { questions } from "@/data/questions";

// 정답(answer)과 해설(explanation)은 제외하고 문제만 내려줍니다.
export async function GET() {
  const publicQuestions = questions.map(({ id, text, choices }) => ({
    id,
    text,
    choices,
  }));
  return NextResponse.json({ questions: publicQuestions });
}
