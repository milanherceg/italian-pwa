/**
 * Pure, side-effect-free learning analytics computed from raw Supabase rows.
 *
 * Every function takes an explicit `now: Date` so results are deterministic,
 * testable, and never call `new Date()` during React render.
 */
import { getLocalDateString } from "@/lib/date";
import { normalizeLemma } from "@/lib/schemas/story";
import type { Database } from "@/lib/supabase";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

type Tables = Database["public"]["Tables"];

export type ModuleRow = Pick<
  Tables["modules"]["Row"],
  "id" | "cefr_level" | "order_index" | "title" | "grammar_focus"
>;
export type LessonRow = Pick<
  Tables["lessons"]["Row"],
  "id" | "module_id" | "cefr_level" | "order_index" | "title" | "grammar_tags"
>;
export type LessonProgressRow = Pick<
  Tables["lesson_progress"]["Row"],
  "lesson_id" | "status" | "last_score" | "completed_at" | "updated_at"
>;
export type SrsCardRow = Pick<
  Tables["srs_cards"]["Row"],
  | "id"
  | "card_type"
  | "lemma"
  | "grammar_tag"
  | "due"
  | "reps"
  | "lapses"
  | "state"
  | "last_review"
> & {
  created_at?: string | null;
};
export type KnownWordRow = Pick<Tables["known_words"]["Row"], "lemma"> & {
  marked_at?: string | null;
};
export type StoryRow = Pick<
  Tables["stories"]["Row"],
  "id" | "cefr_level" | "word_count"
>;
export type StoryProgressRow = Pick<
  Tables["story_progress"]["Row"],
  "story_id" | "status" | "quiz_score" | "completed_at"
>;
export type DailyActivityRow = Pick<
  Tables["daily_activity"]["Row"],
  | "activity_date"
  | "minutes_studied"
  | "lessons_completed"
  | "reviews_completed"
  | "words_read"
>;

export interface AnalyticsRows {
  modules: ModuleRow[];
  lessons: LessonRow[];
  lessonProgress: LessonProgressRow[];
  srsCards: SrsCardRow[];
  knownWords: KnownWordRow[];
  stories: StoryRow[];
  storyProgress: StoryProgressRow[];
  dailyActivity: DailyActivityRow[];
}

const DAY_MS = 86_400_000;
const REFRESH_WINDOW_DAYS = 14;
const LAPSE_WINDOW_DAYS = 30;
const MASTERY_SCORE = 70;

/* -------------------------------------------------------------------------- */
/*                              Shared utilities                              */
/* -------------------------------------------------------------------------- */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Piecewise-linear interpolation through ascending `[x, y]` points. */
function interpolate(points: readonly (readonly [number, number])[], x: number): number {
  if (points.length === 0) return 0;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];

  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i]!;
    const [x0, y0] = points[i - 1]!;
    if (x <= x1) {
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return last[1];
}

function daysBetween(fromIso: string | null | undefined, now: Date): number {
  if (!fromIso) return Number.POSITIVE_INFINITY;
  const time = new Date(fromIso).getTime();
  if (Number.isNaN(time)) return Number.POSITIVE_INFINITY;
  return (now.getTime() - time) / DAY_MS;
}

function latestIso(values: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  let bestTime = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const time = new Date(value).getTime();
    if (!Number.isNaN(time) && time > bestTime) {
      bestTime = time;
      best = value;
    }
  }
  return best;
}

/** Builds a noon-anchored local Date offset by `offsetDays` (DST-safe). */
function localDayOffset(now: Date, offsetDays: number): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offsetDays,
    12,
    0,
    0,
    0
  );
}

/** Parses a `YYYY-MM-DD` string as a noon-anchored local Date. */
function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export interface SkillLevel {
  level: CefrLevel;
  /** Progress within the current CEFR band (0–100). */
  progressPercent: number;
}

/**
 * Converts a continuous 0–4 "CEFR points" value (A1 = 0–1, A2 = 1–2,
 * B1 = 2–3, B2 = 3–4) into a level badge + progress within that band.
 */
export function pointsToSkillLevel(points: number): SkillLevel {
  const safe = clamp(Number.isFinite(points) ? points : 0, 0, CEFR_LEVELS.length);
  if (safe >= CEFR_LEVELS.length) {
    return { level: "B2", progressPercent: 100 };
  }
  const index = Math.floor(safe);
  return {
    level: CEFR_LEVELS[index]!,
    progressPercent: Math.round((safe - index) * 100),
  };
}

/* -------------------------------------------------------------------------- */
/*                       Known vocabulary & text coverage                     */
/* -------------------------------------------------------------------------- */

export const VOCABULARY_TARGETS: Record<CefrLevel, number> = {
  A1: 700,
  A2: 1800,
  B1: 3200,
  B2: 5000,
  C1: 8000,
};

/** FSRS `State.Review === 2`, or at least two successful repetitions. */
export function isMatureSrsCard(card: Pick<SrsCardRow, "state" | "reps">): boolean {
  return card.state === 2 || card.reps >= 2;
}

/**
 * Deduplicated set of normalized lemmas the learner can be considered to know:
 * explicit `known_words` plus mature/review SRS cards that carry a lemma.
 */
export function computeKnownLemmaSet(
  knownWords: KnownWordRow[],
  srsCards: SrsCardRow[]
): Set<string> {
  const lemmas = new Set<string>();
  for (const row of knownWords) {
    const norm = normalizeLemma(row.lemma);
    if (norm) lemmas.add(norm);
  }
  for (const card of srsCards) {
    if (!card.lemma || !isMatureSrsCard(card)) continue;
    const norm = normalizeLemma(card.lemma);
    if (norm) lemmas.add(norm);
  }
  return lemmas;
}

export interface VocabularyLevel extends SkillLevel {
  /** Lemma target for the current CEFR band. */
  target: number;
  /** Continuous 0–4 CEFR points (used by the skill profile). */
  points: number;
}

/** Locates the learner's current vocabulary CEFR band and in-band progress. */
export function getVocabularyLevel(knownCount: number): VocabularyLevel {
  let previousTarget = 0;
  for (let i = 0; i < CEFR_LEVELS.length; i += 1) {
    const level = CEFR_LEVELS[i]!;
    const target = VOCABULARY_TARGETS[level];
    if (knownCount < target) {
      const fraction = (knownCount - previousTarget) / (target - previousTarget);
      const points = i + clamp(fraction, 0, 1);
      return {
        level,
        target,
        points,
        progressPercent: Math.round(clamp(fraction, 0, 1) * 100),
      };
    }
    previousTarget = target;
  }
  return {
    level: "B2",
    target: VOCABULARY_TARGETS.B2,
    points: CEFR_LEVELS.length,
    progressPercent: 100,
  };
}

/** Zipf-curve brackets: known lemma count -> % of everyday running text covered. */
const COVERAGE_CURVE = [
  [0, 0],
  [100, 45],
  [500, 68],
  [1000, 78],
  [1800, 85],
  [3200, 91],
  [5000, 95],
] as const;

/** Estimated % of everyday Italian text covered (linearly interpolated). */
export function estimateTextCoverage(knownCount: number): number {
  return Math.round(interpolate(COVERAGE_CURVE, Math.max(0, knownCount)));
}

/* -------------------------------------------------------------------------- */
/*                         Grammar mastery matrix tiles                       */
/* -------------------------------------------------------------------------- */

export type MasteryStatus =
  | "not_started"
  | "in_progress"
  | "needs_refresh"
  | "mastered";

export interface GrammarTile {
  moduleId: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  grammarFocus: string;
  grammarTags: string[];
  status: MasteryStatus;
  /** Short reason for the current status, shown in the drawer. */
  statusReason: string;
  lessonCount: number;
  completedLessons: number;
  averageScore: number | null;
  lastPracticedAt: string | null;
  repairCardCount: number;
  dueRepairCount: number;
  /** First incomplete (or first) lesson for `Open Lesson`. */
  nextLessonId: string | null;
}

export type GrammarMatrix = Record<CefrLevel, GrammarTile[]>;

function computeGrammarTile(
  mod: ModuleRow,
  moduleLessons: LessonRow[],
  progressByLesson: Map<string, LessonProgressRow>,
  srsCards: SrsCardRow[],
  now: Date
): GrammarTile {
  const tagSet = new Set(
    moduleLessons.flatMap((lesson) => lesson.grammar_tags ?? []).filter(Boolean)
  );
  const grammarTags = [...tagSet];

  const tagCards = srsCards.filter(
    (card) => card.grammar_tag !== null && tagSet.has(card.grammar_tag)
  );
  const repairCards = tagCards.filter((card) => card.card_type === "mistake_repair");
  const nowTime = now.getTime();
  const isDue = (card: SrsCardRow) => new Date(card.due).getTime() <= nowTime;

  const unreviewedRepair = repairCards.filter((card) => card.reps === 0);
  const overdueReviewedRepair = repairCards.filter(
    (card) => card.reps > 0 && isDue(card)
  );
  const dueRepairCount = repairCards.filter(isDue).length;
  const recentLapses = tagCards
    .filter((card) => daysBetween(card.last_review, now) <= LAPSE_WINDOW_DAYS)
    .reduce((sum, card) => sum + card.lapses, 0);

  const progressRows = moduleLessons
    .map((lesson) => progressByLesson.get(lesson.id))
    .filter((row): row is LessonProgressRow => Boolean(row));
  const completedRows = progressRows.filter((row) => row.status === "completed");
  const started = progressRows.some(
    (row) => row.status === "in_progress" || row.status === "completed"
  );
  const moduleCompleted =
    moduleLessons.length > 0 && completedRows.length === moduleLessons.length;

  const scored = completedRows
    .map((row) => row.last_score)
    .filter((score): score is number => typeof score === "number");
  const averageScore =
    scored.length > 0
      ? Math.round(scored.reduce((sum, score) => sum + score, 0) / scored.length)
      : null;

  const lastPracticedAt = latestIso([
    ...completedRows.map((row) => row.completed_at),
    ...tagCards.map((card) => card.last_review),
  ]);

  const sortedLessons = [...moduleLessons].sort(
    (a, b) => a.order_index - b.order_index
  );
  const nextLesson =
    sortedLessons.find(
      (lesson) => progressByLesson.get(lesson.id)?.status !== "completed"
    ) ?? sortedLessons[0];

  let status: MasteryStatus;
  let statusReason: string;

  if (!started) {
    status = "not_started";
    statusReason = "No lessons started in this module yet.";
  } else if (!moduleCompleted) {
    status = "in_progress";
    statusReason = `${completedRows.length} of ${moduleLessons.length} lessons completed.`;
  } else if (averageScore !== null && averageScore < MASTERY_SCORE) {
    status = "in_progress";
    statusReason = `Completed with an average score of ${averageScore}% (target ${MASTERY_SCORE}%).`;
  } else if (unreviewedRepair.length > 0) {
    status = "in_progress";
    statusReason = `${unreviewedRepair.length} new repair card${unreviewedRepair.length === 1 ? "" : "s"} not yet reviewed.`;
  } else if (daysBetween(lastPracticedAt, now) > REFRESH_WINDOW_DAYS) {
    status = "needs_refresh";
    statusReason = `Not practiced in the last ${REFRESH_WINDOW_DAYS} days.`;
  } else if (recentLapses >= 2) {
    status = "needs_refresh";
    statusReason = `${recentLapses} recent lapses on cards for these structures.`;
  } else if (overdueReviewedRepair.length > 0) {
    status = "needs_refresh";
    statusReason = `${overdueReviewedRepair.length} repair card${overdueReviewedRepair.length === 1 ? "" : "s"} due for review.`;
  } else {
    status = "mastered";
    statusReason = "Completed with a solid score and practiced recently.";
  }

  return {
    moduleId: mod.id,
    cefrLevel: mod.cefr_level,
    orderIndex: mod.order_index,
    title: mod.title,
    grammarFocus: mod.grammar_focus,
    grammarTags,
    status,
    statusReason,
    lessonCount: moduleLessons.length,
    completedLessons: completedRows.length,
    averageScore,
    lastPracticedAt,
    repairCardCount: repairCards.length,
    dueRepairCount,
    nextLessonId: nextLesson?.id ?? null,
  };
}

/** Groups modules into a Kwiziq-style CEFR matrix with live mastery status. */
export function computeGrammarMatrix(
  rows: Pick<AnalyticsRows, "modules" | "lessons" | "lessonProgress" | "srsCards">,
  now: Date
): GrammarMatrix {
  const progressByLesson = new Map(
    rows.lessonProgress.map((row) => [row.lesson_id, row] as const)
  );
  const lessonsByModule = new Map<string, LessonRow[]>();
  for (const lesson of rows.lessons) {
    const list = lessonsByModule.get(lesson.module_id) ?? [];
    list.push(lesson);
    lessonsByModule.set(lesson.module_id, list);
  }

  const matrix: GrammarMatrix = { A1: [], A2: [], B1: [], B2: [], C1: [] };
  const sortedModules = [...rows.modules].sort(
    (a, b) => a.order_index - b.order_index || a.id.localeCompare(b.id)
  );

  for (const mod of sortedModules) {
    matrix[mod.cefr_level].push(
      computeGrammarTile(
        mod,
        lessonsByModule.get(mod.id) ?? [],
        progressByLesson,
        rows.srsCards,
        now
      )
    );
  }
  return matrix;
}

/* -------------------------------------------------------------------------- */
/*                          CEFR 4-skill profile                              */
/* -------------------------------------------------------------------------- */

/**
 * Expected curriculum sizes per CEFR band. Using the larger of these and the
 * seeded counts prevents a learner from "finishing" A1 after one seeded lesson.
 */
const EXPECTED_LESSONS: Record<CefrLevel, number> = {
  A1: 24,
  A2: 30,
  B1: 36,
  B2: 40,
  C1: 40,
};
const EXPECTED_STORIES: Record<CefrLevel, number> = {
  A1: 6,
  A2: 10,
  B1: 14,
  B2: 18,
  C1: 20,
};
/** Cumulative words read -> continuous CEFR points (comprehensible input volume). */
const READING_VOLUME_CURVE = [
  [0, 0],
  [5_000, 1],
  [25_000, 2],
  [75_000, 3],
  [150_000, 4],
] as const;

const TILE_CREDIT: Record<MasteryStatus, number> = {
  mastered: 1,
  in_progress: 0.75,
  needs_refresh: 0.5,
  not_started: 0.75,
};

function sumLevelFractions(
  creditByLevel: Record<CefrLevel, number>,
  expectedByLevel: Record<CefrLevel, number>
): number {
  return CEFR_LEVELS.reduce(
    (sum, level) =>
      sum + clamp(creditByLevel[level] / expectedByLevel[level], 0, 1),
    0
  );
}

function emptyLevelRecord(): Record<CefrLevel, number> {
  return { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 };
}

export interface SkillProfileEntry extends SkillLevel {
  skill: "Grammar" | "Vocabulary" | "Comprehension" | "Production";
  detail: string;
}

export function computeSkillProfile(params: {
  rows: AnalyticsRows;
  matrix: GrammarMatrix;
  knownLemmaCount: number;
  totalWordsRead: number;
}): SkillProfileEntry[] {
  const { rows, matrix, knownLemmaCount, totalWordsRead } = params;

  const lessonById = new Map(rows.lessons.map((lesson) => [lesson.id, lesson] as const));
  const tileByModule = new Map(
    CEFR_LEVELS.flatMap((level) => matrix[level]).map(
      (tile) => [tile.moduleId, tile] as const
    )
  );
  const seededLessonsByLevel = emptyLevelRecord();
  for (const lesson of rows.lessons) seededLessonsByLevel[lesson.cefr_level] += 1;
  const expectedLessons = Object.fromEntries(
    CEFR_LEVELS.map((level) => [
      level,
      Math.max(EXPECTED_LESSONS[level], seededLessonsByLevel[level]),
    ])
  ) as Record<CefrLevel, number>;

  const completedLessons = rows.lessonProgress
    .filter((row) => row.status === "completed")
    .map((row) => ({ row, lesson: lessonById.get(row.lesson_id) }))
    .filter(
      (entry): entry is { row: LessonProgressRow; lesson: LessonRow } =>
        Boolean(entry.lesson)
    );

  // Grammar: completed lessons weighted by their module's mastery status.
  const grammarCredit = emptyLevelRecord();
  for (const { lesson } of completedLessons) {
    const status = tileByModule.get(lesson.module_id)?.status ?? "in_progress";
    grammarCredit[lesson.cefr_level] += TILE_CREDIT[status];
  }
  const allTiles = CEFR_LEVELS.flatMap((level) => matrix[level]);
  const masteredCount = allTiles.filter((t) => t.status === "mastered").length;
  const refreshCount = allTiles.filter((t) => t.status === "needs_refresh").length;
  const grammar = pointsToSkillLevel(
    sumLevelFractions(grammarCredit, expectedLessons)
  );

  // Vocabulary: known lemma count vs. CEFR targets.
  const vocab = getVocabularyLevel(knownLemmaCount);

  // Comprehension: completed stories × quiz accuracy, blended with reading volume.
  const storyById = new Map(rows.stories.map((story) => [story.id, story] as const));
  const storyCredit = emptyLevelRecord();
  const completedStories = rows.storyProgress.filter(
    (row) => row.status === "completed"
  );
  for (const row of completedStories) {
    const story = storyById.get(row.story_id);
    if (!story) continue;
    const quizFactor =
      typeof row.quiz_score === "number" ? 0.5 + 0.5 * clamp(row.quiz_score / 100, 0, 1) : 0.75;
    storyCredit[story.cefr_level] += quizFactor;
  }
  const comprehensionPoints =
    0.6 * sumLevelFractions(storyCredit, EXPECTED_STORIES) +
    0.4 * interpolate(READING_VOLUME_CURVE, Math.max(0, totalWordsRead));
  const comprehension = pointsToSkillLevel(comprehensionPoints);

  // Production: AI-evaluated lesson scores, scaled by repair-card resolution.
  const productionCredit = emptyLevelRecord();
  const scoredLessons = completedLessons.filter(
    ({ row }) => typeof row.last_score === "number"
  );
  for (const { row, lesson } of scoredLessons) {
    productionCredit[lesson.cefr_level] += clamp((row.last_score ?? 0) / 100, 0, 1);
  }
  const repairCards = rows.srsCards.filter((card) => card.card_type === "mistake_repair");
  const resolvedRepairs = repairCards.filter(isMatureSrsCard).length;
  const resolutionRatio =
    repairCards.length > 0 ? resolvedRepairs / repairCards.length : 1;
  const production = pointsToSkillLevel(
    sumLevelFractions(productionCredit, expectedLessons) *
      (0.85 + 0.15 * resolutionRatio)
  );

  return [
    {
      skill: "Grammar",
      ...grammar,
      detail: `${completedLessons.length} lesson${completedLessons.length === 1 ? "" : "s"} completed · ${masteredCount} mastered${refreshCount > 0 ? ` · ${refreshCount} to refresh` : ""}`,
    },
    {
      skill: "Vocabulary",
      level: vocab.level,
      progressPercent: vocab.progressPercent,
      detail: `${knownLemmaCount.toLocaleString("en-US")} / ${vocab.target.toLocaleString("en-US")} lemmas`,
    },
    {
      skill: "Comprehension",
      ...comprehension,
      detail: `${completedStories.length} stor${completedStories.length === 1 ? "y" : "ies"} finished · ${totalWordsRead.toLocaleString("en-US")} words read`,
    },
    {
      skill: "Production",
      ...production,
      detail: `${scoredLessons.length} evaluated task${scoredLessons.length === 1 ? "" : "s"} · ${resolvedRepairs}/${repairCards.length} repairs resolved`,
    },
  ];
}

/* -------------------------------------------------------------------------- */
/*                        Activity heatmap & totals                           */
/* -------------------------------------------------------------------------- */

export const TIMEFRAMES = ["30D", "90D", "ALL"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export type HeatLevel = 0 | 1 | 2 | 3;

export interface HeatmapCell {
  dateStr: string;
  level: HeatLevel;
  minutes: number;
  reviews: number;
  lessons: number;
  wordsRead: number;
  isToday: boolean;
  /** Padding cell before the first day of the range (aligns weeks to Monday). */
  isPadding: boolean;
}

export interface ActivityTotals {
  minutesStudied: number;
  wordsRead: number;
  lessonsCompleted: number;
  reviewsCompleted: number;
  activeDays: number;
}

export interface ActivitySummary {
  startDate: string;
  endDate: string;
  /** Week columns (Mon → Sun) for a GitHub-style grid. */
  weeks: HeatmapCell[][];
  totals: ActivityTotals;
}

/** Weighted daily effort score used to bucket heatmap intensity. */
function dailyEffort(row: DailyActivityRow): number {
  return (
    row.minutes_studied +
    row.reviews_completed * 0.5 +
    row.lessons_completed * 8 +
    row.words_read / 40
  );
}

export function heatLevelForEffort(effort: number): HeatLevel {
  if (effort <= 0) return 0;
  if (effort < 10) return 1;
  if (effort < 25) return 2;
  return 3;
}

export function computeActivitySummary(
  dailyActivity: DailyActivityRow[],
  timeframe: Timeframe,
  now: Date
): ActivitySummary {
  const todayStr = getLocalDateString(now);
  const byDate = new Map<string, DailyActivityRow>();
  for (const row of dailyActivity) {
    const key = row.activity_date.slice(0, 10);
    const existing = byDate.get(key);
    byDate.set(
      key,
      existing
        ? {
            activity_date: key,
            minutes_studied: existing.minutes_studied + row.minutes_studied,
            lessons_completed: existing.lessons_completed + row.lessons_completed,
            reviews_completed: existing.reviews_completed + row.reviews_completed,
            words_read: existing.words_read + row.words_read,
          }
        : { ...row, activity_date: key }
    );
  }

  let startDate: Date;
  if (timeframe === "30D") {
    startDate = localDayOffset(now, -29);
  } else if (timeframe === "90D") {
    startDate = localDayOffset(now, -89);
  } else {
    const earliest = [...byDate.keys()].filter((d) => d <= todayStr).sort()[0];
    const minimumStart = localDayOffset(now, -29);
    startDate =
      earliest && parseLocalDate(earliest).getTime() < minimumStart.getTime()
        ? parseLocalDate(earliest)
        : minimumStart;
  }
  const startStr = getLocalDateString(startDate);

  const totals: ActivityTotals = {
    minutesStudied: 0,
    wordsRead: 0,
    lessonsCompleted: 0,
    reviewsCompleted: 0,
    activeDays: 0,
  };

  // Pad the first column so weeks start on Monday.
  const mondayOffset = (startDate.getDay() + 6) % 7;
  const cells: HeatmapCell[] = [];
  for (let i = mondayOffset; i > 0; i -= 1) {
    const padDate = getLocalDateString(
      new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() - i, 12)
    );
    cells.push({
      dateStr: padDate,
      level: 0,
      minutes: 0,
      reviews: 0,
      lessons: 0,
      wordsRead: 0,
      isToday: false,
      isPadding: true,
    });
  }

  for (let offset = 0; ; offset += 1) {
    const day = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + offset,
      12
    );
    const dateStr = getLocalDateString(day);
    if (dateStr > todayStr) break;

    const row = byDate.get(dateStr);
    const effort = row ? dailyEffort(row) : 0;
    if (row) {
      totals.minutesStudied += row.minutes_studied;
      totals.wordsRead += row.words_read;
      totals.lessonsCompleted += row.lessons_completed;
      totals.reviewsCompleted += row.reviews_completed;
      if (effort > 0) totals.activeDays += 1;
    }

    cells.push({
      dateStr,
      level: heatLevelForEffort(effort),
      minutes: row?.minutes_studied ?? 0,
      reviews: row?.reviews_completed ?? 0,
      lessons: row?.lessons_completed ?? 0,
      wordsRead: row?.words_read ?? 0,
      isToday: dateStr === todayStr,
      isPadding: false,
    });
  }

  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return { startDate: startStr, endDate: todayStr, weeks, totals };
}

/** Formats minutes as `Xh Ym`, `Xh`, or `Ym`. */
export function formatStudyTime(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

/* -------------------------------------------------------------------------- */
/*                              Top-level entry                               */
/* -------------------------------------------------------------------------- */

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalMinutes: number;
  thisWeekMinutes: number;
}

export interface DailyBarPoint {
  dateStr: string;
  minutes: number;
  lessons: number;
  reviews: number;
  wordsRead: number;
  isToday: boolean;
}

export type HeatLevel5 = 0 | 1 | 2 | 3 | 4;

export interface Heatmap16Cell {
  dateStr: string;
  level: HeatLevel5;
  minutes: number;
  reviews: number;
  lessons: number;
  wordsRead: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface Heatmap16WeekSummary {
  weeks: Heatmap16Cell[][];
  activeDays: number;
}

export interface SrsHealthStats {
  total: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  retentionPercent: number | null;
}

function aggregateDailyActivity(
  dailyActivity: DailyActivityRow[]
): Map<string, DailyActivityRow> {
  const byDate = new Map<string, DailyActivityRow>();
  for (const row of dailyActivity) {
    const key = row.activity_date.slice(0, 10);
    const existing = byDate.get(key);
    byDate.set(
      key,
      existing
        ? {
            activity_date: key,
            minutes_studied: existing.minutes_studied + row.minutes_studied,
            lessons_completed: existing.lessons_completed + row.lessons_completed,
            reviews_completed: existing.reviews_completed + row.reviews_completed,
            words_read: existing.words_read + row.words_read,
          }
        : { ...row, activity_date: key }
    );
  }
  return byDate;
}

function isRowActive(row: DailyActivityRow | undefined): boolean {
  if (!row) return false;
  return (
    row.minutes_studied > 0 ||
    row.lessons_completed > 0 ||
    row.reviews_completed > 0 ||
    row.words_read > 0
  );
}

export function computeStreakStats(
  dailyActivity: DailyActivityRow[],
  now: Date
): StreakStats {
  const byDate = aggregateDailyActivity(dailyActivity);
  const todayStr = getLocalDateString(now);

  let totalMinutes = 0;
  for (const row of byDate.values()) {
    totalMinutes += row.minutes_studied;
  }

  // This week (Monday -> today)
  const mondayOffset = (now.getDay() + 6) % 7;
  let thisWeekMinutes = 0;
  for (let i = 0; i <= mondayOffset; i += 1) {
    const dStr = getLocalDateString(localDayOffset(now, -i));
    thisWeekMinutes += byDate.get(dStr)?.minutes_studied ?? 0;
  }

  // Current streak: count consecutive active days ending today or yesterday
  let currentStreak = 0;
  const startOffset = isRowActive(byDate.get(todayStr)) ? 0 : -1;
  for (let offset = startOffset; ; offset -= 1) {
    const dStr = getLocalDateString(localDayOffset(now, offset));
    if (isRowActive(byDate.get(dStr))) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  // Longest streak across all recorded dates
  const activeDates = [...byDate.entries()]
    .filter(([, row]) => isRowActive(row))
    .map(([dateStr]) => dateStr)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const dateStr of activeDates) {
    const time = parseLocalDate(dateStr).getTime();
    if (prevTime !== null && Math.round((time - prevTime) / DAY_MS) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = time;
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    totalMinutes,
    thisWeekMinutes,
  };
}

export function computeDailyActivitySeries(
  dailyActivity: DailyActivityRow[],
  days: 7 | 30,
  now: Date
): DailyBarPoint[] {
  const byDate = aggregateDailyActivity(dailyActivity);
  const todayStr = getLocalDateString(now);
  const points: DailyBarPoint[] = [];

  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const day = localDayOffset(now, offset);
    const dateStr = getLocalDateString(day);
    const row = byDate.get(dateStr);
    points.push({
      dateStr,
      minutes: row?.minutes_studied ?? 0,
      lessons: row?.lessons_completed ?? 0,
      reviews: row?.reviews_completed ?? 0,
      wordsRead: row?.words_read ?? 0,
      isToday: dateStr === todayStr,
    });
  }

  return points;
}

export function heatLevel5ForMinutes(
  minutes: number,
  hasOtherActivity: boolean
): HeatLevel5 {
  if (minutes >= 35) return 4;
  if (minutes >= 20) return 3;
  if (minutes >= 10) return 2;
  if (minutes >= 1 || hasOtherActivity) return 1;
  return 0;
}

export function compute16WeekHeatmap(
  dailyActivity: DailyActivityRow[],
  now: Date
): Heatmap16WeekSummary {
  return computeNWeekHeatmap(dailyActivity, now, 16);
}

export function compute12WeekHeatmap(
  dailyActivity: DailyActivityRow[],
  now: Date
): Heatmap16WeekSummary {
  return computeNWeekHeatmap(dailyActivity, now, 12);
}

function computeNWeekHeatmap(
  dailyActivity: DailyActivityRow[],
  now: Date,
  weekCount: number
): Heatmap16WeekSummary {
  const byDate = aggregateDailyActivity(dailyActivity);
  const todayStr = getLocalDateString(now);

  // Align end of grid to the current week's Sunday, starting (weekCount - 1) weeks before this week's Monday.
  const mondayOffset = (now.getDay() + 6) % 7;
  const thisMonday = localDayOffset(now, -mondayOffset);
  const startMonday = new Date(
    thisMonday.getFullYear(),
    thisMonday.getMonth(),
    thisMonday.getDate() - (weekCount - 1) * 7,
    12
  );

  const weeks: Heatmap16Cell[][] = [];
  let activeDays = 0;

  for (let w = 0; w < weekCount; w += 1) {
    const week: Heatmap16Cell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(
        startMonday.getFullYear(),
        startMonday.getMonth(),
        startMonday.getDate() + w * 7 + d,
        12
      );
      const dateStr = getLocalDateString(cellDate);
      const isFuture = dateStr > todayStr;
      const row = isFuture ? undefined : byDate.get(dateStr);
      const minutes = row?.minutes_studied ?? 0;
      const otherActive = Boolean(
        row &&
          (row.lessons_completed > 0 ||
            row.reviews_completed > 0 ||
            row.words_read > 0)
      );
      const level = isFuture ? 0 : heatLevel5ForMinutes(minutes, otherActive);
      if (level > 0) activeDays += 1;

      week.push({
        dateStr,
        level,
        minutes,
        reviews: row?.reviews_completed ?? 0,
        lessons: row?.lessons_completed ?? 0,
        wordsRead: row?.words_read ?? 0,
        isToday: dateStr === todayStr,
        isFuture,
      });
    }
    weeks.push(week);
  }

  return { weeks, activeDays };
}

export interface VocabGrowthPoint {
  dateStr: string;
  savedCount: number;
  masteredCount: number;
}

export interface VocabGrowthSummary {
  points: VocabGrowthPoint[];
  totalSaved: number;
  totalMastered: number;
  hasEnoughHistory: boolean;
}

export function computeVocabularyGrowthCurve(
  srsCards: SrsCardRow[],
  knownWords: KnownWordRow[],
  now: Date
): VocabGrowthSummary {
  const todayStr = getLocalDateString(now);

  // Extract creation dates for saved SRS cards and mastery dates for mastered words.
  const savedDates: string[] = [];
  const masteredDates: string[] = [];

  for (const card of srsCards) {
    const rawCreated = card.created_at ?? card.last_review ?? todayStr;
    const createdStr = rawCreated.slice(0, 10);
    savedDates.push(createdStr);

    if (isMatureSrsCard(card)) {
      const rawMastered = card.last_review ?? card.created_at ?? todayStr;
      masteredDates.push(rawMastered.slice(0, 10));
    }
  }

  for (const kw of knownWords) {
    const rawMarked = kw.marked_at ?? todayStr;
    masteredDates.push(rawMarked.slice(0, 10));
  }

  savedDates.sort();
  masteredDates.sort();

  const totalSaved = savedDates.length;
  const totalMastered = masteredDates.length;

  // Build up to 12 weekly checkpoints ending today.
  const earliestStr = savedDates[0] ?? masteredDates[0] ?? todayStr;
  const earliestDate = parseLocalDate(earliestStr);
  const diffDays = Math.max(
    0,
    Math.round((now.getTime() - earliestDate.getTime()) / DAY_MS)
  );
  const numWeeks = Math.min(12, Math.max(8, Math.ceil(diffDays / 7) + 1));

  const points: VocabGrowthPoint[] = [];
  for (let i = numWeeks - 1; i >= 0; i -= 1) {
    const checkpoint = localDayOffset(now, -i * 7);
    const cpStr = getLocalDateString(checkpoint);
    const savedCount = savedDates.filter((d) => d <= cpStr).length;
    const masteredCount = masteredDates.filter((d) => d <= cpStr).length;
    points.push({
      dateStr: cpStr,
      savedCount,
      masteredCount,
    });
  }

  const distinctSavedDays = new Set(savedDates).size;
  const hasEnoughHistory =
    totalSaved >= 3 && (distinctSavedDays >= 2 || diffDays >= 3);

  return {
    points,
    totalSaved,
    totalMastered,
    hasEnoughHistory,
  };
}

export function computeSrsHealth(srsCards: SrsCardRow[]): SrsHealthStats {
  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let masteredCount = 0;
  let totalReps = 0;
  let totalLapses = 0;

  for (const card of srsCards) {
    totalReps += card.reps;
    totalLapses += card.lapses;

    if (card.state === 0) {
      newCount += 1;
    } else if (card.state === 1 || card.state === 3) {
      learningCount += 1;
    } else if (card.state === 2 && card.reps >= 3) {
      masteredCount += 1;
    } else {
      reviewCount += 1;
    }
  }

  const retentionPercent =
    totalReps > 0
      ? clamp(Math.round(((totalReps - totalLapses) / totalReps) * 100), 0, 100)
      : null;

  return {
    total: srsCards.length,
    newCount,
    learningCount,
    reviewCount,
    masteredCount,
    retentionPercent,
  };
}

export interface LearningAnalytics {
  knownLemmaCount: number;
  vocabulary: VocabularyLevel;
  textCoveragePercent: number;
  skills: SkillProfileEntry[];
  matrix: GrammarMatrix;
  activity: ActivitySummary;
  streak: StreakStats;
  daily7: DailyBarPoint[];
  daily30: DailyBarPoint[];
  heatmap12: Heatmap16WeekSummary;
  heatmap16: Heatmap16WeekSummary;
  vocabGrowth: VocabGrowthSummary;
  srsHealth: SrsHealthStats;
  lessonCountsByLevel: Record<CefrLevel, { total: number; completed: number }>;
  totalLessonsCompleted: number;
  totalLessonsCount: number;
}

/**
 * Computes every `/progress` metric from raw rows. Skill levels use all-time
 * data; only the heatmap and totals respect the selected timeframe.
 */
export function computeLearningAnalytics(
  rows: AnalyticsRows,
  timeframe: Timeframe,
  now: Date
): LearningAnalytics {
  const knownLemmas = computeKnownLemmaSet(rows.knownWords, rows.srsCards);
  const knownLemmaCount = knownLemmas.size;
  const matrix = computeGrammarMatrix(rows, now);
  const totalWordsRead = rows.dailyActivity.reduce(
    (sum, row) => sum + row.words_read,
    0
  );

  const completedIds = new Set(
    rows.lessonProgress
      .filter((lp) => lp.status === "completed")
      .map((lp) => lp.lesson_id)
  );
  const lessonCountsByLevel: Record<
    CefrLevel,
    { total: number; completed: number }
  > = {
    A1: { total: 0, completed: 0 },
    A2: { total: 0, completed: 0 },
    B1: { total: 0, completed: 0 },
    B2: { total: 0, completed: 0 },
    C1: { total: 0, completed: 0 },
  };
  for (const lesson of rows.lessons) {
    const entry = lessonCountsByLevel[lesson.cefr_level];
    entry.total += 1;
    if (completedIds.has(lesson.id)) {
      entry.completed += 1;
    }
  }
  const totalLessonsCount = rows.lessons.length;
  const totalLessonsCompleted = rows.lessons.filter((l) =>
    completedIds.has(l.id)
  ).length;

  return {
    knownLemmaCount,
    vocabulary: getVocabularyLevel(knownLemmaCount),
    textCoveragePercent: estimateTextCoverage(knownLemmaCount),
    skills: computeSkillProfile({ rows, matrix, knownLemmaCount, totalWordsRead }),
    matrix,
    activity: computeActivitySummary(rows.dailyActivity, timeframe, now),
    streak: computeStreakStats(rows.dailyActivity, now),
    daily7: computeDailyActivitySeries(rows.dailyActivity, 7, now),
    daily30: computeDailyActivitySeries(rows.dailyActivity, 30, now),
    heatmap12: compute12WeekHeatmap(rows.dailyActivity, now),
    heatmap16: compute16WeekHeatmap(rows.dailyActivity, now),
    vocabGrowth: computeVocabularyGrowthCurve(rows.srsCards, rows.knownWords, now),
    srsHealth: computeSrsHealth(rows.srsCards),
    lessonCountsByLevel,
    totalLessonsCompleted,
    totalLessonsCount,
  };
}
