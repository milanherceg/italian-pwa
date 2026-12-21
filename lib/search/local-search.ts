import { ALL_DAILY_PHRASES, type DailyPhraseItem } from "@/lib/curriculum/daily-phrases";
import {
  MODULE_GRAMMAR_GUIDES,
  type ModuleGrammarGuide,
} from "@/lib/grammar/module-guides";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import {
  ITALIAN_VERBS,
  VERB_PERSONS,
  VERB_TENSES,
  type ItalianVerbEntry,
} from "@/lib/verbs/italian-verbs";

/**
 * Normalizes Croatian & Italian text for accent-insensitive search:
 * - lowercases
 * - maps Croatian đ -> d
 * - strips diacritics (č/ć -> c, š -> s, ž -> z, à/è/é/ì/ò/ù -> a/e/i/o/u)
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SearchCatalogModule {
  id: string;
  cefr_level: string;
  title: string;
  grammar_focus: string;
  lexical_focus: string;
}

export interface SearchCatalogLesson {
  id: string;
  module_id: string;
  cefr_level: string;
  title: string;
  objective: string;
}

export interface SearchCatalogStory {
  id: string;
  cefr_level: string;
  title: string;
  topic_tag: string;
}

export interface SearchCatalogSrsCard {
  id: string;
  lemma: string;
  front_italian: string;
  back_english: string;
  context_sentence: string | null;
}

export interface SearchCatalog {
  modules: SearchCatalogModule[];
  lessons: SearchCatalogLesson[];
  stories: SearchCatalogStory[];
  srsCards: SearchCatalogSrsCard[];
  fetchedAt: number;
}

export interface VerbSearchHit {
  verb: ItalianVerbEntry;
  matchedForm?: string;
  score: number;
}

export interface GrammarSearchHit {
  guide: ModuleGrammarGuide;
  score: number;
}

export interface PhraseSearchHit {
  phrase: DailyPhraseItem;
  score: number;
}

export interface ModuleSearchHit {
  item: SearchCatalogModule;
  score: number;
}

export interface LessonSearchHit {
  item: SearchCatalogLesson;
  score: number;
}

export interface StorySearchHit {
  item: SearchCatalogStory;
  score: number;
}

export interface SrsSearchHit {
  item: SearchCatalogSrsCard;
  score: number;
}

export interface LocalSearchResults {
  verbs: VerbSearchHit[];
  grammar: GrammarSearchHit[];
  phrases: PhraseSearchHit[];
  modules: ModuleSearchHit[];
  lessons: LessonSearchHit[];
  stories: StorySearchHit[];
  srsCards: SrsSearchHit[];
  totalCount: number;
  hasExactHit: boolean;
}

let cachedCatalog: SearchCatalog | null = null;
let inflightCatalogPromise: Promise<SearchCatalog | null> | null = null;
const CATALOG_TTL_MS = 3 * 60 * 1000;

export function invalidateSearchCatalog(): void {
  cachedCatalog = null;
}

export async function getSearchCatalog(): Promise<SearchCatalog | null> {
  if (!isSupabaseConfigured()) return null;

  const now = Date.now();
  if (cachedCatalog && now - cachedCatalog.fetchedAt < CATALOG_TTL_MS) {
    return cachedCatalog;
  }

  if (inflightCatalogPromise) {
    return inflightCatalogPromise;
  }

  inflightCatalogPromise = (async () => {
    try {
      const supabase = createClient();
      const [modulesRes, lessonsRes, storiesRes, srsRes] = await Promise.all([
        supabase
          .from("modules")
          .select("id, cefr_level, title, grammar_focus, lexical_focus")
          .order("order_index", { ascending: true }),
        supabase
          .from("lessons")
          .select("id, module_id, cefr_level, title, objective")
          .order("order_index", { ascending: true }),
        supabase
          .from("stories")
          .select("id, cefr_level, title, topic_tag")
          .order("id", { ascending: true }),
        supabase
          .from("srs_cards")
          .select("id, lemma, front_italian, back_english, context_sentence")
          .order("created_at", { ascending: false })
          .limit(300),
      ]);

      const catalog: SearchCatalog = {
        modules: (modulesRes.data ?? []) as SearchCatalogModule[],
        lessons: (lessonsRes.data ?? []) as SearchCatalogLesson[],
        stories: (storiesRes.data ?? []) as SearchCatalogStory[],
        srsCards: (srsRes.data ?? []) as SearchCatalogSrsCard[],
        fetchedAt: Date.now(),
      };
      cachedCatalog = catalog;
      return catalog;
    } catch {
      return cachedCatalog;
    } finally {
      inflightCatalogPromise = null;
    }
  })();

  return inflightCatalogPromise;
}

function scoreFieldMatch(normQuery: string, rawField: string, weight = 1): number {
  const field = normalizeSearchText(rawField);
  if (!field) return 0;
  if (field === normQuery) return 100 * weight;
  if (field.startsWith(normQuery)) return 75 * weight;

  // Check comma/slash separated sub-meanings (e.g. "ići, otići")
  const parts = field.split(/[,;/]+/).map((p) => p.trim());
  for (const part of parts) {
    if (part === normQuery) return 95 * weight;
    if (part.startsWith(normQuery)) return 70 * weight;
  }

  // Word boundary match
  const idx = field.indexOf(normQuery);
  if (idx >= 0) {
    const atBoundary = idx === 0 || field[idx - 1] === " ";
    return (atBoundary ? 55 : 35) * weight;
  }

  return 0;
}

const GRAMMAR_GUIDE_LIST = Object.values(MODULE_GRAMMAR_GUIDES);

export function runLocalSearch(
  rawQuery: string,
  catalog: SearchCatalog | null
): LocalSearchResults {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) {
    return {
      verbs: [],
      grammar: [],
      phrases: [],
      modules: [],
      lessons: [],
      stories: [],
      srsCards: [],
      totalCount: 0,
      hasExactHit: false,
    };
  }

  let hasExactHit = false;

  // 1. Local Verb Bank (infinitive, croatian, AND conjugated forms)
  const verbs: VerbSearchHit[] = [];
  for (const verb of ITALIAN_VERBS) {
    let bestScore = Math.max(
      scoreFieldMatch(normQuery, verb.infinitive, 1.3),
      scoreFieldMatch(normQuery, verb.croatian, 1.2)
    );
    let matchedForm: string | undefined;

    if (bestScore >= 95) {
      hasExactHit = true;
    }

    if (normQuery.length >= 2) {
      for (const tenseMeta of VERB_TENSES) {
        const tuple = verb.conjugations[tenseMeta.key];
        if (!tuple) continue;
        for (let i = 0; i < tuple.length; i += 1) {
          const form = tuple[i]!;
          const formScore = scoreFieldMatch(normQuery, form, 1.0);
          if (formScore > 0 && formScore >= bestScore) {
            if (formScore > bestScore || !matchedForm) {
              matchedForm = `${form} (${tenseMeta.label} · ${VERB_PERSONS[i]})`;
            }
            bestScore = Math.max(bestScore, formScore);
            if (formScore >= 95) {
              hasExactHit = true;
            }
          }
        }
      }
    }

    if (bestScore > 0) {
      verbs.push({ verb, matchedForm, score: bestScore });
    }
  }
  verbs.sort((a, b) => b.score - a.score);

  // 2. Grammar Guides
  const grammar: GrammarSearchHit[] = [];
  for (const guide of GRAMMAR_GUIDE_LIST) {
    const tableTitles = guide.patternTables.map((pt) => pt.title).join(" ");
    const contrastAspects = guide.croatianContrast.map((c) => c.aspect).join(" ");
    const score = Math.max(
      scoreFieldMatch(normQuery, guide.moduleId, 1.2),
      scoreFieldMatch(normQuery, guide.title, 1.25),
      scoreFieldMatch(normQuery, guide.microRule.title, 1.1),
      scoreFieldMatch(normQuery, guide.quickHook, 0.9),
      scoreFieldMatch(normQuery, tableTitles, 0.95),
      scoreFieldMatch(normQuery, contrastAspects, 0.95)
    );
    if (score >= 95) {
      hasExactHit = true;
    }
    if (score > 0) {
      grammar.push({ guide, score });
    }
  }
  grammar.sort((a, b) => b.score - a.score);

  // 3. Daily Phrases
  const phrases: PhraseSearchHit[] = [];
  for (const phrase of ALL_DAILY_PHRASES) {
    const score = Math.max(
      scoreFieldMatch(normQuery, phrase.lemma, 1.2),
      scoreFieldMatch(normQuery, phrase.italian, 1.1),
      scoreFieldMatch(normQuery, phrase.croatian, 1.1),
      scoreFieldMatch(normQuery, phrase.usageTip, 0.7)
    );
    if (score >= 95) {
      hasExactHit = true;
    }
    if (score > 0) {
      phrases.push({ phrase, score });
    }
  }
  phrases.sort((a, b) => b.score - a.score);

  // 4. Supabase Modules, Lessons, Stories & SRS Cards
  const modules: ModuleSearchHit[] = [];
  const lessons: LessonSearchHit[] = [];
  const stories: StorySearchHit[] = [];
  const srsCards: SrsSearchHit[] = [];

  if (catalog) {
    for (const item of catalog.modules) {
      const score = Math.max(
        scoreFieldMatch(normQuery, item.id, 1.1),
        scoreFieldMatch(normQuery, item.title, 1.2),
        scoreFieldMatch(normQuery, item.grammar_focus, 1.0),
        scoreFieldMatch(normQuery, item.lexical_focus, 0.9)
      );
      if (score > 0) modules.push({ item, score });
    }
    modules.sort((a, b) => b.score - a.score);

    for (const item of catalog.lessons) {
      const score = Math.max(
        scoreFieldMatch(normQuery, item.title, 1.2),
        scoreFieldMatch(normQuery, item.objective, 0.9),
        scoreFieldMatch(normQuery, item.module_id, 0.9)
      );
      if (score > 0) lessons.push({ item, score });
    }
    lessons.sort((a, b) => b.score - a.score);

    for (const item of catalog.stories) {
      const score = Math.max(
        scoreFieldMatch(normQuery, item.title, 1.2),
        scoreFieldMatch(normQuery, item.topic_tag, 1.0)
      );
      if (score > 0) stories.push({ item, score });
    }
    stories.sort((a, b) => b.score - a.score);

    for (const item of catalog.srsCards) {
      const score = Math.max(
        scoreFieldMatch(normQuery, item.lemma, 1.3),
        scoreFieldMatch(normQuery, item.front_italian, 1.2),
        scoreFieldMatch(normQuery, item.back_english, 1.15)
      );
      if (score >= 95) {
        hasExactHit = true;
      }
      if (score > 0) srsCards.push({ item, score });
    }
    srsCards.sort((a, b) => b.score - a.score);
  }

  const topVerbs = verbs.slice(0, 4);
  const topGrammar = grammar.slice(0, 4);
  const topPhrases = phrases.slice(0, 4);
  const topModules = modules.slice(0, 3);
  const topLessons = lessons.slice(0, 4);
  const topStories = stories.slice(0, 3);
  const topSrsCards = srsCards.slice(0, 4);

  const totalCount =
    topVerbs.length +
    topGrammar.length +
    topPhrases.length +
    topModules.length +
    topLessons.length +
    topStories.length +
    topSrsCards.length;

  return {
    verbs: topVerbs,
    grammar: topGrammar,
    phrases: topPhrases,
    modules: topModules,
    lessons: topLessons,
    stories: topStories,
    srsCards: topSrsCards,
    totalCount,
    hasExactHit,
  };
}
