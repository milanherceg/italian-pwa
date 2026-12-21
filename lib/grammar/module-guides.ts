import type { Lesson } from "@/lib/schemas/lesson";
import { A1_MODULE_GUIDES } from "./guides-a1";
import { A2_B2_MODULE_GUIDES } from "./guides-a2-b2";
import { C1_MODULE_GUIDES } from "./guides-c1";
import type {
  CommonTrap,
  ContextExample,
  ModuleGrammarGuide,
  PatternTableRow,
} from "./types";

export type {
  CommonTrap,
  ContextExample,
  CroatianContrastItem,
  MicroRule,
  MicroRuleExample,
  ModuleGrammarGuide,
  PatternTable,
  PatternTableRow,
} from "./types";

export const MODULE_GRAMMAR_GUIDES: Record<string, ModuleGrammarGuide> = {
  ...A1_MODULE_GUIDES,
  ...A2_B2_MODULE_GUIDES,
  ...C1_MODULE_GUIDES,
};

function splitStemAndEnding(form: string): { stem: string; ending: string } {
  const trimmed = form.trim();
  if (!trimmed || trimmed.length <= 2) {
    return { stem: "", ending: trimmed };
  }
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace > 0) {
    return {
      stem: trimmed.slice(0, lastSpace + 1),
      ending: trimmed.slice(lastSpace + 1),
    };
  }
  const splitIdx = Math.max(1, trimmed.length - 2);
  return {
    stem: trimmed.slice(0, splitIdx),
    ending: trimmed.slice(splitIdx),
  };
}

/**
 * Smart merger that combines our curated Croatian-Italian grammar guide
 * with any `grammarNote` stored in Supabase lessons so existing A1 lessons
 * immediately have rich 3-layer grammar without requiring a DB re-seed.
 */
export function getModuleGrammarGuide(
  moduleId: string,
  lessonGrammarNote?: Lesson["grammarNote"] | null
): ModuleGrammarGuide {
  const normalizedId = moduleId.trim().toUpperCase();
  const base = MODULE_GRAMMAR_GUIDES[normalizedId];

  if (!base && !lessonGrammarNote) {
    return {
      moduleId: normalizedId || "A1.01",
      title: "Gramatički vodič",
      quickHook:
        "U ovom modulu fokusiramo se na prirodne talijanske obrasce u stvarnim situacijama.",
      microRule: {
        title: "Ključni obrazac lekcije",
        formula: "Slušaj, poveži i ponovi naglas",
        examples: [],
      },
      croatianContrast: [],
      patternTables: [],
      contextExamples: [],
      commonTraps: [],
    };
  }

  if (!base && lessonGrammarNote) {
    const tableRows: PatternTableRow[] = (lessonGrammarNote.patternTable ?? []).map(
      (row) => {
        const { stem, ending } = splitStemAndEnding(row.form);
        return {
          label: row.cue,
          stem,
          ending,
          example: row.example,
          translation: "",
        };
      }
    );

    const contextExamples: ContextExample[] = (
      lessonGrammarNote.examples ?? []
    ).map((ex) => ({
      italian: ex.italian,
      highlight: ex.highlight,
      croatian: ex.english,
    }));

    const commonTraps: CommonTrap[] = (lessonGrammarNote.commonTraps ?? []).map(
      (trap) => ({
        wrong: "Česta greška",
        right: "Pravilo",
        explanation: trap,
      })
    );

    return {
      moduleId: normalizedId,
      title: lessonGrammarNote.headline,
      quickHook: lessonGrammarNote.conciseRule,
      microRule: {
        title: lessonGrammarNote.headline,
        formula: lessonGrammarNote.patternFormula,
        examples: contextExamples.slice(0, 2).map((ex) => ({
          italian: ex.italian,
          croatian: ex.croatian,
          highlight: ex.highlight,
        })),
      },
      croatianContrast: [],
      patternTables:
        tableRows.length > 0
          ? [{ title: lessonGrammarNote.headline, rows: tableRows }]
          : [],
      contextExamples,
      commonTraps,
    };
  }

  if (!lessonGrammarNote) {
    return base;
  }

  // Merge unique context examples from the lesson's grammarNote
  const existingItalian = new Set(
    base.contextExamples.map((e) => e.italian.trim().toLowerCase())
  );
  const extraExamples: ContextExample[] = (lessonGrammarNote.examples ?? [])
    .filter((ex) => !existingItalian.has(ex.italian.trim().toLowerCase()))
    .slice(0, 2)
    .map((ex) => ({
      italian: ex.italian,
      highlight: ex.highlight,
      croatian: ex.english,
    }));

  // If the Supabase lesson has an enriched quickHook/croatianComparison (A2-B2 future seeds), blend them
  const rawNote = lessonGrammarNote as Record<string, unknown>;
  const customHook =
    typeof rawNote.quickHook === "string" && rawNote.quickHook.trim().length > 0
      ? rawNote.quickHook.trim()
      : base.quickHook;

  return {
    ...base,
    quickHook: customHook,
    contextExamples: [...base.contextExamples, ...extraExamples].slice(0, 6),
  };
}
