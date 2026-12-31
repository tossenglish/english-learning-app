import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, learningEvaluationsTable } from "@workspace/db";

const router: IRouter = Router();

// 1. 학생의 누적(최근) 학습 평가 리포트 조회
router.get("/learning-evaluations", async (req, res) => {
  try {
    // 인증 미들웨어에 따라 userId를 가져옴 (없으면 쿼리 파라미터 userId 사용)
    const userId =
      (req as any).user?.id ||
      (req as any).auth?.userId ||
      (req.query.userId as string);

    if (!userId) {
      return res.status(401).json({ error: "사용자 인증 정보가 없습니다." });
    }

    const [latest] = await db
      .select()
      .from(learningEvaluationsTable)
      .where(eq(learningEvaluationsTable.userId, String(userId)))
      .orderBy(desc(learningEvaluationsTable.updatedAt))
      .limit(1);

    // 기록이 아직 없을 때 기본값 반환
    if (!latest) {
      return res.json({
        userId: String(userId),
        level: "Intermediate",
        vocabScore: 0,
        quizScore: 0,
        dictationScore: 0,
        writingScore: 0,
        speakingScore: 0,
        dictationCompleted: 0,
        dictationWrongAttempts: 0,
        writingCompleted: 0,
        speakingCompleted: 0,
        totalScore: 0,
        participatedCount: 0,
        updatedAt: new Date().toISOString(),
      });
    }

    return res.json(latest);
  } catch (err) {
    console.error("GET /learning-evaluations error:", err);
    return res.status(500).json({ error: "학습 평가 조회 실패" });
  }
});

// 2. 학습 평가 점수 저장
router.post("/learning-evaluations", async (req, res) => {
  try {
    const userId =
      (req as any).user?.id ||
      (req as any).auth?.userId ||
      req.body.userId;

    if (!userId) {
      return res.status(401).json({ error: "사용자 인증 정보가 없습니다." });
    }

    const {
      level = "Intermediate",
      vocabScore = 0,
      quizScore = 0,
      dictationScore = 0,
      writingScore = 0,
      speakingScore = 0,
      dictationCompleted = 0,
      dictationWrongAttempts = 0,
      writingCompleted = 0,
      speakingCompleted = 0,
    } = req.body;

    const totalScore =
      Number(vocabScore) +
      Number(quizScore) +
      Number(dictationScore) +
      Number(writingScore) +
      Number(speakingScore);

    const participatedCount = [
      vocabScore,
      quizScore,
      dictationScore,
      writingScore,
      speakingScore,
    ].filter((s) => Number(s) > 0).length;

    const [saved] = await db
      .insert(learningEvaluationsTable)
      .values({
        userId: String(userId),
        level,
        vocabScore: Number(vocabScore),
        quizScore: Number(quizScore),
        dictationScore: Number(dictationScore),
        writingScore: Number(writingScore),
        speakingScore: Number(speakingScore),
        dictationCompleted: Number(dictationCompleted),
        dictationWrongAttempts: Number(dictationWrongAttempts),
        writingCompleted: Number(writingCompleted),
        speakingCompleted: Number(speakingCompleted),
        totalScore,
        participatedCount,
      })
      .returning();

    return res.status(201).json(saved);
  } catch (err) {
    console.error("POST /learning-evaluations error:", err);
    return res.status(500).json({ error: "학습 평가 저장 실패" });
  }
});

export default router;