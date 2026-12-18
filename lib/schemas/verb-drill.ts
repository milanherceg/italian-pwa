import * as z from "zod";
import { NATIVE_LANGUAGES } from "@/lib/settings";
import { CEFR_LEVELS } from "@/lib/types";

export const VERB_TENSE_OPTIONS = [
  "Presente",
  "Passato Prossimo",
  "Imperfetto",
  "Passato vs. Imperfetto",
  "Futuro Semplice",
  "Condizionale",
  "Congiuntivo Presente",
  "Irregular Verbs",
] as const;

export const VerbDrillRequestSchema = z.object({
  tenses: z.array(z.string().min(1)).min(1, "Select at least one tense."),
  cefrLevel: z.enum(CEFR_LEVELS),
  count: z.union([z.literal(5), z.literal(10)]),
  nativeLanguage: z.enum(NATIVE_LANGUAGES).optional().default("en"),
});

export const VerbDrillItemSchema = z.object({
  sentenceWithBlank: z
    .string()
    .describe("Natural Italian sentence with literally '___' for the verb form."),
  infinitive: z.string(),
  targetTense: z.string(),
  subjectPronoun: z.string(),
  answer: z
    .string()
    .describe("Exact single conjugated verb form (or auxiliary + participle)."),
  englishTranslation: z.string(),
  shortRule: z.string().describe("1-sentence explanation of why this form is used."),
});

export const VerbDrillResponseSchema = z.object({
  drills: z.array(VerbDrillItemSchema),
});

export type VerbDrillItem = z.infer<typeof VerbDrillItemSchema>;
