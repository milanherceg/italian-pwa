import * as z from "zod";
import type { Lesson } from "@/lib/schemas/lesson";
import type { Story } from "@/lib/schemas/story";

export const LocalizeRequestSchema = z
  .object({
    entityType: z.enum(["module", "lesson", "story"]),
    entityId: z.string().min(1).optional(),
    batch: z.boolean().optional(),
    lang: z.literal("hr"),
  })
  .refine(
    (data) => Boolean(data.entityId) || (data.entityType === "module" && data.batch === true),
    {
      message: "entityId is required unless entityType is 'module' with batch: true.",
    }
  );

export type LocalizeRequest = z.infer<typeof LocalizeRequestSchema>;

export const LocalizedModuleOverlaySchema = z.object({
  id: z.string(),
  title: z.string(),
  grammarFocus: z.string(),
  lexicalFocus: z.string(),
  lessons: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      objective: z.string(),
    })
  ),
});

export const LocalizedModulesBatchOutputSchema = z.object({
  modules: z.array(LocalizedModuleOverlaySchema),
});

export type LocalizedModuleOverlay = z.infer<typeof LocalizedModuleOverlaySchema>;

export const LocalizedLessonOverlaySchema = z.object({
  meta: z.object({
    title: z.string(),
    objective: z.string(),
  }),
  grammarNote: z.object({
    headline: z.string(),
    conciseRule: z.string(),
    patternFormula: z.string(),
    patternTableCues: z.array(z.string()),
    commonTraps: z.array(z.string()),
    exampleTranslations: z.array(z.string()),
  }),
  vocabulary: z.array(
    z.object({
      english: z.string(),
      partOfSpeech: z.string(),
      usageNote: z.string(),
      exampleEnglish: z.string(),
    })
  ),
  dialogue: z.object({
    setting: z.string(),
    lines: z.array(
      z.object({
        english: z.string(),
        note: z.string(),
        keyTokens: z.array(
          z.object({
            partOfSpeech: z.string(),
            contextualMeaning: z.string(),
            grammarNote: z.string(),
          })
        ),
      })
    ),
  }),
  clozeDrills: z.array(
    z.object({
      id: z.string(),
      englishTranslation: z.string(),
      explanationEnglish: z.string(),
    })
  ),
  verbDrills: z.array(
    z.object({
      id: z.string(),
      englishTranslation: z.string(),
      explanationEnglish: z.string(),
    })
  ),
  activeRecallDrills: z.array(
    z.object({
      id: z.string(),
      englishCue: z.string(),
      keyGrammarPoint: z.string(),
    })
  ),
  productionTask: z.object({
    prompt: z.string(),
    targetStructures: z.array(z.string()),
    modelResponseEnglish: z.string(),
  }),
});

export type LocalizedLessonOverlay = z.infer<typeof LocalizedLessonOverlaySchema>;

export const LocalizedStoryOverlaySchema = z.object({
  topicTag: z.string(),
  sentences: z.array(
    z.object({
      index: z.number().int(),
      english: z.string(),
      tokens: z.array(
        z.object({
          contextualMeaning: z.string(),
          grammarNote: z.string(),
        })
      ),
    })
  ),
  comprehensionQuestions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      options: z.array(z.string()),
      explanationEnglish: z.string(),
    })
  ),
});

export type LocalizedStoryOverlay = z.infer<typeof LocalizedStoryOverlaySchema>;

/**
 * Merges a translated Croatian lesson overlay onto the base Lesson while
 * strictly preserving EVERY Italian word, sentence, blank ('___'), answer,
 * distractor, lemma, surface form, register, and ID from the base row.
 */
export function mergeLessonLocalization(
  base: Lesson,
  overlay: LocalizedLessonOverlay
): Lesson {
  const clozeById = new Map(overlay.clozeDrills.map((d) => [d.id, d]));
  const verbById = new Map(overlay.verbDrills.map((d) => [d.id, d]));
  const recallById = new Map(overlay.activeRecallDrills.map((d) => [d.id, d]));

  return {
    meta: {
      ...base.meta,
      title: overlay.meta.title || base.meta.title,
      objective: overlay.meta.objective || base.meta.objective,
    },
    grammarNote: {
      ...base.grammarNote,
      headline: overlay.grammarNote.headline || base.grammarNote.headline,
      conciseRule: overlay.grammarNote.conciseRule || base.grammarNote.conciseRule,
      patternFormula:
        overlay.grammarNote.patternFormula || base.grammarNote.patternFormula,
      patternTable: base.grammarNote.patternTable.map((row, idx) => ({
        ...row,
        cue: overlay.grammarNote.patternTableCues[idx] || row.cue,
      })),
      commonTraps:
        overlay.grammarNote.commonTraps.length === base.grammarNote.commonTraps.length
          ? overlay.grammarNote.commonTraps
          : base.grammarNote.commonTraps,
      examples: base.grammarNote.examples.map((ex, idx) => ({
        ...ex,
        english: overlay.grammarNote.exampleTranslations[idx] || ex.english,
      })),
    },
    vocabulary: base.vocabulary.map((item, idx) => {
      const tr = overlay.vocabulary[idx];
      if (!tr) return item;
      return {
        ...item,
        english: tr.english || item.english,
        partOfSpeech: tr.partOfSpeech || item.partOfSpeech,
        usageNote: tr.usageNote || item.usageNote,
        exampleEnglish: tr.exampleEnglish || item.exampleEnglish,
      };
    }),
    dialogue: {
      ...base.dialogue,
      setting: overlay.dialogue.setting || base.dialogue.setting,
      lines: base.dialogue.lines.map((line, lineIdx) => {
        const trLine = overlay.dialogue.lines[lineIdx];
        if (!trLine) return line;
        return {
          ...line,
          english: trLine.english || line.english,
          note: trLine.note ?? line.note,
          keyTokens: line.keyTokens.map((tok, tokIdx) => {
            const trTok = trLine.keyTokens[tokIdx];
            if (!trTok) return tok;
            return {
              ...tok,
              partOfSpeech: trTok.partOfSpeech || tok.partOfSpeech,
              contextualMeaning: trTok.contextualMeaning || tok.contextualMeaning,
              grammarNote: trTok.grammarNote || tok.grammarNote,
            };
          }),
        };
      }),
    },
    clozeDrills: base.clozeDrills.map((drill, idx) => {
      const tr = clozeById.get(drill.id) ?? overlay.clozeDrills[idx];
      if (!tr) return drill;
      return {
        ...drill,
        englishTranslation: tr.englishTranslation || drill.englishTranslation,
        explanationEnglish: tr.explanationEnglish || drill.explanationEnglish,
      };
    }),
    verbDrills: base.verbDrills.map((drill, idx) => {
      const tr = verbById.get(drill.id) ?? overlay.verbDrills[idx];
      if (!tr) return drill;
      return {
        ...drill,
        englishTranslation: tr.englishTranslation || drill.englishTranslation,
        explanationEnglish: tr.explanationEnglish || drill.explanationEnglish,
      };
    }),
    activeRecallDrills: base.activeRecallDrills.map((drill, idx) => {
      const tr = recallById.get(drill.id) ?? overlay.activeRecallDrills[idx];
      if (!tr) return drill;
      return {
        ...drill,
        englishCue: tr.englishCue || drill.englishCue,
        keyGrammarPoint: tr.keyGrammarPoint || drill.keyGrammarPoint,
      };
    }),
    productionTask: {
      ...base.productionTask,
      prompt: overlay.productionTask.prompt || base.productionTask.prompt,
      targetStructures:
        overlay.productionTask.targetStructures.length ===
        base.productionTask.targetStructures.length
          ? overlay.productionTask.targetStructures
          : base.productionTask.targetStructures,
      modelResponseEnglish:
        overlay.productionTask.modelResponseEnglish ||
        base.productionTask.modelResponseEnglish,
    },
  };
}

/**
 * Merges a translated Croatian story overlay onto the base Story while
 * strictly preserving EVERY Italian title, sentence, token surface, lemma,
 * and comprehension question `correctIndex` from the base row.
 */
export function mergeStoryLocalization(
  base: Story,
  overlay: LocalizedStoryOverlay
): Story {
  const sentByIndex = new Map(overlay.sentences.map((s) => [s.index, s]));
  const qById = new Map(overlay.comprehensionQuestions.map((q) => [q.id, q]));

  return {
    ...base,
    topicTag: overlay.topicTag || base.topicTag,
    sentences: base.sentences.map((sent, idx) => {
      const trSent = sentByIndex.get(sent.index) ?? overlay.sentences[idx];
      if (!trSent) return sent;
      return {
        ...sent,
        english: trSent.english || sent.english,
        tokens: sent.tokens.map((tok, tokIdx) => {
          const trTok = trSent.tokens[tokIdx];
          if (!trTok) return tok;
          return {
            ...tok,
            contextualMeaning: trTok.contextualMeaning || tok.contextualMeaning,
            grammarNote: trTok.grammarNote || tok.grammarNote,
          };
        }),
      };
    }),
    comprehensionQuestions: base.comprehensionQuestions.map((q, idx) => {
      const trQ = qById.get(q.id) ?? overlay.comprehensionQuestions[idx];
      if (!trQ) return q;
      return {
        ...q,
        question: trQ.question || q.question,
        options:
          trQ.options.length === q.options.length ? trQ.options : q.options,
        explanationEnglish: trQ.explanationEnglish || q.explanationEnglish,
      };
    }),
  };
}
