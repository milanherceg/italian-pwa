"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  BookmarkCheck,
  BookmarkPlus,
  Loader2,
  RefreshCw,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { speakItalian } from "@/lib/audio/italian-tts";
import { readSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  inspectWordMorphology,
  resolveWordLocal,
  type WordInspectionResult,
  type WordVocabHint,
} from "@/lib/italian/word-morph-lookup";
import { saveReaderTokenToSrs } from "@/lib/study-db";
import { cn } from "@/lib/utils";

export interface InspectWordRequest {
  word: string;
  sentence: string;
  sentenceHr?: string;
  sourceLabel?: string;
  vocabHint?: WordVocabHint;
}

interface WordInspectorContextValue {
  inspectWord: (request: InspectWordRequest) => void;
  closeInspector: () => void;
}

const WordInspectorContext = React.createContext<WordInspectorContextValue>({
  inspectWord: () => {},
  closeInspector: () => {},
});

export function useWordInspector(): WordInspectorContextValue {
  return React.useContext(WordInspectorContext);
}

function renderHighlightedSentence(sentence: string, clickedWord: string) {
  const cleanTarget = clickedWord.trim();
  if (!cleanTarget) return sentence;
  const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "i");
  const parts = sentence.split(regex);
  if (parts.length <= 1) return sentence;

  let highlightedOnce = false;
  return parts.map((part, idx) => {
    if (!highlightedOnce && part.toLowerCase() === cleanTarget.toLowerCase()) {
      highlightedOnce = true;
      return (
        <mark
          key={idx}
          className="rounded bg-emerald-500/20 px-1 py-0.5 font-semibold text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function WordInspectorProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = React.useState(false);
  const [request, setRequest] = React.useState<InspectWordRequest | null>(null);
  const [result, setResult] = React.useState<WordInspectionResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorHr, setErrorHr] = React.useState<string | null>(null);
  const [isOffline, setIsOffline] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [noAudioMode, setNoAudioMode] = React.useState(false);

  const abortRef = React.useRef<AbortController | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const closeInspector = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRequest(null);
    setResult(null);
    setLoading(false);
    setErrorHr(null);
    setIsOffline(false);
    setSaving(false);
    setSaved(false);
  }, []);

  const runLookup = React.useCallback((req: InspectWordRequest) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setNoAudioMode(readSessionNoAudioMode());
    setRequest(req);
    setErrorHr(null);
    setIsOffline(false);
    setSaving(false);
    setSaved(false);

    // Synchronous Tier 1A check so local hits render with zero shimmer
    const instantLocal = resolveWordLocal({
      word: req.word,
      sentence: req.sentence,
      vocabHint: req.vocabHint,
    });
    if (instantLocal) {
      setResult(instantLocal);
      setLoading(false);
      return;
    }

    setResult(null);
    setLoading(true);

    void inspectWordMorphology({
      word: req.word,
      sentence: req.sentence,
      vocabHint: req.vocabHint,
      signal: controller.signal,
    }).then((res) => {
      if (controller.signal.aborted) return;
      setLoading(false);
      if (res.result) {
        setResult(res.result);
        setErrorHr(null);
        setIsOffline(false);
      } else {
        setResult(null);
        setErrorHr(res.errorHr ?? null);
        setIsOffline(Boolean(res.offline));
      }
    });
  }, []);

  const inspectWord = React.useCallback(
    (req: InspectWordRequest) => {
      if (!req.word.trim()) return;
      runLookup(req);
    },
    [runLookup]
  );

  React.useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeInspector();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [request, closeInspector]);

  const handleSaveWord = async () => {
    if (!request || saving || saved) return;
    const translation =
      result?.translationHr?.trim() || request.vocabHint?.translationHr?.trim();
    if (!translation) return;

    setSaving(true);
    try {
      const morphSummary = [
        result?.partOfSpeech,
        result?.person,
        result?.tenseOrMood,
        result?.gender,
        result?.number,
      ]
        .filter(Boolean)
        .join(" · ");

      await saveReaderTokenToSrs({
        lemma: result?.lemma || request.word,
        surface: request.word,
        contextualMeaning: translation,
        contextSentence: request.sentence,
        grammarNote:
          result?.grammarNoteHr || morphSummary || undefined,
        exampleIt: request.sentence,
        exampleHr: request.sentenceHr,
        sourceLabel: request.sourceLabel,
      });
      setSaved(true);
    } catch {
      setErrorHr("Spremanje riječi trenutno nije uspjelo. Pokušaj ponovno.");
    } finally {
      setSaving(false);
    }
  };

  const contextValue = React.useMemo(
    () => ({ inspectWord, closeInspector }),
    [inspectWord, closeInspector]
  );

  const personTenseBadge = [result?.person, result?.tenseOrMood]
    .filter(Boolean)
    .join(" · ");
  const genderNumberBadge = [result?.gender, result?.number]
    .filter(Boolean)
    .join(" · ");

  const canSave = Boolean(
    result?.translationHr?.trim() || request?.vocabHint?.translationHr?.trim()
  );

  return (
    <WordInspectorContext.Provider value={contextValue}>
      {children}
      {mounted && request
        ? createPortal(
            <div
              className="fixed inset-0 z-[96] flex items-end justify-center sm:items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label={`Analiza riječi ${request.word}`}
            >
              {/* Backdrop */}
              <div
                className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
                onClick={closeInspector}
              />

              {/* Bottom Sheet */}
              <div
                className={cn(
                  "relative z-10 flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border/80 bg-card text-card-foreground shadow-2xl sm:rounded-3xl",
                  "animate-in slide-in-from-bottom-6 duration-200 ease-out"
                )}
                onClick={(e) => e.stopPropagation()}
                onTouchStart={(e) => {
                  touchStartYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  const startY = touchStartYRef.current;
                  const endY = e.changedTouches[0]?.clientY ?? null;
                  touchStartYRef.current = null;
                  if (startY !== null && endY !== null && endY - startY > 72) {
                    closeInspector();
                  }
                }}
              >
                {/* Drag handle (mobile) */}
                <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
                  <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
                </div>

                {/* Scrollable body */}
                <div className="overflow-y-auto px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-5 sm:pb-6">
                  {/* Top Row: Word + Lemma + Audio + Close */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2
                        lang="it"
                        className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]"
                      >
                        {request.word}
                      </h2>
                      {result?.lemma &&
                        result.lemma.toLowerCase() !==
                          request.word.trim().toLowerCase() && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Osnovni oblik:{" "}
                            <span
                              lang="it"
                              className="font-semibold text-foreground/85"
                            >
                              {result.lemma}
                            </span>
                          </p>
                        )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={noAudioMode}
                        onClick={() => speakItalian(request.word)}
                        title={
                          noAudioMode
                            ? "Zvuk je isključen u načinu bez zvuka"
                            : "Izgovori riječ"
                        }
                        className={cn(
                          "inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-muted/50 px-3 text-xs font-semibold text-foreground transition-colors",
                          noAudioMode
                            ? "cursor-not-allowed opacity-45"
                            : "hover:bg-muted active:scale-[0.97]"
                        )}
                      >
                        <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Slušaj</span>
                      </button>

                      <button
                        type="button"
                        disabled={noAudioMode}
                        onClick={() =>
                          speakItalian(request.word, { rate: 0.7 })
                        }
                        title={
                          noAudioMode
                            ? "Zvuk je isključen u načinu bez zvuka"
                            : "Izgovori usporeno (0.7×)"
                        }
                        className={cn(
                          "inline-flex h-9 items-center justify-center rounded-full border border-border/80 bg-muted/50 px-2.5 text-xs font-semibold text-foreground transition-colors",
                          noAudioMode
                            ? "cursor-not-allowed opacity-45"
                            : "hover:bg-muted active:scale-[0.97]"
                        )}
                      >
                        0.7×
                      </button>

                      <button
                        type="button"
                        onClick={closeInspector}
                        aria-label="Zatvori"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Loading Skeleton */}
                  {loading && (
                    <div className="mt-4 space-y-3">
                      <div className="h-6 w-2/3 animate-pulse rounded-lg bg-muted" />
                      <div className="flex gap-2">
                        <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
                        <div className="h-6 w-28 animate-pulse rounded-full bg-muted" />
                      </div>
                      <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
                    </div>
                  )}

                  {/* Offline / Error State */}
                  {!loading && !result && errorHr && (
                    <div className="mt-4 rounded-2xl border border-border/70 bg-muted/40 p-3.5 text-sm text-muted-foreground">
                      <div className="flex items-start gap-2.5">
                        {isOffline && (
                          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        <div className="flex-1 space-y-2">
                          <p>{errorHr}</p>
                          {!isOffline && (
                            <button
                              type="button"
                              onClick={() => runLookup(request)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs ring-1 ring-border hover:bg-muted"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Pokušaj ponovno
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Translation + Morphology Badges */}
                  {!loading && result && (
                    <div className="mt-4 space-y-3">
                      <div>
                        <p className="text-lg font-semibold leading-snug text-foreground">
                          {result.translationHr}
                        </p>
                        {result.otherMeaningsHr &&
                          result.otherMeaningsHr.length > 0 && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Druga značenja:{" "}
                              {result.otherMeaningsHr.join(" · ")}
                            </p>
                          )}
                      </div>

                      {/* Morphology Badges Row — strictly non-null fields */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {result.partOfSpeech}
                        </span>

                        {personTenseBadge && (
                          <span className="inline-flex items-center rounded-full bg-sky-500/12 px-2.5 py-1 text-xs font-medium text-sky-800 ring-1 ring-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300">
                            {personTenseBadge}
                          </span>
                        )}

                        {genderNumberBadge && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                            {genderNumberBadge}
                          </span>
                        )}
                      </div>

                      {result.grammarNoteHr && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {result.grammarNoteHr}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Context Sentence Snippet */}
                  {request.sentence.trim() && (
                    <div className="mt-4 rounded-2xl border border-border/70 bg-muted/35 p-3.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <p
                          lang="it"
                          className="text-sm leading-relaxed text-foreground/90"
                        >
                          {renderHighlightedSentence(
                            request.sentence,
                            request.word
                          )}
                        </p>
                        <button
                          type="button"
                          disabled={noAudioMode}
                          onClick={() => speakItalian(request.sentence)}
                          aria-label="Poslušaj cijelu rečenicu"
                          className={cn(
                            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/80 text-muted-foreground transition-colors",
                            noAudioMode
                              ? "cursor-not-allowed opacity-45"
                              : "hover:bg-background hover:text-foreground"
                          )}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {request.sentenceHr && (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {request.sentenceHr}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Primary Action: Spremi riječ */}
                  <div className="mt-4">
                    <button
                      type="button"
                      disabled={!canSave || saving || saved}
                      onClick={handleSaveWord}
                      className={cn(
                        "flex h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-all",
                        saved
                          ? "bg-emerald-600 text-white dark:bg-emerald-500"
                          : canSave
                            ? "bg-foreground text-background hover:opacity-92 active:scale-[0.99]"
                            : "cursor-not-allowed bg-muted text-muted-foreground"
                      )}
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Spremam…</span>
                        </>
                      ) : saved ? (
                        <>
                          <BookmarkCheck className="h-4 w-4" />
                          <span>Spremljeno ✓</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-4 w-4" />
                          <span>Spremi riječ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </WordInspectorContext.Provider>
  );
}
