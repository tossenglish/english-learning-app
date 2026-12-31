import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const learningEvaluationsTable = pgTable("learning_evaluations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  level: text("level").notNull().default("Intermediate"),

  // 5개 영역 점수 (총 100점)
  vocabScore: integer("vocab_score").notNull().default(0),      // 최대 30
  quizScore: integer("quiz_score").notNull().default(0),        // 최대 25
  dictationScore: integer("dictation_score").notNull().default(0), // 최대 15
  writingScore: integer("writing_score").notNull().default(0),  // 최대 15
  speakingScore: integer("speaking_score").notNull().default(0), // 최대 15

  // 세부 기록 (리포트 문구 표시용)
  dictationCompleted: integer("dictation_completed").notNull().default(0),
  dictationWrongAttempts: integer("dictation_wrong_attempts").notNull().default(0),
  writingCompleted: integer("writing_completed").notNull().default(0),
  speakingCompleted: integer("speaking_completed").notNull().default(0),

  totalScore: integer("total_score").notNull().default(0),
  participatedCount: integer("participated_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertLearningEvaluationSchema = createInsertSchema(
  learningEvaluationsTable,
).omit({
  id: true,
  updatedAt: true,
});

export type InsertLearningEvaluation = z.infer<
  typeof insertLearningEvaluationSchema
>;
export type LearningEvaluation = typeof learningEvaluationsTable.$inferSelect;