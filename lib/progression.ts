import type { AppSettings } from "@/lib/settings";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const LEVEL_PASS_COMPLETION_THRESHOLD = 0.85;
export const MIN_LESSONS_FOR_AUTO_PASS = 4;

export interface LevelLessonCounts {
  total: number;
  completed: number;
}

export type LevelCountsMap = Partial<Record<CefrLevel, LevelLessonCounts>>;

export function getPreviousCefrLevel(level: CefrLevel): CefrLevel | null {
  const index = CEFR_LEVELS.indexOf(level);
  return index > 0 ? CEFR_LEVELS[index - 1]! : null;
}

export function getNextCefrLevel(level: CefrLevel): CefrLevel | null {
  const index = CEFR_LEVELS.indexOf(level);
  return index >= 0 && index < CEFR_LEVELS.length - 1
    ? CEFR_LEVELS[index + 1]!
    : null;
}

export function getLevelCompletion(
  level: CefrLevel,
  countsByLevel: LevelCountsMap
): { completed: number; total: number; ratio: number; percent: number } {
  const entry = countsByLevel[level];
  const completed = entry?.completed ?? 0;
  const total = entry?.total ?? 0;
  const ratio = total > 0 ? completed / total : 0;
  const percent = total > 0 ? Math.round(ratio * 100) : 0;
  return { completed, total, ratio, percent };
}

/**
 * A level counts as passed if:
 * - It is explicitly in `settings.passedLevels` (e.g., via Level Mastery Exam), OR
 * - The user has completed at least 85% of available lessons in that level
 *   when that level has at least 4 generated lessons in Supabase.
 */
export function isLevelPassed(
  level: CefrLevel,
  settings: Pick<AppSettings, "passedLevels">,
  countsByLevel: LevelCountsMap
): boolean {
  if (settings.passedLevels.includes(level)) {
    return true;
  }
  const { total, ratio } = getLevelCompletion(level, countsByLevel);
  return total >= MIN_LESSONS_FOR_AUTO_PASS && ratio >= LEVEL_PASS_COMPLETION_THRESHOLD;
}

/**
 * A1 is always unlocked.
 * A2 unlocks when A1 is passed; B1 when A2 is passed; B2 when B1 is passed; C1 when B2 is passed.
 */
export function isLevelUnlocked(
  level: CefrLevel,
  settings: Pick<AppSettings, "passedLevels">,
  countsByLevel: LevelCountsMap
): boolean {
  if (level === "A1") return true;
  const prev = getPreviousCefrLevel(level);
  if (!prev) return true;
  return isLevelPassed(prev, settings, countsByLevel);
}

export function getUnlockedLevels(
  settings: Pick<AppSettings, "passedLevels">,
  countsByLevel: LevelCountsMap
): CefrLevel[] {
  return CEFR_LEVELS.filter((level) =>
    isLevelUnlocked(level, settings, countsByLevel)
  );
}
