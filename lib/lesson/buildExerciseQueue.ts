import { splitItalianSentences } from "@/lib/audio/italian-tts";
import { getModuleGrammarGuide } from "@/lib/grammar/module-guides";
import {
  getDialogueLineHr,
  getDrillExplanationHr,
  getDrillTranslationHr,
  getMatchingPairHr,
  getRecallCueHr,
  getVocabExampleHr,
  getVocabMeaningHr,
} from "@/lib/lesson/croatian-fields";
import {
  cleanTargetForDisplay,
  expandTargetVariants,
  gradeItalianAnswer,
} from "@/lib/italian/answer-grader";
import { isOpenTaskInstructionHr } from "@/lib/lesson/open-prompt-detection";
import { extractSingleSentencePair } from "@/lib/lesson/sentence-pair";
import type { Lesson } from "@/lib/schemas/lesson";

export type ExerciseType =
  | "match_pairs"
  | "word_bank"
  | "fill_blank"
  | "listen_select"
  | "read_select"
  | "speak_mic"
  | "dialogue_choice"
  | "type_open";

export interface MatchPairItem {
  id: string;
  italian: string;
  croatian: string;
}

export interface MatchPairsExercise {
  id: string;
  type: "match_pairs";
  prompt: string;
  pairs: MatchPairItem[];
  whyExplanation?: string;
}

export interface WordBankExercise {
  id: string;
  type: "word_bank";
  prompt: string;
  cueCroatian: string;
  targetItalian: string;
  acceptableVariants: string[];
  targetTokens: string[];
  bankTokens: string[];
  whyExplanation?: string;
}

export interface FillBlankExercise {
  id: string;
  type: "fill_blank";
  prompt: string;
  sentenceWithBlank: string;
  completedSentence: string;
  cueCroatian: string;
  badgeLabel?: string;
  answer: string;
  options: string[];
  whyExplanation?: string;
}

export interface ListenSelectExercise {
  id: string;
  type: "listen_select";
  prompt: string;
  audioTextItalian: string;
  answerCroatian: string;
  options: string[];
  whyExplanation?: string;
}

export interface ReadSelectExercise {
  id: string;
  type: "read_select";
  prompt: string;
  italianText: string;
  answerCroatian: string;
  options: string[];
  whyExplanation?: string;
}

export interface SpeakMicExercise {
  id: string;
  type: "speak_mic";
  prompt: string;
  cueCroatian: string;
  targetItalian: string;
  sampleAnswerHr?: string;
  acceptableVariants: string[];
  fallbackTokens: string[];
  fallbackBankTokens: string[];
  whyExplanation?: string;
}

export interface TypeOpenExercise {
  id: string;
  type: "type_open";
  prompt: string;
  taskPromptHr: string;
  sampleAnswerIt: string;
  sampleAnswerHr?: string;
  acceptableVariants: string[];
  whyExplanation?: string;
}

export interface DialogueChoiceExercise {
  id: string;
  type: "dialogue_choice";
  prompt: string;
  setting: string;
  contextSpeaker: string;
  contextItalian: string;
  contextCroatian: string;
  replySpeaker: string;
  correctReplyItalian: string;
  correctReplyCroatian: string;
  options: string[];
  whyExplanation?: string;
}

export type LessonExercise =
  | MatchPairsExercise
  | WordBankExercise
  | FillBlankExercise
  | ListenSelectExercise
  | ReadSelectExercise
  | SpeakMicExercise
  | DialogueChoiceExercise
  | TypeOpenExercise;

/**
 * Deterministic PRNG (Mulberry32) seeded by lessonId so exercise ordering
 * and chip shuffling are stable and reproducible.
 */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let a = hashSeed(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function tokenizeItalianSentence(sentence: string): string[] {
  return sentence
    .replace(/[.,!?;:"«»()]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function normalizeItalianForCompare(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let currPrev = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        currPrev + 1,
        prev[j - 1] + cost
      );
      prev[j - 1] = currPrev;
      currPrev = val;
    }
    prev[b.length] = currPrev;
  }
  return prev[b.length];
}

export interface SpeechEvalResult {
  passed: boolean;
  similarity: number;
  matchedWords: boolean[];
  targetWords: string[];
}

export function evaluateSpokenItalian(
  transcript: string,
  targetItalian: string,
  acceptableVariants: readonly string[] = []
): SpeechEvalResult {
  const graded = gradeItalianAnswer(transcript, targetItalian, {
    mode: "speech",
    acceptableVariants,
  });

  const cleanTarget = cleanTargetForDisplay(graded.matchedVariant || targetItalian);
  const targetWords = cleanTarget.trim().split(/\s+/).filter(Boolean);
  const normTranscript = normalizeItalianForCompare(transcript);
  const spokenWords = new Set(normTranscript.split(" ").filter(Boolean));
  const matchedWords = targetWords.map((word) =>
    graded.isCorrect ? true : spokenWords.has(normalizeItalianForCompare(word))
  );

  return {
    passed: graded.isCorrect,
    similarity: graded.score,
    matchedWords,
    targetWords,
  };
}

/**
 * Interleaves exercises from buckets so no two consecutive exercises share the same `type`.
 */
function interleaveWithoutRepeats(
  buckets: Map<ExerciseType, LessonExercise[]>,
  targetTotal: number
): LessonExercise[] {
  const result: LessonExercise[] = [];
  let lastType: ExerciseType | null = null;

  const totalAvailable = Array.from(buckets.values()).reduce(
    (sum, list) => sum + list.length,
    0
  );
  const limit = Math.min(targetTotal, totalAvailable);

  while (result.length < limit) {
    const candidates = Array.from(buckets.entries())
      .filter(([, list]) => list.length > 0)
      .sort((a, b) => b[1].length - a[1].length);

    if (candidates.length === 0) break;

    const nonRepeat = candidates.find(([type]) => type !== lastType);
    const chosen = nonRepeat ?? candidates[0];
    const [chosenType, chosenList] = chosen;
    const item = chosenList.shift();
    if (item) {
      result.push(item);
      lastType = chosenType;
    }
  }

  return result;
}

export function buildExerciseQueue(lesson: Lesson): LessonExercise[] {
  const rng = createRng(lesson.meta.lessonId);
  const guide = getModuleGrammarGuide(lesson.meta.moduleId, lesson.grammarNote);
  const fallbackWhy =
    guide.microRule.title && guide.microRule.formula
      ? `${guide.microRule.title} (${guide.microRule.formula})`
      : lesson.grammarNote.conciseRule;

  const rawLesson = lesson as unknown as Record<string, unknown>;
  const extraMatching = Array.isArray(rawLesson.matchingPairs)
    ? (rawLesson.matchingPairs as Array<{ italian?: string; croatian?: string }>)
    : [];
  const extraSpeaking = Array.isArray(rawLesson.speakingPrompts)
    ? (rawLesson.speakingPrompts as Array<{
        cueCroatian?: string;
        promptHr?: string;
        targetItalian?: string;
        sampleAnswerIt?: string;
        sampleAnswerHr?: string;
        acceptableVariants?: string[];
        whyExplanation?: string;
      }>)
    : [];

  // Pool of distractor Italian words from the lesson for word_bank
  const vocabTokens = lesson.vocabulary
    .flatMap((v) => tokenizeItalianSentence(v.italian))
    .filter((w) => w.length >= 2);

  const buckets = new Map<ExerciseType, LessonExercise[]>([
    ["fill_blank", []],
    ["word_bank", []],
    ["match_pairs", []],
    ["listen_select", []],
    ["dialogue_choice", []],
    ["speak_mic", []],
  ]);

  // 1. MATCH PAIRS (up to 2 rounds of 5 pairs)
  const pairSource: MatchPairItem[] =
    extraMatching.length >= 5
      ? extraMatching
          .map((p, idx) => ({
            id: `mp-ext-${idx}`,
            italian: String(p.italian ?? "").trim(),
            croatian: getMatchingPairHr(p),
          }))
          .filter((p) => p.italian && p.croatian)
      : lesson.vocabulary.map((v, idx) => ({
          id: `mp-voc-${idx}`,
          italian: v.italian,
          croatian: getVocabMeaningHr(v),
        }));

  if (pairSource.length >= 4) {
    const shuffledPairs = deterministicShuffle(pairSource, rng);
    buckets.get("match_pairs")!.push({
      id: `${lesson.meta.lessonId}-match-1`,
      type: "match_pairs",
      prompt: "Poveži talijanske izraze s hrvatskim prijevodom",
      pairs: shuffledPairs.slice(0, 5),
      whyExplanation: guide.quickHook,
    });
    if (shuffledPairs.length >= 10) {
      buckets.get("match_pairs")!.push({
        id: `${lesson.meta.lessonId}-match-2`,
        type: "match_pairs",
        prompt: "Poveži napredne izraze s točnim značenjem",
        pairs: shuffledPairs.slice(5, 10),
        whyExplanation: guide.quickHook,
      });
    }
  }

  const isC1 = lesson.meta.cefrLevel === "C1";

  // 2. FILL BLANK (from clozeDrills + verbDrills)
  for (const drill of lesson.clozeDrills.slice(0, isC1 ? 4 : 3)) {
    const uniqueOptions = Array.from(
      new Set([drill.answer, ...drill.distractors].filter(Boolean))
    );
    if (uniqueOptions.length < 2) continue;
    buckets.get("fill_blank")!.push({
      id: `${lesson.meta.lessonId}-cloze-${drill.id}`,
      type: "fill_blank",
      prompt: "Umetni točnu riječ u rečenicu",
      sentenceWithBlank: drill.sentenceWithBlank,
      completedSentence: drill.sentenceWithBlank.replace("___", drill.answer),
      cueCroatian: getDrillTranslationHr(drill),
      badgeLabel: drill.grammarTag.replace(/_/g, " "),
      answer: drill.answer,
      options: deterministicShuffle(uniqueOptions, rng),
      whyExplanation: getDrillExplanationHr(drill) || fallbackWhy,
    });
  }

  for (const vDrill of lesson.verbDrills.slice(0, isC1 ? 3 : 2)) {
    const uniqueOptions = Array.from(
      new Set([vDrill.conjugatedAnswer, ...vDrill.distractors].filter(Boolean))
    );
    if (uniqueOptions.length < 2) continue;
    buckets.get("fill_blank")!.push({
      id: `${lesson.meta.lessonId}-verb-${vDrill.id}`,
      type: "fill_blank",
      prompt: "Odaberi točan oblik glagola",
      sentenceWithBlank: vDrill.contextSentenceWithBlank,
      completedSentence: vDrill.contextSentenceWithBlank.replace(
        "___",
        vDrill.conjugatedAnswer
      ),
      cueCroatian: getDrillTranslationHr(vDrill),
      badgeLabel: `${vDrill.infinitive} · ${vDrill.person}`,
      answer: vDrill.conjugatedAnswer,
      options: deterministicShuffle(uniqueOptions, rng),
      whyExplanation: getDrillExplanationHr(vDrill) || fallbackWhy,
    });
  }

  // 3. WORD BANK (from activeRecallDrills + vocabulary examples)
  const recallItems = lesson.activeRecallDrills ?? [];
  let recallWbCount = 0;
  for (const rc of recallItems) {
    if (recallWbCount >= 2) break;
    const expanded = expandTargetVariants(rc.targetItalian);
    const rawPrimary = expanded[0] ?? cleanTargetForDisplay(rc.targetItalian);
    const rawCue = getRecallCueHr(rc);
    const pair = extractSingleSentencePair(rawPrimary, rawCue);
    if (!pair) continue;
    if (isOpenTaskInstructionHr(pair.croatian, pair.italian)) continue;

    const tokens = tokenizeItalianSentence(pair.italian);
    if (tokens.length < 2) continue;

    const wasReduced = pair.italian !== rawPrimary.trim();
    const variants = wasReduced
      ? expandTargetVariants(pair.italian)
      : Array.from(
          new Set([
            ...expanded,
            ...(rc.acceptableVariants ?? []).filter(
              (v) => splitItalianSentences(v).length <= 1
            ),
          ])
        );

    const lowerSet = new Set(tokens.map((t) => t.toLowerCase()));
    const distractors = deterministicShuffle(
      vocabTokens.filter((w) => !lowerSet.has(w.toLowerCase())),
      rng
    ).slice(0, 3);
    buckets.get("word_bank")!.push({
      id: `${lesson.meta.lessonId}-wb-${rc.id}`,
      type: "word_bank",
      prompt: "Složi rečenicu na talijanskom",
      cueCroatian: pair.croatian,
      targetItalian: pair.italian,
      acceptableVariants: variants,
      targetTokens: tokens,
      bankTokens: deterministicShuffle([...tokens, ...distractors], rng),
      whyExplanation: rc.keyGrammarPoint || fallbackWhy,
    });
    recallWbCount += 1;
  }

  // Add one extra word_bank from vocabulary example if needed
  for (const v of lesson.vocabulary) {
    const rawTarget =
      expandTargetVariants(v.exampleItalian)[0] ??
      cleanTargetForDisplay(v.exampleItalian);
    const rawCue = getVocabExampleHr(v);
    const pair = extractSingleSentencePair(rawTarget, rawCue);
    if (!pair) continue;
    if (isOpenTaskInstructionHr(pair.croatian, pair.italian)) continue;

    const tokens = tokenizeItalianSentence(pair.italian);
    if (tokens.length < 3) continue;

    const lowerSet = new Set(tokens.map((t) => t.toLowerCase()));
    const distractors = deterministicShuffle(
      vocabTokens.filter((w) => !lowerSet.has(w.toLowerCase())),
      rng
    ).slice(0, 3);
    buckets.get("word_bank")!.push({
      id: `${lesson.meta.lessonId}-wb-voc`,
      type: "word_bank",
      prompt: "Složi rečenicu na talijanskom",
      cueCroatian: pair.croatian,
      targetItalian: pair.italian,
      acceptableVariants: expandTargetVariants(pair.italian),
      targetTokens: tokens,
      bankTokens: deterministicShuffle([...tokens, ...distractors], rng),
      whyExplanation: v.usageNote || fallbackWhy,
    });
    break;
  }

  // 4. LISTEN & SELECT (from dialogue lines)
  const dialogueLines = lesson.dialogue.lines ?? [];
  if (dialogueLines.length >= 4) {
    const listenCandidates = deterministicShuffle(dialogueLines, rng).slice(0, 2);
    const allTranslations = dialogueLines
      .map((l) => getDialogueLineHr(l))
      .filter(Boolean);
    for (let i = 0; i < listenCandidates.length; i++) {
      const line = listenCandidates[i];
      const lineHr = getDialogueLineHr(line);
      const distractors = deterministicShuffle(
        allTranslations.filter((tr) => tr !== lineHr),
        rng
      ).slice(0, 3);
      if (distractors.length < 2) continue;
      buckets.get("listen_select")!.push({
        id: `${lesson.meta.lessonId}-listen-${i}`,
        type: "listen_select",
        prompt: "Poslušaj talijansku rečenicu i odaberi značenje",
        audioTextItalian: line.italian,
        answerCroatian: lineHr,
        options: deterministicShuffle([lineHr, ...distractors], rng),
        whyExplanation: line.note || fallbackWhy,
      });
    }
  }

  // 5. DIALOGUE CHOICE (from consecutive dialogue lines)
  if (dialogueLines.length >= 4) {
    const turnIdx = Math.min(dialogueLines.length - 2, 1);
    const prevLine = dialogueLines[turnIdx];
    const replyLine = dialogueLines[turnIdx + 1];
    const otherReplies = dialogueLines
      .filter((_, idx) => idx !== turnIdx + 1 && idx !== turnIdx)
      .map((l) => l.italian);
    const distractors = deterministicShuffle(otherReplies, rng).slice(0, 2);
    if (prevLine && replyLine && distractors.length >= 2) {
      buckets.get("dialogue_choice")!.push({
        id: `${lesson.meta.lessonId}-dlg-1`,
        type: "dialogue_choice",
        prompt: "Nastavi razgovor prirodnim talijanskim odgovorom",
        setting: lesson.dialogue.setting,
        contextSpeaker: prevLine.speaker,
        contextItalian: prevLine.italian,
        contextCroatian: getDialogueLineHr(prevLine),
        replySpeaker: replyLine.speaker,
        correctReplyItalian: replyLine.italian,
        correctReplyCroatian: getDialogueLineHr(replyLine),
        options: deterministicShuffle([replyLine.italian, ...distractors], rng),
        whyExplanation: replyLine.note || fallbackWhy,
      });
    }
  }

  // 6. SPEAK MIC (from extraSpeaking or activeRecallDrills)
  const speakSource =
    extraSpeaking.length > 0
      ? extraSpeaking
          .map((s) => ({
            cue: String(s.cueCroatian ?? s.promptHr ?? "").trim(),
            target: String(s.targetItalian ?? s.sampleAnswerIt ?? "").trim(),
            sampleAnswerHr:
              typeof s.sampleAnswerHr === "string" && s.sampleAnswerHr.trim()
                ? s.sampleAnswerHr.trim()
                : undefined,
            variants: s.acceptableVariants ?? [],
            why: s.whyExplanation || fallbackWhy,
          }))
          .filter((s) => s.cue && s.target)
          .slice(0, 2)
          .map((s, idx) => ({
            id: `spk-ext-${idx}`,
            ...s,
          }))
      : recallItems.slice(-2).map((rc) => {
          const cue = getRecallCueHr(rc);
          return {
            id: `spk-${rc.id}`,
            cue,
            target: rc.targetItalian,
            sampleAnswerHr: isOpenTaskInstructionHr(cue, rc.targetItalian)
              ? undefined
              : cue,
            variants: rc.acceptableVariants ?? [],
            why: rc.keyGrammarPoint || fallbackWhy,
          };
        });

  for (const spk of speakSource) {
    const expandedSpk = expandTargetVariants(spk.target);
    const rawSpkTarget = expandedSpk[0] ?? cleanTargetForDisplay(spk.target);
    const samplePair = spk.sampleAnswerHr
      ? extractSingleSentencePair(rawSpkTarget, spk.sampleAnswerHr)
      : null;
    const cuePair = !samplePair
      ? extractSingleSentencePair(rawSpkTarget, spk.cue)
      : null;
    const cleanSpkTarget = samplePair
      ? samplePair.italian
      : cuePair
        ? cuePair.italian
        : rawSpkTarget;
    const cleanSpkCue = cuePair ? cuePair.croatian : spk.cue;
    const cleanSampleHr = samplePair ? samplePair.croatian : spk.sampleAnswerHr;
    const tokens = tokenizeItalianSentence(cleanSpkTarget);
    const lowerSet = new Set(tokens.map((t) => t.toLowerCase()));
    const distractors = deterministicShuffle(
      vocabTokens.filter((w) => !lowerSet.has(w.toLowerCase())),
      rng
    ).slice(0, 3);

    const wasReduced =
      (samplePair !== null && samplePair.italian !== rawSpkTarget.trim()) ||
      (cuePair !== null && cuePair.italian !== rawSpkTarget.trim());
    const variants = wasReduced
      ? expandTargetVariants(cleanSpkTarget)
      : Array.from(new Set([...expandedSpk, ...spk.variants]));

    buckets.get("speak_mic")!.push({
      id: `${lesson.meta.lessonId}-${spk.id}`,
      type: "speak_mic",
      prompt: "Izgovori na talijanskom",
      cueCroatian: cleanSpkCue,
      targetItalian: cleanSpkTarget,
      sampleAnswerHr: cleanSampleHr,
      acceptableVariants: variants,
      fallbackTokens: tokens,
      fallbackBankTokens: deterministicShuffle([...tokens, ...distractors], rng),
      whyExplanation: spk.why,
    });
  }

  return interleaveWithoutRepeats(buckets, lesson.meta.cefrLevel === "C1" ? 15 : 12);
}
