import * as z from "zod";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const STORY_REGISTERS = ["informal", "neutral", "formal"] as const;
export type StoryRegister = (typeof STORY_REGISTERS)[number];

export const StoryTokenSchema = z.object({
  surface: z
    .string()
    .describe(
      "Exact word or short phrase substring as it appears inside sentence.italian."
    ),
  lemma: z
    .string()
    .describe(
      "Lowercase dictionary base form (infinitive verb or singular noun/adjective), e.g. 'camminare' or 'caffè'."
    ),
  contextualMeaning: z
    .string()
    .describe("Concise Croatian meaning in this specific sentence (MUST be in Croatian)."),
  grammarNote: z
    .string()
    .describe(
      "Brief grammatical tag in Croatian, e.g. 'imperfekt, 1. l. jd.' or 'imenica m. r.'."
    ),
});

export const StorySentenceSchema = z.object({
  index: z
    .number()
    .int()
    .describe("0-based sequential sentence index (0, 1, 2, ...)."),
  italian: z
    .string()
    .describe("Single natural Italian sentence with accurate punctuation and accents."),
  english: z
    .string()
    .describe("Idiomatic Croatian translation of this sentence (MUST be in Croatian)."),
  tokens: z
    .array(StoryTokenSchema)
    .describe(
      "Comprehensive list of content words and inflected forms appearing verbatim in `italian` (aim for 4 to 9 tokens per sentence so learners can tap almost every content word)."
    ),
});

export const StoryComprehensionQuestionSchema = z.object({
  id: z.string().describe("Short question identifier, e.g. 'q1'."),
  question: z
    .string()
    .describe("Clear comprehension question in Croatian testing story understanding."),
  options: z
    .array(z.string())
    .describe("Exactly 4 answer choices in Croatian."),
  correctIndex: z
    .number()
    .int()
    .describe("0-based index (0, 1, 2, or 3) of the correct option in `options`."),
  explanationEnglish: z
    .string()
    .describe("1-sentence explanation in Croatian referencing what happened in the story."),
});

export const StorySchema = z.object({
  storyId: z
    .string()
    .describe("Unique story identifier, e.g. 'A1.S1', 'A2.S1', 'A2.S2', 'B1.S1'."),
  cefrLevel: z
    .enum(CEFR_LEVELS)
    .describe("CEFR level ('A1', 'A2', 'B1', 'B2', or 'C1')."),
  title: z
    .string()
    .describe("Engaging Italian title for the story."),
  topicTag: z
    .string()
    .describe("Short 1–3 word Croatian topic label, e.g. 'Kultura kafića', 'Vikend putovanje', 'Rad na daljinu'."),
  register: z.enum(STORY_REGISTERS),
  sentences: z
    .array(StorySentenceSchema)
    .describe("Ordered sentences composing the full Italian story."),
  comprehensionQuestions: z
    .array(StoryComprehensionQuestionSchema)
    .describe("3 to 4 multiple-choice comprehension questions."),
});

export type Story = z.infer<typeof StorySchema>;
export type StorySentence = z.infer<typeof StorySentenceSchema>;
export type StoryToken = z.infer<typeof StoryTokenSchema>;
export type StoryComprehensionQuestion = z.infer<
  typeof StoryComprehensionQuestionSchema
>;

export function normalizeLemma(lemma: string): string {
  return lemma
    .trim()
    .toLowerCase()
    .replace(/^(il |lo |la |l'|l’|i |gli |le |un |uno |una |un'|un’)/i, "")
    .trim();
}

export function computeStoryWordCount(story: Pick<Story, "sentences">): number {
  const fullText = story.sentences.map((s) => s.italian).join(" ");
  // Count Italian words (handling apostrophe elisions like l'annuncio / un'ora as words)
  const rawTokens = fullText
    .replace(/[«»"“”„()[\]{}.,!?;:—–-]/g, " ")
    .split(/[\s'’]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);
  return rawTokens.length;
}

/**
 * Normalizes 0-based sentence indices and lowercase lemmas, and validates
 * comprehension question bounds and word-count ranges.
 */
export function normalizeAndValidateStory(
  rawStory: Story,
  expected?: {
    storyId: string;
    cefrLevel: CefrLevel;
    minWords?: number;
    maxWords?: number;
    minSentences?: number;
    minQuestions?: number;
  }
): { story: Story; wordCount: number } {
  const normalized: Story = {
    ...rawStory,
    sentences: rawStory.sentences.map((sentence, idx) => ({
      ...sentence,
      index: idx,
      tokens: sentence.tokens
        .filter((t) => t.surface.trim().length > 0)
        .map((t) => ({
          ...t,
          surface: t.surface.trim(),
          lemma: normalizeLemma(t.lemma || t.surface),
        })),
    })),
  };

  if (expected) {
    if (normalized.storyId !== expected.storyId) {
      throw new Error(
        `storyId mismatch: expected "${expected.storyId}", got "${normalized.storyId}".`
      );
    }
    if (normalized.cefrLevel !== expected.cefrLevel) {
      throw new Error(
        `cefrLevel mismatch: expected "${expected.cefrLevel}", got "${normalized.cefrLevel}".`
      );
    }
  }

  const minSentences = expected?.minSentences ?? 4;
  if (normalized.sentences.length < minSentences) {
    throw new Error(`Story must have at least ${minSentences} sentences.`);
  }

  const minQuestions = expected?.minQuestions ?? 3;
  if (
    normalized.comprehensionQuestions.length < minQuestions ||
    normalized.comprehensionQuestions.length > 5
  ) {
    throw new Error(
      `Expected ${minQuestions}–4 comprehensionQuestions, got ${normalized.comprehensionQuestions.length}.`
    );
  }

  for (const q of normalized.comprehensionQuestions) {
    if (q.options.length !== 4) {
      throw new Error(
        `Question "${q.id}" must have exactly 4 options (got ${q.options.length}).`
      );
    }
    if (q.correctIndex < 0 || q.correctIndex > 3) {
      throw new Error(
        `Question "${q.id}" has out-of-bounds correctIndex ${q.correctIndex}.`
      );
    }
  }

  const wordCount = computeStoryWordCount(normalized);
  if (expected?.minWords && wordCount < expected.minWords) {
    throw new Error(
      `Word count (${wordCount}) for ${normalized.storyId} is below minimum (${expected.minWords}).`
    );
  }
  if (expected?.maxWords && wordCount > expected.maxWords) {
    throw new Error(
      `Word count (${wordCount}) for ${normalized.storyId} exceeds maximum (${expected.maxWords}).`
    );
  }

  return { story: normalized, wordCount };
}

/**
 * Extracts the set of unique normalized lemmas across all annotated tokens
 * in a story for `% known` and `new words` calculations.
 */
export function extractUniqueStoryLemmas(
  story: Pick<Story, "sentences">
): string[] {
  const seen = new Set<string>();
  for (const sentence of story.sentences) {
    for (const token of sentence.tokens) {
      const norm = normalizeLemma(token.lemma);
      if (norm) {
        seen.add(norm);
      }
    }
  }
  return [...seen];
}
