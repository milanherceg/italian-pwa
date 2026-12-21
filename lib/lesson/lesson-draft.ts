import type { LessonExercise } from "@/lib/lesson/buildExerciseQueue";

export const LESSON_DRAFT_SCHEMA_VERSION = 2;
const LESSON_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const DRAFT_KEY_PREFIX = "lesson_draft_v2";

export interface LessonDraft {
  schemaVersion: number;
  lessonId: string;
  exerciseQueue: LessonExercise[];
  currentIndex: number;
  missedQueue: string[];
  combo: number;
  maxCombo: number;
  correctCount: number;
  totalAttempted: number;
  bonusXp: number;
  elapsedSeconds: number;
  updatedAt: number;
}

export function getLessonDraftStorageKey(
  lessonId: string,
  userId?: string | null
): string {
  const scope = userId && userId.trim() ? userId.trim() : "anon";
  return `${DRAFT_KEY_PREFIX}:${scope}:${lessonId}`;
}

export function readLessonDraft(
  lessonId: string,
  userId?: string | null
): LessonDraft | null {
  if (typeof window === "undefined") return null;
  const key = getLessonDraftStorageKey(lessonId, userId);

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<LessonDraft> | null;
    if (!parsed || typeof parsed !== "object") {
      window.localStorage.removeItem(key);
      return null;
    }

    if (
      parsed.schemaVersion !== LESSON_DRAFT_SCHEMA_VERSION ||
      parsed.lessonId !== lessonId ||
      !Array.isArray(parsed.exerciseQueue) ||
      parsed.exerciseQueue.length === 0 ||
      typeof parsed.currentIndex !== "number" ||
      parsed.currentIndex <= 0 ||
      parsed.currentIndex >= parsed.exerciseQueue.length ||
      typeof parsed.updatedAt !== "number"
    ) {
      window.localStorage.removeItem(key);
      return null;
    }

    if (Date.now() - parsed.updatedAt > LESSON_DRAFT_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }

    return {
      schemaVersion: LESSON_DRAFT_SCHEMA_VERSION,
      lessonId,
      exerciseQueue: parsed.exerciseQueue,
      currentIndex: parsed.currentIndex,
      missedQueue: Array.isArray(parsed.missedQueue) ? parsed.missedQueue : [],
      combo: typeof parsed.combo === "number" ? parsed.combo : 0,
      maxCombo: typeof parsed.maxCombo === "number" ? parsed.maxCombo : 0,
      correctCount:
        typeof parsed.correctCount === "number" ? parsed.correctCount : 0,
      totalAttempted:
        typeof parsed.totalAttempted === "number" ? parsed.totalAttempted : 0,
      bonusXp: typeof parsed.bonusXp === "number" ? parsed.bonusXp : 0,
      elapsedSeconds:
        typeof parsed.elapsedSeconds === "number" ? parsed.elapsedSeconds : 0,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
    return null;
  }
}

export function saveLessonDraft(
  draft: Omit<LessonDraft, "schemaVersion" | "updatedAt">,
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  if (
    draft.currentIndex <= 0 ||
    draft.currentIndex >= draft.exerciseQueue.length
  ) {
    return;
  }

  const key = getLessonDraftStorageKey(draft.lessonId, userId);
  const payload: LessonDraft = {
    ...draft,
    schemaVersion: LESSON_DRAFT_SCHEMA_VERSION,
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore quota or storage errors
  }
}

export function clearLessonDraft(
  lessonId: string,
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getLessonDraftStorageKey(lessonId, userId));
    // Also clear anon fallback key if user was logged in
    if (userId) {
      window.localStorage.removeItem(getLessonDraftStorageKey(lessonId, null));
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatDraftRelativeTimeHr(updatedAt: number): string {
  const diffMs = Math.max(0, Date.now() - updatedAt);
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return "upravo sada";
  if (diffMinutes < 60) return `prije ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `prije ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "prije 1 dan";
  return `prije ${diffDays} dana`;
}
