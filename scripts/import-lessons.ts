import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod";
import { splitItalianSentences } from "../lib/audio/italian-tts";
import { detectLeakedEnglish } from "../lib/lesson/english-leak-check";
import { isOpenTaskInstructionHr } from "../lib/lesson/open-prompt-detection";
import {
  extractSingleSentencePair,
  splitCroatianSentences,
} from "../lib/lesson/sentence-pair";
import {
  assertLessonQuality,
  LessonSchema,
  REGISTER_VALUES,
  type DialogueKeyToken,
  type Lesson,
} from "../lib/schemas/lesson";
import type { Database } from "../lib/supabase";
import { CEFR_LEVELS, type CefrLevel } from "../lib/types";
import {
  CURRICULUM_MODULES,
  type CurriculumModule,
} from "./curriculum-catalog";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const LESSONS_DIR = path.resolve(process.cwd(), "data", "lessons");

interface CefrQualityFloor {
  vocabMin: number;
  wordMin: number;
  matchingLimit: number;
}

const CEFR_FLOORS: Record<CefrLevel, CefrQualityFloor> = {
  A1: { vocabMin: 8, wordMin: 40, matchingLimit: 6 },
  A2: { vocabMin: 10, wordMin: 60, matchingLimit: 8 },
  B1: { vocabMin: 14, wordMin: 100, matchingLimit: 8 },
  B2: { vocabMin: 18, wordMin: 140, matchingLimit: 8 },
  C1: { vocabMin: 22, wordMin: 200, matchingLimit: 10 },
};

const EXPECTED_TITLE_PREFIXES: Record<number, string> = {
  1: "Gramatika: ",
  2: "Rječnik: ",
  3: "Vježba: ",
  4: "Razgovor: ",
};

// ============================================================================
// Authoring JSON Schema (explicit *Hr fields)
// ============================================================================

const AuthoringGrammarExampleSchema = z.object({
  italian: z.string().min(1),
  translationHr: z.string().min(1),
  highlight: z.string().min(1),
});

const AuthoringPatternTableRowSchema = z.object({
  cue: z.string().min(1),
  form: z.string().min(1),
  example: z.string().min(1),
});

const AuthoringCroatianComparisonItemSchema = z.object({
  aspectHr: z.string().min(1),
  croatianLogicHr: z.string().min(1),
  italianLogicHr: z.string().min(1),
  takeawayHr: z.string().min(1),
});

const AuthoringCommonTrapCardSchema = z.object({
  wrong: z.string().min(1),
  right: z.string().min(1),
  explanationHr: z.string().min(1),
});

const AuthoringGrammarNoteSchema = z.object({
  headlineHr: z.string().min(1),
  conciseRuleHr: z.string().min(1),
  quickHookHr: z.string().min(1).optional(),
  patternFormula: z.string().min(1),
  patternTable: z.array(AuthoringPatternTableRowSchema).min(3),
  croatianComparison: z.array(AuthoringCroatianComparisonItemSchema).optional(),
  commonTrapsHr: z.array(z.string().min(1)).min(2),
  commonTrapCards: z.array(AuthoringCommonTrapCardSchema).optional(),
  examples: z.array(AuthoringGrammarExampleSchema).min(3),
});

const AuthoringVocabularyItemSchema = z.object({
  lemma: z.string().min(1),
  italian: z.string().min(1),
  meaningHr: z.string().min(1),
  partOfSpeechHr: z.string().min(1),
  usageNoteHr: z.string().min(1),
  exampleItalian: z.string().min(1),
  exampleHr: z.string().min(1),
});

const AuthoringDialogueLineSchema = z.object({
  speaker: z.string().min(1),
  italian: z.string().min(1),
  translationHr: z.string().min(1),
  noteHr: z.string(),
});

const AuthoringClozeDrillSchema = z.object({
  id: z.string().min(1),
  sentenceWithBlank: z.string().min(1),
  answer: z.string().min(1),
  distractors: z.array(z.string()).min(2),
  translationHr: z.string().min(1),
  grammarTag: z.string().min(1),
  explanationHr: z.string().min(1),
  whyExplanationHr: z.string().min(1).optional(),
});

const AuthoringVerbDrillSchema = z.object({
  id: z.string().min(1),
  infinitive: z.string().min(1),
  tense: z.string().min(1),
  person: z.string().min(1),
  contextSentenceWithBlank: z.string().min(1),
  conjugatedAnswer: z.string().min(1),
  distractors: z.array(z.string()).min(2),
  translationHr: z.string().min(1),
  explanationHr: z.string().min(1),
  whyExplanationHr: z.string().min(1).optional(),
});

const AuthoringActiveRecallDrillSchema = z.object({
  id: z.string().min(1),
  cueHr: z.string().min(1),
  spokenPauseSeconds: z.number().int().min(3).max(15),
  targetItalian: z.string().min(1),
  acceptableVariants: z.array(z.string().min(1)).min(1),
  keyGrammarPointHr: z.string().min(1),
});

const AuthoringSpeakingPromptSchema = z
  .object({
    promptHr: z.string().min(1).optional(),
    cueHr: z.string().min(1).optional(),
    sampleAnswerIt: z.string().min(1).optional(),
    targetItalian: z.string().min(1).optional(),
    sampleAnswerHr: z.string().min(1),
    acceptableVariants: z.array(z.string().min(1)).min(1),
    whyExplanationHr: z.string().min(1).optional(),
  })
  .refine((sp) => Boolean((sp.promptHr ?? sp.cueHr)?.trim()), {
    message: "speakingPrompts item must include promptHr (or cueHr)",
  })
  .refine((sp) => Boolean((sp.sampleAnswerIt ?? sp.targetItalian)?.trim()), {
    message:
      "speakingPrompts item must include sampleAnswerIt (or targetItalian)",
  });

const AuthoringProductionTaskSchema = z.object({
  promptHr: z.string().min(1),
  targetSentencesCount: z.number().int().min(1),
  targetStructures: z.array(z.string().min(1)).min(1),
  modelResponseItalian: z.string().min(1),
  modelResponseHr: z.string().min(1),
});

export const AuthoringLessonSchema = z.object({
  meta: z.object({
    lessonId: z.string().min(1),
    moduleId: z.string().min(1),
    cefrLevel: z.enum(CEFR_LEVELS),
    orderIndex: z.number().int().min(1).max(4),
    titleHr: z.string().min(1),
    objectiveHr: z.string().min(1),
    estimatedMinutes: z.number().int().min(5).max(45),
    grammarTags: z.array(z.string().min(1)).min(2),
    register: z.enum(REGISTER_VALUES),
  }),
  grammarNote: AuthoringGrammarNoteSchema,
  vocabulary: z.array(AuthoringVocabularyItemSchema),
  dialogue: z.object({
    settingHr: z.string().min(1),
    register: z.enum(REGISTER_VALUES),
    lines: z.array(AuthoringDialogueLineSchema).min(4),
  }),
  clozeDrills: z.array(AuthoringClozeDrillSchema).min(2),
  verbDrills: z.array(AuthoringVerbDrillSchema).min(2),
  activeRecallDrills: z.array(AuthoringActiveRecallDrillSchema).min(2),
  speakingPrompts: z.array(AuthoringSpeakingPromptSchema).optional(),
  productionTask: AuthoringProductionTaskSchema.optional(),
});

export const AuthoringModuleFileSchema = z.object({
  moduleId: z.string().regex(/^(A1|A2|B1|B2|C1)\.\d{2}$/),
  lessons: z.array(AuthoringLessonSchema).length(4),
});

type AuthoringLesson = z.infer<typeof AuthoringLessonSchema>;
type AuthoringVocabularyItem = z.infer<typeof AuthoringVocabularyItemSchema>;

// ============================================================================
// Mechanical Enrichment (0ms Local Token & Matching Pair Generation)
// ============================================================================

const FUNCTION_WORD_HR_MAP: Record<
  string,
  { lemma: string; partOfSpeech: string; meaningHr: string; noteHr: string }
> = {
  perché: {
    lemma: "perché",
    partOfSpeech: "veznik / prilog",
    meaningHr: "zašto / zato što",
    noteHr: "Uvodi uzrok ili pitanje.",
  },
  però: {
    lemma: "però",
    partOfSpeech: "veznik",
    meaningHr: "ali, međutim",
    noteHr: "Suprotni veznik, čest u govornom jeziku.",
  },
  quindi: {
    lemma: "quindi",
    partOfSpeech: "veznik",
    meaningHr: "dakle, stoga",
    noteHr: "Povezuje uzrok i posljedicu.",
  },
  invece: {
    lemma: "invece",
    partOfSpeech: "prilog / veznik",
    meaningHr: "umjesto toga, naprotiv",
    noteHr: "Ističe kontrast između dviju radnji.",
  },
  magari: {
    lemma: "magari",
    partOfSpeech: "prilog / uzvik",
    meaningHr: "možda / kad bi barem",
    noteHr: "Izražava želju ili blagu mogućnost.",
  },
  allora: {
    lemma: "allora",
    partOfSpeech: "prilog",
    meaningHr: "onda, dakle",
    noteHr: "Čest diskursni marker u razgovoru.",
  },
  comunque: {
    lemma: "comunque",
    partOfSpeech: "prilog",
    meaningHr: "u svakom slučaju, ipak",
    noteHr: "Prijelazna riječ u govornom talijanskom.",
  },
  mentre: {
    lemma: "mentre",
    partOfSpeech: "veznik",
    meaningHr: "dok",
    noteHr: "Često uz imperfekt za istodobne radnje.",
  },
  anche: {
    lemma: "anche",
    partOfSpeech: "prilog",
    meaningHr: "također, i",
    noteHr: "Stoji ispred riječi koju ističe.",
  },
  sempre: {
    lemma: "sempre",
    partOfSpeech: "prilog",
    meaningHr: "uvijek",
    noteHr: "Prilog učestalosti.",
  },
  ancora: {
    lemma: "ancora",
    partOfSpeech: "prilog",
    meaningHr: "još, ponovno",
    noteHr: "Ovisno o kontekstu znači 'još uvijek' ili 'opet'.",
  },
  adesso: {
    lemma: "adesso",
    partOfSpeech: "prilog",
    meaningHr: "sada",
    noteHr: "Vremenski prilog u svakodnevnom govoru.",
  },
  subito: {
    lemma: "subito",
    partOfSpeech: "prilog",
    meaningHr: "odmah",
    noteHr: "Označava trenutnu radnju.",
  },
  molto: {
    lemma: "molto",
    partOfSpeech: "prilog / pridjev",
    meaningHr: "jako, mnogo",
    noteHr: "Ispred pridjeva i priloga ne mijenja oblik.",
  },
  troppo: {
    lemma: "troppo",
    partOfSpeech: "prilog / pridjev",
    meaningHr: "previše",
    noteHr: "Ispred pridjeva nepromjenjiv, ispred imenice se slaže u rodu i broju.",
  },
  abbastanza: {
    lemma: "abbastanza",
    partOfSpeech: "prilog",
    meaningHr: "dovoljno, prilično",
    noteHr: "Nepromjenjiv prilog.",
  },
  davvero: {
    lemma: "davvero",
    partOfSpeech: "prilog",
    meaningHr: "zaista, stvarno",
    noteHr: "Izražava potvrdu ili iznenađenje.",
  },
  forse: {
    lemma: "forse",
    partOfSpeech: "prilog",
    meaningHr: "možda",
    noteHr: "Izražava nesigurnost ili pretpostavku.",
  },
  vorrei: {
    lemma: "volere",
    partOfSpeech: "glagol (kondicional)",
    meaningHr: "želio/željela bih",
    noteHr: "Pristojan oblik za narudžbu ili molbu.",
  },
  scusi: {
    lemma: "scusare",
    partOfSpeech: "glagol (formalno)",
    meaningHr: "oprostite",
    noteHr: "Formalno obraćanje s Lei.",
  },
  scusa: {
    lemma: "scusare",
    partOfSpeech: "glagol (neformalno)",
    meaningHr: "oprosti",
    noteHr: "Neformalno obraćanje s tu.",
  },
  grazie: {
    lemma: "grazie",
    partOfSpeech: "uzvik",
    meaningHr: "hvala",
    noteHr: "Osnovni izraz zahvalnosti.",
  },
  prego: {
    lemma: "prego",
    partOfSpeech: "uzvik",
    meaningHr: "molim, izvolite",
    noteHr: "Odgovor na grazie ili poziv.",
  },
  ciononostante: {
    lemma: "ciononostante",
    partOfSpeech: "veznik",
    meaningHr: "unatoč tome",
    noteHr: "Formalni dopusni veznik.",
  },
  bensì: {
    lemma: "bensì",
    partOfSpeech: "veznik",
    meaningHr: "nego, već",
    noteHr: "Koristi se nakon negacije za isticanje suprotnosti.",
  },
  laddove: {
    lemma: "laddove",
    partOfSpeech: "veznik",
    meaningHr: "tamo gdje, dok",
    noteHr: "Formalni prostorni ili kontrastni veznik.",
  },
  buongiorno: {
    lemma: "buongiorno",
    partOfSpeech: "uzvik",
    meaningHr: "dobro jutro, dobar dan",
    noteHr: "Standardni dnevni pozdrav u formalnom i neutralnom govoru.",
  },
  buonasera: {
    lemma: "buonasera",
    partOfSpeech: "uzvik",
    meaningHr: "dobra večer",
    noteHr: "Koristi se od kasnog poslijepodneva nadalje.",
  },
  piacere: {
    lemma: "piacere",
    partOfSpeech: "imenica m. r. / uzvik",
    meaningHr: "drago mi je",
    noteHr: "Uobičajen izraz pri upoznavanju.",
  },
  ciao: {
    lemma: "ciao",
    partOfSpeech: "uzvik",
    meaningHr: "bok",
    noteHr: "Neformalni pozdrav pri dolasku i odlasku.",
  },
  arrivederci: {
    lemma: "arrivederci",
    partOfSpeech: "uzvik",
    meaningHr: "doviđenja",
    noteHr: "Standardno pristojno opraštanje.",
  },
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

function buildLocalKeyTokens(
  lineItalian: string,
  vocabulary: readonly AuthoringVocabularyItem[]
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

function mapAuthoringLessonToDbLesson(raw: AuthoringLesson): Lesson {
  const floor = CEFR_FLOORS[raw.meta.cefrLevel];

  return LessonSchema.parse({
    meta: {
      lessonId: raw.meta.lessonId,
      moduleId: raw.meta.moduleId,
      cefrLevel: raw.meta.cefrLevel,
      orderIndex: raw.meta.orderIndex,
      title: raw.meta.titleHr.trim(),
      objective: raw.meta.objectiveHr.trim(),
      estimatedMinutes: raw.meta.estimatedMinutes,
      grammarTags: raw.meta.grammarTags,
      register: raw.meta.register,
    },
    grammarNote: {
      headline: raw.grammarNote.headlineHr.trim(),
      conciseRule: raw.grammarNote.conciseRuleHr.trim(),
      quickHook: raw.grammarNote.quickHookHr?.trim(),
      patternFormula: raw.grammarNote.patternFormula.trim(),
      patternTable: raw.grammarNote.patternTable,
      croatianComparison: raw.grammarNote.croatianComparison?.map((c) => ({
        aspect: c.aspectHr.trim(),
        croatianLogic: c.croatianLogicHr.trim(),
        italianLogic: c.italianLogicHr.trim(),
        takeaway: c.takeawayHr.trim(),
      })),
      commonTraps: raw.grammarNote.commonTrapsHr.map((t) => t.trim()),
      commonTrapCards: raw.grammarNote.commonTrapCards?.map((c) => ({
        wrong: c.wrong.trim(),
        right: c.right.trim(),
        explanation: c.explanationHr.trim(),
      })),
      examples: raw.grammarNote.examples.map((ex) => ({
        italian: ex.italian.trim(),
        english: ex.translationHr.trim(),
        highlight: ex.highlight.trim(),
      })),
    },
    vocabulary: raw.vocabulary.map((v) => ({
      lemma: v.lemma.trim(),
      italian: v.italian.trim(),
      english: v.meaningHr.trim(),
      partOfSpeech: v.partOfSpeechHr.trim(),
      usageNote: v.usageNoteHr.trim(),
      exampleItalian: v.exampleItalian.trim(),
      exampleEnglish: v.exampleHr.trim(),
    })),
    dialogue: {
      setting: raw.dialogue.settingHr.trim(),
      register: raw.dialogue.register,
      lines: raw.dialogue.lines.map((line) => ({
        speaker: line.speaker.trim(),
        italian: line.italian.trim(),
        english: line.translationHr.trim(),
        note: line.noteHr.trim(),
        keyTokens: buildLocalKeyTokens(line.italian, raw.vocabulary),
      })),
    },
    clozeDrills: raw.clozeDrills.map((d) => ({
      id: d.id.trim(),
      sentenceWithBlank: d.sentenceWithBlank.trim(),
      answer: d.answer.trim(),
      distractors: sanitizeDistractors(d.answer, d.distractors),
      englishTranslation: d.translationHr.trim(),
      grammarTag: d.grammarTag.trim(),
      explanationEnglish: d.explanationHr.trim(),
      whyExplanation: d.whyExplanationHr?.trim(),
    })),
    verbDrills: raw.verbDrills.map((d) => ({
      id: d.id.trim(),
      infinitive: d.infinitive.trim(),
      tense: d.tense.trim(),
      person: d.person.trim(),
      contextSentenceWithBlank: d.contextSentenceWithBlank.trim(),
      conjugatedAnswer: d.conjugatedAnswer.trim(),
      distractors: sanitizeDistractors(d.conjugatedAnswer, d.distractors),
      englishTranslation: d.translationHr.trim(),
      explanationEnglish: d.explanationHr.trim(),
      whyExplanation: d.whyExplanationHr?.trim(),
    })),
    activeRecallDrills: raw.activeRecallDrills.map((d) => ({
      id: d.id.trim(),
      englishCue: d.cueHr.trim(),
      spokenPauseSeconds: d.spokenPauseSeconds,
      targetItalian: d.targetItalian.trim(),
      acceptableVariants: d.acceptableVariants.map((v) => v.trim()),
      keyGrammarPoint: d.keyGrammarPointHr.trim(),
    })),
    matchingPairs: raw.vocabulary.slice(0, floor.matchingLimit).map((v) => ({
      italian: v.italian.trim(),
      croatian: v.meaningHr.trim(),
    })),
    speakingPrompts: raw.speakingPrompts?.map((sp) => ({
      cueCroatian: (sp.promptHr ?? sp.cueHr ?? "").trim(),
      targetItalian: (sp.sampleAnswerIt ?? sp.targetItalian ?? "").trim(),
      sampleAnswerHr: sp.sampleAnswerHr.trim(),
      acceptableVariants: sp.acceptableVariants.map((v) => v.trim()),
      whyExplanation: sp.whyExplanationHr?.trim(),
    })),
    productionTask: raw.productionTask
      ? {
          prompt: raw.productionTask.promptHr.trim(),
          targetSentencesCount: raw.productionTask.targetSentencesCount,
          targetStructures: raw.productionTask.targetStructures.map((s) =>
            s.trim()
          ),
          modelResponseItalian: raw.productionTask.modelResponseItalian.trim(),
          modelResponseEnglish: raw.productionTask.modelResponseHr.trim(),
        }
      : undefined,
  });
}

// ============================================================================
// Validation & Croatian Quality Gate
// ============================================================================

function countWords(text: string): number {
  return text
    .replace(/[«»"“”„()[\]{}.,!?;:—–-]/g, " ")
    .split(/[\s'’]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0).length;
}

function collectCroatianFields(
  lesson: Lesson
): Array<{ path: string; text: string }> {
  const fields: Array<{ path: string; text: string }> = [
    { path: "meta.titleHr", text: lesson.meta.title },
    { path: "meta.objectiveHr", text: lesson.meta.objective },
    { path: "grammarNote.headlineHr", text: lesson.grammarNote.headline },
    { path: "grammarNote.conciseRuleHr", text: lesson.grammarNote.conciseRule },
    { path: "dialogue.settingHr", text: lesson.dialogue.setting },
  ];

  if (lesson.grammarNote.quickHook) {
    fields.push({
      path: "grammarNote.quickHookHr",
      text: lesson.grammarNote.quickHook,
    });
  }
  lesson.grammarNote.commonTraps.forEach((t, i) =>
    fields.push({ path: `grammarNote.commonTrapsHr[${i}]`, text: t })
  );
  lesson.grammarNote.commonTrapCards?.forEach((c, i) =>
    fields.push({
      path: `grammarNote.commonTrapCards[${i}].explanationHr`,
      text: c.explanation,
    })
  );
  lesson.grammarNote.croatianComparison?.forEach((c, i) => {
    fields.push({
      path: `grammarNote.croatianComparison[${i}].aspectHr`,
      text: c.aspect,
    });
    fields.push({
      path: `grammarNote.croatianComparison[${i}].croatianLogicHr`,
      text: c.croatianLogic,
    });
    fields.push({
      path: `grammarNote.croatianComparison[${i}].italianLogicHr`,
      text: c.italianLogic,
    });
    fields.push({
      path: `grammarNote.croatianComparison[${i}].takeawayHr`,
      text: c.takeaway,
    });
  });
  lesson.grammarNote.examples.forEach((e, i) =>
    fields.push({
      path: `grammarNote.examples[${i}].translationHr`,
      text: e.english,
    })
  );

  lesson.vocabulary.forEach((v, i) => {
    fields.push({ path: `vocabulary[${i}].meaningHr`, text: v.english });
    fields.push({
      path: `vocabulary[${i}].partOfSpeechHr`,
      text: v.partOfSpeech,
    });
    fields.push({ path: `vocabulary[${i}].usageNoteHr`, text: v.usageNote });
    fields.push({ path: `vocabulary[${i}].exampleHr`, text: v.exampleEnglish });
  });

  lesson.dialogue.lines.forEach((l, i) => {
    fields.push({
      path: `dialogue.lines[${i}].translationHr`,
      text: l.english,
    });
    if (l.note) {
      fields.push({ path: `dialogue.lines[${i}].noteHr`, text: l.note });
    }
  });

  lesson.clozeDrills.forEach((d, i) => {
    fields.push({
      path: `clozeDrills[${i}].translationHr`,
      text: d.englishTranslation,
    });
    fields.push({
      path: `clozeDrills[${i}].explanationHr`,
      text: d.explanationEnglish,
    });
    if (d.whyExplanation) {
      fields.push({
        path: `clozeDrills[${i}].whyExplanationHr`,
        text: d.whyExplanation,
      });
    }
  });

  lesson.verbDrills.forEach((d, i) => {
    fields.push({
      path: `verbDrills[${i}].translationHr`,
      text: d.englishTranslation,
    });
    fields.push({
      path: `verbDrills[${i}].explanationHr`,
      text: d.explanationEnglish,
    });
    if (d.whyExplanation) {
      fields.push({
        path: `verbDrills[${i}].whyExplanationHr`,
        text: d.whyExplanation,
      });
    }
  });

  lesson.activeRecallDrills.forEach((d, i) => {
    fields.push({
      path: `activeRecallDrills[${i}].cueHr`,
      text: d.englishCue,
    });
    fields.push({
      path: `activeRecallDrills[${i}].keyGrammarPointHr`,
      text: d.keyGrammarPoint,
    });
  });

  lesson.speakingPrompts?.forEach((sp, i) => {
    fields.push({
      path: `speakingPrompts[${i}].promptHr`,
      text: sp.cueCroatian,
    });
    if (sp.sampleAnswerHr) {
      fields.push({
        path: `speakingPrompts[${i}].sampleAnswerHr`,
        text: sp.sampleAnswerHr,
      });
    }
    if (sp.whyExplanation) {
      fields.push({
        path: `speakingPrompts[${i}].whyExplanationHr`,
        text: sp.whyExplanation,
      });
    }
  });

  if (lesson.productionTask) {
    fields.push({
      path: "productionTask.promptHr",
      text: lesson.productionTask.prompt,
    });
    fields.push({
      path: "productionTask.modelResponseHr",
      text: lesson.productionTask.modelResponseEnglish,
    });
  }

  return fields;
}

function validateMappedLesson(
  lesson: Lesson,
  expectedModule: CurriculumModule,
  expectedOrderIndex: number
): string[] {
  const errors: string[] = [];
  const expectedLessonId = `${expectedModule.id}.L${expectedOrderIndex}`;
  const floor = CEFR_FLOORS[expectedModule.cefr_level];

  if (lesson.meta.orderIndex !== expectedOrderIndex) {
    errors.push(
      `meta.orderIndex mismatch: expected ${expectedOrderIndex}, got ${lesson.meta.orderIndex}`
    );
  }

  const expectedPrefix = EXPECTED_TITLE_PREFIXES[expectedOrderIndex];
  if (expectedPrefix && !lesson.meta.title.startsWith(expectedPrefix)) {
    errors.push(
      `meta.titleHr must start with "${expectedPrefix}" (got "${lesson.meta.title}")`
    );
  }

  try {
    assertLessonQuality(lesson, {
      lessonId: expectedLessonId,
      moduleId: expectedModule.id,
      cefrLevel: expectedModule.cefr_level,
      orderIndex: expectedOrderIndex,
    });
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  // Distractor floor after sanitization
  for (const drill of lesson.clozeDrills) {
    if (drill.distractors.length < 2) {
      errors.push(
        `clozeDrill "${drill.id}": fewer than 2 valid distractors remain after sanitization`
      );
    }
  }
  for (const vDrill of lesson.verbDrills) {
    if (vDrill.distractors.length < 2) {
      errors.push(
        `verbDrill "${vDrill.id}": fewer than 2 valid distractors remain after sanitization`
      );
    }
  }

  // CEFR minimums
  if (lesson.vocabulary.length < floor.vocabMin) {
    errors.push(
      `CEFR ${expectedModule.cefr_level} vocabulary count too low: got ${lesson.vocabulary.length}, expected >= ${floor.vocabMin}`
    );
  }

  const dialogueText = lesson.dialogue.lines.map((l) => l.italian).join(" ");
  const wordCount = countWords(dialogueText);
  if (wordCount < floor.wordMin) {
    errors.push(
      `CEFR ${expectedModule.cefr_level} dialogue word count too low: got ${wordCount} words, expected >= ${floor.wordMin}`
    );
  }

  // Single-sentence word_bank enforcement
  for (const rc of lesson.activeRecallDrills) {
    const itSents = splitItalianSentences(rc.targetItalian);
    const hrSents = splitCroatianSentences(rc.englishCue);
    if (itSents.length > 1 || hrSents.length > 1) {
      errors.push(
        `activeRecallDrill "${rc.id}": word_bank target must be a single sentence (got ${itSents.length} IT / ${hrSents.length} HR sentences)`
      );
    }
    const pair = extractSingleSentencePair(rc.targetItalian, rc.englishCue);
    if (!pair) {
      errors.push(
        `activeRecallDrill "${rc.id}": failed single-sentence alignment check`
      );
    } else if (isOpenTaskInstructionHr(rc.englishCue, rc.targetItalian)) {
      errors.push(
        `activeRecallDrill "${rc.id}": word_bank cueHr looks like an open imperative instruction ("${rc.englishCue}") instead of a literal Croatian translation`
      );
    }
  }

  lesson.speakingPrompts?.forEach((sp, i) => {
    if (sp.targetItalian && !sp.sampleAnswerHr?.trim()) {
      errors.push(
        `speakingPrompts[${i}]: sampleAnswerHr is required whenever sampleAnswerIt/targetItalian is defined`
      );
      return;
    }
    if (sp.sampleAnswerHr) {
      const pair = extractSingleSentencePair(
        sp.targetItalian,
        sp.sampleAnswerHr
      );
      if (!pair) {
        errors.push(
          `speakingPrompts[${i}]: sampleAnswerIt/sampleAnswerHr failed single-sentence alignment check`
        );
      } else if (isOpenTaskInstructionHr(sp.sampleAnswerHr, sp.targetItalian)) {
        errors.push(
          `speakingPrompts[${i}]: sampleAnswerHr looks like an open imperative instruction ("${sp.sampleAnswerHr}") instead of a literal Croatian translation of "${sp.targetItalian}"`
        );
      }
    }
  });

  for (let i = 0; i < lesson.vocabulary.length; i++) {
    const v = lesson.vocabulary[i]!;
    const itSents = splitItalianSentences(v.exampleItalian);
    const hrSents = splitCroatianSentences(v.exampleEnglish);
    if (itSents.length > 1 || hrSents.length > 1) {
      const pair = extractSingleSentencePair(
        v.exampleItalian,
        v.exampleEnglish
      );
      if (!pair) {
        errors.push(
          `vocabulary[${i}] ("${v.italian}"): exampleItalian/exampleHr has mismatched multi-sentence counts (${itSents.length} IT vs ${hrSents.length} HR) — use a single sentence`
        );
      }
    }
  }

  // English-leak check on all Croatian fields
  for (const field of collectCroatianFields(lesson)) {
    const leak = detectLeakedEnglish(field.text);
    if (leak) {
      errors.push(
        `Croatian quality check failed on ${field.path}: detected English "${leak}" in "${field.text}"`
      );
    }
  }

  return errors;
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

// ============================================================================
// CLI Parsing & File Discovery
// ============================================================================

interface CliOptions {
  mode: "import" | "status";
  level: CefrLevel | null;
  moduleId: string | null;
  filePath: string | null;
  validateOnly: boolean;
}

function getArgValue(flag: string): string | null {
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length).trim() : null;
}

function printUsage(): void {
  console.log(`
Usage:
  npx tsx scripts/import-lessons.ts [options]

Options:
  --all                       Scan and import all *.json files in data/lessons/ (default)
  --level=A1|A2|B1|B2|C1      Import only module files matching this CEFR prefix
  --module=A1.01              Import a single module (data/lessons/A1.01.json)
  --file=data/lessons/A1.01.json  Import a specific module JSON file
  --validate-only, --dry-run  Validate schema, CEFR depth, and Croatian quality without DB writes
  --status                    Show all 50 modules (A1.01–C1.10), local file status, and Supabase counts
  --help, -h                  Show this help message
`);
}

function parseCliOptions(): CliOptions {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  const mode = process.argv.includes("--status") ? "status" : "import";
  const validateOnly =
    process.argv.includes("--validate-only") ||
    process.argv.includes("--dry-run");

  const rawLevel = getArgValue("--level");
  let level: CefrLevel | null = null;
  if (rawLevel) {
    const upper = rawLevel.toUpperCase();
    if (!(CEFR_LEVELS as readonly string[]).includes(upper)) {
      throw new Error(
        `Invalid --level="${rawLevel}". Expected A1, A2, B1, B2, or C1.`
      );
    }
    level = upper as CefrLevel;
  }

  const rawModule = getArgValue("--module");
  const moduleId = rawModule ? rawModule.toUpperCase() : null;

  const rawFile = getArgValue("--file");
  const filePath = rawFile ? path.resolve(process.cwd(), rawFile) : null;

  return {
    mode,
    level,
    moduleId,
    filePath,
    validateOnly,
  };
}

async function discoverModuleFiles(options: CliOptions): Promise<string[]> {
  if (options.filePath) {
    return [options.filePath];
  }
  if (options.moduleId) {
    return [path.join(LESSONS_DIR, `${options.moduleId}.json`)];
  }

  const entries = await readdir(LESSONS_DIR, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .filter(
      (e) =>
        !e.name.startsWith("TEMPLATE.") && !e.name.endsWith(".schema.json")
    )
    .filter((e) => {
      if (!options.level) return true;
      return e.name.toUpperCase().startsWith(`${options.level}.`);
    })
    .map((e) => path.join(LESSONS_DIR, e.name))
    .sort();

  return files;
}

function createSupabaseAdmin(): SupabaseClient<Database> | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function runStatus(): Promise<void> {
  const supabase = createSupabaseAdmin();
  const dbCounts = new Map<string, number>();
  let dbConnected = false;

  if (supabase) {
    const { data, error } = await supabase
      .from("lessons")
      .select("module_id");

    if (error) {
      console.warn(
        `Warning: could not query public.lessons (${error.message}). Showing local status only.`
      );
    } else {
      dbConnected = true;
      for (const row of data ?? []) {
        dbCounts.set(row.module_id, (dbCounts.get(row.module_id) ?? 0) + 1);
      }
    }
  } else {
    console.warn(
      "Note: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set in .env.local — showing local file status only.\n"
    );
  }

  console.log(
    "Module | Level | Local JSON | Supabase | Croatian Title"
  );
  console.log(
    "-------|-------|------------|----------|----------------------------------------"
  );

  let localCount = 0;
  let dbTotalLessons = 0;

  for (const mod of CURRICULUM_MODULES) {
    const localPath = path.join(LESSONS_DIR, `${mod.id}.json`);
    let hasLocal = false;
    try {
      await access(localPath);
      hasLocal = true;
      localCount++;
    } catch {
      hasLocal = false;
    }

    const dbCount = dbCounts.get(mod.id) ?? 0;
    if (dbConnected) dbTotalLessons += dbCount;
    const dbCol = dbConnected ? `${dbCount}/4`.padEnd(8) : "N/A".padEnd(8);
    const localCol = (hasLocal ? "YES" : "no").padEnd(10);

    console.log(
      `${mod.id.padEnd(6)} | ${mod.cefr_level.padEnd(5)} | ${localCol} | ${dbCol} | ${mod.title}`
    );
  }

  console.log(
    `\nSummary: ${localCount}/${CURRICULUM_MODULES.length} local module JSON files present` +
      (dbConnected
        ? `, ${dbTotalLessons}/${CURRICULUM_MODULES.length * 4} lessons in Supabase public.lessons.`
        : ".")
  );
}

async function runImport(options: CliOptions): Promise<void> {
  const files = await discoverModuleFiles(options);
  if (files.length === 0) {
    console.log("No matching module JSON files found in data/lessons/.");
    return;
  }

  const moduleCatalogMap = new Map(
    CURRICULUM_MODULES.map((m) => [m.id, m])
  );

  const validLessons: Lesson[] = [];
  const moduleIdsToCheck = new Set<string>();
  const allErrors: Array<{ label: string; errors: string[] }> = [];

  for (const filePath of files) {
    const relPath = path.relative(process.cwd(), filePath);
    let parsedJson: unknown;
    try {
      const rawText = await readFile(filePath, "utf8");
      parsedJson = JSON.parse(rawText);
    } catch (err) {
      allErrors.push({
        label: relPath,
        errors: [
          `Failed to read/parse JSON: ${err instanceof Error ? err.message : String(err)}`,
        ],
      });
      continue;
    }

    const moduleFileResult = AuthoringModuleFileSchema.safeParse(parsedJson);
    if (!moduleFileResult.success) {
      const issues = moduleFileResult.error.issues.map(
        (iss) => `${iss.path.join(".") || "root"}: ${iss.message}`
      );
      allErrors.push({ label: relPath, errors: issues });
      continue;
    }

    const { moduleId, lessons: rawLessons } = moduleFileResult.data;
    const expectedModule = moduleCatalogMap.get(moduleId);
    if (!expectedModule) {
      allErrors.push({
        label: relPath,
        errors: [
          `Unknown moduleId "${moduleId}". Must be one of A1.01–C1.10.`,
        ],
      });
      continue;
    }

    const expectedFileName = `${moduleId}.json`;
    if (path.basename(filePath) !== expectedFileName) {
      allErrors.push({
        label: relPath,
        errors: [
          `Filename "${path.basename(filePath)}" does not match moduleId "${moduleId}" (expected "${expectedFileName}").`,
        ],
      });
      continue;
    }

    moduleIdsToCheck.add(moduleId);

    const sortedLessons = [...rawLessons].sort(
      (a, b) => a.meta.orderIndex - b.meta.orderIndex
    );

    for (let i = 0; i < sortedLessons.length; i++) {
      const expectedOrder = i + 1;
      const rawLesson = sortedLessons[i]!;
      const lessonLabel = `${moduleId}.L${expectedOrder} (${relPath})`;

      let mapped: Lesson;
      try {
        mapped = mapAuthoringLessonToDbLesson(rawLesson);
      } catch (err) {
        allErrors.push({
          label: lessonLabel,
          errors: [
            `Schema mapping failed: ${err instanceof Error ? err.message : String(err)}`,
          ],
        });
        continue;
      }

      const lessonErrors = validateMappedLesson(
        mapped,
        expectedModule,
        expectedOrder
      );
      if (lessonErrors.length > 0) {
        allErrors.push({ label: lessonLabel, errors: lessonErrors });
      } else {
        validLessons.push(mapped);
      }
    }
  }

  if (allErrors.length > 0) {
    console.error("\nValidation FAILED:\n");
    for (const entry of allErrors) {
      console.error(`- ${entry.label}`);
      for (const msg of entry.errors) {
        console.error(`    • ${msg}`);
      }
    }
    process.exit(1);
  }

  if (options.validateOnly) {
    console.log(
      `Validated ${validLessons.length} lessons across ${moduleIdsToCheck.size} modules (0 errors)`
    );
    return;
  }

  const supabase = createSupabaseAdmin();
  if (!supabase) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local (or pass --validate-only)."
    );
  }

  // Quality Gate 1: verify target modules exist in public.modules
  const targetModuleIds = Array.from(moduleIdsToCheck);
  const { data: existingModules, error: modCheckError } = await supabase
    .from("modules")
    .select("id")
    .in("id", targetModuleIds);

  if (modCheckError) {
    throw new Error(
      `Failed to verify modules in Supabase: ${modCheckError.message}`
    );
  }

  const foundModules = new Set((existingModules ?? []).map((m) => m.id));
  const missingModules = targetModuleIds.filter((id) => !foundModules.has(id));
  if (missingModules.length > 0) {
    throw new Error(
      `Missing modules in public.modules: ${missingModules.join(", ")}. Run \`npx tsx scripts/seed-modules.ts\` first.`
    );
  }

  // Upsert lessons cleanly preserving canonical IDs
  const rows = validLessons.map(toLessonInsertRow);
  const { error: upsertError } = await supabase
    .from("lessons")
    .upsert(rows, { onConflict: "id" });

  if (upsertError) {
    throw new Error(`Supabase upsert failed: ${upsertError.message}`);
  }

  console.log(
    `Imported ${validLessons.length} lessons across ${moduleIdsToCheck.size} modules (0 errors)`
  );
}

async function main(): Promise<void> {
  const options = parseCliOptions();
  if (options.mode === "status") {
    await runStatus();
  } else {
    await runImport(options);
  }
}

main().catch((err) => {
  console.error(
    "\nLesson importer error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
