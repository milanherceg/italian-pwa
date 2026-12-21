import {
  getUnlockedLevels,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import {
  readLocalSettings,
  writeLocalSettings,
  type AppSettings,
} from "@/lib/settings";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export interface CefrProgressData {
  passedLevels?: readonly CefrLevel[];
  countsByLevel?: LevelCountsMap;
  /** Optional stored preference; only respected if that level is actually unlocked. */
  preferredLevel?: CefrLevel | null;
}

/**
 * Single canonical source of truth for the user's active CEFR level.
 *
 * Rules:
 * - Starts at "A1".
 * - Only advances to "A2" once "A1" is completed (>= 85% with >= 4 lessons)
 *   or the "A1" mastery exam is passed (and likewise for "B1" / "B2" / "C1").
 * - Never derived from raw XP or target_level.
 * - Any stale/locked preferredLevel (e.g. a leftover "A2" in localStorage) is
 *   clamped down to the highest unlocked progression level.
 */
export function getActiveCefrLevel(progressData?: CefrProgressData | null): CefrLevel {
  const passedLevels = progressData?.passedLevels ?? [];
  const countsByLevel = progressData?.countsByLevel ?? {};
  const settingsLike: Pick<AppSettings, "passedLevels"> = {
    passedLevels: [...passedLevels],
  };

  const unlocked = getUnlockedLevels(settingsLike, countsByLevel);
  const highestUnlocked: CefrLevel =
    unlocked.length > 0 ? unlocked[unlocked.length - 1]! : "A1";

  const preferred = progressData?.preferredLevel;
  if (
    preferred &&
    CEFR_LEVELS.includes(preferred) &&
    isLevelUnlocked(preferred, settingsLike, countsByLevel)
  ) {
    return preferred;
  }

  return highestUnlocked;
}

/**
 * Clears/migrates any stale locked CEFR level (such as a legacy default "A2")
 * stored in localStorage if the user has not unlocked it via actual progression.
 */
export function migrateStaleLocalCefrLevel(
  countsByLevel: LevelCountsMap,
  userId?: string | null
): CefrLevel {
  const local = readLocalSettings(userId);
  const derived = getActiveCefrLevel({
    passedLevels: local.passedLevels,
    countsByLevel,
    preferredLevel: local.activeCefrLevel,
  });

  if (local.activeCefrLevel !== derived) {
    writeLocalSettings({ ...local, activeCefrLevel: derived }, userId);
  }
  return derived;
}
