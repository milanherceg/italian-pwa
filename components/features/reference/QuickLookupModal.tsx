"use client";

import * as React from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { ReferenceEntry } from "@/lib/schemas/reference";
import { saveVocabularyCardToSrs } from "@/lib/study-db";
import { cn } from "@/lib/utils";

const QUICK_SUGGESTIONS = [
  "andare",
  "essere",
  "fare",
  "ci vs ne",
  "passato vs imperfetto",
] as const;

export function openQuickLookupModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("italiano:open-lookup"));
  }
}

export function QuickLookupModal() {
  const { t, lang } = useTranslation();
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ReferenceEntry | null>(null);
  const [activeTenseIdx, setActiveTenseIdx] = React.useState(0);
  const [savedVerb, setSavedVerb] = React.useState(false);
  const [savingVerb, setSavingVerb] = React.useState(false);

  React.useEffect(() => {
    setResult(null);
    setError(null);
    setSavedVerb(false);
  }, [lang]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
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

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      queueMicrotask(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setOpen(false);
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const runLookup = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setSavedVerb(false);
    setActiveTenseIdx(0);

    try {
      const res = await fetch("/api/reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, nativeLanguage: lang }),
      });
      const data = (await res.json()) as ReferenceEntry & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? t.lookup.lookupFailed);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.lookup.lookupFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVerb = async () => {
    if (!result?.verb || savedVerb || savingVerb) return;
    setSavingVerb(true);
    try {
      const firstExample = result.verb.examples[0]?.italian;
      await saveVocabularyCardToSrs({
        lemma: result.verb.infinitive.toLowerCase(),
        frontItalian: result.verb.infinitive,
        backEnglish: result.verb.englishMeaning,
        contextSentence: firstExample,
        grammarTag: `aux_${result.verb.auxiliary.replace(/[^a-z]/g, "_")}`,
        nativeLanguage: lang,
      });
      setSavedVerb(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.lookup.saveVerbFailed
      );
    } finally {
      setSavingVerb(false);
    }
  };

  const activeVerbTense = result?.verb?.conjugations[activeTenseIdx] ?? null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={t.lookup.dialogAria}
      {...({ closedby: "any" } as Record<string, string>)}
      className="m-auto max-h-[86dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl focus:outline-none"
    >
      <div className="flex max-h-[86dvh] flex-col">
        {/* Search Input Header */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(query);
          }}
          className="flex items-center gap-2 border-b border-border/80 px-4 py-3"
        >
          <Search
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.lookup.placeholder}
            className="min-h-10 flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none lg:text-sm"
          />
          <Button type="submit" size="sm" disabled={loading || !query.trim()}>
            {loading ? <Loader2 className="animate-spin" /> : t.lookup.lookupButton}
          </Button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t.lookup.closeAria}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </form>

        {/* Scrollable Results Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          {!result && !loading && !error && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">
                {t.lookup.suggestionsIntro}
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      void runLookup(item);
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                  >
                    <Sparkles aria-hidden="true" className="size-3 text-primary" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
              <span>{t.lookup.consulting}</span>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
              {error}
            </p>
          )}

          {!loading && result?.entryType === "verb" && result.verb && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      lang="it"
                      className="font-serif text-2xl font-semibold text-foreground"
                    >
                      {result.verb.infinitive}
                    </h2>
                    <Badge variant="accent">
                      {t.lookup.auxLabel}: {result.verb.auxiliary}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {result.verb.englishMeaning}
                  </p>
                  {result.verb.irregularNote && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                      {result.verb.irregularNote}
                    </p>
                  )}
                </div>

                <Button
                  size="sm"
                  variant={savedVerb ? "secondary" : "default"}
                  disabled={savedVerb || savingVerb}
                  onClick={() => void handleSaveVerb()}
                >
                  {savedVerb ? (
                    <>
                      <BookmarkCheck aria-hidden="true" />
                      <span>{t.lookup.savedVerb}</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus aria-hidden="true" />
                      <span>{t.lookup.saveVerb}</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Tense Tabs */}
              {result.verb.conjugations.length > 0 && (
                <div className="flex flex-col gap-3">
                  <div
                    role="tablist"
                    aria-label="Verb tenses"
                    className="flex flex-wrap gap-1.5"
                  >
                    {result.verb.conjugations.map((conj, idx) => (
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
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/80 bg-background p-3.5 text-sm sm:grid-cols-3">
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
                          <span lang="it" className="font-semibold text-foreground">
                            {form}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Examples */}
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.lookup.examplesLabel}
                </span>
                {result.verb.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border/75 bg-background p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p lang="it" className="text-sm font-medium text-foreground">
                        {ex.italian}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {ex.english}
                      </p>
                    </div>
                    <AudioButton text={ex.italian} showSlowButton={false} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && result?.entryType === "grammar" && result.grammar && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <BookOpen aria-hidden="true" className="size-4 text-primary" />
                <h2 className="font-serif text-xl font-semibold text-foreground">
                  {result.grammar.title}
                </h2>
              </div>

              <p className="text-sm leading-relaxed text-foreground">
                {result.grammar.explanation}
              </p>

              {result.grammar.comparisonTable.length > 0 && (
                <div className="divide-y divide-border/70 rounded-xl border border-border/80 bg-background">
                  {result.grammar.comparisonTable.map((row, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-1 gap-1 p-3 text-xs sm:grid-cols-[8rem_1fr_1fr] sm:items-center sm:gap-3"
                    >
                      <span className="font-semibold text-primary">
                        {row.label}
                      </span>
                      <span lang="it" className="font-medium text-foreground">
                        {row.italian}
                      </span>
                      <span className="text-muted-foreground">{row.note}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-foreground">
                <strong className="font-semibold">
                  {t.lookup.commonTrapLabel}:{" "}
                </strong>
                {result.grammar.commonTrap}
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.lookup.examplesLabel}
                </span>
                {result.grammar.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border/75 bg-background p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p lang="it" className="text-sm font-medium text-foreground">
                        {ex.italian}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {ex.english}
                      </p>
                    </div>
                    <AudioButton text={ex.italian} showSlowButton={false} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
