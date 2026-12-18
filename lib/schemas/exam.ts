import * as z from "zod";
import { NATIVE_LANGUAGES } from "@/lib/settings";
import { CEFR_LEVELS } from "@/lib/types";

export const EXAM_QUESTION_COUNT = 10;
export const EXAM_PASS_SCORE = 8; // 80% (8 of 10)
export const EXAM_PASS_PERCENT = 80;

export const ExamRequestSchema = z.object({
  level: z.enum(CEFR_LEVELS),
  nativeLanguage: z.enum(NATIVE_LANGUAGES).optional().default("en"),
});

export const ExamQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["multiple_choice", "cloze"]),
  topic: z
    .string()
    .describe("Short grammar or vocabulary topic tag, e.g. 'Passato prossimo'."),
  prompt: z
    .string()
    .describe(
      "Question or instruction in the learner's nativeLanguage (e.g. 'Choose the correct form to complete the sentence')."
    ),
  italianSentence: z
    .string()
    .describe(
      "Contextual Italian sentence. For 'cloze' questions and fill-in multiple-choice questions, MUST contain '___' (three underscores) for the blank."
    ),
  options: z
    .array(z.string())
    .describe(
      "Exactly 4 distinct Italian options for 'multiple_choice' questions, or an empty array [] for 'cloze' questions."
    ),
  correctAnswer: z
    .string()
    .describe(
      "Exact correct Italian answer. For 'multiple_choice', must match one of the options verbatim."
    ),
  acceptableAnswers: z
    .array(z.string())
    .describe(
      "Optional alternative valid Italian answers for 'cloze' questions, or []."
    ),
  explanation: z
    .string()
    .describe(
      "Concise 1-2 sentence explanation of the grammar/vocabulary rule in nativeLanguage."
    ),
});

export const ExamResponseSchema = z.object({
  questions: z.array(ExamQuestionSchema),
});

export type ExamQuestion = z.infer<typeof ExamQuestionSchema>;
export type ExamResponse = z.infer<typeof ExamResponseSchema>;
