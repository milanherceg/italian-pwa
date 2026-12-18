import * as z from "zod";

export const ReferenceRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Unesi talijanski glagol ili gramatičku temu.")
    .max(120),
});

export const VerbTenseTableSchema = z.object({
  tense: z.enum([
    "Presente",
    "Passato Prossimo",
    "Imperfetto",
    "Futuro Semplice",
    "Condizionale Presente",
    "Congiuntivo Presente",
  ]),
  io: z.string(),
  tu: z.string(),
  luiLei: z.string(),
  noi: z.string(),
  voi: z.string(),
  loro: z.string(),
});

export const ReferenceExampleSchema = z.object({
  italian: z.string(),
  english: z.string(),
});

export const ReferenceEntrySchema = z.object({
  entryType: z.enum(["verb", "grammar"]),
  verb: z
    .object({
      infinitive: z.string(),
      englishMeaning: z.string(),
      auxiliary: z.enum(["essere", "avere", "essere / avere"]),
      irregularNote: z.string().nullable(),
      conjugations: z.array(VerbTenseTableSchema),
      examples: z.array(ReferenceExampleSchema),
    })
    .nullable(),
  grammar: z
    .object({
      title: z.string(),
      explanation: z.string().describe("Concise adult explanation (max 120 words)."),
      comparisonTable: z.array(
        z.object({
          label: z.string(),
          italian: z.string(),
          note: z.string(),
        })
      ),
      commonTrap: z.string(),
      examples: z.array(ReferenceExampleSchema),
    })
    .nullable(),
});

export type ReferenceEntry = z.infer<typeof ReferenceEntrySchema>;
export type VerbTenseTable = z.infer<typeof VerbTenseTableSchema>;
