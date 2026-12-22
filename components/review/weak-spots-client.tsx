"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import { useSettings } from "@/components/providers/SettingsProvider";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  playCompletionTriad,
  playCorrectChime,
  playErrorThud,
  playTilePop,
} from "@/lib/audio/sfx";
import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import {
  listWeakSpots,
  recordWeakSpotAttempt,
  subscribeWeakSpots,
  WEAK_SPOT_MASTERY_STREAK,
  type WeakSpotCategory,
  type WeakSpotItem,
} from "@/lib/progress/weak-spots";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

type CategoryFilter = "all" | WeakSpotCategory;

const FILTER_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "Sve" },
  { id: "glagol", label: "Glagoli" },
  { id: "gramatika", label: "Gramatika" },
  { id: "rijec", label: "Rječnik" },
  { id: "izgovor", label: "Izgovor" },
];

const CATEGORY_LABELS: Record<WeakSpotCategory, string> = {
  rijec: "Rječnik",
  glagol: "Glagoli",
  gramatika: "Gramatika",
  izgovor: "Izgovor",
  slusanje: "Slušanje",
};

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function WeakSpotsClient() {
  const router = useRouter();
  const { settings } = useSettings();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();
  const [noMicMode, setNoMicMode] = React.useState(false);
  const [micSupported, setMicSupported] = React.useState(false);

  const [hydrated, setHydrated] = React.useState(false);
  const [allItems, setAllItems] = React.useState<WeakSpotItem[]>([]);
  const [filter, setFilter] = React.useState<CategoryFilter>("all");

  // Active drill state
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );
  const [typedAnswer, setTypedAnswer] = React.useState("");
  const [feedback, setFeedback] = React.useState<{
    isCorrect: boolean;
    resolved: boolean;
    newStreak: number;
    transcript?: string;
  } | null>(null);
  const [clearedInSession, setClearedInSession] = React.useState(0);
  const [isListeningMic, setIsListeningMic] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(
    null
  );

  React.useEffect(() => {
    setAllItems(listWeakSpots());
    setHydrated(true);
    setMicSupported(Boolean(getSpeechRecognitionCtor()));
    try {
      setNoMicMode(
        window.sessionStorage.getItem("italian_session_no_mic") === "true"
      );
    } catch {
      // Ignore storage errors
    }

    const unsub = subscribeWeakSpots(() => {
      setAllItems(listWeakSpots());
    });
    return () => {
      unsub();
      stopItalianSpeech();
      recognitionRef.current?.abort();
    };
  }, []);

  const filteredItems = React.useMemo(() => {
    if (filter === "all") return allItems;
    if (filter === "izgovor") {
      return allItems.filter(
        (item) => item.category === "izgovor" || item.category === "slusanje"
      );
    }
    return allItems.filter((item) => item.category === filter);
  }, [allItems, filter]);

  const safeIndex =
    filteredItems.length > 0 ? currentIndex % filteredItems.length : 0;
  const currentItem = filteredItems[safeIndex] ?? null;

  // Determine whether to show multiple-choice options or typing input
  const mcOptions = React.useMemo(() => {
    if (!currentItem?.hintOrOptions || currentItem.hintOrOptions.length < 2) {
      return null;
    }
    // Only use MC options if the exact italianTarget is one of the options
    const hasExact = currentItem.hintOrOptions.some(
      (opt) => opt.trim().toLowerCase() === currentItem.italianTarget.trim().toLowerCase()
    );
    if (!hasExact) return null;
    return currentItem.hintOrOptions.slice(0, 4);
  }, [currentItem]);

  const resetCardState = React.useCallback(() => {
    setSelectedOption(null);
    setTypedAnswer("");
    setFeedback(null);
    setIsListeningMic(false);
    recognitionRef.current?.abort();
  }, []);

  const handleFilterChange = (nextFilter: CategoryFilter) => {
    triggerHaptic("tap");
    setFilter(nextFilter);
    setCurrentIndex(0);
    resetCardState();
  };

  const evaluateAttempt = React.useCallback(
    (isCorrect: boolean, transcript?: string) => {
      if (!currentItem || feedback) return;
      const outcome = recordWeakSpotAttempt(currentItem.id, isCorrect);
      if (isCorrect) {
        if (outcome.resolved) {
          setClearedInSession((c) => c + 1);
          playCompletionTriad();
          triggerHaptic("complete");
        } else {
          playCorrectChime();
          triggerHaptic("correct");
        }
        if (!noAudioMode) {
          speakItalian(currentItem.italianTarget, { rate: 0.95 });
        }
      } else {
        playErrorThud();
        triggerHaptic("error");
      }

      setFeedback({
        isCorrect,
        resolved: outcome.resolved,
        newStreak: outcome.resolved ? WEAK_SPOT_MASTERY_STREAK : outcome.item?.correctStreak ?? 0,
        transcript,
      });
      setAllItems(listWeakSpots());
    },
    [currentItem, feedback, noAudioMode]
  );

  const handleCheck = React.useCallback(() => {
    if (!currentItem || feedback) return;
    if (mcOptions) {
      if (!selectedOption) return;
      const ok =
        selectedOption.trim().toLowerCase() ===
        currentItem.italianTarget.trim().toLowerCase();
      evaluateAttempt(ok);
      return;
    }

    if (!typedAnswer.trim()) return;
    const graded = gradeItalianAnswer(typedAnswer, currentItem.italianTarget, {
      mode: "typing",
      acceptableVariants: currentItem.hintOrOptions,
      tolerantAccents: settings.accentGrading !== "strict",
    });
    evaluateAttempt(graded.isCorrect);
  }, [
    currentItem,
    evaluateAttempt,
    feedback,
    mcOptions,
    selectedOption,
    settings.accentGrading,
    typedAnswer,
  ]);

  const handleContinue = React.useCallback(() => {
    stopItalianSpeech();
    const resolved = feedback?.resolved ?? false;
    resetCardState();
    // If item was removed (resolved), keep index at same position (clamped via modulo); otherwise advance
    if (!resolved && filteredItems.length > 1) {
      setCurrentIndex((prev) => (prev + 1) % filteredItems.length);
    }
    if (!mcOptions) {
      queueMicrotask(() => inputRef.current?.focus());
    }
  }, [feedback?.resolved, filteredItems.length, mcOptions, resetCardState]);

  const startMicAttempt = () => {
    if (!currentItem || feedback || isListeningMic || noMicMode) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    stopItalianSpeech();
    triggerHaptic("tap");
    const recognition = new Ctor();
    recognition.lang = "it-IT";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;
    setIsListeningMic(true);

    recognition.onresult = (event) => {
      const results = Array.from(event.results ?? []);
      const candidates: string[] = [];
      for (const r of results) {
        for (let i = 0; i < r.length; i += 1) {
          const t = r[i]?.transcript?.trim();
          if (t) candidates.push(t);
        }
      }
      const primary = candidates[0] ?? "";
      let best = gradeItalianAnswer(primary, currentItem.italianTarget, {
        mode: "speech",
        acceptableVariants: currentItem.hintOrOptions,
      });
      for (const cand of candidates) {
        const res = gradeItalianAnswer(cand, currentItem.italianTarget, {
          mode: "speech",
          acceptableVariants: currentItem.hintOrOptions,
        });
        if (res.isCorrect && (!best.isCorrect || res.score > best.score)) {
          best = res;
        }
      }
      setIsListeningMic(false);
      evaluateAttempt(best.isCorrect, primary || "—");
    };

    recognition.onerror = () => setIsListeningMic(false);
    recognition.onend = () => setIsListeningMic(false);

    try {
      recognition.start();
    } catch {
      setIsListeningMic(false);
    }
  };

  useDrillShortcuts({
    enabled: hydrated && Boolean(currentItem),
    onSelectOption: (idx) => {
      if (feedback || !mcOptions) return;
      const opt = mcOptions[idx];
      if (opt !== undefined) {
        playTilePop();
        triggerHaptic("tap");
        setSelectedOption(opt);
      }
    },
    onPrimaryAction: () => {
      if (feedback) {
        handleContinue();
      } else {
        handleCheck();
      }
    },
    onPlayAudio: () => {
      if (currentItem && !noAudioMode) {
        speakItalian(currentItem.italianTarget, { rate: 0.95 });
      }
    },
    onEscape: () => {
      stopItalianSpeech();
      if (isListeningMic) {
        recognitionRef.current?.abort();
        setIsListeningMic(false);
      }
    },
  });

  const canCheck = Boolean(
    currentItem &&
      !feedback &&
      (mcOptions ? selectedOption !== null : typedAnswer.trim().length > 0)
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Top Header */}
      <header
        className="shrink-0 border-b border-border/70 bg-card/85 px-4 pb-3 backdrop-blur-xl"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/review"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              <span>Ponavljanje</span>
            </Link>

            <div className="text-center">
              <h1 className="text-sm font-bold text-foreground">
                Popravi slabe točke
              </h1>
              <p className="text-[11px] text-muted-foreground">
                {hydrated
                  ? `${allItems.length} aktivnih · 2 točna niza za brisanje`
                  : "Učitavanje..."}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !noAudioMode;
                  if (next) stopItalianSpeech();
                  setNoAudioMode(next);
                }}
                aria-label={noAudioMode ? "Uključi zvuk" : "Isključi zvuk"}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full border transition-colors",
                  noAudioMode
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
                )}
              >
                {noAudioMode ? (
                  <VolumeX aria-hidden="true" className="size-4" />
                ) : (
                  <Volume2 aria-hidden="true" className="size-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !noMicMode;
                  setNoMicMode(next);
                  try {
                    window.sessionStorage.setItem(
                      "italian_session_no_mic",
                      next ? "true" : "false"
                    );
                  } catch {
                    // Ignore
                  }
                }}
                aria-label={noMicMode ? "Uključi mikrofon" : "Isključi mikrofon"}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full border transition-colors",
                  noMicMode
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
                )}
              >
                {noMicMode ? (
                  <MicOff aria-hidden="true" className="size-4" />
                ) : (
                  <Mic aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
          </div>

          {/* Category Filter Chips */}
          {allItems.length > 0 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleFilterChange(tab.id)}
                    className={cn(
                      "min-h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-28">
          {!hydrated ? (
            <Card className="h-56 animate-pulse bg-card/80" aria-busy="true" />
          ) : allItems.length === 0 ? (
            <Card className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 aria-hidden="true" className="size-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-serif text-2xl font-semibold text-foreground">
                  {clearedInSession > 0
                    ? `Očišćeno ${clearedInSession} slabih točaka!`
                    : "Nema aktivnih slabih točaka"}
                </h2>
                <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Sve pogreške iz lekcija, glagola, zamki i ponavljanja riječi
                  automatski se skupljaju ovdje dok ih ne riješiš 2 puta zaredom
                  bez greške.
                </p>
              </div>
              <div className="flex w-full max-w-xs flex-col gap-2 pt-2">
                <Button
                  type="button"
                  onClick={() => router.push("/review")}
                  className="w-full rounded-2xl"
                >
                  Natrag na Ponavljanje
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/path")}
                  className="w-full rounded-2xl"
                >
                  Otvori put učenja
                </Button>
              </div>
            </Card>
          ) : !currentItem ? (
            <Card className="flex flex-col items-center gap-3 p-8 text-center">
              <Sparkles aria-hidden="true" className="size-7 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">
                Nema slabih točaka u ovoj kategoriji
              </h2>
              <p className="text-xs text-muted-foreground">
                Odaberi “Sve” za prikaz preostalih ({allItems.length}) stavki.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleFilterChange("all")}
                className="rounded-xl"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Prikaži sve</span>
              </Button>
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Badge variant="accent">
                    {CATEGORY_LABELS[currentItem.category]}
                  </Badge>
                  <Badge variant="secondary">{currentItem.sourceLabel}</Badge>
                </div>
                <span className="font-mono">
                  Niz: {currentItem.correctStreak}/{WEAK_SPOT_MASTERY_STREAK} ·{" "}
                  {safeIndex + 1}/{filteredItems.length}
                </span>
              </div>

              <Card className="gap-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Prevedi / dopuni na talijanskom
                    </span>
                    <h2 className="text-lg font-semibold leading-snug text-foreground sm:text-xl">
                      {currentItem.croatianCue}
                    </h2>
                  </div>

                  {!noAudioMode && feedback && (
                    <button
                      type="button"
                      onClick={() =>
                        speakItalian(currentItem.italianTarget, { rate: 0.95 })
                      }
                      aria-label="Poslušaj točan izgovor"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/70 text-primary hover:bg-accent"
                    >
                      <Volume2 aria-hidden="true" className="size-4" />
                    </button>
                  )}
                </div>

                {mcOptions ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {mcOptions.map((opt, idx) => {
                      const isSelected = selectedOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            playTilePop();
                            triggerHaptic("tap");
                            setSelectedOption(opt);
                          }}
                          lang="it"
                          className={cn(
                            "flex min-h-13 items-center justify-between gap-2 rounded-2xl border border-b-4 px-4 py-3 text-left text-sm font-semibold transition-all sm:text-base",
                            isSelected
                              ? "border-primary bg-accent text-primary shadow-xs"
                              : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/50"
                          )}
                        >
                          <span>{opt}</span>
                          {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      ref={inputRef}
                      type="text"
                      value={typedAnswer}
                      onChange={(e) => setTypedAnswer(e.target.value)}
                      disabled={Boolean(feedback)}
                      placeholder="Upiši točan talijanski oblik..."
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="min-h-13 w-full rounded-2xl border border-border bg-background px-4 text-base font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                    {!feedback && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ItalianAccentBar
                          targetRef={inputRef}
                          value={typedAnswer}
                          onChange={setTypedAnswer}
                        />
                        {!noMicMode && micSupported && (
                          <button
                            type="button"
                            onClick={startMicAttempt}
                            disabled={isListeningMic}
                            className={cn(
                              "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
                              isListeningMic
                                ? "border-primary bg-primary text-primary-foreground animate-pulse"
                                : "border-border bg-secondary/70 text-foreground hover:border-primary/40 hover:bg-accent"
                            )}
                          >
                            <Mic aria-hidden="true" className="size-3.5" />
                            <span>
                              {isListeningMic ? "Slušam..." : "Reci naglas"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>

              {clearedInSession > 0 && (
                <p className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Očišćeno {clearedInSession} slabih točaka u ovoj sesiji
                </p>
              )}
            </>
          )}
        </div>
      </main>

      {/* Bottom Action Bar OR Tactile Feedback Drawer */}
      {hydrated && currentItem && (
        <footer
          className={cn(
            "shrink-0 border-t px-4 pt-3 transition-colors sm:px-6",
            feedback
              ? feedback.isCorrect
                ? "border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/50"
                : "border-rose-500/30 bg-rose-500/10 dark:bg-rose-950/50"
              : "border-border/80 bg-card/95 backdrop-blur-xl"
          )}
          style={{
            paddingBottom:
              "max(0.85rem, calc(env(safe-area-inset-bottom, 0px) + 0.6rem))",
          }}
        >
          <div className="mx-auto w-full max-w-2xl">
            {!feedback ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleCheck}
                  className="min-h-12 w-full gap-2 rounded-2xl border-b-4 border-emerald-900/40 text-base font-bold sm:w-auto sm:min-w-44"
                >
                  <span>Provjeri</span>
                  <KeycapBadge>Enter</KeycapBadge>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  {feedback.isCorrect ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 size-6 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <XCircle
                      aria-hidden="true"
                      className="mt-0.5 size-6 shrink-0 text-rose-600 dark:text-rose-400"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-base font-extrabold",
                          feedback.isCorrect
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        )}
                      >
                        {feedback.resolved
                          ? "Savladano i uklonjeno!"
                          : feedback.isCorrect
                            ? `Točno! (${feedback.newStreak}/${WEAK_SPOT_MASTERY_STREAK})`
                            : "Skoro! Točan odgovor:"}
                      </span>
                      {feedback.transcript && (
                        <span className="text-xs text-muted-foreground">
                          Čuo sam: “{feedback.transcript}”
                        </span>
                      )}
                    </div>

                    {!feedback.isCorrect && (
                      <p
                        className="mt-1 text-sm font-semibold text-foreground"
                        lang="it"
                      >
                        <InteractiveItalianText
                          text={currentItem.italianTarget}
                          sentenceHr={currentItem.croatianCue}
                          sourceLabel="Slabe točke"
                        />
                      </p>
                    )}

                    {currentItem.whyExplanation && (
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {currentItem.whyExplanation}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={handleContinue}
                    className={cn(
                      "min-h-12 w-full gap-2 rounded-2xl border-b-4 text-base font-bold sm:w-auto sm:min-w-44",
                      feedback.isCorrect
                        ? "border-emerald-900/40 bg-emerald-600 text-white hover:bg-emerald-500"
                        : "border-rose-900/40 bg-rose-600 text-white hover:bg-rose-500"
                    )}
                  >
                    <span>Nastavi</span>
                    <KeycapBadge>Enter</KeycapBadge>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
