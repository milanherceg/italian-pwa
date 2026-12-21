/**
 * Helpers for resolving Croatian learner-facing strings from lesson/story objects.
 * Always prefers Croatian-named fields (`*Hr`, `croatian*`, `whyExplanation`)
 * over legacy `english*` / `explanationEnglish` keys when multiple exist.
 */

function pickNonEmptyString(
  record: unknown,
  keys: readonly string[]
): string {
  if (!record || typeof record !== "object") return "";
  const obj = record as Record<string, unknown>;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val;
    }
  }
  return "";
}

export function getVocabMeaningHr(item: unknown): string {
  return pickNonEmptyString(item, ["meaningHr", "croatian", "translationHr", "english"]);
}

export function getVocabExampleHr(item: unknown): string {
  return pickNonEmptyString(item, ["exampleHr", "exampleCroatian", "exampleEnglish"]);
}

export function getMatchingPairHr(pair: unknown): string {
  return pickNonEmptyString(pair, ["meaningHr", "croatian", "translationHr", "english"]);
}

export function getGrammarExampleHr(example: unknown): string {
  return pickNonEmptyString(example, ["croatian", "translationHr", "english"]);
}

export function getDialogueLineHr(line: unknown): string {
  return pickNonEmptyString(line, ["croatian", "translationHr", "english"]);
}

export function getTokenMeaningHr(token: unknown): string {
  return pickNonEmptyString(token, ["contextualMeaningHr", "croatian", "contextualMeaning"]);
}

export function getDrillTranslationHr(drill: unknown): string {
  return pickNonEmptyString(drill, [
    "croatianTranslation",
    "translationHr",
    "croatian",
    "englishTranslation",
  ]);
}

export function getDrillExplanationHr(drill: unknown): string {
  return pickNonEmptyString(drill, [
    "whyExplanation",
    "explanationHr",
    "explanationCroatian",
    "explanationEnglish",
  ]);
}

export function getRecallCueHr(drill: unknown): string {
  return pickNonEmptyString(drill, ["croatianCue", "cueHr", "englishCue"]);
}

export function getStorySentenceHr(sentence: unknown): string {
  return pickNonEmptyString(sentence, [
    "croatian",
    "translationHr",
    "croatianTranslation",
    "english",
  ]);
}

export function getStoryExplanationHr(question: unknown): string {
  return pickNonEmptyString(question, [
    "explanationHr",
    "explanationCroatian",
    "explanationEnglish",
  ]);
}
