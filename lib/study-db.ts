import { getLocalDateString } from "@/lib/date";
import { createNewSrsCardDefaults } from "@/lib/fsrs";
import {
  invalidateLessonCaches,
  invalidateSrsCaches,
  invalidateStoryCaches,
} from "@/lib/cache/tab-cache";
import type { RepairClozeCard } from "@/lib/schemas/evaluate";
import { normalizeLemma } from "@/lib/schemas/story";
import { saveSrsCardContextMeta } from "@/lib/srs-context-cache";
import {
  enqueueOfflineMutation,
  isOfflineOrNetworkError,
} from "@/lib/offline/sync-queue";
import { createClient } from "@/lib/supabase/client";

async function requireAuthUserId(
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Potrebna je prijava. Prijavi se ponovno.");
  }

  return user.id;
}

export interface SaveVocabularyTokenInput {
  cardType?: "vocabulary" | "cloze";
  lemma: string;
  frontItalian: string;
  backEnglish: string;
  contextSentence?: string;
  grammarTag?: string;
  exampleIt?: string;
  exampleHr?: string;
  sourceLabel?: string;
}

export async function saveVocabularyCardToSrs(
  input: SaveVocabularyTokenInput
): Promise<void> {
  const resolvedExampleIt =
    input.exampleIt?.trim() || input.contextSentence?.trim() || undefined;

  const queueFallback = async () => {
    const normLemma = normalizeLemma(input.lemma || input.frontItalian);
    await enqueueOfflineMutation(
      "srs_card_saved",
      `srs_card_saved:${normLemma}:${input.frontItalian.trim().toLowerCase()}`,
      {
        cardType: input.cardType ?? "vocabulary",
        lemma: normLemma || input.lemma,
        frontItalian: input.frontItalian.trim(),
        backEnglish: input.backEnglish.trim(),
        contextSentence: resolvedExampleIt,
        grammarTag: input.grammarTag ?? null,
      }
    );
    saveSrsCardContextMeta({
      frontItalian: input.frontItalian,
      lemma: input.lemma,
      exampleIt: resolvedExampleIt,
      exampleHr: input.exampleHr,
      sourceLabel: input.sourceLabel,
    });
    invalidateSrsCaches();
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await queueFallback();
    return;
  }

  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);
    const defaults = createNewSrsCardDefaults(new Date());

    const { error } = await supabase.from("srs_cards").insert({
      user_id: userId,
      card_type: input.cardType ?? "vocabulary",
      lemma: input.lemma,
      front_italian: input.frontItalian,
      back_english: input.backEnglish,
      context_sentence: resolvedExampleIt,
      grammar_tag: input.grammarTag ?? null,
      due: defaults.due,
      stability: defaults.stability,
      difficulty: defaults.difficulty,
      elapsed_days: defaults.elapsed_days,
      scheduled_days: defaults.scheduled_days,
      reps: defaults.reps,
      lapses: defaults.lapses,
      state: defaults.state,
    });

    if (error) {
      throw new Error(error.message);
    }
    saveSrsCardContextMeta({
      frontItalian: input.frontItalian,
      lemma: input.lemma,
      exampleIt: resolvedExampleIt,
      exampleHr: input.exampleHr,
      sourceLabel: input.sourceLabel,
    });
    invalidateSrsCaches();
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      await queueFallback();
      return;
    }
    throw err;
  }
}

export async function saveRepairClozeCardsToSrs(
  cards: readonly RepairClozeCard[]
): Promise<number> {
  if (cards.length === 0) {
    return 0;
  }

  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const defaults = createNewSrsCardDefaults(new Date());

  const rows = cards.map((card) => ({
    user_id: userId,
    card_type: "mistake_repair" as const,
    lemma: card.lemma,
    front_italian: card.frontItalian,
    back_english: card.backEnglish,
    context_sentence: card.contextSentence,
    grammar_tag: card.grammarTag,
    due: defaults.due,
    stability: defaults.stability,
    difficulty: defaults.difficulty,
    elapsed_days: defaults.elapsed_days,
    scheduled_days: defaults.scheduled_days,
    reps: defaults.reps,
    lapses: defaults.lapses,
    state: defaults.state,
  }));

  const { error } = await supabase.from("srs_cards").insert(rows);
  if (error) {
    throw new Error(error.message);
  }

  invalidateSrsCaches();
  return rows.length;
}

export async function updateLessonStepProgress(
  lessonId: string,
  currentStep: number
): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);

    const { data: existing } = await supabase
      .from("lesson_progress")
      .select("status, current_step")
      .eq("user_id", userId)
      .eq("lesson_id", lessonId)
      .maybeSingle();

    if (existing?.status === "completed") {
      return;
    }

    const nextStep = Math.max(existing?.current_step ?? 1, currentStep);
    await supabase.from("lesson_progress").upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        status: "in_progress",
        current_step: nextStep,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" }
    );
  } catch {
    // Safe no-op when offline
  }
}

export async function completeLessonAndIncrementActivity(params: {
  lessonId: string;
  lastScore: number;
  estimatedMinutes: number;
}): Promise<void> {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = getLocalDateString(now);

  const queueFallback = async () => {
    await enqueueOfflineMutation(
      "lesson_completed",
      `lesson_completed:${params.lessonId}:${today}`,
      {
        lessonId: params.lessonId,
        lastScore: Math.round(params.lastScore),
        estimatedMinutes: Math.max(1, params.estimatedMinutes),
        completedAt: nowIso,
        activityDate: today,
      }
    );
    invalidateLessonCaches();
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await queueFallback();
    return;
  }

  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);

    const { error: progressError } = await supabase.from("lesson_progress").upsert(
      {
        user_id: userId,
        lesson_id: params.lessonId,
        status: "completed",
        current_step: 5,
        last_score: Math.round(params.lastScore),
        completed_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id,lesson_id" }
    );

    if (progressError) {
      throw new Error(progressError.message);
    }

    const { data: existingDaily, error: dailyFetchError } = await supabase
      .from("daily_activity")
      .select("minutes_studied, lessons_completed, reviews_completed, words_read")
      .eq("user_id", userId)
      .eq("activity_date", today)
      .maybeSingle();

    if (dailyFetchError) {
      throw new Error(dailyFetchError.message);
    }

    const { error: dailyUpsertError } = await supabase
      .from("daily_activity")
      .upsert(
        {
          user_id: userId,
          activity_date: today,
          minutes_studied:
            (existingDaily?.minutes_studied ?? 0) +
            Math.max(1, params.estimatedMinutes),
          lessons_completed: (existingDaily?.lessons_completed ?? 0) + 1,
          reviews_completed: existingDaily?.reviews_completed ?? 0,
          words_read: existingDaily?.words_read ?? 0,
        },
        { onConflict: "user_id,activity_date" }
      );

    if (dailyUpsertError) {
      throw new Error(dailyUpsertError.message);
    }
    invalidateLessonCaches();
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      await queueFallback();
      return;
    }
    throw err;
  }
}

/**
 * Records a completed FSRS review card into `public.daily_activity` using the
 * local `YYYY-MM-DD` date string (`getLocalDateString`), incrementing
 * `reviews_completed` by `deltaReviews` and ensuring `minutes_studied` is at
 * least 1 (plus `addedMinutes`) so today's activity dot always lights up.
 */
export async function recordReviewActivity(params: {
  deltaReviews?: number;
  addedMinutes?: number;
  now?: Date;
} = {}): Promise<void> {
  const now = params.now ?? new Date();
  const today = getLocalDateString(now);
  const deltaReviews = params.deltaReviews ?? 1;
  const addedMinutes = params.addedMinutes ?? 0;

  const queueFallback = async () => {
    await enqueueOfflineMutation(
      "study_activity_logged",
      `study_activity_logged:${today}:${now.getTime()}`,
      {
        activityDate: today,
        deltaReviews,
        addedMinutes,
      }
    );
    invalidateSrsCaches();
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await queueFallback();
    return;
  }

  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);

    const { data: existing, error: fetchError } = await supabase
      .from("daily_activity")
      .select("minutes_studied, lessons_completed, reviews_completed, words_read")
      .eq("user_id", userId)
      .eq("activity_date", today)
      .maybeSingle();

    if (fetchError) {
      console.error("[daily_activity] Failed to fetch today's row:", fetchError);
      throw new Error(`Failed to read daily_activity: ${fetchError.message}`);
    }

    const prevMinutes = existing?.minutes_studied ?? 0;
    const nextMinutes = Math.max(1, prevMinutes + addedMinutes);
    const nextReviews = (existing?.reviews_completed ?? 0) + deltaReviews;

    const { error: upsertError } = await supabase.from("daily_activity").upsert(
      {
        user_id: userId,
        activity_date: today,
        minutes_studied: nextMinutes,
        lessons_completed: existing?.lessons_completed ?? 0,
        reviews_completed: nextReviews,
        words_read: existing?.words_read ?? 0,
      },
      { onConflict: "user_id,activity_date" }
    );

    if (upsertError) {
      console.error("[daily_activity] Failed to upsert today's row:", upsertError);
      throw new Error(`Failed to update daily_activity: ${upsertError.message}`);
    }
    invalidateSrsCaches();
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      await queueFallback();
      return;
    }
    throw err;
  }
}

/**
 * Optional starter Italian A1–A2 deck seeder so a brand-new user with 0 cards
 * in `public.srs_cards` can immediately test `/review` and `/review/session`.
 */
export async function seedStarterSrsDeck(): Promise<number> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const defaults = createNewSrsCardDefaults(new Date());

  const starterCards = [
    {
      card_type: "vocabulary" as const,
      lemma: "vorrei",
      front_italian: "vorrei",
      back_english: "želio/la bih (uljudni kondicional glagola volere)",
      context_sentence: "Buongiorno, vorrei un caffè macchiato, per favore.",
      grammar_tag: "polite_requests",
    },
    {
      card_type: "cloze" as const,
      lemma: "acqua",
      front_italian: "Per me ___ acqua naturale al banco, grazie.",
      back_english: "un' — elizija ženskog neodređenog člana ispred acqua",
      context_sentence: "Per me un'acqua naturale al banco, grazie.",
      grammar_tag: "singular_articles",
    },
    {
      card_type: "vocabulary" as const,
      lemma: "il binario",
      front_italian: "il binario",
      back_english: "peron / željeznički kolosijek",
      context_sentence: "Il treno regionale parte dal binario quattro.",
      grammar_tag: "travel_lexicon",
    },
    {
      card_type: "mistake_repair" as const,
      lemma: "aspettare",
      front_italian: "Mentre ___ il treno, ho letto le notizie. (1. l. jd. prošlo)",
      back_english: "aspettavo — trajna radnja u pozadini nakon mentre (imperfetto)",
      context_sentence: "Mentre aspettavo il treno, ho letto le notizie.",
      grammar_tag: "imperfetto",
    },
    {
      card_type: "mistake_repair" as const,
      lemma: "arrivare",
      front_italian: "Elena ___ in ufficio alle nove e venti. (passato prossimo)",
      back_english: "è arrivata — glagol kretanja uz essere + ženski rod jednine -a",
      context_sentence: "Elena è arrivata in ufficio alle nove e venti.",
      grammar_tag: "essere_vs_avere",
    },
  ].map((item) => ({
    ...item,
    user_id: userId,
    due: defaults.due,
    stability: defaults.stability,
    difficulty: defaults.difficulty,
    elapsed_days: defaults.elapsed_days,
    scheduled_days: defaults.scheduled_days,
    reps: defaults.reps,
    lapses: defaults.lapses,
    state: defaults.state,
  }));

  const { error } = await supabase.from("srs_cards").insert(starterCards);
  if (error) {
    throw new Error(error.message);
  }
  invalidateSrsCaches();
  return starterCards.length;
}

export interface SaveReaderTokenToSrsInput {
  lemma: string;
  surface: string;
  contextualMeaning: string;
  contextSentence: string;
  grammarNote?: string;
  exampleIt?: string;
  exampleHr?: string;
  sourceLabel?: string;
}

/**
 * Inserts a vocabulary card from the Graded Reader into `public.srs_cards`,
 * avoiding duplicates when a card with the same normalized `lemma` already exists.
 */
export async function saveReaderTokenToSrs(
  input: SaveReaderTokenToSrsInput
): Promise<{ alreadyExists: boolean }> {
  const normLemma = normalizeLemma(input.lemma || input.surface);
  const resolvedExampleIt =
    input.exampleIt?.trim() || input.contextSentence.trim();

  const queueFallback = async () => {
    const key = normLemma || input.surface.trim().toLowerCase();
    await enqueueOfflineMutation(
      "srs_card_saved",
      `srs_card_saved:${key}:${input.surface.trim().toLowerCase()}`,
      {
        cardType: "vocabulary",
        lemma: key,
        frontItalian: input.surface.trim(),
        backEnglish: input.contextualMeaning.trim(),
        contextSentence: resolvedExampleIt,
        grammarTag: input.grammarNote?.trim() || null,
      }
    );
    saveSrsCardContextMeta({
      frontItalian: input.surface,
      lemma: key,
      exampleIt: resolvedExampleIt,
      exampleHr: input.exampleHr,
      sourceLabel: input.sourceLabel,
    });
    invalidateSrsCaches();
    return { alreadyExists: false };
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return queueFallback();
  }

  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);

    if (normLemma) {
      const { data: existing, error: lookupError } = await supabase
        .from("srs_cards")
        .select("id")
        .ilike("lemma", normLemma)
        .limit(1);

      if (lookupError) {
        throw new Error(lookupError.message);
      }

      if (existing && existing.length > 0) {
        saveSrsCardContextMeta({
          cardId: existing[0]!.id,
          frontItalian: input.surface,
          lemma: normLemma,
          exampleIt: resolvedExampleIt,
          exampleHr: input.exampleHr,
          sourceLabel: input.sourceLabel,
        });
        return { alreadyExists: true };
      }
    }

    const defaults = createNewSrsCardDefaults(new Date());
    const meaning = input.contextualMeaning.trim();
    const { error: insertError } = await supabase.from("srs_cards").insert({
      user_id: userId,
      card_type: "vocabulary",
      lemma: normLemma || input.surface.trim().toLowerCase(),
      front_italian: input.surface.trim(),
      back_english: meaning,
      context_sentence: resolvedExampleIt,
      grammar_tag: input.grammarNote?.trim() || null,
      due: defaults.due,
      stability: defaults.stability,
      difficulty: defaults.difficulty,
      elapsed_days: defaults.elapsed_days,
      scheduled_days: defaults.scheduled_days,
      reps: defaults.reps,
      lapses: defaults.lapses,
      state: defaults.state,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }

    saveSrsCardContextMeta({
      frontItalian: input.surface,
      lemma: normLemma || input.surface.trim().toLowerCase(),
      exampleIt: resolvedExampleIt,
      exampleHr: input.exampleHr,
      sourceLabel: input.sourceLabel,
    });
    invalidateSrsCaches();
    return { alreadyExists: false };
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      return queueFallback();
    }
    throw err;
  }
}

/**
 * Upserts a normalized lemma into `public.known_words`.
 */
export async function markLemmaKnown(lemma: string): Promise<string> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const normLemma = normalizeLemma(lemma);
  if (!normLemma) {
    throw new Error("Nije moguće označiti praznu riječ kao poznatu.");
  }

  const { error } = await supabase.from("known_words").upsert(
    {
      user_id: userId,
      lemma: normLemma,
      marked_at: new Date().toISOString(),
    },
    { onConflict: "user_id,lemma" }
  );

  if (error) {
    throw new Error(error.message);
  }

  invalidateStoryCaches();
  return normLemma;
}

/**
 * Updates `public.story_progress.last_sentence_index` as the learner reads or
 * listens through a story without downgrading an already `'completed'` status.
 */
export async function updateStoryReadingProgress(
  storyId: string,
  lastSentenceIndex: number
): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);
    const safeIndex = Math.max(0, lastSentenceIndex);
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from("story_progress")
      .select("status")
      .eq("user_id", userId)
      .eq("story_id", storyId)
      .maybeSingle();

    const nextStatus =
      existing?.status === "completed" ? "completed" : "in_progress";

    const { error } = await supabase.from("story_progress").upsert(
      {
        user_id: userId,
        story_id: storyId,
        status: nextStatus,
        last_sentence_index: safeIndex,
        updated_at: nowIso,
      },
      { onConflict: "user_id,story_id" }
    );

    if (error) {
      console.error("[story_progress] Failed to save sentence index:", error);
    } else {
      invalidateStoryCaches();
    }
  } catch {
    // Safe no-op when offline
  }
}

/**
 * Marks a story completed with its comprehension quiz score and increments
 * `public.daily_activity.words_read` (plus study minutes) using local `YYYY-MM-DD`.
 */
export async function completeStoryAndIncrementWordsRead(params: {
  storyId: string;
  lastSentenceIndex: number;
  quizScore?: number | null;
  wordCount: number;
  activeSeconds?: number;
}): Promise<{ alreadyCompleted: boolean }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = getLocalDateString(now);
  const trackedMinutes =
    typeof params.activeSeconds === "number" && params.activeSeconds > 0
      ? Math.max(1, Math.min(60, Math.round(params.activeSeconds / 60)))
      : Math.max(1, Math.round(params.wordCount / 95));

  const queueFallback = async () => {
    await enqueueOfflineMutation(
      "story_completed",
      `story_completed:${params.storyId}`,
      {
        storyId: params.storyId,
        lastSentenceIndex: Math.max(0, params.lastSentenceIndex),
        quizScore:
          params.quizScore !== undefined && params.quizScore !== null
            ? Math.round(params.quizScore)
            : null,
        wordCount: Math.max(0, params.wordCount),
        trackedMinutes,
        completedAt: nowIso,
        activityDate: today,
      }
    );
    invalidateStoryCaches();
    return { alreadyCompleted: false };
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return queueFallback();
  }

  try {
    const supabase = createClient();
    const userId = await requireAuthUserId(supabase);

    const { data: existingProgress } = await supabase
      .from("story_progress")
      .select("status, quiz_score")
      .eq("user_id", userId)
      .eq("story_id", params.storyId)
      .maybeSingle();

    const alreadyCompleted = existingProgress?.status === "completed";
    const nextQuizScore =
      params.quizScore !== undefined && params.quizScore !== null
        ? Math.round(params.quizScore)
        : existingProgress?.quiz_score ?? null;

    const { error: progressError } = await supabase.from("story_progress").upsert(
      {
        user_id: userId,
        story_id: params.storyId,
        status: "completed",
        last_sentence_index: Math.max(0, params.lastSentenceIndex),
        quiz_score: nextQuizScore,
        completed_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id,story_id" }
    );

    if (progressError) {
      throw new Error(progressError.message);
    }

    if (alreadyCompleted) {
      return { alreadyCompleted: true };
    }

    const { data: existingDaily, error: fetchError } = await supabase
      .from("daily_activity")
      .select("minutes_studied, lessons_completed, reviews_completed, words_read")
      .eq("user_id", userId)
      .eq("activity_date", today)
      .maybeSingle();

    if (fetchError) {
      throw new Error(fetchError.message);
    }

    const { error: dailyError } = await supabase.from("daily_activity").upsert(
      {
        user_id: userId,
        activity_date: today,
        minutes_studied:
          (existingDaily?.minutes_studied ?? 0) + trackedMinutes,
        lessons_completed: existingDaily?.lessons_completed ?? 0,
        reviews_completed: existingDaily?.reviews_completed ?? 0,
        words_read:
          (existingDaily?.words_read ?? 0) + Math.max(0, params.wordCount),
      },
      { onConflict: "user_id,activity_date" }
    );

    if (dailyError) {
      throw new Error(dailyError.message);
    }

    invalidateStoryCaches();
    return { alreadyCompleted: false };
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      return queueFallback();
    }
    throw err;
  }
}
