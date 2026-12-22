import {
  ALL_DAILY_PHRASES,
  type DailyPhraseItem,
} from "@/lib/curriculum/daily-phrases";
import { MINI_DIALOGUES } from "@/lib/curriculum/mini-dialogues";
import { extractSingleSentencePair } from "@/lib/lesson/sentence-pair";
import type { CefrLevel } from "@/lib/types";
import {
  generateVerbDrillSession,
  type LocalVerbDrillQuestion,
} from "@/lib/verbs/italian-verbs";

const LEVEL_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

export interface EspressoSrsSeed {
  id: string;
  front_italian: string;
  back_english: string;
  context_sentence?: string | null;
}

export interface EspressoVocabItem {
  kind: "vocab";
  id: string;
  badge: string;
  promptLabel: string;
  promptText: string;
  italianSpeakText: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
}

export interface EspressoVerbItem {
  kind: "verb";
  id: string;
  badge: string;
  infinitive: string;
  person: string;
  tenseLabel: string;
  sentenceWithBlank: string;
  completedSentence: string;
  croatianCue: string;
  options: string[];
  correctAnswer: string;
  tip: string;
}

export interface EspressoSentenceBuildItem {
  kind: "sentence_build";
  id: string;
  badge: string;
  croatianPrompt: string;
  italianTarget: string;
  tiles: string[];
  expectedTokens: string[];
}

export interface EspressoAudioItem {
  kind: "audio_comprehension";
  id: string;
  badge: string;
  italianAudioText: string;
  options: string[];
  correctAnswer: string;
}

export type EspressoSprintItem =
  | EspressoVocabItem
  | EspressoVerbItem
  | EspressoSentenceBuildItem
  | EspressoAudioItem;

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function tokenizeItalianSentence(sentence: string): string[] {
  return sentence
    .replace(/[.,!?;:"""''«»()]/g, "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

function buildVocabItems(params: {
  activeLevel: CefrLevel;
  srsSeeds: readonly EspressoSrsSeed[];
  count: number;
}): EspressoVocabItem[] {
  const { activeLevel, srsSeeds, count } = params;
  const maxRank = LEVEL_RANK[activeLevel] ?? 2;

  const eligiblePhrases = ALL_DAILY_PHRASES.filter(
    (p) => LEVEL_RANK[p.cefrLevel] <= maxRank
  );
  const phrasePool: DailyPhraseItem[] =
    eligiblePhrases.length >= 4
      ? eligiblePhrases
      : [...ALL_DAILY_PHRASES];

  const items: EspressoVocabItem[] = [];
  const usedFronts = new Set<string>();

  // 1. Prioritize SRS cards if available
  const shuffledSrs = shuffle(srsSeeds);
  for (const card of shuffledSrs) {
    if (items.length >= Math.min(2, count)) break;
    const front = card.front_italian.trim();
    const back = card.back_english.trim();
    if (!front || !back || usedFronts.has(front.toLowerCase())) continue;

    const distractors = shuffle(
      phrasePool
        .map((p) => p.croatian)
        .filter((hr) => hr.toLowerCase() !== back.toLowerCase())
    ).slice(0, 3);
    if (distractors.length < 3) continue;

    usedFronts.add(front.toLowerCase());
    items.push({
      kind: "vocab",
      id: `esp-srs-${card.id}`,
      badge: "SRS kartica",
      promptLabel: "Što znači ovaj talijanski izraz?",
      promptText: front,
      italianSpeakText: front,
      options: shuffle([back, ...distractors]),
      correctAnswer: back,
      explanation: card.context_sentence ?? undefined,
    });
  }

  // 2. Fill remaining vocab slots from daily phrases
  const shuffledPhrases = shuffle(phrasePool);
  for (const phrase of shuffledPhrases) {
    if (items.length >= count) break;
    if (usedFronts.has(phrase.italian.toLowerCase())) continue;

    const distractors = shuffle(
      phrasePool
        .filter((p) => p.id !== phrase.id && p.croatian !== phrase.croatian)
        .map((p) => p.croatian)
    ).slice(0, 3);
    if (distractors.length < 3) continue;

    usedFronts.add(phrase.italian.toLowerCase());
    items.push({
      kind: "vocab",
      id: `esp-phr-${phrase.id}`,
      badge: `Izraz · ${phrase.cefrLevel}`,
      promptLabel: "Odaberi točan prijevod",
      promptText: phrase.italian,
      italianSpeakText: phrase.italian,
      options: shuffle([phrase.croatian, ...distractors]),
      correctAnswer: phrase.croatian,
      explanation: phrase.usageTip,
    });
  }

  return items;
}

function buildVerbItems(
  activeLevel: CefrLevel,
  count: number
): EspressoVerbItem[] {
  const drills: LocalVerbDrillQuestion[] = generateVerbDrillSession({
    tense: "mixed",
    levelFilter: activeLevel,
    count,
  });

  return drills.map((d) => ({
    kind: "verb",
    id: `esp-verb-${d.id}`,
    badge: `Glagol · ${d.tenseLabel}`,
    infinitive: d.verb.infinitive,
    person: d.person,
    tenseLabel: d.tenseLabel,
    sentenceWithBlank: d.sentenceWithBlank,
    completedSentence: d.completedSentence,
    croatianCue: d.croatianCue,
    options: d.options,
    correctAnswer: d.expectedAnswer,
    tip: d.tip,
  }));
}

function buildFinalItem(params: {
  activeLevel: CefrLevel;
  noAudioMode: boolean;
}): EspressoSentenceBuildItem | EspressoAudioItem {
  const { activeLevel, noAudioMode } = params;
  const maxRank = LEVEL_RANK[activeLevel] ?? 2;

  const eligiblePhrases = ALL_DAILY_PHRASES.filter(
    (p) => LEVEL_RANK[p.cefrLevel] <= maxRank
  );
  const pool =
    eligiblePhrases.length >= 4 ? eligiblePhrases : ALL_DAILY_PHRASES;

  // Use audio comprehension 50% of the time when audio is enabled
  const preferAudio = !noAudioMode && Math.random() < 0.5;
  if (preferAudio && pool.length >= 4) {
    const picked = shuffle(pool);
    const target = picked[0]!;
    const distractors = picked.slice(1, 4).map((p) => p.croatian);
    return {
      kind: "audio_comprehension",
      id: `esp-audio-${target.id}`,
      badge: "Brzo slušanje",
      italianAudioText: target.italian,
      options: shuffle([target.croatian, ...distractors]),
      correctAnswer: target.croatian,
    };
  }

  // Otherwise build a short 3–7 word sentence from mini-dialogues or daily phrases
  const dialogueTurns = MINI_DIALOGUES.filter(
    (d) => LEVEL_RANK[d.cefrLevel] <= maxRank
  ).flatMap((d) => d.turns);

  const candidates = shuffle([
    ...dialogueTurns.map((t) => ({
      id: `dlg-${t.index}-${t.italian.slice(0, 8)}`,
      italian: t.italian,
      croatian: t.croatian,
    })),
    ...pool.map((p) => ({
      id: p.id,
      italian: p.italian,
      croatian: p.croatian,
    })),
  ])
    .map((c) => {
      const pair = extractSingleSentencePair(c.italian, c.croatian);
      if (!pair) return null;
      return { id: c.id, italian: pair.italian, croatian: pair.croatian };
    })
    .filter((c): c is { id: string; italian: string; croatian: string } => {
      if (!c) return false;
      const tokens = tokenizeItalianSentence(c.italian);
      return tokens.length >= 3 && tokens.length <= 7;
    });

  const chosen = candidates[0] ?? {
    id: "fallback-build",
    italian: "Un caffè al banco per favore",
    croatian: "Jedan espresso za šankom, molim.",
  };

  const expectedTokens = tokenizeItalianSentence(chosen.italian);
  return {
    kind: "sentence_build",
    id: `esp-build-${chosen.id}`,
    badge: "Složi rečenicu",
    croatianPrompt: chosen.croatian,
    italianTarget: chosen.italian,
    tiles: shuffle(expectedTokens),
    expectedTokens,
  };
}

/**
 * Generates a 6-item zero-latency Espresso sprint:
 * - 3 rapid vocabulary/phrase checks
 * - 2 fast verb conjugations
 * - 1 short sentence build or audio comprehension
 */
export function buildEspressoSprint(params: {
  activeLevel: CefrLevel;
  srsSeeds?: readonly EspressoSrsSeed[];
  noAudioMode?: boolean;
}): EspressoSprintItem[] {
  const { activeLevel, srsSeeds = [], noAudioMode = false } = params;

  const vocabItems = buildVocabItems({ activeLevel, srsSeeds, count: 3 });
  const verbItems = buildVerbItems(activeLevel, 2);
  const finalItem = buildFinalItem({ activeLevel, noAudioMode });

  return [...vocabItems, ...verbItems, finalItem];
}
