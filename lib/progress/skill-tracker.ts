import type { AnalyticsRows } from "@/lib/analytics";
import type { CefrLevel } from "@/lib/types";

export type SkillCategory =
  | "lessons"
  | "reader"
  | "srs"
  | "verbs"
  | "speaking";

export interface SkillEntryRecord {
  minutes: number;
  sessions: number;
}

export type SkillActivityLog = Record<SkillCategory, SkillEntryRecord>;

const SKILL_STORAGE_KEY = "italiano-skill-activity-v1";
const EXAM_SCORES_STORAGE_KEY = "italiano-exam-scores-v1";

const EMPTY_LOG: SkillActivityLog = {
  lessons: { minutes: 0, sessions: 0 },
  reader: { minutes: 0, sessions: 0 },
  srs: { minutes: 0, sessions: 0 },
  verbs: { minutes: 0, sessions: 0 },
  speaking: { minutes: 0, sessions: 0 },
};

export function readSkillActivityLog(): SkillActivityLog {
  if (typeof window === "undefined") return { ...EMPTY_LOG };
  try {
    const raw = window.localStorage.getItem(SKILL_STORAGE_KEY);
    if (!raw) return { ...EMPTY_LOG };
    const parsed = JSON.parse(raw) as Partial<SkillActivityLog>;
    return {
      lessons: parsed.lessons ?? { minutes: 0, sessions: 0 },
      reader: parsed.reader ?? { minutes: 0, sessions: 0 },
      srs: parsed.srs ?? { minutes: 0, sessions: 0 },
      verbs: parsed.verbs ?? { minutes: 0, sessions: 0 },
      speaking: parsed.speaking ?? { minutes: 0, sessions: 0 },
    };
  } catch {
    return { ...EMPTY_LOG };
  }
}

/**
 * Records study minutes and session count for a specific skill category
 * locally so `/progress` can show an accurate 5-skill breakdown without
 * altering existing Supabase table schemas.
 */
export function recordSkillActivity(
  skill: SkillCategory,
  minutes: number,
  sessions = 1
): void {
  if (typeof window === "undefined") return;
  try {
    const log = readSkillActivityLog();
    const prev = log[skill] ?? { minutes: 0, sessions: 0 };
    log[skill] = {
      minutes: prev.minutes + Math.max(1, Math.round(minutes)),
      sessions: prev.sessions + Math.max(0, sessions),
    };
    window.localStorage.setItem(SKILL_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // Ignore storage errors
  }
}

export interface SkillBreakdownItem {
  key: SkillCategory;
  label: string;
  minutes: number;
  sessions: number;
  percent: number;
  colorClass: string;
  dotClass: string;
  isEstimatedFromDb: boolean;
}

export interface SkillBreakdownSummary {
  items: SkillBreakdownItem[];
  totalMinutes: number;
  hasAnyActivity: boolean;
  hasHistoricalEstimate: boolean;
}

/**
 * Merges real DB activity counts (completed lessons, stories/words read, SRS reviews)
 * with per-skill session logs. Never fabricates percentages for unrecorded skills.
 */
export function computeSkillBreakdown(
  rows: AnalyticsRows,
  localLog: SkillActivityLog
): SkillBreakdownSummary {
  const completedLessons = rows.lessonProgress.filter(
    (l) => l.status === "completed"
  ).length;
  const completedStories = rows.storyProgress.filter(
    (s) => s.status === "completed"
  ).length;
  const totalWordsRead = rows.dailyActivity.reduce(
    (sum, r) => sum + r.words_read,
    0
  );
  const totalReviews = rows.dailyActivity.reduce(
    (sum, r) => sum + r.reviews_completed,
    0
  );

  // Conservative DB-derived baselines when local skill log hasn't captured historical sessions
  const dbLessonsMin = completedLessons * 8;
  const dbReaderMin =
    totalWordsRead > 0
      ? Math.max(completedStories * 5, Math.round(totalWordsRead / 95))
      : completedStories * 5;
  const dbSrsMin =
    totalReviews > 0 ? Math.max(1, Math.round(totalReviews * 0.4)) : 0;

  const lessonsMin = Math.max(localLog.lessons.minutes, dbLessonsMin);
  const readerMin = Math.max(localLog.reader.minutes, dbReaderMin);
  const srsMin = Math.max(localLog.srs.minutes, dbSrsMin);
  const verbsMin = localLog.verbs.minutes;
  const speakingMin = localLog.speaking.minutes;

  const hasHistoricalEstimate =
    (dbLessonsMin > localLog.lessons.minutes && dbLessonsMin > 0) ||
    (dbReaderMin > localLog.reader.minutes && dbReaderMin > 0) ||
    (dbSrsMin > localLog.srs.minutes && dbSrsMin > 0);

  const rawItems: Omit<SkillBreakdownItem, "percent">[] = [
    {
      key: "lessons",
      label: "Lekcije & Gramatika",
      minutes: lessonsMin,
      sessions: Math.max(localLog.lessons.sessions, completedLessons),
      colorClass: "bg-[#1B4332] dark:bg-[#52b788]",
      dotClass: "bg-[#1B4332] dark:bg-[#52b788]",
      isEstimatedFromDb: dbLessonsMin > localLog.lessons.minutes,
    },
    {
      key: "reader",
      label: "Čitač & Dijalozi",
      minutes: readerMin,
      sessions: Math.max(localLog.reader.sessions, completedStories),
      colorClass: "bg-[#4f8b6a] dark:bg-[#357a55]",
      dotClass: "bg-[#4f8b6a] dark:bg-[#357a55]",
      isEstimatedFromDb: dbReaderMin > localLog.reader.minutes,
    },
    {
      key: "srs",
      label: "SRS & Rječnik",
      minutes: srsMin,
      sessions: Math.max(localLog.srs.sessions, totalReviews),
      colorClass: "bg-[#3B6978] dark:bg-[#4B8596]",
      dotClass: "bg-[#3B6978] dark:bg-[#4B8596]",
      isEstimatedFromDb: dbSrsMin > localLog.srs.minutes,
    },
    {
      key: "verbs",
      label: "Glagoli",
      minutes: verbsMin,
      sessions: localLog.verbs.sessions,
      colorClass: "bg-[#C8963E] dark:bg-[#D6A654]",
      dotClass: "bg-[#C8963E] dark:bg-[#D6A654]",
      isEstimatedFromDb: false,
    },
    {
      key: "speaking",
      label: "Govor & Slušanje",
      minutes: speakingMin,
      sessions: localLog.speaking.sessions,
      colorClass: "bg-[#C86D51] dark:bg-[#E28F75]",
      dotClass: "bg-[#C86D51] dark:bg-[#E28F75]",
      isEstimatedFromDb: false,
    },
  ];

  const totalMinutes = rawItems.reduce((sum, item) => sum + item.minutes, 0);
  const items: SkillBreakdownItem[] = rawItems.map((item) => ({
    ...item,
    percent:
      totalMinutes > 0 ? Math.round((item.minutes / totalMinutes) * 100) : 0,
  }));

  return {
    items,
    totalMinutes,
    hasAnyActivity: totalMinutes > 0,
    hasHistoricalEstimate,
  };
}

export function saveExamScoreLocal(level: CefrLevel, scorePercent: number): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readExamScoresLocal();
    const prev = existing[level] ?? 0;
    existing[level] = Math.max(prev, Math.round(scorePercent));
    window.localStorage.setItem(
      EXAM_SCORES_STORAGE_KEY,
      JSON.stringify(existing)
    );
  } catch {
    // Ignore storage errors
  }
}

export function readExamScoresLocal(): Partial<Record<CefrLevel, number>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(EXAM_SCORES_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<CefrLevel, number>>;
  } catch {
    return {};
  }
}
