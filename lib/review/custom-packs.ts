import {
  cleanTargetForDisplay,
  expandTargetVariants,
} from "@/lib/italian/answer-grader";
import { extractSingleSentencePair } from "@/lib/lesson/sentence-pair";
import type {
  FillBlankExercise,
  LessonExercise,
  MatchPairsExercise,
  SpeakMicExercise,
  WordBankExercise,
} from "@/lib/lesson/buildExerciseQueue";
import type { CefrLevel } from "@/lib/types";

export interface CustomPackPhrase {
  italian: string;
  croatian: string;
  usageNote: string;
  variant?: string;
}

export interface CustomPackDrill {
  sentenceWithBlank: string;
  answer: string;
  options: string[];
  croatianCue: string;
  explanationCroatian: string;
}

export interface CustomPack {
  id: string;
  title: string;
  scenarioTag: string;
  level: CefrLevel;
  createdAt: string;
  phrases: CustomPackPhrase[];
  drills: CustomPackDrill[];
}

const CUSTOM_PACKS_KEY_PREFIX = "parla_custom_packs_v1";
const ACTIVE_USER_ID_KEY = "italiano_active_user_id";
export const MAX_CUSTOM_PACKS = 20;

function getStorageKey(): string {
  if (typeof window === "undefined") return CUSTOM_PACKS_KEY_PREFIX;
  try {
    const uid = window.localStorage.getItem(ACTIVE_USER_ID_KEY)?.trim();
    return uid ? `${CUSTOM_PACKS_KEY_PREFIX}:${uid}` : CUSTOM_PACKS_KEY_PREFIX;
  } catch {
    return CUSTOM_PACKS_KEY_PREFIX;
  }
}

export function readCustomPacks(): CustomPack[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as CustomPack[]).slice(0, MAX_CUSTOM_PACKS)
      : [];
  } catch {
    return [];
  }
}

export function writeCustomPacks(packs: CustomPack[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getStorageKey(),
      JSON.stringify(packs.slice(0, MAX_CUSTOM_PACKS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function saveCustomPack(pack: CustomPack): CustomPack[] {
  const existing = readCustomPacks().filter((p) => p.id !== pack.id);
  const next = [pack, ...existing].slice(0, MAX_CUSTOM_PACKS);
  writeCustomPacks(next);
  return next;
}

export function deleteCustomPack(packId: string): CustomPack[] {
  const next = readCustomPacks().filter((p) => p.id !== packId);
  writeCustomPacks(next);
  return next;
}

export function findCustomPackById(packId: string): CustomPack | null {
  return readCustomPacks().find((p) => p.id === packId) ?? null;
}

function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) | 0;
    const j = Math.abs(hash) % (i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Builds a zero-latency mixed drill queue (match_pairs, fill_blank, word_bank, speak_mic)
 * from a saved CustomPack.
 */
export function buildCustomPackExercises(pack: CustomPack): LessonExercise[] {
  const exercises: LessonExercise[] = [];

  // 1. Match pairs from first 4 phrases
  if (pack.phrases.length >= 4) {
    const matchEx: MatchPairsExercise = {
      id: `${pack.id}-match-1`,
      type: "match_pairs",
      prompt: "Spoji talijanske izraze s hrvatskim značenjem",
      pairs: pack.phrases.slice(0, 4).map((p, idx) => ({
        id: `${pack.id}-p-${idx}`,
        italian: p.italian,
        croatian: p.croatian,
      })),
    };
    exercises.push(matchEx);
  }

  // 2. Fill-in-the-blank drills from pack.drills
  pack.drills.forEach((drill, idx) => {
    const completed = drill.sentenceWithBlank.replace("___", drill.answer);
    const fillEx: FillBlankExercise = {
      id: `${pack.id}-fill-${idx}`,
      type: "fill_blank",
      prompt: "Dopuni rečenicu točnim izrazom",
      sentenceWithBlank: drill.sentenceWithBlank,
      completedSentence: completed,
      cueCroatian: drill.croatianCue,
      badgeLabel: pack.scenarioTag,
      answer: drill.answer,
      options: deterministicShuffle(drill.options, `${pack.id}-fill-${idx}`),
      whyExplanation: drill.explanationCroatian,
    };
    exercises.push(fillEx);
  });

  // 3. Word bank from 2 medium-length single-sentence phrases
  const wordBankCandidates = pack.phrases
    .map((p) => {
      const pair = extractSingleSentencePair(p.italian, p.croatian);
      if (!pair) return null;
      return { ...p, italian: pair.italian, croatian: pair.croatian };
    })
    .filter((p): p is NonNullable<typeof p> => {
      if (!p) return false;
      const words = p.italian.trim().split(/\s+/);
      return words.length >= 3 && words.length <= 8;
    })
    .slice(0, 2);

  wordBankCandidates.forEach((phrase, idx) => {
    const clean = cleanTargetForDisplay(phrase.italian);
    const tokens = clean.split(/\s+/).filter(Boolean);
    const distractorPool = ["molto", "sempre", "qui", "subito", "anche"];
    const distractors = distractorPool
      .filter((d) => !tokens.some((t) => t.toLowerCase() === d))
      .slice(0, 2);

    const wbEx: WordBankExercise = {
      id: `${pack.id}-wb-${idx}`,
      type: "word_bank",
      prompt: "Složi rečenicu na talijanskom",
      cueCroatian: phrase.croatian,
      targetItalian: clean,
      acceptableVariants: expandTargetVariants(clean),
      targetTokens: tokens,
      bankTokens: deterministicShuffle(
        [...tokens, ...distractors],
        `${pack.id}-wb-${idx}`
      ),
      whyExplanation: phrase.usageNote,
    };
    exercises.push(wbEx);
  });

  // 4. Speak mic (with built-in fallback) for 2 key phrases
  pack.phrases.slice(0, 2).forEach((phrase, idx) => {
    const clean = cleanTargetForDisplay(phrase.italian);
    const tokens = clean.split(/\s+/).filter(Boolean);
    const distractorPool = ["molto", "sempre", "qui", "subito", "anche"];
    const distractors = distractorPool
      .filter((d) => !tokens.some((t) => t.toLowerCase() === d))
      .slice(0, 2);

    const speakEx: SpeakMicExercise = {
      id: `${pack.id}-speak-${idx}`,
      type: "speak_mic",
      prompt: "Izgovori ovu rečenicu naglas",
      cueCroatian: phrase.croatian,
      targetItalian: clean,
      acceptableVariants: expandTargetVariants(clean),
      fallbackTokens: tokens,
      fallbackBankTokens: deterministicShuffle(
        [...tokens, ...distractors],
        `${pack.id}-speak-fb-${idx}`
      ),
      whyExplanation: phrase.usageNote,
    };
    exercises.push(speakEx);
  });

  return exercises;
}
