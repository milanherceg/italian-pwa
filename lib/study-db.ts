import { getLocalDateString } from "@/lib/date";
import { createNewSrsCardDefaults } from "@/lib/fsrs";
import type { RepairClozeCard } from "@/lib/schemas/evaluate";
import { normalizeLemma } from "@/lib/schemas/story";
import type { NativeLanguage } from "@/lib/settings";
import { createClient } from "@/lib/supabase/client";

async function requireAuthUserId(
  supabase: ReturnType<typeof createClient>
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Authentication required. Please sign in again.");
  }

  return user.id;
}

export interface SaveVocabularyTokenInput {
  cardType?: "vocabulary" | "cloze";
  lemma: string;
  frontItalian: string;
  backEnglish: string;
  backTranslation?: string;
  contextSentence?: string;
  grammarTag?: string;
  nativeLanguage?: NativeLanguage;
}

export async function saveVocabularyCardToSrs(
  input: SaveVocabularyTokenInput
): Promise<void> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const defaults = createNewSrsCardDefaults(new Date());
  const lang = input.nativeLanguage ?? "en";
  const backTranslations: Record<string, string> =
    input.backTranslation && lang !== "en"
      ? { en: input.backEnglish, [lang]: input.backTranslation }
      : { [lang]: input.backEnglish };

  const { error } = await supabase.from("srs_cards").insert({
    user_id: userId,
    card_type: input.cardType ?? "vocabulary",
    lemma: input.lemma,
    front_italian: input.frontItalian,
    back_english: input.backEnglish,
    back_translations: backTranslations,
    context_sentence: input.contextSentence,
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
}

export async function saveRepairClozeCardsToSrs(
  cards: readonly RepairClozeCard[],
  nativeLanguage: NativeLanguage = "en"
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
    back_translations: { [nativeLanguage]: card.backEnglish },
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

  return rows.length;
}

export async function updateLessonStepProgress(
  lessonId: string,
  currentStep: number
): Promise<void> {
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
}

export async function completeLessonAndIncrementActivity(params: {
  lessonId: string;
  lastScore: number;
  estimatedMinutes: number;
}): Promise<void> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const now = new Date();
  const nowIso = now.toISOString();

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

  const today = getLocalDateString(now);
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
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const now = params.now ?? new Date();
  const today = getLocalDateString(now);
  const deltaReviews = params.deltaReviews ?? 1;
  const addedMinutes = params.addedMinutes ?? 0;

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
      back_english: "I would like (polite conditional of volere)",
      back_translations: {
        en: "I would like (polite conditional of volere)",
        hr: "želio/la bih (uljudni kondicional glagola volere)",
      },
      context_sentence: "Buongiorno, vorrei un caffè macchiato, per favore.",
      grammar_tag: "polite_requests",
    },
    {
      card_type: "cloze" as const,
      lemma: "acqua",
      front_italian: "Per me ___ acqua naturale al banco, grazie.",
      back_english: "un' — feminine vowel elision before acqua",
      back_translations: {
        en: "un' — feminine vowel elision before acqua",
        hr: "un' — elizija ženskog neodređenog člana ispred acqua",
      },
      context_sentence: "Per me un'acqua naturale al banco, grazie.",
      grammar_tag: "singular_articles",
    },
    {
      card_type: "vocabulary" as const,
      lemma: "il binario",
      front_italian: "il binario",
      back_english: "the train platform / track",
      back_translations: {
        en: "the train platform / track",
        hr: "peron / željeznički kolosijek",
      },
      context_sentence: "Il treno regionale parte dal binario quattro.",
      grammar_tag: "travel_lexicon",
    },
    {
      card_type: "mistake_repair" as const,
      lemma: "aspettare",
      front_italian: "Mentre ___ il treno, ho letto le notizie. (1st sg. past)",
      back_english: "aspettavo — ongoing background action after mentre (imperfetto)",
      back_translations: {
        en: "aspettavo — ongoing background action after mentre (imperfetto)",
        hr: "aspettavo — trajna radnja u pozadini nakon mentre (imperfetto)",
      },
      context_sentence: "Mentre aspettavo il treno, ho letto le notizie.",
      grammar_tag: "imperfetto",
    },
    {
      card_type: "mistake_repair" as const,
      lemma: "arrivare",
      front_italian: "Elena ___ in ufficio alle nove e venti. (passato prossimo)",
      back_english: "è arrivata — motion verb with essere + feminine singular -a",
      back_translations: {
        en: "è arrivata — motion verb with essere + feminine singular -a",
        hr: "è arrivata — glagol kretanja uz essere + ženski rod jednine -a",
      },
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
  return starterCards.length;
}

export interface SaveReaderTokenToSrsInput {
  lemma: string;
  surface: string;
  contextualMeaning: string;
  englishMeaning?: string;
  contextSentence: string;
  grammarNote?: string;
  nativeLanguage?: NativeLanguage;
}

/**
 * Inserts a vocabulary card from the Graded Reader into `public.srs_cards`,
 * avoiding duplicates when a card with the same normalized `lemma` already exists.
 */
export async function saveReaderTokenToSrs(
  input: SaveReaderTokenToSrsInput
): Promise<{ alreadyExists: boolean }> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const normLemma = normalizeLemma(input.lemma || input.surface);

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
      return { alreadyExists: true };
    }
  }

  const defaults = createNewSrsCardDefaults(new Date());
  const lang = input.nativeLanguage ?? "en";
  const meaning = input.contextualMeaning.trim();
  const englishMeaning = input.englishMeaning?.trim();
  const backEnglish = englishMeaning || meaning;
  const backTranslations: Record<string, string> =
    englishMeaning && lang !== "en"
      ? { en: englishMeaning, [lang]: meaning }
      : { [lang]: meaning };
  const { error: insertError } = await supabase.from("srs_cards").insert({
    user_id: userId,
    card_type: "vocabulary",
    lemma: normLemma || input.surface.trim().toLowerCase(),
    front_italian: input.surface.trim(),
    back_english: backEnglish,
    back_translations: backTranslations,
    context_sentence: input.contextSentence.trim(),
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

  return { alreadyExists: false };
}

/**
 * Upserts a normalized lemma into `public.known_words`.
 */
export async function markLemmaKnown(lemma: string): Promise<string> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const normLemma = normalizeLemma(lemma);
  if (!normLemma) {
    throw new Error("Cannot mark an empty lemma as known.");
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
  }
}

/**
 * Marks a story completed with its comprehension quiz score and increments
 * `public.daily_activity.words_read` (plus study minutes) using local `YYYY-MM-DD`.
 */
export async function completeStoryAndIncrementWordsRead(params: {
  storyId: string;
  lastSentenceIndex: number;
  quizScore: number;
  wordCount: number;
}): Promise<void> {
  const supabase = createClient();
  const userId = await requireAuthUserId(supabase);
  const now = new Date();
  const nowIso = now.toISOString();

  const { error: progressError } = await supabase.from("story_progress").upsert(
    {
      user_id: userId,
      story_id: params.storyId,
      status: "completed",
      last_sentence_index: Math.max(0, params.lastSentenceIndex),
      quiz_score: Math.round(params.quizScore),
      completed_at: nowIso,
      updated_at: nowIso,
    },
    { onConflict: "user_id,story_id" }
  );

  if (progressError) {
    throw new Error(progressError.message);
  }

  const today = getLocalDateString(now);
  const { data: existingDaily, error: fetchError } = await supabase
    .from("daily_activity")
    .select("minutes_studied, lessons_completed, reviews_completed, words_read")
    .eq("user_id", userId)
    .eq("activity_date", today)
    .maybeSingle();

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const estimatedReadMinutes = Math.max(1, Math.round(params.wordCount / 95));

  const { error: dailyError } = await supabase.from("daily_activity").upsert(
    {
      user_id: userId,
      activity_date: today,
      minutes_studied:
        (existingDaily?.minutes_studied ?? 0) + estimatedReadMinutes,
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
}
