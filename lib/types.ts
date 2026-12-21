import { createEmptyCard, fsrs, type Card as FsrsCard } from "ts-fsrs";

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export interface StudyOverview {
  currentLevel: CefrLevel;
  targetLevel: CefrLevel;
  streakDays: number;
  minutesGoal: number;
  minutesCompleted: number;
  dueReviews: number;
}

/**
 * Shared FSRS scheduler instance configured with sensible defaults for
 * adult language vocabulary & sentence retention.
 */
export const italianFsrs = fsrs({
  request_retention: 0.9,
  enable_fuzz: true,
});

export function createInitialVocabularyCard(now: Date = new Date()): FsrsCard {
  return createEmptyCard(now);
}
