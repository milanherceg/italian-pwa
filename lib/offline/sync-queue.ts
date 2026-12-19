import {
  invalidateGoalCaches,
  invalidateLessonCaches,
  invalidateSrsCaches,
  invalidateStoryCaches,
} from "@/lib/cache/tab-cache";
import { getLocalDateString } from "@/lib/date";
import { createNewSrsCardDefaults } from "@/lib/fsrs";
import {
  deleteSyncQueueItem,
  getSyncQueueItems,
  putSyncQueueItem,
  type SyncMutationType,
  type SyncQueueItem,
} from "@/lib/offline/offline-db";
import { normalizeLemma } from "@/lib/schemas/story";
import { isSupabaseConfigured, type Database } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

export type SyncStatusPhase = "idle" | "syncing" | "synced";

export interface SyncStatusSnapshot {
  phase: SyncStatusPhase;
  pendingCount: number;
  lastSyncedCount: number;
}

type SyncListener = (snapshot: SyncStatusSnapshot) => void;

const listeners = new Set<SyncListener>();
let currentSnapshot: SyncStatusSnapshot = {
  phase: "idle",
  pendingCount: 0,
  lastSyncedCount: 0,
};
let isFlushing = false;
let syncedResetTimer: ReturnType<typeof setTimeout> | null = null;

function emitSnapshot(next: SyncStatusSnapshot): void {
  currentSnapshot = next;
  for (const listener of listeners) {
    try {
      listener(next);
    } catch {
      // Ignore listener errors
    }
  }
}

export function subscribeSyncStatus(listener: SyncListener): () => void {
  listeners.add(listener);
  listener(currentSnapshot);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshSyncStatusCount(): Promise<number> {
  const items = await getSyncQueueItems();
  emitSnapshot({
    ...currentSnapshot,
    pendingCount: items.length,
  });
  return items.length;
}

export function isOfflineOrNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return true;
  }
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === "TypeError" ||
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("load failed") ||
    msg.includes("err_internet_disconnected") ||
    msg.includes("fetch")
  );
}

export async function enqueueOfflineMutation(
  type: SyncMutationType,
  dedupeKey: string,
  payload: Record<string, unknown>
): Promise<SyncQueueItem> {
  const existing = await getSyncQueueItems();
  const duplicate = existing.find((item) => item.dedupeKey === dedupeKey);

  const item: SyncQueueItem = {
    id: duplicate?.id ?? `${type}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    type,
    dedupeKey,
    payload,
    createdAt: duplicate?.createdAt ?? new Date().toISOString(),
    retries: duplicate?.retries ?? 0,
    status: "pending",
  };

  await putSyncQueueItem(item);
  await refreshSyncStatusCount();
  return item;
}

async function processSingleMutation(item: SyncQueueItem): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Auth required for sync");
  }
  const userId = user.id;

  switch (item.type) {
    case "lesson_completed": {
      const lessonId = String(item.payload.lessonId ?? "");
      const lastScore = Number(item.payload.lastScore ?? 100);
      const estimatedMinutes = Math.max(1, Number(item.payload.estimatedMinutes ?? 5));
      const completedAt = String(item.payload.completedAt ?? item.createdAt);
      const activityDate = String(
        item.payload.activityDate ?? getLocalDateString(new Date(completedAt))
      );

      if (!lessonId) return;

      const { data: existingLesson } = await supabase
        .from("lesson_progress")
        .select("status")
        .eq("user_id", userId)
        .eq("lesson_id", lessonId)
        .maybeSingle();

      const wasCompleted = existingLesson?.status === "completed";

      const { error: progError } = await supabase.from("lesson_progress").upsert(
        {
          user_id: userId,
          lesson_id: lessonId,
          status: "completed",
          current_step: 5,
          last_score: Math.round(lastScore),
          completed_at: completedAt,
          updated_at: completedAt,
        },
        { onConflict: "user_id,lesson_id" }
      );
      if (progError) throw new Error(progError.message);

      if (!wasCompleted) {
        const { data: daily } = await supabase
          .from("daily_activity")
          .select("minutes_studied, lessons_completed, reviews_completed, words_read")
          .eq("user_id", userId)
          .eq("activity_date", activityDate)
          .maybeSingle();

        const { error: dailyErr } = await supabase.from("daily_activity").upsert(
          {
            user_id: userId,
            activity_date: activityDate,
            minutes_studied: (daily?.minutes_studied ?? 0) + estimatedMinutes,
            lessons_completed: (daily?.lessons_completed ?? 0) + 1,
            reviews_completed: daily?.reviews_completed ?? 0,
            words_read: daily?.words_read ?? 0,
          },
          { onConflict: "user_id,activity_date" }
        );
        if (dailyErr) throw new Error(dailyErr.message);
      }

      invalidateLessonCaches();
      break;
    }

    case "srs_card_saved": {
      const frontItalian = String(item.payload.frontItalian ?? "").trim();
      const backEnglish = String(item.payload.backEnglish ?? "").trim();
      const lemma = normalizeLemma(String(item.payload.lemma ?? frontItalian));
      const cardType = (item.payload.cardType as "vocabulary" | "cloze") ?? "vocabulary";
      const contextSentence = item.payload.contextSentence
        ? String(item.payload.contextSentence)
        : undefined;
      const grammarTag = item.payload.grammarTag
        ? String(item.payload.grammarTag)
        : null;

      if (!frontItalian || !backEnglish) return;

      // Deduplicate by lemma or front_italian so offline retries never duplicate cards
      if (lemma) {
        const { data: existing } = await supabase
          .from("srs_cards")
          .select("id")
          .eq("user_id", userId)
          .ilike("lemma", lemma)
          .limit(1);
        if (existing && existing.length > 0) {
          invalidateSrsCaches();
          return;
        }
      }

      const defaults = createNewSrsCardDefaults(new Date(item.createdAt));
      const { error } = await supabase.from("srs_cards").insert({
        user_id: userId,
        card_type: cardType,
        lemma: lemma || frontItalian.toLowerCase(),
        front_italian: frontItalian,
        back_english: backEnglish,
        context_sentence: contextSentence,
        grammar_tag: grammarTag,
        due: defaults.due,
        stability: defaults.stability,
        difficulty: defaults.difficulty,
        elapsed_days: defaults.elapsed_days,
        scheduled_days: defaults.scheduled_days,
        reps: defaults.reps,
        lapses: defaults.lapses,
        state: defaults.state,
      });
      if (error) throw new Error(error.message);
      invalidateSrsCaches();
      break;
    }

    case "srs_card_reviewed": {
      const cardId = String(item.payload.cardId ?? "");
      const rowUpdate = item.payload.rowUpdate as
        | Database["public"]["Tables"]["srs_cards"]["Update"]
        | undefined;
      if (!cardId || !rowUpdate) return;

      const { error } = await supabase
        .from("srs_cards")
        .update(rowUpdate)
        .eq("id", cardId);
      if (error) throw new Error(error.message);
      invalidateSrsCaches();
      break;
    }

    case "story_completed": {
      const storyId = String(item.payload.storyId ?? "");
      const lastSentenceIndex = Number(item.payload.lastSentenceIndex ?? 0);
      const quizScore =
        typeof item.payload.quizScore === "number"
          ? Math.round(item.payload.quizScore)
          : null;
      const wordCount = Math.max(0, Number(item.payload.wordCount ?? 0));
      const trackedMinutes = Math.max(1, Number(item.payload.trackedMinutes ?? 1));
      const completedAt = String(item.payload.completedAt ?? item.createdAt);
      const activityDate = String(
        item.payload.activityDate ?? getLocalDateString(new Date(completedAt))
      );

      if (!storyId) return;

      const { data: existingProgress } = await supabase
        .from("story_progress")
        .select("status")
        .eq("user_id", userId)
        .eq("story_id", storyId)
        .maybeSingle();

      const alreadyCompleted = existingProgress?.status === "completed";

      const { error: progressError } = await supabase.from("story_progress").upsert(
        {
          user_id: userId,
          story_id: storyId,
          status: "completed",
          last_sentence_index: Math.max(0, lastSentenceIndex),
          quiz_score: quizScore,
          completed_at: completedAt,
          updated_at: completedAt,
        },
        { onConflict: "user_id,story_id" }
      );
      if (progressError) throw new Error(progressError.message);

      if (!alreadyCompleted) {
        const { data: existingDaily } = await supabase
          .from("daily_activity")
          .select("minutes_studied, lessons_completed, reviews_completed, words_read")
          .eq("user_id", userId)
          .eq("activity_date", activityDate)
          .maybeSingle();

        const { error: dailyError } = await supabase.from("daily_activity").upsert(
          {
            user_id: userId,
            activity_date: activityDate,
            minutes_studied: (existingDaily?.minutes_studied ?? 0) + trackedMinutes,
            lessons_completed: existingDaily?.lessons_completed ?? 0,
            reviews_completed: existingDaily?.reviews_completed ?? 0,
            words_read: (existingDaily?.words_read ?? 0) + wordCount,
          },
          { onConflict: "user_id,activity_date" }
        );
        if (dailyError) throw new Error(dailyError.message);
      }

      invalidateStoryCaches();
      break;
    }

    case "daily_goal_updated": {
      const settingsObj = item.payload.settings as Record<string, unknown> | undefined;
      if (!settingsObj) return;

      const { error } = await supabase.from("app_settings").upsert(
        {
          user_id: userId,
          settings: settingsObj,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) throw new Error(error.message);
      invalidateGoalCaches();
      break;
    }

    case "study_activity_logged": {
      const activityDate = String(
        item.payload.activityDate ?? getLocalDateString(new Date(item.createdAt))
      );
      const deltaReviews = Math.max(0, Number(item.payload.deltaReviews ?? 0));
      const addedMinutes = Math.max(0, Number(item.payload.addedMinutes ?? 0));

      const { data: existing } = await supabase
        .from("daily_activity")
        .select("minutes_studied, lessons_completed, reviews_completed, words_read")
        .eq("user_id", userId)
        .eq("activity_date", activityDate)
        .maybeSingle();

      const { error } = await supabase.from("daily_activity").upsert(
        {
          user_id: userId,
          activity_date: activityDate,
          minutes_studied: Math.max(1, (existing?.minutes_studied ?? 0) + addedMinutes),
          lessons_completed: existing?.lessons_completed ?? 0,
          reviews_completed: (existing?.reviews_completed ?? 0) + deltaReviews,
          words_read: existing?.words_read ?? 0,
        },
        { onConflict: "user_id,activity_date" }
      );
      if (error) throw new Error(error.message);
      invalidateSrsCaches();
      break;
    }
  }
}

export async function flushSyncQueue(): Promise<{
  synced: number;
  remaining: number;
}> {
  if (typeof window === "undefined") return { synced: 0, remaining: 0 };
  if (isFlushing) {
    return { synced: 0, remaining: currentSnapshot.pendingCount };
  }
  if (!navigator.onLine) {
    const count = await refreshSyncStatusCount();
    return { synced: 0, remaining: count };
  }

  const queue = await getSyncQueueItems();
  if (queue.length === 0) {
    emitSnapshot({ phase: "idle", pendingCount: 0, lastSyncedCount: 0 });
    return { synced: 0, remaining: 0 };
  }

  isFlushing = true;
  if (syncedResetTimer) {
    clearTimeout(syncedResetTimer);
    syncedResetTimer = null;
  }

  let synced = 0;
  emitSnapshot({
    phase: "syncing",
    pendingCount: queue.length,
    lastSyncedCount: 0,
  });

  try {
    for (let i = 0; i < queue.length; i += 1) {
      if (!navigator.onLine) break;
      const item = queue[i]!;
      try {
        await processSingleMutation(item);
        await deleteSyncQueueItem(item.id);
        synced += 1;
        emitSnapshot({
          phase: "syncing",
          pendingCount: queue.length - synced,
          lastSyncedCount: synced,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Sync error";
        const nextRetries = item.retries + 1;
        await putSyncQueueItem({
          ...item,
          retries: nextRetries,
          status: nextRetries >= 5 ? "failed" : "pending",
          lastError: message,
        });
        if (isOfflineOrNetworkError(err)) {
          break;
        }
      }
    }
  } finally {
    isFlushing = false;
  }

  const remainingItems = await getSyncQueueItems();
  const remaining = remainingItems.length;

  if (synced > 0 && remaining === 0) {
    emitSnapshot({
      phase: "synced",
      pendingCount: 0,
      lastSyncedCount: synced,
    });
    syncedResetTimer = setTimeout(() => {
      emitSnapshot({ phase: "idle", pendingCount: 0, lastSyncedCount: 0 });
    }, 2800);
  } else {
    emitSnapshot({
      phase: "idle",
      pendingCount: remaining,
      lastSyncedCount: synced,
    });
  }

  return { synced, remaining };
}
