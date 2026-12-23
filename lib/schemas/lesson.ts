import * as z from "zod";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const REGISTER_VALUES = ["informal", "neutral", "formal"] as const;

export const LessonMetaSchema = z.object({
  lessonId: z
    .string()
    .describe("Unique lesson identifier, e.g. 'A1.01.L1' or 'A2.03.L1'."),
  moduleId: z
    .string()
    .describe("Parent module identifier, e.g. 'A1.01' or 'A2.03'."),
  cefrLevel: z
    .enum(CEFR_LEVELS)
    .describe("CEFR proficiency level ('A1', 'A2', 'B1', 'B2', or 'C1')."),
  orderIndex: z
    .number()
    .int()
    .describe("1-based lesson order within its module."),
  title: z
    .string()
    .describe("Concise adult-oriented lesson title in Croatian."),
  objective: z
    .string()
    .describe("Clear communicative and grammatical goal in Croatian."),
  estimatedMinutes: z
    .number()
    .int()
    .describe("Estimated completion time in minutes (typically 12–20)."),
  grammarTags: z
    .array(z.string())
    .describe("2 to 5 concise snake_case or lowercase grammar tags."),
  register: z
    .enum(REGISTER_VALUES)
    .describe("Primary sociolinguistic register of the lesson."),
});

export const GrammarExampleSchema = z.object({
  italian: z.string().describe("Natural Italian example sentence."),
  english: z.string().describe("Idiomatic Croatian translation (MUST be in Croatian, never English)."),
  highlight: z
    .string()
    .describe("Exact word or short phrase from the Italian sentence illustrating the rule."),
});

export const PatternTableRowSchema = z.object({
  cue: z
    .string()
    .describe("Subject pronoun, context, or grammatical slot, e.g. 'io', 'Lei (formal)', 'Background (Imperfetto)'."),
  form: z
    .string()
    .describe("Target Italian morphological form or pattern, e.g. 'sono', 'è', 'mentre + -vo/-va'."),
  example: z
    .string()
    .describe("Short Italian phrase illustrating this row."),
});

export const CroatianComparisonItemSchema = z.object({
  aspect: z.string().describe("Grammatical aspect compared between Croatian and Italian."),
  croatianLogic: z.string().describe("How Croatian expresses this concept."),
  italianLogic: z.string().describe("How Italian expresses this concept."),
  takeaway: z.string().describe("1-sentence practical takeaway in Croatian."),
});

export const CommonTrapCardSchema = z.object({
  wrong: z.string().describe("Common erroneous Italian phrase."),
  right: z.string().describe("Correct Italian phrase."),
  explanation: z.string().describe("1-sentence Croatian explanation of why Croatian speakers make this mistake."),
});

export const GrammarNoteSchema = z.object({
  headline: z.string().describe("Short title for the core grammar concept."),
  conciseRule: z
    .string()
    .describe("Clear, concise adult explanation in Croatian (2–4 sentences)."),
  quickHook: z
    .string()
    .optional()
    .describe("2–3 crisp plain-language Croatian sentences ('U čemu je fora?')."),
  patternFormula: z
    .string()
    .describe("Compact structural formula showing how the Italian construction is formed."),
  patternTable: z
    .array(PatternTableRowSchema)
    .describe("4 to 6 structured paradigm/contrast rows for quick visual scanning."),
  croatianComparison: z
    .array(CroatianComparisonItemSchema)
    .optional()
    .describe("Explicit Croatian vs. Italian contrast items."),
  commonTraps: z
    .array(z.string())
    .describe("2 to 3 frequent Croatian-speaker pitfalls and how to avoid them."),
  commonTrapCards: z
    .array(CommonTrapCardSchema)
    .optional()
    .describe("Structured wrong/right trap cards in Croatian."),
  examples: z
    .array(GrammarExampleSchema)
    .describe("3 to 4 illustrative Italian examples with Croatian translations."),
});

export const VocabularyItemSchema = z.object({
  lemma: z
    .string()
    .describe("Dictionary base form (infinitive verb or singular noun/adjective)."),
  italian: z
    .string()
    .describe("Display form in Italian (include article for nouns where helpful, e.g. 'il binario')."),
  english: z.string().describe("Concise Croatian meaning in context (MUST be in Croatian, never English)."),
  partOfSpeech: z
    .string()
    .describe("Part of speech in Croatian, e.g. 'glagol', 'imenica m. r.', 'prilog'."),
  usageNote: z
    .string()
    .describe("Brief register, pronunciation, or grammatical usage note in Croatian."),
  exampleItalian: z.string().describe("Short authentic Italian sentence using this item."),
  exampleEnglish: z.string().describe("Croatian translation of exampleItalian (MUST be in Croatian)."),
});

export const DialogueKeyTokenSchema = z.object({
  surface: z
    .string()
    .describe("Exact substring as it appears inside the Italian dialogue line."),
  lemma: z
    .string()
    .describe("Dictionary base form (infinitive or singular) for SRS saving."),
  partOfSpeech: z
    .string()
    .describe("Grammatical role in Croatian, e.g. 'glagol (1. l. jd. kondicionala)', 'imenica m. r.'."),
  contextualMeaning: z
    .string()
    .describe("Concise Croatian meaning in this exact sentence (MUST be in Croatian)."),
  grammarNote: z
    .string()
    .describe("1-sentence note in Croatian on morphology, register, or usage."),
});

export const DialogueLineSchema = z.object({
  speaker: z.string().describe("Speaker first name or role in Italian."),
  italian: z.string().describe("Spoken Italian line."),
  english: z.string().describe("Natural Croatian translation (MUST be in Croatian)."),
  note: z
    .string()
    .describe("Brief cultural, register, or grammatical takeaway in Croatian (or empty string if none)."),
  keyTokens: z
    .array(DialogueKeyTokenSchema)
    .describe("1 to 3 clickable tokens appearing verbatim in `italian`."),
});

export const DialogueSchema = z.object({
  setting: z
    .string()
    .describe("1–2 sentence scene description in Croatian."),
  register: z.enum(REGISTER_VALUES),
  lines: z
    .array(DialogueLineSchema)
    .describe("Realistic back-and-forth dialogue lines (6–8 for A1/A2, 8–12 for B1/B2, 10–14 for C1)."),
});

export const ClozeDrillSchema = z.object({
  id: z.string().describe("Short drill ID, e.g. 'cloze-1'."),
  sentenceWithBlank: z
    .string()
    .describe(
      "Complete Italian sentence containing the exact placeholder '___' (three underscores) where the missing word or phrase goes."
    ),
  answer: z
    .string()
    .describe("Exact Italian word or phrase that replaces '___'."),
  distractors: z
    .array(z.string())
    .describe(
      "3 WRONG Italian options ONLY — NEVER include the correct answer inside distractors."
    ),
  englishTranslation: z
    .string()
    .describe("Full Croatian translation of the completed sentence (Croatian ONLY — never English)."),
  grammarTag: z.string().describe("Targeted grammar tag for error tracking."),
  explanationEnglish: z
    .string()
    .describe("1-sentence Croatian (hrvatski) explanation ONLY — never English."),
  whyExplanation: z
    .string()
    .optional()
    .describe("Concrete 1–2 sentence Croatian 'Zašto?' grammar reason shown on feedback."),
});

export const VerbDrillSchema = z.object({
  id: z.string().describe("Short drill ID, e.g. 'verb-1'."),
  infinitive: z.string().describe("Italian verb infinitive, e.g. 'essere' or 'partire'."),
  tense: z
    .string()
    .describe("Target Italian tense/mood, e.g. 'presente indicativo', 'passato prossimo', 'imperfetto'."),
  person: z
    .string()
    .describe("Grammatical person cue, e.g. 'io', 'tu', 'Lei (formale)', 'noi', 'loro'."),
  contextSentenceWithBlank: z
    .string()
    .describe("Italian sentence containing '___' where the conjugated verb form belongs."),
  conjugatedAnswer: z
    .string()
    .describe("Exact conjugated verb form that fills '___'."),
  distractors: z
    .array(z.string())
    .describe(
      "3 WRONG Italian conjugations ONLY — NEVER include conjugatedAnswer inside distractors."
    ),
  englishTranslation: z.string().describe("Croatian translation of the completed sentence (Croatian ONLY — never English)."),
  explanationEnglish: z
    .string()
    .describe("1-sentence Croatian (hrvatski) explanation ONLY — never English."),
  whyExplanation: z
    .string()
    .optional()
    .describe("Concrete 1–2 sentence Croatian 'Zašto?' grammar reason shown on feedback."),
});

export const ActiveRecallDrillSchema = z.object({
  id: z.string().describe("Short drill ID, e.g. 'recall-1'."),
  englishCue: z
    .string()
    .describe("Natural Croatian sentence for the learner to recall and speak aloud in Italian (MUST be in Croatian)."),
  spokenPauseSeconds: z
    .number()
    .int()
    .describe("Countdown seconds before revealing the Italian target (typically 5 to 7)."),
  targetItalian: z
    .string()
    .describe("Primary idiomatic Italian translation."),
  acceptableVariants: z
    .array(z.string())
    .describe("1 to 3 valid alternative Italian phrasings."),
  keyGrammarPoint: z
    .string()
    .describe("Brief Croatian reminder of the target structure tested."),
});

export const ProductionTaskSchema = z.object({
  prompt: z
    .string()
    .describe("Clear adult scenario and writing prompt in Croatian (2–3 sentences)."),
  targetSentencesCount: z
    .number()
    .int()
    .describe("Recommended response length in sentences (e.g. 3 to 5)."),
  targetStructures: z
    .array(z.string())
    .describe("3 to 4 concrete target structures or grammar points evaluated by the AI reviewer."),
  modelResponseItalian: z
    .string()
    .describe("Exemplar Italian response matching the CEFR level."),
  modelResponseEnglish: z
    .string()
    .describe("Croatian translation of modelResponseItalian (MUST be in Croatian)."),
});

export const MatchingPairSchema = z.object({
  italian: z.string().describe("Italian word or short phrase."),
  croatian: z.string().describe("Natural Croatian translation."),
});

export const SpeakingPromptSchema = z.object({
  cueCroatian: z.string().describe("Natural Croatian prompt for speaking aloud in Italian."),
  targetItalian: z.string().describe("Short, natural target Italian phrase."),
  sampleAnswerHr: z
    .string()
    .optional()
    .describe("Exact, literal Croatian translation of targetItalian (used for word_bank fallback)."),
  acceptableVariants: z
    .array(z.string())
    .describe("1 to 3 valid alternative Italian phrasings."),
  whyExplanation: z
    .string()
    .optional()
    .describe("1-sentence Croatian grammar/usage tip for this phrase."),
});

export const LessonSchema = z.object({
  meta: LessonMetaSchema,
  grammarNote: GrammarNoteSchema,
  vocabulary: z
    .array(VocabularyItemSchema)
    .describe("Core vocabulary items introduced in the lesson (6–8 for A1, 10–14 for A2, 14–18 for B1, 18–22 for B2, 22–30 for C1)."),
  dialogue: DialogueSchema,
  clozeDrills: z
    .array(ClozeDrillSchema)
    .describe("4 to 5 multiple-choice cloze sentences."),
  verbDrills: z
    .array(VerbDrillSchema)
    .describe("4 to 5 contextual verb conjugation drills."),
  activeRecallDrills: z
    .array(ActiveRecallDrillSchema)
    .describe("3 to 4 Croatian-to-Italian spoken active recall prompts."),
  matchingPairs: z
    .array(MatchingPairSchema)
    .optional()
    .describe("5 to 8 Italian-Croatian pairs for fast tactile matching."),
  speakingPrompts: z
    .array(SpeakingPromptSchema)
    .optional()
    .describe("2 to 3 short speaking prompts with Croatian cues."),
  productionTask: ProductionTaskSchema.optional(),
});

export type Lesson = z.infer<typeof LessonSchema>;
export type DialogueKeyToken = z.infer<typeof DialogueKeyTokenSchema>;
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
export type ClozeDrill = z.infer<typeof ClozeDrillSchema>;
export type VerbDrill = z.infer<typeof VerbDrillSchema>;
export type ActiveRecallDrill = z.infer<typeof ActiveRecallDrillSchema>;

export interface ExpectedLessonIdentity {
  lessonId: string;
  moduleId: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
}

export function assertLessonQuality(
  lesson: Lesson,
  expected?: ExpectedLessonIdentity
): void {
  if (expected) {
    if (lesson.meta.lessonId !== expected.lessonId) {
      throw new Error(
        `meta.lessonId mismatch: expected "${expected.lessonId}", got "${lesson.meta.lessonId}".`
      );
    }
    if (lesson.meta.moduleId !== expected.moduleId) {
      throw new Error(
        `meta.moduleId mismatch: expected "${expected.moduleId}", got "${lesson.meta.moduleId}".`
      );
    }
    if (lesson.meta.cefrLevel !== expected.cefrLevel) {
      throw new Error(
        `meta.cefrLevel mismatch: expected "${expected.cefrLevel}", got "${lesson.meta.cefrLevel}".`
      );
    }
  }

  if (lesson.clozeDrills.length === 0) {
    throw new Error("Lesson must include at least one clozeDrill.");
  }

  for (const drill of lesson.clozeDrills) {
    if (!drill.sentenceWithBlank.includes("___")) {
      throw new Error(
        `Quality check failed on clozeDrill "${drill.id}": sentenceWithBlank must contain "___" (got: "${drill.sentenceWithBlank}").`
      );
    }

    const normalizedAnswer = drill.answer.trim().toLowerCase();
    const collidingDistractor = drill.distractors.find(
      (distractor) => distractor.trim().toLowerCase() === normalizedAnswer
    );

    if (collidingDistractor !== undefined) {
      throw new Error(
        `Quality check failed on clozeDrill "${drill.id}": answer "${drill.answer}" appeared in distractors [${drill.distractors.join(", ")}].`
      );
    }
  }

  for (const vDrill of lesson.verbDrills) {
    if (!vDrill.contextSentenceWithBlank.includes("___")) {
      throw new Error(
        `Quality check failed on verbDrill "${vDrill.id}": contextSentenceWithBlank must contain "___".`
      );
    }
    const normalizedAnswer = vDrill.conjugatedAnswer.trim().toLowerCase();
    const colliding = vDrill.distractors.find(
      (d) => d.trim().toLowerCase() === normalizedAnswer
    );
    if (colliding !== undefined) {
      throw new Error(
        `Quality check failed on verbDrill "${vDrill.id}": conjugatedAnswer "${vDrill.conjugatedAnswer}" appeared in distractors.`
      );
    }
  }
}

/**
 * Safely normalizes any stored JSONB lesson payload (including earlier v1 seeds)
 * into the full `Lesson` shape expected by the 5-step Lesson Player.
 */
export function normalizeLessonContent(raw: unknown): Lesson {
  const direct = LessonSchema.safeParse(raw);
  if (direct.success) {
    return direct.data;
  }

  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawGrammar = (obj.grammarNote ?? {}) as Record<string, unknown>;
  const rawDialogue = (obj.dialogue ?? {}) as Record<string, unknown>;
  const rawVocab = Array.isArray(obj.vocabulary)
    ? (obj.vocabulary as Array<Record<string, unknown>>)
    : [];
  const rawVerbDrills = Array.isArray(obj.verbDrills)
    ? (obj.verbDrills as Array<Record<string, unknown>>)
    : [];
  const rawRecall = Array.isArray(obj.activeRecallDrills)
    ? (obj.activeRecallDrills as Array<Record<string, unknown>>)
    : [];
  const rawProd = (obj.productionTask ?? {}) as Record<string, unknown>;

  const rawLines = Array.isArray(rawDialogue.lines)
    ? (rawDialogue.lines as Array<Record<string, unknown>>)
    : Array.isArray(rawDialogue.turns)
      ? (rawDialogue.turns as Array<Record<string, unknown>>)
      : [];

  const adapted = {
    meta: obj.meta,
    grammarNote: {
      headline: String(rawGrammar.headline ?? "Grammar Briefing"),
      conciseRule: String(
        rawGrammar.conciseRule ?? rawGrammar.explanationEnglish ?? ""
      ),
      patternFormula: String(rawGrammar.patternFormula ?? ""),
      patternTable: Array.isArray(rawGrammar.patternTable)
        ? rawGrammar.patternTable
        : Array.isArray(rawGrammar.examples)
          ? (rawGrammar.examples as Array<Record<string, unknown>>).map((ex) => ({
              cue: "Pattern",
              form: String(ex.highlight ?? ""),
              example: String(ex.italian ?? ""),
            }))
          : [],
      commonTraps: Array.isArray(rawGrammar.commonTraps)
        ? rawGrammar.commonTraps
        : rawGrammar.commonPitfall
          ? [String(rawGrammar.commonPitfall)]
          : [],
      examples: Array.isArray(rawGrammar.examples) ? rawGrammar.examples : [],
    },
    vocabulary: rawVocab,
    dialogue: {
      setting: String(rawDialogue.setting ?? ""),
      register: rawDialogue.register ?? "neutral",
      lines: rawLines.map((line) => {
        const italian = String(line.italian ?? "");
        const existingTokens = Array.isArray(line.keyTokens)
          ? line.keyTokens
          : rawVocab
              .filter((v) => {
                const bare = String(v.italian ?? "")
                  .replace(/^(il |lo |la |l'|i |gli |le |un |uno |una |un')/i, "")
                  .trim();
                return (
                  bare.length >= 3 &&
                  italian.toLowerCase().includes(bare.toLowerCase())
                );
              })
              .slice(0, 2)
              .map((v) => {
                const bare = String(v.italian ?? "")
                  .replace(/^(il |lo |la |l'|i |gli |le |un |uno |una |un')/i, "")
                  .trim();
                const idx = italian.toLowerCase().indexOf(bare.toLowerCase());
                const surface =
                  idx >= 0 ? italian.slice(idx, idx + bare.length) : bare;
                return {
                  surface,
                  lemma: String(v.lemma ?? bare),
                  partOfSpeech: String(v.partOfSpeech ?? "vocabulary"),
                  contextualMeaning: String(v.english ?? ""),
                  grammarNote: String(v.usageNote ?? ""),
                };
              });

        return {
          speaker: String(line.speaker ?? ""),
          italian,
          english: String(line.english ?? ""),
          note: String(line.note ?? ""),
          keyTokens: existingTokens,
        };
      }),
    },
    clozeDrills: Array.isArray(obj.clozeDrills) ? obj.clozeDrills : [],
    verbDrills: rawVerbDrills.map((vd) => ({
      ...vd,
      distractors: Array.isArray(vd.distractors)
        ? vd.distractors
        : ["sono", "siamo", "è"].filter(
            (d) => d !== String(vd.conjugatedAnswer ?? "")
          ),
    })),
    activeRecallDrills: rawRecall.map((rd) => ({
      id: String(rd.id ?? "recall"),
      englishCue: String(rd.englishCue ?? rd.promptEnglish ?? ""),
      spokenPauseSeconds:
        typeof rd.spokenPauseSeconds === "number" ? rd.spokenPauseSeconds : 6,
      targetItalian: String(rd.targetItalian ?? ""),
      acceptableVariants: Array.isArray(rd.acceptableVariants)
        ? rd.acceptableVariants
        : [],
      keyGrammarPoint: String(rd.keyGrammarPoint ?? ""),
    })),
    productionTask: {
      prompt: String(
        rawProd.prompt ??
          [rawProd.scenarioEnglish, rawProd.instructionsEnglish]
            .filter(Boolean)
            .join(" ")
      ),
      targetSentencesCount:
        typeof rawProd.targetSentencesCount === "number"
          ? rawProd.targetSentencesCount
          : 4,
      targetStructures: Array.isArray(rawProd.targetStructures)
        ? rawProd.targetStructures
        : Array.isArray(rawProd.mustIncludeCheckpoints)
          ? rawProd.mustIncludeCheckpoints
          : [],
      modelResponseItalian: String(rawProd.modelResponseItalian ?? ""),
      modelResponseEnglish: String(rawProd.modelResponseEnglish ?? ""),
    },
  };

  return LessonSchema.parse(adapted);
}
