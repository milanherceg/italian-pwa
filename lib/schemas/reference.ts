import * as z from "zod";

export const ReferenceRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Unesi riječ, glagol ili gramatičko pravilo.")
    .max(120, "Upit je predug (maksimalno 120 znakova)."),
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

export const DictionaryExampleSchema = z.object({
  italian: z.string(),
  croatian: z.string(),
});

export const ReferenceEntrySchema = z.object({
  entryType: z.enum(["dictionary", "verb", "grammar"]),
  dictionary: z
    .object({
      italian: z
        .string()
        .describe("Italian word or expression (include article for nouns, e.g. 'il cucchiaio')."),
      lemma: z
        .string()
        .describe("Base Italian dictionary form / lemma for SRS saving (e.g. 'cucchiaio')."),
      partOfSpeechTag: z
        .string()
        .describe("Short Croatian part-of-speech + pronunciation/gender tag (e.g. 'imenica (m.) · [kukˈkjajo]')."),
      croatianMeaning: z
        .string()
        .describe("Natural Croatian meaning(s), concise and clear."),
      grammarTip: z
        .string()
        .describe("Short Croatian grammar tip: gender, plural, preposition, or usage nuance."),
      conjugationHint: z
        .string()
        .nullable()
        .describe("Short Croatian conjugation/inflection hint if relevant, otherwise null."),
      examples: z
        .array(DictionaryExampleSchema)
        .describe("1 to 2 short, natural real-life Italian example sentences with Croatian translations."),
    })
    .nullable(),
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
      explanation: z.string().describe("Concise adult Croatian explanation (max 120 words)."),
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
