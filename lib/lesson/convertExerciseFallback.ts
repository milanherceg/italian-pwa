import { expandTargetVariants } from "@/lib/italian/answer-grader";
import type {
  LessonExercise,
  ListenSelectExercise,
  ReadSelectExercise,
  SpeakMicExercise,
  TypeOpenExercise,
  WordBankExercise,
} from "@/lib/lesson/buildExerciseQueue";
import { isOpenTaskInstructionHr } from "@/lib/lesson/open-prompt-detection";
import { extractSingleSentencePair } from "@/lib/lesson/sentence-pair";

export interface ExerciseFallbackOptions {
  noMicMode: boolean;
  noAudioMode: boolean;
  /** Optional lesson-contextual Croatian translations used when falling back to 4-option multiple choice. */
  distractorPool?: readonly string[];
}

const DEFAULT_CROATIAN_DISTRACTORS = [
  "Oprostite, možete li to ponoviti?",
  "Gdje se nalazi najbliža stanica?",
  "Jedan espresso za šankom, molim.",
  "Koliko košta ova karta?",
  "Vidimo se sutra ujutro.",
  "Hvala vam puno na pomoći.",
];

function tokenizeItalian(sentence: string): string[] {
  return sentence
    .replace(/[.,!?;:"«»()]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function deterministicShuffleBySeed<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) | 0;
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function buildTypeOpenFallback(exercise: SpeakMicExercise): TypeOpenExercise {
  return {
    id: exercise.id,
    type: "type_open",
    prompt: "Napiši odgovor na talijanskom",
    taskPromptHr: exercise.cueCroatian,
    sampleAnswerIt: exercise.targetItalian,
    sampleAnswerHr: exercise.sampleAnswerHr,
    acceptableVariants: exercise.acceptableVariants,
    whyExplanation: exercise.whyExplanation,
  };
}

/**
 * Converts a `speak_mic` exercise when `noMicMode` is active:
 * - Case A: If an exact 1:1 Croatian translation (`sampleAnswerHr`, or a literal
 *   non-imperative `cueCroatian`) exists and aligns to a single sentence,
 *   converts cleanly into a `word_bank` using that exact translation.
 * - Case B: If the cue is an open-ended meta-instruction without a dedicated
 *   `sampleAnswerHr`, NEVER builds a mismatched `word_bank`; instead converts
 *   into a `type_open` written-response exercise.
 */
export function convertSpeakMicToWordBank(
  exercise: SpeakMicExercise,
  distractorPool: readonly string[] = []
): WordBankExercise | ReadSelectExercise | TypeOpenExercise {
  const explicitSampleHr = exercise.sampleAnswerHr?.trim();
  const hasExplicitTranslation =
    Boolean(explicitSampleHr) &&
    !isOpenTaskInstructionHr(explicitSampleHr!, exercise.targetItalian);

  if (!hasExplicitTranslation && isOpenTaskInstructionHr(exercise.cueCroatian, exercise.targetItalian)) {
    return buildTypeOpenFallback(exercise);
  }

  const translationForBank = hasExplicitTranslation
    ? explicitSampleHr!
    : exercise.cueCroatian;

  const pair = extractSingleSentencePair(
    exercise.targetItalian,
    translationForBank
  );

  if (!pair) {
    if (isOpenTaskInstructionHr(exercise.cueCroatian, exercise.targetItalian)) {
      return buildTypeOpenFallback(exercise);
    }
    const targetHr = translationForBank.trim();
    const seen = new Set<string>([targetHr.toLowerCase()]);
    const distractors: string[] = [];

    for (const candidate of [...distractorPool, ...DEFAULT_CROATIAN_DISTRACTORS]) {
      const trimmed = candidate.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      distractors.push(trimmed);
      if (distractors.length >= 3) break;
    }

    return {
      id: exercise.id,
      type: "read_select",
      prompt: "Odaberi točan prijevod",
      italianText: exercise.targetItalian,
      answerCroatian: translationForBank,
      options: deterministicShuffleBySeed(
        [translationForBank, ...distractors],
        `${exercise.id}-mc`
      ),
      whyExplanation: exercise.whyExplanation,
    };
  }

  const wasReduced = pair.italian !== exercise.targetItalian.trim();
  const targetTokens =
    !wasReduced && exercise.fallbackTokens.length > 0
      ? exercise.fallbackTokens
      : tokenizeItalian(pair.italian);

  let bankTokens: string[];
  if (!wasReduced && exercise.fallbackBankTokens.length > 0) {
    bankTokens = exercise.fallbackBankTokens;
  } else {
    const fullLower = new Set(
      tokenizeItalian(exercise.targetItalian).map((t) => t.toLowerCase())
    );
    const extraDistractors = exercise.fallbackBankTokens
      .filter((t) => !fullLower.has(t.toLowerCase()))
      .slice(0, 3);
    bankTokens = deterministicShuffleBySeed(
      [...targetTokens, ...extraDistractors],
      `${exercise.id}-wb`
    );
  }

  return {
    id: exercise.id,
    type: "word_bank",
    prompt: "Složi talijansku rečenicu",
    cueCroatian: pair.croatian,
    targetItalian: pair.italian,
    acceptableVariants: wasReduced
      ? expandTargetVariants(pair.italian)
      : exercise.acceptableVariants,
    targetTokens,
    bankTokens,
    whyExplanation: exercise.whyExplanation,
  };
}

/**
 * Converts a `listen_select` exercise into a silent visual `read_select`
 * exercise in-place, showing the Italian sentence as readable text.
 */
export function convertListenSelectToReadSelect(
  exercise: ListenSelectExercise
): ReadSelectExercise {
  return {
    id: exercise.id,
    type: "read_select",
    prompt: "Odaberi točan prijevod",
    italianText: exercise.audioTextItalian,
    answerCroatian: exercise.answerCroatian,
    options: exercise.options,
    whyExplanation: exercise.whyExplanation,
  };
}

/**
 * Pure in-place converter that transforms an exercise item according to
 * active session accessibility modes (`noMicMode`, `noAudioMode`).
 */
export function convertExerciseFallback(
  exercise: LessonExercise,
  options: ExerciseFallbackOptions
): LessonExercise {
  if (exercise.type === "speak_mic" && options.noMicMode) {
    return convertSpeakMicToWordBank(exercise, options.distractorPool);
  }
  if (exercise.type === "listen_select" && options.noAudioMode) {
    return convertListenSelectToReadSelect(exercise);
  }
  return exercise;
}
