import type {
  LessonExercise,
  ListenSelectExercise,
  ReadSelectExercise,
  SpeakMicExercise,
  WordBankExercise,
} from "@/lib/lesson/buildExerciseQueue";

export interface ExerciseFallbackOptions {
  noMicMode: boolean;
  noAudioMode: boolean;
}

/**
 * Converts a `speak_mic` exercise into a silent `word_bank` exercise
 * in-place, preserving id, target Italian, Croatian cue, explanation, and full XP.
 */
export function convertSpeakMicToWordBank(
  exercise: SpeakMicExercise
): WordBankExercise {
  const targetTokens =
    exercise.fallbackTokens.length > 0
      ? exercise.fallbackTokens
      : exercise.targetItalian
          .replace(/[.,!?;:"«»()]/g, "")
          .trim()
          .split(/\s+/)
          .filter(Boolean);

  const bankTokens =
    exercise.fallbackBankTokens.length > 0
      ? exercise.fallbackBankTokens
      : targetTokens;

  return {
    id: exercise.id,
    type: "word_bank",
    prompt: "Složi talijansku rečenicu",
    cueCroatian: exercise.cueCroatian,
    targetItalian: exercise.targetItalian,
    acceptableVariants: exercise.acceptableVariants,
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
    return convertSpeakMicToWordBank(exercise);
  }
  if (exercise.type === "listen_select" && options.noAudioMode) {
    return convertListenSelectToReadSelect(exercise);
  }
  return exercise;
}
