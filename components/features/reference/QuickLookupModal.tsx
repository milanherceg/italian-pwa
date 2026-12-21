"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  GraduationCap,
  History,
  Languages,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { AudioButton } from "@/components/lesson/audio-button";

const GrammarGuideSheet = dynamic(
  () =>
    import("@/components/grammar/GrammarGuideSheet").then(
      (mod) => mod.GrammarGuideSheet
    ),
  { ssr: false }
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ModuleGrammarGuide } from "@/lib/grammar/module-guides";
import type { ReferenceEntry } from "@/lib/schemas/reference";
import {
  getSearchCatalog,
  invalidateSearchCatalog,
  normalizeSearchText,
  runLocalSearch,
  type SearchCatalog,
} from "@/lib/search/local-search";
import { saveReaderTokenToSrs, saveVocabularyCardToSrs } from "@/lib/study-db";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { cn } from "@/lib/utils";
import {
  VERB_PERSONS,
  VERB_TENSES,
  type ItalianVerbEntry,
  type VerbTenseKey,
} from "@/lib/verbs/italian-verbs";

const QUICK_SUGGESTIONS = [
  "andare",
  "žlica",
  "cucchiaio",
  "članovi",
  "passato",
  "ci vs ne",
] as const;

const AI_CACHE_KEY = "italiano:ai-lookup-cache:v2";
const RECENT_SEARCHES_KEY = "italiano:recent-searches:v1";
const MAX_CACHED_ENTRIES = 60;
const MAX_RECENT_SEARCHES = 6;
const CLIENT_FETCH_TIMEOUT_MS = 22_000;

interface CachedAiRecord {
  key: string;
  query: string;
  entry: ReferenceEntry;
  savedAt: number;
}

function readAiCache(): CachedAiRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(AI_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CachedAiRecord[]) : [];
  } catch {
    return [];
  }
}

function getCachedAiEntry(normKey: string): ReferenceEntry | null {
  const list = readAiCache();
  const found = list.find((item) => item.key === normKey);
  return found?.entry ?? null;
}

function writeCachedAiEntry(normKey: string, query: string, entry: ReferenceEntry): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readAiCache().filter((item) => item.key !== normKey);
    const next: CachedAiRecord[] = [
      { key: normKey, query, entry, savedAt: Date.now() },
      ...existing,
    ].slice(0, MAX_CACHED_ENTRIES);
    localStorage.setItem(AI_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function pushRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean || typeof window === "undefined") return readRecentSearches();
  try {
    const norm = normalizeSearchText(clean);
    const existing = readRecentSearches().filter(
      (item) => normalizeSearchText(item) !== norm
    );
    const next = [clean, ...existing].slice(0, MAX_RECENT_SEARCHES);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch {
    return readRecentSearches();
  }
}

function clearRecentSearchesStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore
  }
}

export function openQuickLookupModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("italiano:open-lookup"));
  }
}

function InlineVerbCard({
  verb,
  matchedForm,
  isSaved,
  isSaving,
  onSaveSrs,
}: {
  verb: ItalianVerbEntry;
  matchedForm?: string;
  isSaved: boolean;
  isSaving: boolean;
  onSaveSrs: () => void;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const [activeTense, setActiveTense] = React.useState<VerbTenseKey>("presente");
  const tuple = verb.conjugations[activeTense];

  return (
    <div className="rounded-2xl border border-border/80 bg-background/80 p-3.5 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span lang="it" className="font-serif text-lg font-semibold text-foreground">
              {verb.infinitive}
            </span>
            <Badge variant="accent" className="text-[10px]">
              {verb.cefrLevel} · {verb.auxiliary}
            </Badge>
            {matchedForm && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {matchedForm}
              </span>
            )}
          </div>
          <p className="mt-0.5 break-words text-sm text-muted-foreground">
            {verb.croatian}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <AudioButton text={verb.infinitive} showSlowButton={false} />
          <Button
            type="button"
            size="sm"
            variant={isSaved ? "secondary" : "outline"}
            disabled={isSaved || isSaving}
            onClick={onSaveSrs}
            className="min-h-10 px-2.5 text-xs"
          >
            {isSaved ? (
              <>
                <BookmarkCheck aria-hidden="true" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Spremljeno ✓</span>
              </>
            ) : (
              <>
                <BookmarkPlus aria-hidden="true" className="size-3.5" />
                <span>Spremi riječ</span>
              </>
            )}
          </Button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border/80 bg-secondary/50 px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <span>Konjugacija</span>
            {expanded ? (
              <ChevronUp aria-hidden="true" className="size-3.5" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-border/60 pt-3">
          <div className="flex flex-wrap gap-1">
            {VERB_TENSES.map((tense) => (
              <button
                key={tense.key}
                type="button"
                onClick={() => setActiveTense(tense.key)}
                className={cn(
                  "min-h-8 rounded-lg border px-2 text-[11px] font-medium transition-colors",
                  activeTense === tense.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {tense.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/70 bg-card p-3 text-xs sm:grid-cols-3">
            {VERB_PERSONS.map((person, idx) => (
              <div key={person} className="flex flex-col">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {person}
                </span>
                <span lang="it" className="font-semibold text-foreground break-words">
                  {tuple?.[idx] ?? "—"}
                </span>
              </div>
            ))}
          </div>

          {verb.tip && (
            <p className="text-xs leading-relaxed text-muted-foreground break-words">
              {verb.tip}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function QuickLookupModal({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
} = {}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  const [mounted, setMounted] = React.useState(false);
  const [open, setOpen] = React.useState(defaultOpen);
  const [query, setQuery] = React.useState("");
  const [catalog, setCatalog] = React.useState<SearchCatalog | null>(null);
  const [recentSearches, setRecentSearches] = React.useState<string[]>([]);

  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [aiResult, setAiResult] = React.useState<ReferenceEntry | null>(null);
  const [aiFromCache, setAiFromCache] = React.useState(false);
  const [activeTenseIdx, setActiveTenseIdx] = React.useState(0);

  const [savedKeys, setSavedKeys] = React.useState<Set<string>>(() => new Set());
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = React.useState<string | null>(null);

  const [activeGuide, setActiveGuide] = React.useState<ModuleGrammarGuide | null>(
    null
  );

  React.useEffect(() => {
    setMounted(true);
    setRecentSearches(readRecentSearches());
  }, []);

  // Close cleanly on browser back/forward navigation
  React.useEffect(() => {
    const onPopState = () => setOpen(false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Global Cmd+K / Ctrl+K and custom event trigger
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("italiano:open-lookup", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("italiano:open-lookup", onCustomOpen);
    };
  }, []);

  // Body scroll lock, focus input, and prefetch Supabase catalog when opened
  React.useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      stopItalianSpeech();
      setSpeakingKey(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setRecentSearches(readRecentSearches());

    queueMicrotask(() => inputRef.current?.focus());

    void getSearchCatalog().then((loaded) => {
      if (loaded) setCatalog(loaded);
    });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const localResults = React.useMemo(
    () => runLocalSearch(query, catalog),
    [query, catalog]
  );

  const runAiLookup = React.useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return;

      const normKey = normalizeSearchText(trimmed);
      setRecentSearches(pushRecentSearch(trimmed));
      setAiError(null);
      setSaveError(null);
      setActiveTenseIdx(0);

      // Check localStorage cache first (0 ms)
      const cached = getCachedAiEntry(normKey);
      if (cached) {
        setAiResult(cached);
        setAiFromCache(true);
        setAiLoading(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), CLIENT_FETCH_TIMEOUT_MS);

      setAiLoading(true);
      setAiResult(null);
      setAiFromCache(false);

      try {
        const res = await fetch("/api/reference", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed }),
          signal: controller.signal,
        });

        const data = (await res.json().catch(() => null)) as
          | (ReferenceEntry & { error?: string; cached?: boolean })
          | null;

        if (!res.ok) {
          throw new Error(
            data?.error ??
              `Pretraga AI rječnika nije uspjela (status ${res.status}).`
          );
        }

        if (!data || !data.entryType) {
          throw new Error("Neispravan odgovor AI rječnika.");
        }

        setAiResult(data);
        setAiFromCache(Boolean(data.cached));
        writeCachedAiEntry(normKey, trimmed, data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          setAiError(
            "AI rječnik nije odgovorio na vrijeme. Pokušaj ponovno."
          );
        } else {
          setAiError(
            err instanceof Error
              ? err.message
              : "Greška pri povezivanju s AI rječnikom."
          );
        }
      } finally {
        clearTimeout(timeoutId);
        setAiLoading(false);
      }
    },
    []
  );

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setAiError(null);
    setSaveError(null);
    // Clear previous AI result if user edits query away from it
    if (aiResult) {
      setAiResult(null);
      setAiFromCache(false);
    }
  };

  const handleSaveSrs = async (params: {
    key: string;
    lemma: string;
    frontItalian: string;
    backEnglish: string;
    contextSentence?: string;
    grammarTag?: string;
  }) => {
    if (savedKeys.has(params.key) || savingKey === params.key) return;
    setSavingKey(params.key);
    setSaveError(null);
    try {
      await saveVocabularyCardToSrs({
        lemma: params.lemma,
        frontItalian: params.frontItalian,
        backEnglish: params.backEnglish,
        contextSentence: params.contextSentence,
        grammarTag: params.grammarTag,
        exampleIt: params.contextSentence,
        sourceLabel: "Brza pretraga",
      });
      setSavedKeys((prev) => new Set(prev).add(params.key));
      invalidateSearchCatalog();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePhraseSrs = async (
    key: string,
    phrase: {
      lemma: string;
      italian: string;
      croatian: string;
      example: string;
      usageTip: string;
    }
  ) => {
    if (savedKeys.has(key) || savingKey === key) return;
    setSavingKey(key);
    setSaveError(null);
    try {
      await saveReaderTokenToSrs({
        lemma: phrase.lemma,
        surface: phrase.italian,
        contextualMeaning: phrase.croatian,
        contextSentence: phrase.example,
        grammarNote: phrase.usageTip,
        exampleIt: phrase.example,
        sourceLabel: "Brza pretraga",
      });
      setSavedKeys((prev) => new Set(prev).add(key));
      invalidateSearchCatalog();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti izraz."
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleSpeak = (key: string, text: string) => {
    if (speakingKey === key) {
      stopItalianSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    void speakItalian(text, {
      rate: 1.0,
      onEnd: () => setSpeakingKey((curr) => (curr === key ? null : curr)),
      onError: () => setSpeakingKey((curr) => (curr === key ? null : curr)),
    });
  };

  React.useEffect(() => {
    if (!open) {
      stopItalianSpeech();
      setSpeakingKey(null);
    }
    return () => {
      stopItalianSpeech();
    };
  }, [open]);

  const trimmedQuery = query.trim();
  const activeVerbTense = aiResult?.verb?.conjugations[activeTenseIdx] ?? null;

  return (
    <>
      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Brza pretraga i AI rječnik"
            className="fixed inset-0 z-[95]"
          >
            {/* Soft dimmed backdrop */}
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />

            {/* Mobile-native top sheet / Desktop centered modal */}
            <div
              className="fixed inset-x-0 top-0 z-10 flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-b-3xl border-b border-border bg-card text-card-foreground shadow-2xl md:inset-x-auto md:left-1/2 md:top-16 md:max-h-[82dvh] md:max-w-2xl md:-translate-x-1/2 md:rounded-2xl md:border"
              style={{
                paddingTop: "env(safe-area-inset-top, 0px)",
              }}
            >
              {/* Search Header (shrink-0) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!trimmedQuery) return;
                  setRecentSearches(pushRecentSearch(trimmedQuery));
                  if (!localResults.hasExactHit || localResults.totalCount === 0) {
                    void runAiLookup(trimmedQuery);
                  }
                }}
                className="flex shrink-0 items-center gap-2 border-b border-border/80 px-3 py-2.5 sm:px-4 sm:py-3"
              >
                <div className="relative flex min-w-0 flex-1 items-center rounded-xl border border-border/80 bg-background/80 px-3 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring/30">
                  <Search
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    placeholder="Traži riječ, glagol, pravilo ili lekciju…"
                    enterKeyHint="search"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="min-h-11 min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {query.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        handleQueryChange("");
                        inputRef.current?.focus();
                      }}
                      aria-label="Obriši unos"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Zatvori"
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="hidden sm:inline">Zatvori</span>
                  <X aria-hidden="true" className="size-5 sm:hidden" />
                </button>
              </form>

              {/* Scrollable Results Body */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
                {saveError && (
                  <div
                    role="alert"
                    className="mb-3 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    <span className="break-words">{saveError}</span>
                  </div>
                )}

                {/* Empty Input State: Recent Searches + Suggestions */}
                {!trimmedQuery && (
                  <div className="flex flex-col gap-5">
                    {recentSearches.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <History aria-hidden="true" className="size-3.5" />
                            Nedavne pretrage
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              clearRecentSearchesStorage();
                              setRecentSearches([]);
                            }}
                            className="text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            Očisti
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {recentSearches.map((term) => (
                            <button
                              key={term}
                              type="button"
                              onClick={() => {
                                setQuery(term);
                                setAiError(null);
                                setAiResult(null);
                              }}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                            >
                              <Clock aria-hidden="true" className="size-3 text-muted-foreground" />
                              <span className="break-words">{term}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Brzi prijedlozi
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_SUGGESTIONS.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => {
                              setQuery(item);
                              setAiError(null);
                              setAiResult(null);
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                          >
                            <Sparkles aria-hidden="true" className="size-3 text-primary" />
                            <span>{item}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Active Query View */}
                {trimmedQuery && (
                  <div className="flex flex-col gap-4">
                    {/* Layer 2 Trigger: AI Dictionary Button */}
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={() => void runAiLookup(trimmedQuery)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/8 px-3.5 py-2.5 text-left transition-colors hover:border-primary/45 hover:bg-primary/12 disabled:opacity-60"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                          {aiLoading ? (
                            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                          ) : (
                            <Languages aria-hidden="true" className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {aiLoading
                              ? `Tražim „${trimmedQuery}” u AI rječniku…`
                              : `Pitaj AI rječnik za „${trimmedQuery}”`}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            Hrvatski ↔ Talijanski · primjeri, rod i spremanje riječi
                          </span>
                        </span>
                      </span>
                      <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    </button>

                    {/* AI Error State */}
                    {aiError && (
                      <div
                        role="alert"
                        className="flex flex-col gap-2 rounded-2xl border border-destructive/40 bg-destructive/8 p-3.5 text-xs text-destructive"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                          <span className="break-words leading-relaxed">{aiError}</span>
                        </div>
                        <div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void runAiLookup(trimmedQuery)}
                            className="h-8 text-xs"
                          >
                            Pokušaj ponovno
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* AI Result: General Dictionary (HR <-> IT) */}
                    {!aiLoading && aiResult?.entryType === "dictionary" && aiResult.dictionary && (
                      <div className="flex flex-col gap-3.5 rounded-2xl border border-primary/25 bg-background/90 p-4 shadow-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2
                                lang="it"
                                className="font-serif text-2xl font-semibold text-foreground break-words"
                              >
                                {aiResult.dictionary.italian}
                              </h2>
                              <Badge variant="accent" className="text-[11px]">
                                {aiResult.dictionary.partOfSpeechTag}
                              </Badge>
                              {aiFromCache && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Predmemorija
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-base font-medium text-foreground break-words">
                              {aiResult.dictionary.croatianMeaning}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <AudioButton
                              text={aiResult.dictionary.italian}
                              showSlowButton={false}
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                savedKeys.has(`ai-dict:${aiResult.dictionary.lemma}`)
                                  ? "secondary"
                                  : "default"
                              }
                              disabled={
                                savedKeys.has(`ai-dict:${aiResult.dictionary.lemma}`) ||
                                savingKey === `ai-dict:${aiResult.dictionary.lemma}`
                              }
                              onClick={() =>
                                void handleSaveSrs({
                                  key: `ai-dict:${aiResult.dictionary!.lemma}`,
                                  lemma: aiResult.dictionary!.lemma.toLowerCase(),
                                  frontItalian: aiResult.dictionary!.italian,
                                  backEnglish: aiResult.dictionary!.croatianMeaning,
                                  contextSentence:
                                    aiResult.dictionary!.examples[0]?.italian,
                                  grammarTag: aiResult.dictionary!.partOfSpeechTag,
                                })
                              }
                            >
                              {savedKeys.has(`ai-dict:${aiResult.dictionary.lemma}`) ? (
                                <>
                                  <BookmarkCheck aria-hidden="true" className="size-4" />
                                  <span>Spremljeno ✓</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus aria-hidden="true" className="size-4" />
                                  <span>Spremi riječ</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>

                        <div className="rounded-xl border border-border/70 bg-secondary/40 p-3 text-xs leading-relaxed text-foreground break-words">
                          <strong className="font-semibold text-primary">
                            Gramatički savjet:{" "}
                          </strong>
                          {aiResult.dictionary.grammarTip}
                          {aiResult.dictionary.conjugationHint && (
                            <span className="mt-1 block text-muted-foreground">
                              {aiResult.dictionary.conjugationHint}
                            </span>
                          )}
                        </div>

                        {aiResult.dictionary.examples.length > 0 && (
                          <div className="flex flex-col gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Primjeri
                            </span>
                            {aiResult.dictionary.examples.map((ex, i) => (
                              <div
                                key={i}
                                className="flex items-start justify-between gap-3 rounded-xl border border-border/75 bg-card p-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p lang="it" className="text-sm font-medium text-foreground break-words">
                                    {ex.italian}
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                    {ex.croatian}
                                  </p>
                                </div>
                                <AudioButton text={ex.italian} showSlowButton={false} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* AI Result: Verb */}
                    {!aiLoading && aiResult?.entryType === "verb" && aiResult.verb && (
                      <div className="flex flex-col gap-4 rounded-2xl border border-primary/25 bg-background/90 p-4 shadow-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2
                                lang="it"
                                className="font-serif text-2xl font-semibold text-foreground"
                              >
                                {aiResult.verb.infinitive}
                              </h2>
                              <Badge variant="accent">
                                pomoćni: {aiResult.verb.auxiliary}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-sm text-muted-foreground break-words">
                              {aiResult.verb.englishMeaning}
                            </p>
                            {aiResult.verb.irregularNote && (
                              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300 break-words">
                                {aiResult.verb.irregularNote}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <AudioButton
                              text={aiResult.verb.infinitive}
                              showSlowButton={false}
                            />
                            <Button
                              size="sm"
                              variant={
                                savedKeys.has(`ai-verb:${aiResult.verb.infinitive}`)
                                  ? "secondary"
                                  : "default"
                              }
                              disabled={
                                savedKeys.has(`ai-verb:${aiResult.verb.infinitive}`) ||
                                savingKey === `ai-verb:${aiResult.verb.infinitive}`
                              }
                              onClick={() =>
                                void handleSaveSrs({
                                  key: `ai-verb:${aiResult.verb!.infinitive}`,
                                  lemma: aiResult.verb!.infinitive.toLowerCase(),
                                  frontItalian: aiResult.verb!.infinitive,
                                  backEnglish: aiResult.verb!.englishMeaning,
                                  contextSentence:
                                    aiResult.verb!.examples[0]?.italian,
                                  grammarTag: `aux_${aiResult.verb!.auxiliary.replace(/[^a-z]/g, "_")}`,
                                })
                              }
                            >
                              {savedKeys.has(`ai-verb:${aiResult.verb.infinitive}`) ? (
                                <>
                                  <BookmarkCheck aria-hidden="true" className="size-4" />
                                  <span>Spremljeno ✓</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus aria-hidden="true" className="size-4" />
                                  <span>Spremi riječ</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>

                        {aiResult.verb.conjugations.length > 0 && (
                          <div className="flex flex-col gap-3">
                            <div
                              role="tablist"
                              aria-label="Glagolska vremena"
                              className="flex flex-wrap gap-1.5"
                            >
                              {aiResult.verb.conjugations.map((conj, idx) => (
                                <button
                                  key={conj.tense}
                                  type="button"
                                  role="tab"
                                  aria-selected={activeTenseIdx === idx}
                                  onClick={() => setActiveTenseIdx(idx)}
                                  className={cn(
                                    "min-h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                                    activeTenseIdx === idx
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {conj.tense}
                                </button>
                              ))}
                            </div>

                            {activeVerbTense && (
                              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/80 bg-card p-3.5 text-sm sm:grid-cols-3">
                                {(
                                  [
                                    ["io", activeVerbTense.io],
                                    ["tu", activeVerbTense.tu],
                                    ["lui / lei", activeVerbTense.luiLei],
                                    ["noi", activeVerbTense.noi],
                                    ["voi", activeVerbTense.voi],
                                    ["loro", activeVerbTense.loro],
                                  ] as const
                                ).map(([pronoun, form]) => (
                                  <div key={pronoun} className="flex flex-col">
                                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                      {pronoun}
                                    </span>
                                    <span lang="it" className="font-semibold text-foreground break-words">
                                      {form}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-col gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Primjeri
                          </span>
                          {aiResult.verb.examples.map((ex, i) => (
                            <div
                              key={i}
                              className="flex items-start justify-between gap-3 rounded-xl border border-border/75 bg-card p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p lang="it" className="text-sm font-medium text-foreground break-words">
                                  {ex.italian}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                  {ex.english}
                                </p>
                              </div>
                              <AudioButton text={ex.italian} showSlowButton={false} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* AI Result: Grammar */}
                    {!aiLoading && aiResult?.entryType === "grammar" && aiResult.grammar && (
                      <div className="flex flex-col gap-4 rounded-2xl border border-primary/25 bg-background/90 p-4 shadow-xs">
                        <div className="flex items-center gap-2">
                          <BookOpen aria-hidden="true" className="size-4 text-primary" />
                          <h2 className="font-serif text-xl font-semibold text-foreground break-words">
                            {aiResult.grammar.title}
                          </h2>
                        </div>

                        <p className="text-sm leading-relaxed text-foreground break-words">
                          {aiResult.grammar.explanation}
                        </p>

                        {aiResult.grammar.comparisonTable.length > 0 && (
                          <div className="divide-y divide-border/70 rounded-xl border border-border/80 bg-card">
                            {aiResult.grammar.comparisonTable.map((row, i) => (
                              <div
                                key={i}
                                className="grid grid-cols-1 gap-1 p-3 text-xs sm:grid-cols-[8rem_1fr_1fr] sm:items-center sm:gap-3"
                              >
                                <span className="font-semibold text-primary break-words">
                                  {row.label}
                                </span>
                                <span lang="it" className="font-medium text-foreground break-words">
                                  {row.italian}
                                </span>
                                <span className="text-muted-foreground break-words">{row.note}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-foreground break-words">
                          <strong className="font-semibold">Česta zamka: </strong>
                          {aiResult.grammar.commonTrap}
                        </div>

                        <div className="flex flex-col gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Primjeri
                          </span>
                          {aiResult.grammar.examples.map((ex, i) => (
                            <div
                              key={i}
                              className="flex items-start justify-between gap-3 rounded-xl border border-border/75 bg-card p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p lang="it" className="text-sm font-medium text-foreground break-words">
                                  {ex.italian}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                  {ex.english}
                                </p>
                              </div>
                              <AudioButton text={ex.italian} showSlowButton={false} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Layer 1: Instant Local Search Results */}
                    {localResults.verbs.length > 0 && (
                      <section aria-label="Glagoli" className="flex flex-col gap-2">
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Glagoli ({localResults.verbs.length})
                        </h3>
                        <div className="flex flex-col gap-2">
                          {localResults.verbs.map((hit) => {
                            const srsKey = `local-verb:${hit.verb.infinitive}`;
                            return (
                              <InlineVerbCard
                                key={hit.verb.infinitive}
                                verb={hit.verb}
                                matchedForm={hit.matchedForm}
                                isSaved={savedKeys.has(srsKey)}
                                isSaving={savingKey === srsKey}
                                onSaveSrs={() =>
                                  void handleSaveSrs({
                                    key: srsKey,
                                    lemma: hit.verb.infinitive.toLowerCase(),
                                    frontItalian: hit.verb.infinitive,
                                    backEnglish: hit.verb.croatian,
                                    grammarTag: `aux_${hit.verb.auxiliary}`,
                                  })
                                }
                              />
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {localResults.grammar.length > 0 && (
                      <section aria-label="Gramatički vodiči" className="flex flex-col gap-2">
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Gramatički vodiči ({localResults.grammar.length})
                        </h3>
                        <div className="flex flex-col gap-2">
                          {localResults.grammar.map(({ guide }) => (
                            <div
                              key={guide.moduleId}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/80 p-3.5"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <Badge variant="accent" className="text-[10px]">
                                    {guide.moduleId}
                                  </Badge>
                                  <span className="truncate font-semibold text-sm text-foreground">
                                    {guide.title}
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground break-words">
                                  {guide.quickHook}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setOpen(false);
                                  setActiveGuide(guide);
                                }}
                                className="min-h-10 shrink-0 gap-1.5 text-xs"
                              >
                                <BookOpen aria-hidden="true" className="size-3.5 text-primary" />
                                <span>Otvori vodič</span>
                              </Button>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {localResults.phrases.length > 0 && (
                      <section aria-label="Svakodnevni izrazi" className="flex flex-col gap-2">
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Svakodnevni izrazi ({localResults.phrases.length})
                        </h3>
                        <div className="flex flex-col gap-2">
                          {localResults.phrases.map(({ phrase }) => {
                            const srsKey = `phrase:${phrase.id}`;
                            const isSaved = savedKeys.has(srsKey);
                            const isPlaying = speakingKey === srsKey;
                            return (
                              <div
                                key={phrase.id}
                                className="flex flex-wrap items-start justify-between gap-2.5 rounded-2xl border border-border/80 bg-background/80 p-3.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="secondary" className="text-[10px]">
                                      {phrase.cefrLevel}
                                    </Badge>
                                    <p lang="it" className="text-sm font-semibold text-foreground break-words">
                                      {phrase.italian}
                                    </p>
                                  </div>
                                  <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                    {phrase.croatian}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleSpeak(srsKey, phrase.italian)}
                                    aria-label={`Poslušaj: ${phrase.italian}`}
                                    className={cn(
                                      "inline-flex size-10 items-center justify-center rounded-xl border transition-colors",
                                      isPlaying
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border bg-card text-foreground hover:bg-accent"
                                    )}
                                  >
                                    <Volume2 aria-hidden="true" className="size-4" />
                                  </button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={isSaved ? "secondary" : "outline"}
                                    disabled={isSaved || savingKey === srsKey}
                                    onClick={() => void handleSavePhraseSrs(srsKey, phrase)}
                                    className="min-h-10 px-2.5 text-xs"
                                  >
                                    {isSaved ? "Spremljeno ✓" : "Spremi riječ"}
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {(localResults.lessons.length > 0 ||
                      localResults.modules.length > 0 ||
                      localResults.stories.length > 0 ||
                      localResults.srsCards.length > 0) && (
                      <section aria-label="Lekcije, priče i Moje riječi" className="flex flex-col gap-2">
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Lekcije, priče i moje kartice
                        </h3>
                        <div className="flex flex-col gap-1.5">
                          {localResults.lessons.map(({ item }) => (
                            <Link
                              key={item.id}
                              href={`/lesson/${item.id}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/80 px-3.5 py-2.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <GraduationCap aria-hidden="true" className="size-4 shrink-0 text-primary" />
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-foreground">
                                    {item.title}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    Lekcija · {item.module_id}
                                  </span>
                                </span>
                              </span>
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                {item.cefr_level}
                              </Badge>
                            </Link>
                          ))}

                          {localResults.modules.map(({ item }) => (
                            <Link
                              key={item.id}
                              href={`/path?level=${item.cefr_level}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/80 px-3.5 py-2.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <Compass aria-hidden="true" className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-foreground">
                                    {item.title}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    Modul {item.id} · {item.grammar_focus}
                                  </span>
                                </span>
                              </span>
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                {item.cefr_level}
                              </Badge>
                            </Link>
                          ))}

                          {localResults.stories.map(({ item }) => (
                            <Link
                              key={item.id}
                              href={`/reader/${item.id}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/80 px-3.5 py-2.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <BookOpen aria-hidden="true" className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-foreground">
                                    {item.title}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    Priča · {item.topic_tag}
                                  </span>
                                </span>
                              </span>
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                {item.cefr_level}
                              </Badge>
                            </Link>
                          ))}

                          {localResults.srsCards.map(({ item }) => (
                            <Link
                              key={item.id}
                              href="/review"
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/80 px-3.5 py-2.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <Layers aria-hidden="true" className="size-4 shrink-0 text-primary" />
                                <span className="min-w-0">
                                  <span lang="it" className="block truncate text-sm font-medium text-foreground">
                                    {item.front_italian}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    Moje riječi · {item.back_english}
                                  </span>
                                </span>
                              </span>
                              <Badge variant="outline" className="shrink-0 text-[10px]">
                                Ponavljanje
                              </Badge>
                            </Link>
                          ))}
                        </div>
                      </section>
                    )}

                    {localResults.totalCount === 0 && !aiResult && !aiLoading && !aiError && (
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        Nema lokalnog podudaranja za „{trimmedQuery}”. Dodirni gumb iznad ili pritisni Enter za AI rječnik.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {activeGuide && (
        <GrammarGuideSheet
          open={Boolean(activeGuide)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setActiveGuide(null);
          }}
          guide={activeGuide}
        />
      )}
    </>
  );
}
