import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import * as z from "zod";
import {
  assertLessonQuality,
  LessonSchema,
  REGISTER_VALUES,
  type DialogueKeyToken,
  type Lesson,
} from "../lib/schemas/lesson";
import {
  applyLocalEnglishPrepass,
  detectLeakedEnglish,
} from "../lib/lesson/english-leak-check";
import type { Database } from "../lib/supabase";
import { CEFR_LEVELS, type CefrLevel } from "../lib/types";
import {
  CURRICULUM_MODULES,
  toModuleInsertRow,
  type CurriculumModule,
} from "./curriculum-catalog";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const DEFAULT_MODEL =
  process.env.GEMINI_MODEL?.trim() ||
  process.env.GEMINI_LESSON_MODEL?.trim() ||
  "gemini-3.5-flash-lite";
const DEFAULT_MODEL_C1 =
  process.env.GEMINI_MODEL_C1?.trim() || DEFAULT_MODEL;

const LESSONS_DIR = path.resolve(process.cwd(), "data", "generated", "lessons");
const DEFAULT_DELAY_MS = 300;
const MAX_RETRIES = 3; // Max 3 retries on network/JSON/429/503 errors
const BASE_BACKOFF_MS = 2500;
const REQUEST_TIMEOUT_MS = 120_000;

interface CefrBlueprint {
  vocabMin: number;
  vocabTargetMin: number;
  vocabTargetMax: number;
  wordMin: number;
  wordTargetMin: number;
  wordTargetMax: number;
  dialogueLinesMin: number;
  dialogueLinesMax: number;
  clozeCount: string;
  verbCount: string;
  recallCount: string;
  matchingLimit: number;
  estimatedMinutesBase: number;
  styleInstruction: string;
}

const CEFR_BLUEPRINTS: Record<CefrLevel, CefrBlueprint> = {
  A1: {
    vocabMin: 6,
    vocabTargetMin: 6,
    vocabTargetMax: 8,
    wordMin: 30,
    wordTargetMin: 45,
    wordTargetMax: 80,
    dialogueLinesMin: 6,
    dialogueLinesMax: 8,
    clozeCount: "4 to 5",
    verbCount: "4 to 5",
    recallCount: "3 to 4",
    matchingLimit: 6,
    estimatedMinutesBase: 14,
    styleInstruction:
      "Clear, everyday survival Italian with high-frequency concrete words and short, natural turns.",
  },
  A2: {
    vocabMin: 9,
    vocabTargetMin: 10,
    vocabTargetMax: 14,
    wordMin: 45,
    wordTargetMin: 75,
    wordTargetMax: 115,
    dialogueLinesMin: 8,
    dialogueLinesMax: 10,
    clozeCount: "4 to 5",
    verbCount: "4 to 5",
    recallCount: "3 to 4",
    matchingLimit: 8,
    estimatedMinutesBase: 15,
    styleInstruction:
      "Practical everyday Italian (passato prossimo vs. imperfetto, pronouns, travel/work/home) with clear Croatian hints.",
  },
  B1: {
    vocabMin: 12,
    vocabTargetMin: 14,
    vocabTargetMax: 18,
    wordMin: 80,
    wordTargetMin: 120,
    wordTargetMax: 165,
    dialogueLinesMin: 8,
    dialogueLinesMax: 11,
    clozeCount: "5",
    verbCount: "4 to 5",
    recallCount: "4",
    matchingLimit: 8,
    estimatedMinutesBase: 16,
    styleInstruction:
      "Realistic intermediate Italian with authentic connectors, register shifts (tu vs. Lei), and nuanced Croatian explanations.",
  },
  B2: {
    vocabMin: 15,
    vocabTargetMin: 18,
    vocabTargetMax: 22,
    wordMin: 115,
    wordTargetMin: 160,
    wordTargetMax: 210,
    dialogueLinesMin: 9,
    dialogueLinesMax: 12,
    clozeCount: "5 to 6",
    verbCount: "5",
    recallCount: "4",
    matchingLimit: 8,
    estimatedMinutesBase: 18,
    styleInstruction:
      "Upper-intermediate editorial/debate Italian with idiomatic usage, complex clauses, subjunctive nuances, and collocations.",
  },
  C1: {
    vocabMin: 18,
    vocabTargetMin: 22,
    vocabTargetMax: 28,
    wordMin: 165,
    wordTargetMin: 220,
    wordTargetMax: 300,
    dialogueLinesMin: 10,
    dialogueLinesMax: 14,
    clozeCount: "6",
    verbCount: "5 to 6",
    recallCount: "4 to 5",
    matchingLimit: 10,
    estimatedMinutesBase: 20,
    styleInstruction: `ADVANCED C1 MASTERY:
- Vocabulary MUST contain 22 to 28 rich C1 entries: prioritize collocations, verbi pronominali (farcela, andarsene, cavarsela, prendersela, venirne a capo), discourse markers (ciononostante, bensì, tutt'al più, laddove), precise synonyms, and formal/informal register pairs. NEVER include filler A1/A2 words like "casa", "ciao", "molto", "buono".
- Dialogue/Text should be ~220 to 300 Italian words in natural, educated Italian (newspaper opinion, literary excerpt, sharp workplace negotiation, or cultural podcast transcript).
- Every drill's whyExplanationHr MUST provide pragmatic Croatian "Zašto?" insight explaining WHY a native Italian chooses that mood, word order, or register instead of a literal Croatian calque.`,
  },
};

function formatApiError(err: unknown): string {
  if (!err || typeof err !== "object") return String(err);
  const rec = err as Record<string, unknown>;
  const status = rec.status ?? rec.code ?? rec.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  return status !== undefined ? `[status ${String(status)}] ${msg}` : msg;
}

type LessonTypeKey = "Gramatika" | "Rječnik" | "Vježba" | "Razgovor";

interface LessonSpec {
  lessonId: string;
  module: CurriculumModule;
  orderIndex: number;
  type: LessonTypeKey;
  titlePrefix: `${LessonTypeKey}: `;
  estimatedMinutes: number;
  pedagogicalBrief: string;
}

interface CliOptions {
  level: CefrLevel | "ALL" | null;
  moduleId: string | null;
  lessonId: string | null;
  lessonsPerModule: number;
  force: boolean;
  dryRun: boolean;
  delayMs: number;
  concurrency: number | null;
  reuseCache: boolean;
  modelOverride: string | null;
}

type JsonSchemaObject = Record<string, unknown>;

function sanitizeJsonSchema(schema: JsonSchemaObject): JsonSchemaObject {
  const clean: JsonSchemaObject = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "$schema") continue;
    if (Array.isArray(value)) {
      clean[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? sanitizeJsonSchema(item as JsonSchemaObject)
          : item
      );
    } else if (value && typeof value === "object") {
      clean[key] = sanitizeJsonSchema(value as JsonSchemaObject);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Gemini-facing JSON Schema with explicit `*Hr` field names for ALL learner-facing
 * Croatian strings so the model never defaults to English.
 * Removed bloated `keyTokens` and redundant `matchingPairs` — both are generated
 * locally in TypeScript in 0ms.
 */
const GeminiGrammarExampleSchema = z.object({
  italian: z.string().describe("Prirodna talijanska rečenica."),
  translationHr: z
    .string()
    .describe("Prirodan prijevod na hrvatski (ISKLJUČIVO hrvatski)."),
  highlight: z
    .string()
    .describe(
      "Točna riječ ili kratka fraza iz talijanske rečenice koja ilustrira pravilo."
    ),
});

const GeminiPatternTableRowSchema = z.object({
  cue: z.string().describe("Zamjenica, kontekst ili gramatička uloga."),
  form: z.string().describe("Ciljani talijanski morfološki oblik ili obrazac."),
  example: z.string().describe("Kratka talijanska fraza koja ilustrira redak."),
});

const GeminiCroatianComparisonItemSchema = z.object({
  aspectHr: z
    .string()
    .describe("Gramatički aspekt na hrvatskom koji se uspoređuje."),
  croatianLogicHr: z
    .string()
    .describe("Kako hrvatski jezik izražava ovaj pojam (na hrvatskom)."),
  italianLogicHr: z
    .string()
    .describe("Kako talijanski jezik izražava ovaj pojam (na hrvatskom)."),
  takeawayHr: z
    .string()
    .describe("Kratak praktični zaključak na hrvatskom."),
});

const GeminiCommonTrapCardSchema = z.object({
  wrong: z.string().describe("Česta pogrešna talijanska fraza."),
  right: z.string().describe("Točna talijanska fraza."),
  explanationHr: z
    .string()
    .describe("Jednorečenično objašnjenje na hrvatskom zašto govornici griješe."),
});

const GeminiGrammarNoteSchema = z.object({
  headlineHr: z
    .string()
    .describe("Kratak naslov gramatičkog pravila na hrvatskom."),
  conciseRuleHr: z
    .string()
    .describe("Jasno, sažeto objašnjenje na hrvatskom (2–4 rečenice)."),
  quickHookHr: z
    .string()
    .optional()
    .describe("2–3 kratke rečenice na hrvatskom ('U čemu je fora?')."),
  patternFormula: z.string().describe("Sažeta strukturna formula."),
  patternTable: z.array(GeminiPatternTableRowSchema),
  croatianComparison: z.array(GeminiCroatianComparisonItemSchema).optional(),
  commonTrapsHr: z
    .array(z.string())
    .describe("2 do 3 česte zamke objašnjene na hrvatskom."),
  commonTrapCards: z.array(GeminiCommonTrapCardSchema).optional(),
  examples: z.array(GeminiGrammarExampleSchema),
});

const GeminiVocabularyItemSchema = z.object({
  lemma: z.string().describe("Osnovni talijanski rječnički oblik (infinitiv ili jednina)."),
  italian: z
    .string()
    .describe("Prikazni talijanski oblik (s članom za imenice gdje je korisno)."),
  meaningHr: z
    .string()
    .describe("Sažeto značenje na hrvatskom u kontekstu (ISKLJUČIVO hrvatski)."),
  partOfSpeechHr: z
    .string()
    .describe("Vrsta riječi na hrvatskom, npr. 'glagol', 'imenica m. r.', 'prilog'."),
  usageNoteHr: z
    .string()
    .describe("Kratka napomena o registru, izgovoru ili upotrebi na hrvatskom."),
  exampleItalian: z.string().describe("Kratka autentična talijanska rečenica."),
  exampleHr: z
    .string()
    .describe("Prijevod rečenice exampleItalian na hrvatski (ISKLJUČIVO hrvatski)."),
});

const GeminiDialogueLineSchema = z.object({
  speaker: z.string().describe("Ime ili uloga govornika na talijanskom."),
  italian: z.string().describe("Izgovorena talijanska rečenica."),
  translationHr: z
    .string()
    .describe("Prirodan prijevod na hrvatski (ISKLJUČIVO hrvatski)."),
  noteHr: z
    .string()
    .describe("Kratka kulturna ili gramatička napomena na hrvatskom (ili prazan niz)."),
});

const GeminiClozeDrillSchema = z.object({
  id: z.string(),
  sentenceWithBlank: z
    .string()
    .describe("Talijanska rečenica s točnim mjestom '___'."),
  answer: z.string().describe("Točna talijanska riječ koja zamjenjuje '___'."),
  distractors: z.array(z.string()).describe("3 POGREŠNE talijanske opcije."),
  translationHr: z
    .string()
    .describe("Potpuni hrvatski prijevod dovršene rečenice (ISKLJUČIVO hrvatski)."),
  grammarTag: z.string(),
  explanationHr: z
    .string()
    .describe("Jednorečenično objašnjenje na hrvatskom."),
  whyExplanationHr: z
    .string()
    .optional()
    .describe("Konkretan hrvatski 'Zašto?' razlog."),
});

const GeminiVerbDrillSchema = z.object({
  id: z.string(),
  infinitive: z.string(),
  tense: z.string(),
  person: z.string(),
  contextSentenceWithBlank: z
    .string()
    .describe("Talijanska rečenica s '___'."),
  conjugatedAnswer: z.string(),
  distractors: z.array(z.string()).describe("3 POGREŠNE talijanske konjugacije."),
  translationHr: z
    .string()
    .describe("Hrvatski prijevod dovršene rečenice (ISKLJUČIVO hrvatski)."),
  explanationHr: z
    .string()
    .describe("Jednorečenično objašnjenje na hrvatskom."),
  whyExplanationHr: z
    .string()
    .optional()
    .describe("Konkretan hrvatski 'Zašto?' razlog."),
});

const GeminiActiveRecallDrillSchema = z.object({
  id: z.string(),
  cueHr: z
    .string()
    .describe("Prirodna hrvatska rečenica koju polaznik treba izgovoriti na talijanskom."),
  spokenPauseSeconds: z.number().int(),
  targetItalian: z.string(),
  acceptableVariants: z.array(z.string()),
  keyGrammarPointHr: z
    .string()
    .describe("Kratki hrvatski podsjetnik na ciljanu strukturu."),
});

const GeminiProductionTaskSchema = z.object({
  promptHr: z
    .string()
    .describe("Jasan scenarij i zadatak pisanja na hrvatskom (2–3 rečenice)."),
  targetSentencesCount: z.number().int(),
  targetStructures: z.array(z.string()),
  modelResponseItalian: z.string(),
  modelResponseHr: z
    .string()
    .describe("Hrvatski prijevod oglednog odgovora modelResponseItalian."),
});

const GeminiLessonSchema = z.object({
  meta: z.object({
    lessonId: z.string(),
    moduleId: z.string(),
    cefrLevel: z.enum(CEFR_LEVELS),
    orderIndex: z.number().int(),
    titleHr: z.string().describe("Sažet naslov lekcije na hrvatskom."),
    objectiveHr: z
      .string()
      .describe("Jasan komunikacijski i gramatički cilj na hrvatskom."),
    estimatedMinutes: z.number().int(),
    grammarTags: z.array(z.string()),
    register: z.enum(REGISTER_VALUES),
  }),
  grammarNote: GeminiGrammarNoteSchema,
  vocabulary: z.array(GeminiVocabularyItemSchema),
  dialogue: z.object({
    settingHr: z
      .string()
      .describe("Opis situacije u 1–2 rečenice na hrvatskom."),
    register: z.enum(REGISTER_VALUES),
    lines: z.array(GeminiDialogueLineSchema),
  }),
  clozeDrills: z.array(GeminiClozeDrillSchema),
  verbDrills: z.array(GeminiVerbDrillSchema),
  activeRecallDrills: z.array(GeminiActiveRecallDrillSchema),
  speakingPrompts: z
    .array(
      z.object({
        cueHr: z
          .string()
          .describe("Prirodan hrvatski poticaj za govor na talijanskom."),
        targetItalian: z.string(),
        acceptableVariants: z.array(z.string()),
        whyExplanationHr: z
          .string()
          .optional()
          .describe("Jednorečenični hrvatski savjet."),
      })
    )
    .optional(),
  productionTask: GeminiProductionTaskSchema.optional(),
});

type GeminiLesson = z.infer<typeof GeminiLessonSchema>;
type GeminiVocabularyItem = z.infer<typeof GeminiVocabularyItemSchema>;

const FUNCTION_WORD_HR_MAP: Record<
  string,
  { lemma: string; partOfSpeech: string; meaningHr: string; noteHr: string }
> = {
  perché: { lemma: "perché", partOfSpeech: "veznik / prilog", meaningHr: "zašto / zato što", noteHr: "Uvodi uzrok ili pitanje." },
  però: { lemma: "però", partOfSpeech: "veznik", meaningHr: "ali, međutim", noteHr: "Suprotni veznik, često u govornom jeziku." },
  quindi: { lemma: "quindi", partOfSpeech: "veznik", meaningHr: "dakle, stoga", noteHr: "Povezuje uzrok i posljedicu." },
  invece: { lemma: "invece", partOfSpeech: "prilog / veznik", meaningHr: "umjesto toga, naprotiv", noteHr: "Ističe kontrast između dviju radnji." },
  magari: { lemma: "magari", partOfSpeech: "prilog / uzvik", meaningHr: "možda / kad bi barem", noteHr: "Izražava želju ili blagu mogućnost." },
  allora: { lemma: "allora", partOfSpeech: "prilog", meaningHr: "onda, dakle", noteHr: "Čest diskursni marker u razgovoru." },
  comunque: { lemma: "comunque", partOfSpeech: "prilog", meaningHr: "u svakom slučaju, ipak", noteHr: "Prijelazna riječ u govornom talijanskom." },
  mentre: { lemma: "mentre", partOfSpeech: "veznik", meaningHr: "dok", noteHr: "Često uz imperfekt za istodobne radnje." },
  anche: { lemma: "anche", partOfSpeech: "prilog", meaningHr: "također, i", noteHr: "Stoji ispred riječi koju ističe." },
  sempre: { lemma: "sempre", partOfSpeech: "prilog", meaningHr: "uvijek", noteHr: "Prilog učestalosti." },
  ancora: { lemma: "ancora", partOfSpeech: "prilog", meaningHr: "još, ponovno", noteHr: "Ovisno o kontekstu znači 'još uvijek' ili 'opet'." },
  adesso: { lemma: "adesso", partOfSpeech: "prilog", meaningHr: "sada", noteHr: "Vremenski prilog u svakodnevnom govoru." },
  subito: { lemma: "subito", partOfSpeech: "prilog", meaningHr: "odmah", noteHr: "Označava trenutnu radnju." },
  molto: { lemma: "molto", partOfSpeech: "prilog / pridjev", meaningHr: "jako, mnogo", noteHr: "Ispred pridjeva i priloga ne mijenja oblik." },
  troppo: { lemma: "troppo", partOfSpeech: "prilog / pridjev", meaningHr: "previše", noteHr: "Ispred pridjeva nepromjenjiv, ispred imenice se slaže u rodu i broju." },
  abbastanza: { lemma: "abbastanza", partOfSpeech: "prilog", meaningHr: "dovoljno, prilično", noteHr: "Nepromjenjiv prilog." },
  davvero: { lemma: "davvero", partOfSpeech: "prilog", meaningHr: "zaista, stvarno", noteHr: "Izražava potvrdu ili iznenađenje." },
  forse: { lemma: "forse", partOfSpeech: "prilog", meaningHr: "možda", noteHr: "Izražava nesigurnost ili pretpostavku." },
  vorrei: { lemma: "volere", partOfSpeech: "glagol (kondicional)", meaningHr: "želio/željela bih", noteHr: "Pristojan oblik za narudžbu ili molbu." },
  scusi: { lemma: "scusare", partOfSpeech: "glagol (formalno)", meaningHr: "oprostite", noteHr: "Formalno obraćanje s Lei." },
  scusa: { lemma: "scusare", partOfSpeech: "glagol (neformalno)", meaningHr: "oprosti", noteHr: "Neformalno obraćanje s tu." },
  grazie: { lemma: "grazie", partOfSpeech: "uzvik", meaningHr: "hvala", noteHr: "Osnovni izraz zahvalnosti." },
  prego: { lemma: "prego", partOfSpeech: "uzvik", meaningHr: "molim, izvolite", noteHr: "Odgovor na grazie ili poziv." },
  ciononostante: { lemma: "ciononostante", partOfSpeech: "veznik", meaningHr: "unatoč tome", noteHr: "Formalni dopusni veznik." },
  bensì: { lemma: "bensì", partOfSpeech: "veznik", meaningHr: "nego, već", noteHr: "Koristi se nakon negacije za isticanje suprotnosti." },
  laddove: { lemma: "laddove", partOfSpeech: "veznik", meaningHr: "tamo gdje, dok", noteHr: "Formalni prostorni ili kontrastni veznik." },
};

function stripLeadingItalianArticle(phrase: string): string {
  return phrase
    .replace(/^(?:il |lo |la |l'|l’|i |gli |le |un |uno |una |un'|un’)/i, "")
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findVerbatimMatch(
  lineItalian: string,
  candidate: string
): { start: number; end: number; surface: string } | null {
  const clean = candidate.trim();
  if (clean.length < 2) return null;
  const pattern = new RegExp(
    `(?:^|[\\s«»"“”„()\\[\\]{}.,!?;:—–'’-])(${escapeRegExp(clean)})(?=$|[\\s«»"“”„()\\[\\]{}.,!?;:—–'’-])`,
    "i"
  );
  const match = pattern.exec(lineItalian);
  if (!match || match[1] === undefined) return null;
  const surface = match[1];
  const offset = match[0].length - surface.length;
  const start = match.index + offset;
  return { start, end: start + surface.length, surface };
}

/**
 * Generates dialogue `keyTokens` locally in TypeScript (0ms) by matching
 * the lesson's vocabulary list and common Italian function words against each line.
 */
function buildLocalKeyTokens(
  lineItalian: string,
  vocabulary: readonly GeminiVocabularyItem[]
): DialogueKeyToken[] {
  const candidates: Array<{
    start: number;
    end: number;
    token: DialogueKeyToken;
  }> = [];

  for (const v of vocabulary) {
    const searchForms = Array.from(
      new Set([
        stripLeadingItalianArticle(v.italian),
        v.italian.trim(),
        v.lemma.trim(),
      ])
    ).filter((s) => s.length >= 2);

    for (const form of searchForms) {
      const hit = findVerbatimMatch(lineItalian, form);
      if (hit) {
        candidates.push({
          start: hit.start,
          end: hit.end,
          token: {
            surface: hit.surface,
            lemma: v.lemma,
            partOfSpeech: v.partOfSpeechHr,
            contextualMeaning: v.meaningHr,
            grammarNote: v.usageNoteHr,
          },
        });
        break;
      }
    }
  }

  if (candidates.length < 3) {
    for (const [word, info] of Object.entries(FUNCTION_WORD_HR_MAP)) {
      const hit = findVerbatimMatch(lineItalian, word);
      if (hit) {
        candidates.push({
          start: hit.start,
          end: hit.end,
          token: {
            surface: hit.surface,
            lemma: info.lemma,
            partOfSpeech: info.partOfSpeech,
            contextualMeaning: info.meaningHr,
            grammarNote: info.noteHr,
          },
        });
      }
    }
  }

  // Sort longest match first, then earliest position, and pick non-overlapping up to 4
  candidates.sort(
    (a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start
  );

  const chosen: typeof candidates = [];
  for (const c of candidates) {
    const overlaps = chosen.some(
      (existing) => c.start < existing.end && c.end > existing.start
    );
    if (!overlaps) {
      chosen.push(c);
      if (chosen.length >= 4) break;
    }
  }

  chosen.sort((a, b) => a.start - b.start);
  return chosen.map((c) => c.token);
}

/**
 * Adapter: maps the explicit `*Hr` Gemini response back into the exact `LessonSchema`
 * structure expected by Supabase `public.lessons`, `buildExerciseQueue.ts`, and frontend.
 */
function mapGeminiLessonToDbLesson(raw: GeminiLesson): Lesson {
  const bp = CEFR_BLUEPRINTS[raw.meta.cefrLevel];

  return LessonSchema.parse({
    meta: {
      lessonId: raw.meta.lessonId,
      moduleId: raw.meta.moduleId,
      cefrLevel: raw.meta.cefrLevel,
      orderIndex: raw.meta.orderIndex,
      title: raw.meta.titleHr,
      objective: raw.meta.objectiveHr,
      estimatedMinutes: raw.meta.estimatedMinutes,
      grammarTags: raw.meta.grammarTags,
      register: raw.meta.register,
    },
    grammarNote: {
      headline: raw.grammarNote.headlineHr,
      conciseRule: raw.grammarNote.conciseRuleHr,
      quickHook: raw.grammarNote.quickHookHr,
      patternFormula: raw.grammarNote.patternFormula,
      patternTable: raw.grammarNote.patternTable,
      croatianComparison: raw.grammarNote.croatianComparison?.map((c) => ({
        aspect: c.aspectHr,
        croatianLogic: c.croatianLogicHr,
        italianLogic: c.italianLogicHr,
        takeaway: c.takeawayHr,
      })),
      commonTraps: raw.grammarNote.commonTrapsHr,
      commonTrapCards: raw.grammarNote.commonTrapCards?.map((c) => ({
        wrong: c.wrong,
        right: c.right,
        explanation: c.explanationHr,
      })),
      examples: raw.grammarNote.examples.map((ex) => ({
        italian: ex.italian,
        english: ex.translationHr,
        highlight: ex.highlight,
      })),
    },
    vocabulary: raw.vocabulary.map((v) => ({
      lemma: v.lemma,
      italian: v.italian,
      english: v.meaningHr,
      partOfSpeech: v.partOfSpeechHr,
      usageNote: v.usageNoteHr,
      exampleItalian: v.exampleItalian,
      exampleEnglish: v.exampleHr,
    })),
    dialogue: {
      setting: raw.dialogue.settingHr,
      register: raw.dialogue.register,
      lines: raw.dialogue.lines.map((line) => ({
        speaker: line.speaker,
        italian: line.italian,
        english: line.translationHr,
        note: line.noteHr,
        keyTokens: buildLocalKeyTokens(line.italian, raw.vocabulary),
      })),
    },
    clozeDrills: raw.clozeDrills.map((d) => ({
      id: d.id,
      sentenceWithBlank: d.sentenceWithBlank,
      answer: d.answer,
      distractors: d.distractors,
      englishTranslation: d.translationHr,
      grammarTag: d.grammarTag,
      explanationEnglish: d.explanationHr,
      whyExplanation: d.whyExplanationHr,
    })),
    verbDrills: raw.verbDrills.map((d) => ({
      id: d.id,
      infinitive: d.infinitive,
      tense: d.tense,
      person: d.person,
      contextSentenceWithBlank: d.contextSentenceWithBlank,
      conjugatedAnswer: d.conjugatedAnswer,
      distractors: d.distractors,
      englishTranslation: d.translationHr,
      explanationEnglish: d.explanationHr,
      whyExplanation: d.whyExplanationHr,
    })),
    activeRecallDrills: raw.activeRecallDrills.map((d) => ({
      id: d.id,
      englishCue: d.cueHr,
      spokenPauseSeconds: d.spokenPauseSeconds,
      targetItalian: d.targetItalian,
      acceptableVariants: d.acceptableVariants,
      keyGrammarPoint: d.keyGrammarPointHr,
    })),
    matchingPairs: raw.vocabulary.slice(0, bp.matchingLimit).map((v) => ({
      italian: v.italian,
      croatian: v.meaningHr,
    })),
    speakingPrompts: raw.speakingPrompts?.map((sp) => ({
      cueCroatian: sp.cueHr,
      targetItalian: sp.targetItalian,
      acceptableVariants: sp.acceptableVariants,
      whyExplanation: sp.whyExplanationHr,
    })),
    productionTask: raw.productionTask
      ? {
          prompt: raw.productionTask.promptHr,
          targetSentencesCount: raw.productionTask.targetSentencesCount,
          targetStructures: raw.productionTask.targetStructures,
          modelResponseItalian: raw.productionTask.modelResponseItalian,
          modelResponseEnglish: raw.productionTask.modelResponseHr,
        }
      : undefined,
  });
}

const LESSON_JSON_SCHEMA = sanitizeJsonSchema(
  z.toJSONSchema(GeminiLessonSchema) as JsonSchemaObject
);

const SYSTEM_INSTRUCTION = `You are an expert Italian curriculum designer creating rigorous, minimalist, adult-oriented Italian lessons (CEFR A1–C1) natively for adult Croatian speakers.

Strict authoring rules:
1. Return valid JSON adhering strictly to the provided JSON Schema.
2. ALL *Hr fields (titleHr, objectiveHr, headlineHr, conciseRuleHr, quickHookHr, aspectHr, croatianLogicHr, italianLogicHr, takeawayHr, commonTrapsHr, explanationHr, whyExplanationHr, meaningHr, partOfSpeechHr, usageNoteHr, exampleHr, settingHr, translationHr, noteHr, cueHr, keyGrammarPointHr, promptHr, modelResponseHr) MUST be 100% natural, idiomatic adult Croatian (hrvatski). NEVER use English in any *Hr field.
3. Leverage helpful Croatian–Italian comparisons naturally in grammarNote.croatianComparison and include quickHookHr ("U čemu je fora?") + commonTrapCards (wrong vs. right + explanationHr).
4. ALL target Italian text MUST be authentic, CEFR-graded contemporary Italian with proper accents.
5. Every single item in clozeDrills MUST include the literal three-underscore blank "___" inside sentenceWithBlank, and replacing "___" with answer must yield a grammatically impeccable Italian sentence.
6. Every clozeDrill.distractors array MUST contain 3 WRONG options ONLY — NEVER include the correct answer inside distractors.
7. Every verbDrill.contextSentenceWithBlank MUST contain "___" where conjugatedAnswer belongs, and verbDrill.distractors MUST contain 3 WRONG conjugations ONLY — NEVER include conjugatedAnswer inside distractors.
8. meta.titleHr MUST begin with the exact requested Croatian prefix ("Gramatika: ", "Rječnik: ", "Vježba: ", or "Razgovor: ") followed by a concise, specific Croatian topic.`;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getArgValue(flag: string): string | null {
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length).trim() : null;
}

function normalizeLessonIdArg(raw: string): string {
  return raw.trim().toUpperCase().replace(/-L(\d+)$/, ".L$1");
}

function printUsage(): void {
  console.log(`
Usage:
  npx tsx scripts/generate-lessons.ts --level=C1
  npx tsx scripts/generate-lessons.ts --level=ALL
  npx tsx scripts/generate-lessons.ts --module=C1.01
  npx tsx scripts/generate-lessons.ts --lesson=C1.01-L1

Options:
  --level=A1|A2|B1|B2|C1|ALL  Generate lessons for all 10 modules in a level (or all 50 for ALL)
  --module=C1.01              Generate lessons for one specific module
  --lesson=C1.01-L1           Generate one specific lesson (accepts C1.01.L1 or C1.01-L1)
  --lessons=4                 Lessons per module (1..4, default: 4)
  --concurrency=5             Parallel worker pool size (default: 5 for flash, 3 for heavier models)
  --delay=300                 Stagger delay in ms between worker requests (default: ${DEFAULT_DELAY_MS})
  --force                     Overwrite existing lessons in Supabase (default: skip existing)
  --dry-run                   Validate plan/generation locally without writing to Supabase
  --reuse-cache               Upload valid local JSONs from data/generated/lessons/ if present
  --model=...                 Override Gemini model (default: ${DEFAULT_MODEL}, C1 env: GEMINI_MODEL_C1=${DEFAULT_MODEL_C1})
`);
}

function parseCliOptions(): CliOptions {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  const rawLevel = getArgValue("--level");
  const rawModule = getArgValue("--module");
  const rawLesson = getArgValue("--lesson");
  const rawLessons = getArgValue("--lessons");
  const rawDelay = getArgValue("--delay");
  const rawConcurrency = getArgValue("--concurrency");
  const rawModel = getArgValue("--model");

  let level: CefrLevel | "ALL" | null = null;
  if (rawLevel) {
    const upper = rawLevel.toUpperCase();
    if (upper === "ALL" || (CEFR_LEVELS as readonly string[]).includes(upper)) {
      level = upper as CefrLevel | "ALL";
    } else {
      throw new Error(
        `Invalid --level="${rawLevel}". Expected A1, A2, B1, B2, C1, or ALL.`
      );
    }
  }

  const lessonId = rawLesson ? normalizeLessonIdArg(rawLesson) : null;
  const moduleId = rawModule
    ? rawModule.toUpperCase()
    : lessonId
      ? lessonId.replace(/\.L\d+$/, "")
      : null;

  if (!level && !moduleId && !lessonId) {
    printUsage();
    throw new Error("Please specify --level=..., --module=..., or --lesson=...");
  }

  let lessonsPerModule = 4;
  if (rawLessons !== null) {
    const parsed = Number.parseInt(rawLessons, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4) {
      throw new Error(
        `Invalid --lessons="${rawLessons}". Expected an integer between 1 and 4.`
      );
    }
    lessonsPerModule = parsed;
  }

  let delayMs = DEFAULT_DELAY_MS;
  if (rawDelay !== null) {
    const parsed = Number.parseInt(rawDelay, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new Error(
        `Invalid --delay="${rawDelay}". Expected a non-negative integer in milliseconds.`
      );
    }
    delayMs = parsed;
  }

  let concurrency: number | null = null;
  if (rawConcurrency !== null) {
    const parsed = Number.parseInt(rawConcurrency, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
      throw new Error(
        `Invalid --concurrency="${rawConcurrency}". Expected an integer between 1 and 20.`
      );
    }
    concurrency = parsed;
  }

  return {
    level,
    moduleId,
    lessonId,
    lessonsPerModule,
    force: process.argv.includes("--force"),
    dryRun: process.argv.includes("--dry-run"),
    delayMs,
    concurrency,
    reuseCache: process.argv.includes("--reuse-cache"),
    modelOverride: rawModel || null,
  };
}

function selectTargetModules(options: CliOptions): CurriculumModule[] {
  if (options.moduleId) {
    const found = CURRICULUM_MODULES.find((m) => m.id === options.moduleId);
    if (!found) {
      throw new Error(
        `Unknown module "${options.moduleId}". Valid IDs range from A1.01 to C1.10.`
      );
    }
    return [found];
  }

  if (options.level === "ALL") {
    return [...CURRICULUM_MODULES];
  }

  return CURRICULUM_MODULES.filter((m) => m.cefr_level === options.level);
}

function buildLessonSpecs(
  modules: CurriculumModule[],
  lessonsPerModule: number,
  singleLessonId: string | null
): LessonSpec[] {
  const specs: LessonSpec[] = [];

  for (const mod of modules) {
    const bp = CEFR_BLUEPRINTS[mod.cefr_level];
    const allFour: LessonSpec[] = [
      {
        lessonId: `${mod.id}.L1`,
        module: mod,
        orderIndex: 1,
        type: "Gramatika",
        titlePrefix: "Gramatika: ",
        estimatedMinutes: bp.estimatedMinutesBase,
        pedagogicalBrief: `Lesson Role: L1 — TEMELJNA GRAMATIKA (${mod.cefr_level})
- meta.titleHr MUST start with "Gramatika: " followed by the specific grammatical focus in Croatian.
- grammarNote: Thorough, crystal-clear Croatian explanation in conciseRuleHr, quickHookHr, patternFormula, 4 to 6 patternTable rows, croatianComparison, commonTrapCards, 2 to 3 commonTrapsHr, and 3 to 4 examples.
- vocabulary: ${bp.vocabTargetMin} to ${bp.vocabTargetMax} core lexical items/collocations (Croatian meaningHr & usageNoteHr).
- dialogue: ${bp.dialogueLinesMin} to ${bp.dialogueLinesMax} Italian lines (target ~${bp.wordTargetMin}–${bp.wordTargetMax} Italian words), with Croatian translationHr.
- clozeDrills: ${bp.clozeCount} structural cloze drills (Croatian explanationHr & whyExplanationHr).
- verbDrills: ${bp.verbCount} contextual verb drills (Croatian whyExplanationHr).
- activeRecallDrills: ${bp.recallCount} Croatian-to-Italian recall drills (spokenPauseSeconds: 5 to 7).
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cueHr. Omit productionTask.`,
      },
      {
        lessonId: `${mod.id}.L2`,
        module: mod,
        orderIndex: 2,
        type: "Rječnik",
        titlePrefix: "Rječnik: ",
        estimatedMinutes: bp.estimatedMinutesBase,
        pedagogicalBrief: `Lesson Role: L2 — LEKSIK I KOLOKACIJE (${mod.cefr_level})
- meta.titleHr MUST start with "Rječnik: " followed by the specific lexical theme in Croatian.
- grammarNote: Focus on lexical usage notes in Croatian, high-frequency collocations, register tips, and false friends (lažni prijatelji) in commonTrapsHr/commonTrapCards; patternTable (4 to 6 rows) for collocation patterns or register contrasts.
- vocabulary: ${bp.vocabTargetMin} to ${bp.vocabTargetMax} high-value, adult-relevant Italian words/collocations/idioms with clear Croatian usageNoteHr and authentic examples.
- dialogue: ${bp.dialogueLinesMin} to ${bp.dialogueLinesMax} Italian lines (target ~${bp.wordTargetMin}–${bp.wordTargetMax} Italian words) using the lesson vocabulary naturally.
- clozeDrills: ${bp.clozeCount} contextual word-choice and collocation cloze drills.
- verbDrills: ${bp.verbCount} contextual verb drills pairing core verbs with the new vocabulary.
- activeRecallDrills: ${bp.recallCount} lexical active recall prompts in Croatian.
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cueHr. Omit productionTask.`,
      },
      {
        lessonId: `${mod.id}.L3`,
        module: mod,
        orderIndex: 3,
        type: "Vježba",
        titlePrefix: "Vježba: ",
        estimatedMinutes: bp.estimatedMinutesBase + 1,
        pedagogicalBrief: `Lesson Role: L3 — INTEGRIRANA VJEŽBA I KONTRASTIVNA PRAKSA (${mod.cefr_level})
- meta.titleHr MUST start with "Vježba: " followed by the integrated skill focus in Croatian.
- grammarNote: Concise Croatian cheat-sheet recap combining L1 grammar and L2 lexical rules, highlighting Croatian vs. Italian contrastive edge cases.
- vocabulary: ${bp.vocabTargetMin} to ${bp.vocabTargetMax} reinforcement/nuance items (connectors, particles, contrastive pairs, idiomatic verbs).
- dialogue: ${bp.dialogueLinesMin} to ${bp.dialogueLinesMax} Italian lines (target ~${bp.wordTargetMin}–${bp.wordTargetMax} Italian words) weaving together L1 grammar and L2 vocabulary.
- clozeDrills: ${bp.clozeCount} intensive mixed cloze drills with tricky Italian distractors and Croatian whyExplanationHr.
- verbDrills: ${bp.verbCount} intensive verb drills covering irregulars, agreement, or tense/mood contrasts.
- activeRecallDrills: ${bp.recallCount} mixed Croatian-to-Italian recall drills.
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cueHr. Omit productionTask.`,
      },
      {
        lessonId: `${mod.id}.L4`,
        module: mod,
        orderIndex: 4,
        type: "Razgovor",
        titlePrefix: "Razgovor: ",
        estimatedMinutes: bp.estimatedMinutesBase + 2,
        pedagogicalBrief: `Lesson Role: L4 — STVARNI RAZGOVOR I PRAGMATIKA (${mod.cefr_level})
- meta.titleHr MUST start with "Razgovor: " followed by the real-world communicative scenario in Croatian.
- grammarNote: Focus in Croatian on pragmatics, conversational fillers, turn-taking, and natural phrasing (commonTrapsHr: literal-translation traps from Croatian).
- vocabulary: ${bp.vocabTargetMin} to ${bp.vocabTargetMax} conversational expressions, discourse markers, and pragmatic phrases explained in Croatian.
- dialogue: ${bp.dialogueLinesMin} to ${bp.dialogueLinesMax} Italian lines (target ~${bp.wordTargetMin}–${bp.wordTargetMax} Italian words) ideal for listening and shadowing.
- clozeDrills: ${bp.clozeCount} conversational-response cloze drills.
- verbDrills: ${bp.verbCount} spoken-context verb drills.
- activeRecallDrills: ${bp.recallCount} Croatian-cue active recall drills simulating fast conversational turns.
- speakingPrompts: 2 to 3 realistic conversational Italian turns with Croatian cueHr and acceptableVariants. Omit productionTask.`,
      },
    ];

    specs.push(...allFour.slice(0, lessonsPerModule));
  }

  if (singleLessonId) {
    const matched = specs.filter((s) => s.lessonId === singleLessonId);
    if (matched.length === 0) {
      throw new Error(
        `Lesson "${singleLessonId}" not found in selected module. Expected .L1–.L4.`
      );
    }
    return matched;
  }

  return specs;
}

function countWords(text: string): number {
  return text
    .replace(/[«»"“”„()[\]{}.,!?;:—–-]/g, " ")
    .split(/[\s'’]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0).length;
}

interface MutableCroatianField {
  path: string;
  text: string;
  set: (val: string) => void;
}

function collectCroatianQualityFields(lesson: Lesson): MutableCroatianField[] {
  const fields: MutableCroatianField[] = [
    { path: "meta.title", text: lesson.meta.title, set: (v) => { lesson.meta.title = v; } },
    { path: "meta.objective", text: lesson.meta.objective, set: (v) => { lesson.meta.objective = v; } },
    { path: "grammarNote.headline", text: lesson.grammarNote.headline, set: (v) => { lesson.grammarNote.headline = v; } },
    { path: "grammarNote.conciseRule", text: lesson.grammarNote.conciseRule, set: (v) => { lesson.grammarNote.conciseRule = v; } },
    { path: "dialogue.setting", text: lesson.dialogue.setting, set: (v) => { lesson.dialogue.setting = v; } },
  ];

  if (lesson.grammarNote.quickHook) {
    fields.push({ path: "grammarNote.quickHook", text: lesson.grammarNote.quickHook, set: (v) => { lesson.grammarNote.quickHook = v; } });
  }
  lesson.grammarNote.commonTraps.forEach((t, i) =>
    fields.push({ path: `grammarNote.commonTraps[${i}]`, text: t, set: (v) => { lesson.grammarNote.commonTraps[i] = v; } })
  );
  lesson.grammarNote.commonTrapCards?.forEach((c, i) =>
    fields.push({ path: `grammarNote.commonTrapCards[${i}].explanation`, text: c.explanation, set: (v) => { c.explanation = v; } })
  );
  lesson.grammarNote.croatianComparison?.forEach((c, i) => {
    fields.push({ path: `grammarNote.croatianComparison[${i}].aspect`, text: c.aspect, set: (v) => { c.aspect = v; } });
    fields.push({ path: `grammarNote.croatianComparison[${i}].croatianLogic`, text: c.croatianLogic, set: (v) => { c.croatianLogic = v; } });
    fields.push({ path: `grammarNote.croatianComparison[${i}].italianLogic`, text: c.italianLogic, set: (v) => { c.italianLogic = v; } });
    fields.push({ path: `grammarNote.croatianComparison[${i}].takeaway`, text: c.takeaway, set: (v) => { c.takeaway = v; } });
  });
  lesson.grammarNote.examples.forEach((e, i) =>
    fields.push({ path: `grammarNote.examples[${i}].english`, text: e.english, set: (v) => { e.english = v; } })
  );

  lesson.vocabulary.forEach((v, i) => {
    fields.push({ path: `vocabulary[${i}].english`, text: v.english, set: (val) => { v.english = val; } });
    fields.push({ path: `vocabulary[${i}].partOfSpeech`, text: v.partOfSpeech, set: (val) => { v.partOfSpeech = val; } });
    fields.push({ path: `vocabulary[${i}].usageNote`, text: v.usageNote, set: (val) => { v.usageNote = val; } });
    fields.push({ path: `vocabulary[${i}].exampleEnglish`, text: v.exampleEnglish, set: (val) => { v.exampleEnglish = val; } });
  });

  lesson.dialogue.lines.forEach((l, i) => {
    fields.push({ path: `dialogue.lines[${i}].english`, text: l.english, set: (val) => { l.english = val; } });
    if (l.note) fields.push({ path: `dialogue.lines[${i}].note`, text: l.note, set: (val) => { l.note = val; } });
    l.keyTokens.forEach((kt, j) => {
      fields.push({ path: `dialogue.lines[${i}].keyTokens[${j}].contextualMeaning`, text: kt.contextualMeaning, set: (val) => { kt.contextualMeaning = val; } });
      fields.push({ path: `dialogue.lines[${i}].keyTokens[${j}].grammarNote`, text: kt.grammarNote, set: (val) => { kt.grammarNote = val; } });
    });
  });

  lesson.clozeDrills.forEach((d, i) => {
    fields.push({ path: `clozeDrills[${i}].englishTranslation`, text: d.englishTranslation, set: (val) => { d.englishTranslation = val; } });
    fields.push({ path: `clozeDrills[${i}].explanationEnglish`, text: d.explanationEnglish, set: (val) => { d.explanationEnglish = val; } });
    if (d.whyExplanation) {
      fields.push({ path: `clozeDrills[${i}].whyExplanation`, text: d.whyExplanation, set: (val) => { d.whyExplanation = val; } });
    }
  });

  lesson.verbDrills.forEach((d, i) => {
    fields.push({ path: `verbDrills[${i}].englishTranslation`, text: d.englishTranslation, set: (val) => { d.englishTranslation = val; } });
    fields.push({ path: `verbDrills[${i}].explanationEnglish`, text: d.explanationEnglish, set: (val) => { d.explanationEnglish = val; } });
    if (d.whyExplanation) {
      fields.push({ path: `verbDrills[${i}].whyExplanation`, text: d.whyExplanation, set: (val) => { d.whyExplanation = val; } });
    }
  });

  lesson.activeRecallDrills.forEach((d, i) => {
    fields.push({ path: `activeRecallDrills[${i}].englishCue`, text: d.englishCue, set: (val) => { d.englishCue = val; } });
    fields.push({ path: `activeRecallDrills[${i}].keyGrammarPoint`, text: d.keyGrammarPoint, set: (val) => { d.keyGrammarPoint = val; } });
  });

  lesson.matchingPairs?.forEach((mp, i) =>
    fields.push({ path: `matchingPairs[${i}].croatian`, text: mp.croatian, set: (val) => { mp.croatian = val; } })
  );

  lesson.speakingPrompts?.forEach((sp, i) => {
    fields.push({ path: `speakingPrompts[${i}].cueCroatian`, text: sp.cueCroatian, set: (val) => { sp.cueCroatian = val; } });
    if (sp.whyExplanation) {
      fields.push({ path: `speakingPrompts[${i}].whyExplanation`, text: sp.whyExplanation, set: (val) => { sp.whyExplanation = val; } });
    }
  });

  return fields;
}

const RepairArraySchema = z.object({
  repairs: z.array(
    z.object({
      index: z.number().int(),
      croatian: z.string(),
    })
  ),
});

async function autoRepairLeakedCroatian(
  ai: GoogleGenAI,
  lesson: Lesson
): Promise<number> {
  const fields = collectCroatianQualityFields(lesson);
  const flagged: Array<{ index: number; field: MutableCroatianField }> = [];

  fields.forEach((field, idx) => {
    const prepass = applyLocalEnglishPrepass(field.text);
    if (prepass) {
      field.set(prepass);
      field.text = prepass;
    }
    if (detectLeakedEnglish(field.text)) {
      flagged.push({ index: idx, field });
    }
  });

  if (flagged.length === 0) return 0;

  const payload = flagged.map((f) => ({
    index: f.index,
    text: f.field.text,
  }));

  const res = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Prevedi ili ispravi sljedeće stavke na prirodan, standardni hrvatski jezik (hrvatski). Zadrži citirane talijanske primjere ako postoje unutar objašnjenja. Vrati JSON { "repairs": [ { "index": <broj>, "croatian": "<hrvatski tekst>" } ] }.\n\n${JSON.stringify(payload)}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(RepairArraySchema),
      temperature: 0.1,
    },
  });

  const raw = res.text?.trim() ?? '{"repairs":[]}';
  const parsed = RepairArraySchema.parse(JSON.parse(raw));
  for (const r of parsed.repairs) {
    const target = fields[r.index];
    if (target && r.croatian.trim()) {
      target.set(r.croatian.trim());
    }
  }

  return flagged.length;
}

function assertStructuralFloor(lesson: Lesson): void {
  const bp = CEFR_BLUEPRINTS[lesson.meta.cefrLevel];

  if (lesson.vocabulary.length < bp.vocabMin) {
    throw new Error(
      `CEFR ${lesson.meta.cefrLevel} vocabulary count too low: got ${lesson.vocabulary.length}, expected at least ${bp.vocabMin}.`
    );
  }

  const dialogueText = lesson.dialogue.lines.map((l) => l.italian).join(" ");
  const wordCount = countWords(dialogueText);
  if (wordCount < bp.wordMin) {
    throw new Error(
      `CEFR ${lesson.meta.cefrLevel} dialogue word count too low: got ${wordCount} words, expected at least ${bp.wordMin}.`
    );
  }

  if (lesson.clozeDrills.length < 2) {
    throw new Error(
      `Lesson has too few valid clozeDrills after sanitization (got ${lesson.clozeDrills.length}, need >= 2).`
    );
  }
}

class DailyQuotaExhaustedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DailyQuotaExhaustedError";
  }
}

function parseDailyQuotaError(err: unknown): string | null {
  const msg = err instanceof Error ? err.message : String(err);
  const is429 = /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
  if (!is429) return null;

  const isPerDay = /PerDay/i.test(msg);
  const delayMatch =
    msg.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i) ??
    msg.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  const delaySeconds = delayMatch ? Number.parseFloat(delayMatch[1]) : 0;

  if (isPerDay || delaySeconds > 60) {
    const resetHint =
      delaySeconds > 0
        ? `Quota resets in ~${Math.ceil(delaySeconds / 60)} min (${Math.round(delaySeconds)}s).`
        : "Daily quota (PerDay) reached; resets at midnight Pacific Time.";
    return resetHint;
  }

  return null;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b429\b|\b500\b|\b502\b|\b503\b|\b504\b|RESOURCE_EXHAUSTED|UNAVAILABLE|rate limit|quota|overloaded|high demand|ECONNRESET|ETIMEDOUT|fetch failed|timeout|JSON|SyntaxError|Empty output_text/i.test(
    msg
  );
}

function sanitizeDistractors(
  answer: string,
  rawDistractors: readonly string[]
): string[] {
  const answerNorm = answer.trim().toLowerCase();
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of rawDistractors) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const norm = trimmed.toLowerCase();
    if (norm === answerNorm || seen.has(norm)) continue;
    seen.add(norm);
    cleaned.push(trimmed);
    if (cleaned.length >= 3) break;
  }

  return cleaned;
}

function normalizeGeneratedLesson(lesson: Lesson, spec: LessonSpec): Lesson {
  const expectedTitlePrefix = spec.titlePrefix;
  const trimmedTitle = lesson.meta.title.trim();
  const hasPrefix = trimmedTitle
    .toLowerCase()
    .startsWith(expectedTitlePrefix.toLowerCase());

  const normalizedTitle = hasPrefix
    ? `${expectedTitlePrefix}${trimmedTitle.slice(expectedTitlePrefix.length).trim()}`
    : `${expectedTitlePrefix}${trimmedTitle.replace(/^(gramatika|rječnik|vježba|razgovor|grammar|vocabulary|practice|conversation)\s*:\s*/i, "")}`;

  const normalizedTags =
    lesson.meta.grammarTags.length >= 2
      ? lesson.meta.grammarTags
      : spec.module.grammar_tags;

  // Smart local sanitization: strip colliding/duplicate distractors and drop only malformed drills
  const cleanClozeDrills = lesson.clozeDrills
    .filter((drill) => drill.sentenceWithBlank.includes("___"))
    .map((drill) => ({
      ...drill,
      answer: drill.answer.trim(),
      distractors: sanitizeDistractors(drill.answer, drill.distractors),
    }))
    .filter((drill) => drill.distractors.length >= 2);

  const cleanVerbDrills = lesson.verbDrills
    .filter((vDrill) => vDrill.contextSentenceWithBlank.includes("___"))
    .map((vDrill) => ({
      ...vDrill,
      conjugatedAnswer: vDrill.conjugatedAnswer.trim(),
      distractors: sanitizeDistractors(
        vDrill.conjugatedAnswer,
        vDrill.distractors
      ),
    }))
    .filter((vDrill) => vDrill.distractors.length >= 2);

  return {
    ...lesson,
    meta: {
      ...lesson.meta,
      lessonId: spec.lessonId,
      moduleId: spec.module.id,
      cefrLevel: spec.module.cefr_level,
      orderIndex: spec.orderIndex,
      title: normalizedTitle,
      grammarTags: normalizedTags,
    },
    clozeDrills: cleanClozeDrills,
    verbDrills: cleanVerbDrills,
  };
}

function resolveModelForSpec(options: CliOptions, level: CefrLevel): string {
  if (options.modelOverride) return options.modelOverride;
  if (level === "C1") return DEFAULT_MODEL_C1;
  return DEFAULT_MODEL;
}

function resolveDefaultConcurrency(
  options: CliOptions,
  specs: readonly LessonSpec[]
): number {
  if (options.concurrency !== null) return options.concurrency;
  const usesHeavyModel = specs.some((s) => {
    const m = resolveModelForSpec(options, s.module.cefr_level).toLowerCase();
    return !m.includes("flash");
  });
  return usesHeavyModel ? 3 : 5;
}

async function generateAndValidateLesson(
  ai: GoogleGenAI,
  model: string,
  spec: LessonSpec
): Promise<{ lesson: Lesson; repairedFields: number }> {
  const bp = CEFR_BLUEPRINTS[spec.module.cefr_level];
  let lastError: unknown = null;

  const prompt = `Generate a complete Italian lesson as JSON with these exact metadata identifiers:
- meta.lessonId: "${spec.lessonId}"
- meta.moduleId: "${spec.module.id}"
- meta.cefrLevel: "${spec.module.cefr_level}"
- meta.orderIndex: ${spec.orderIndex}
- meta.estimatedMinutes: ${spec.estimatedMinutes}
- meta.titleHr MUST start with: "${spec.titlePrefix}"
- Suggested meta.grammarTags (snake_case): ${JSON.stringify(spec.module.grammar_tags)}

CEFR ${spec.module.cefr_level} Quality Blueprint:
${bp.styleInstruction}

Parent Module Context:
- Module Title: "${spec.module.title}"
- Grammar Focus: ${spec.module.grammar_focus}
- Lexical Focus: ${spec.module.lexical_focus}

${spec.pedagogicalBrief}`;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    try {
      const isGemini4 = model.startsWith("gemini-4-");
      const interaction = await Promise.race([
        ai.interactions.create({
          model,
          system_instruction: SYSTEM_INSTRUCTION,
          input: prompt,
          store: false,
          generation_config: isGemini4
            ? { thinking_level: "medium" }
            : { temperature: 0.25 },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: LESSON_JSON_SCHEMA,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  `timeout after ${REQUEST_TIMEOUT_MS}ms waiting for ${model}`
                )
              ),
            REQUEST_TIMEOUT_MS
          )
        ),
      ]);

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error(
          `Empty output_text returned for ${spec.lessonId} on attempt ${attempt}.`
        );
      }

      const parsedJson: unknown = JSON.parse(rawText);
      const parsedGeminiLesson = GeminiLessonSchema.parse(parsedJson);
      const lesson = normalizeGeneratedLesson(
        mapGeminiLessonToDbLesson(parsedGeminiLesson),
        spec
      );

      // Targeted ~1s translation patch ONLY on any stray English fields
      const repairedFields = await autoRepairLeakedCroatian(ai, lesson);

      assertLessonQuality(lesson, {
        lessonId: spec.lessonId,
        moduleId: spec.module.id,
        cefrLevel: spec.module.cefr_level,
        orderIndex: spec.orderIndex,
      });
      assertStructuralFloor(lesson);

      return { lesson, repairedFields };
    } catch (err) {
      const dailyQuotaHint = parseDailyQuotaError(err);
      if (dailyQuotaHint) {
        throw new DailyQuotaExhaustedError(
          `Daily Gemini quota exhausted (${dailyQuotaHint}). Aborting batch immediately.`
        );
      }

      lastError = err;
      const shouldRetry = attempt <= MAX_RETRIES && isRetryableError(err);
      if (!shouldRetry) break;

      const backoffMs = BASE_BACKOFF_MS * Math.pow(2, attempt - 1);
      console.warn(
        `  [Retry ${attempt}/${MAX_RETRIES}] ${spec.lessonId} (${formatApiError(err)}). Waiting ${backoffMs}ms...`
      );
      await sleep(backoffMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Failed to generate valid lesson for ${spec.lessonId}.`);
}

async function loadCachedLesson(spec: LessonSpec): Promise<Lesson | null> {
  const filePath = path.join(LESSONS_DIR, `${spec.lessonId}.json`);
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = LessonSchema.parse(JSON.parse(raw));
    const lesson = normalizeGeneratedLesson(parsed, spec);
    assertLessonQuality(lesson, {
      lessonId: spec.lessonId,
      moduleId: spec.module.id,
      cefrLevel: spec.module.cefr_level,
      orderIndex: spec.orderIndex,
    });
    assertStructuralFloor(lesson);
    return lesson;
  } catch {
    return null;
  }
}

function toLessonInsertRow(
  lesson: Lesson
): Database["public"]["Tables"]["lessons"]["Insert"] {
  return {
    id: lesson.meta.lessonId,
    module_id: lesson.meta.moduleId,
    cefr_level: lesson.meta.cefrLevel,
    order_index: lesson.meta.orderIndex,
    title: lesson.meta.title,
    objective: lesson.meta.objective,
    estimated_minutes: lesson.meta.estimatedMinutes,
    grammar_tags: lesson.meta.grammarTags,
    content: lesson,
  };
}

async function main() {
  const options = parseCliOptions();
  const targetModules = selectTargetModules(options);
  const specs = buildLessonSpecs(
    targetModules,
    options.lessonsPerModule,
    options.lessonId
  );

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!options.dryRun && (!supabaseUrl || !serviceRoleKey)) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local (or pass --dry-run)."
    );
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey && !options.reuseCache && !options.dryRun) {
    throw new Error(
      "Missing GEMINI_API_KEY in .env.local. Set GEMINI_API_KEY or pass --reuse-cache / --dry-run."
    );
  }

  await mkdir(LESSONS_DIR, { recursive: true });

  const supabase =
    !options.dryRun && supabaseUrl && serviceRoleKey
      ? createClient<Database>(supabaseUrl, serviceRoleKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        })
      : null;

  if (supabase) {
    const moduleRows = targetModules.map(toModuleInsertRow);
    const { error: moduleUpsertError } = await supabase
      .from("modules")
      .upsert(moduleRows, { onConflict: "id" });
    if (moduleUpsertError) {
      throw new Error(
        `Failed to ensure target modules exist: ${moduleUpsertError.message}`
      );
    }
  }

  const existingIds = new Set<string>();
  if (supabase && !options.force) {
    const { data: existingRows, error: fetchError } = await supabase
      .from("lessons")
      .select("id")
      .in(
        "id",
        specs.map((s) => s.lessonId)
      );

    if (fetchError) {
      throw new Error(
        `Failed to query existing lessons: ${fetchError.message}`
      );
    }
    for (const row of existingRows ?? []) {
      existingIds.add(row.id);
    }
  }

  const ai = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: { timeout: REQUEST_TIMEOUT_MS },
      })
    : null;

  const concurrency = resolveDefaultConcurrency(options, specs);

  console.log(
    `DryRun: ${options.dryRun} | Modules: ${targetModules.length} | Lessons queued: ${specs.length} | Concurrency: ${concurrency} | Stagger: ${options.delayMs}ms | Force: ${options.force}`
  );

  if (options.dryRun && !ai) {
    for (const spec of specs) {
      const bp = CEFR_BLUEPRINTS[spec.module.cefr_level];
      const model = resolveModelForSpec(options, spec.module.cefr_level);
      const cached = await loadCachedLesson(spec);
      console.log(
        `[DRY-RUN] ${spec.lessonId} (${spec.module.cefr_level} · ${spec.type}) | model=${model} | vocab=${bp.vocabTargetMin}-${bp.vocabTargetMax} (floor ${bp.vocabMin}) | words=${bp.wordTargetMin}-${bp.wordTargetMax} (floor ${bp.wordMin}) | cachedValid=${Boolean(cached)}`
      );
    }
    console.log(
      `\nDry-run complete (${specs.length} lesson specs validated; no GEMINI_API_KEY/Supabase writes performed).`
    );
    return;
  }

  let nextIdx = 0;
  let completedCount = 0;
  let generatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let aborted = false;
  let abortError: DailyQuotaExhaustedError | null = null;
  const failures: Array<{ lessonId: string; error: string }> = [];

  async function runWorker(workerId: number): Promise<void> {
    if (options.delayMs > 0 && workerId > 0) {
      await sleep(workerId * options.delayMs);
    }

    while (!aborted) {
      const idx = nextIdx++;
      if (idx >= specs.length) break;

      const spec = specs[idx]!;
      const model = resolveModelForSpec(options, spec.module.cefr_level);

      if (!options.force && existingIds.has(spec.lessonId)) {
        skippedCount++;
        const done = ++completedCount;
        console.log(
          `[${done}/${specs.length}] ${spec.lessonId} (${spec.type}) skipped (already exists)`
        );
        continue;
      }

      const startedAt = Date.now();
      let lesson: Lesson | null = null;
      let repairedFields = 0;
      let fromCache = false;

      if (options.reuseCache) {
        lesson = await loadCachedLesson(spec);
        if (lesson) fromCache = true;
      }

      if (!lesson) {
        if (!ai) {
          failedCount++;
          const done = ++completedCount;
          const msg = "no cache & missing GEMINI_API_KEY";
          failures.push({ lessonId: spec.lessonId, error: msg });
          console.error(
            `[${done}/${specs.length}] ${spec.lessonId} FAILED (${msg})`
          );
          continue;
        }

        try {
          const result = await generateAndValidateLesson(ai, model, spec);
          lesson = result.lesson;
          repairedFields = result.repairedFields;
        } catch (err) {
          if (err instanceof DailyQuotaExhaustedError) {
            aborted = true;
            abortError = err;
            console.error(`\nABORTED (${err.message})`);
            break;
          }
          failedCount++;
          const done = ++completedCount;
          const errMsg = formatApiError(err);
          failures.push({ lessonId: spec.lessonId, error: errMsg });
          console.error(
            `[${done}/${specs.length}] ${spec.lessonId} FAILED (${errMsg})`
          );
          if (options.delayMs > 0) await sleep(options.delayMs);
          continue;
        }
      }

      const backupPath = path.join(LESSONS_DIR, `${spec.lessonId}.json`);
      await writeFile(backupPath, `${JSON.stringify(lesson, null, 2)}\n`, "utf8");

      if (supabase) {
        const row = toLessonInsertRow(lesson);
        const { error: upsertError } = await supabase
          .from("lessons")
          .upsert(row, { onConflict: "id" });

        if (upsertError) {
          failedCount++;
          const done = ++completedCount;
          failures.push({
            lessonId: spec.lessonId,
            error: `Supabase upsert: ${upsertError.message}`,
          });
          console.error(
            `[${done}/${specs.length}] ${spec.lessonId} FAILED (Supabase upsert: ${upsertError.message})`
          );
          continue;
        }
      }

      generatedCount++;
      const done = ++completedCount;
      const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
      const wordCount = countWords(
        lesson.dialogue.lines.map((l) => l.italian).join(" ")
      );
      const repairNote =
        repairedFields > 0 ? `, patched ${repairedFields} HR` : "";
      const sourceNote = fromCache
        ? "cached"
        : supabase
          ? "saved"
          : "dry-run";
      console.log(
        `[${done}/${specs.length}] ${spec.lessonId} ${sourceNote} in ${elapsedSec}s (${lesson.vocabulary.length} vocab, ${wordCount}w${repairNote})`
      );

      if (options.delayMs > 0 && !fromCache) {
        await sleep(options.delayMs);
      }
    }
  }

  const workerCount = Math.min(concurrency, specs.length);
  await Promise.all(
    Array.from({ length: workerCount }, (_, i) => runWorker(i))
  );

  if (abortError) {
    throw abortError;
  }

  console.log(
    `\nSummary: ${generatedCount} ${supabase ? "saved" : "validated"}, ${skippedCount} skipped, ${failedCount} failed (total ${specs.length}).`
  );

  if (failures.length > 0) {
    console.error("\nFailed lessons:");
    for (const f of failures) {
      console.error(`  - ${f.lessonId}: ${f.error}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(
    "\nLesson generator error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
