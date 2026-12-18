import * as z from "zod";
import { NATIVE_LANGUAGES } from "@/lib/settings";
import { CEFR_LEVELS } from "@/lib/types";

export const EvaluateRequestSchema = z.object({
  lessonId: z.string().min(1),
  cefrLevel: z.enum(CEFR_LEVELS),
  prompt: z.string().min(1),
  targetStructures: z.array(z.string()),
  userResponse: z.string().trim().min(2, "Please write at least a few words in Italian."),
  nativeLanguage: z.enum(NATIVE_LANGUAGES).optional().default("en"),
});

export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;

export const EvaluationMistakeSchema = z.object({
  originalSpan: z
    .string()
    .describe("Exact word or short span from the learner's response containing the issue."),
  correction: z
    .string()
    .describe("Corrected Italian word or phrase."),
  category: z
    .string()
    .describe("Concise grammar/lexicon label in English, e.g. 'Article elision', 'Auxiliary choice'."),
  explanation: z
    .string()
    .describe("1-sentence constructive explanation in English."),
});

export const RepairClozeCardSchema = z.object({
  lemma: z
    .string()
    .describe("Dictionary lemma for the targeted word or verb."),
  frontItalian: z
    .string()
    .describe(
      "Italian cloze sentence containing '___' where the repaired form belongs (plus a brief infinitive/English hint in parentheses if needed for disambiguation)."
    ),
  backEnglish: z
    .string()
    .describe(
      "Target Italian answer followed by a concise English gloss, e.g. 'sono arrivato — I arrived (essere + masc. sg.)'."
    ),
  contextSentence: z
    .string()
    .describe("Full corrected Italian sentence without the blank."),
  grammarTag: z
    .string()
    .describe("Concise snake_case grammar tag, e.g. 'essere_vs_avere' or 'singular_articles'."),
});

export const EvaluationResponseSchema = z.object({
  overallScore: z
    .number()
    .int()
    .describe("Holistic score from 0 to 100 reflecting task completion, target structures, and CEFR accuracy."),
  isGrammaticallyValid: z
    .boolean()
    .describe("True if the learner's Italian has no grammatical or orthographic errors."),
  grammaticallyCorrected: z
    .string()
    .describe(
      "Layer 1: Minimally edited Italian version fixing grammar, agreement, and accents while keeping the learner's phrasing."
    ),
  naturalItalian: z
    .string()
    .describe(
      "Layer 2: How a native Italian speaker would express the same idea naturally at this CEFR register."
    ),
  shortFeedback: z
    .string()
    .describe(
      "1–2 sentence adult-oriented coaching summary in English highlighting strengths and the primary improvement."
    ),
  mistakes: z
    .array(EvaluationMistakeSchema)
    .describe("Specific grammar, spelling/accent, or register errors (empty array if none)."),
  repairClozeCards: z
    .array(RepairClozeCardSchema)
    .describe(
      "1 to 3 targeted FSRS cloze repair cards reinforcing mistakes made (or 1 reinforcement card if the response was flawless)."
    ),
});

export type EvaluationResponse = z.infer<typeof EvaluationResponseSchema>;
export type RepairClozeCard = z.infer<typeof RepairClozeCardSchema>;
