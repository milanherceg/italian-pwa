"use client";

import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Ear,
  Flame,
  RotateCcw,
  Turtle,
  Volume2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import {
  isItalianTtsSupported,
  speakItalian,
  stopItalianSpeech,
} from "@/lib/audio/italian-tts";
import { playCorrectChime, playErrorThud } from "@/lib/audio/sfx";
import {
  MINIMAL_PAIRS,
  type MinimalPairItem,
} from "@/lib/curriculum/minimal-pairs";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { recordReviewActivity } from "@/lib/study-db";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

interface MinimalPairsTabProps {
  noAudioMode: boolean;
}

interface MinimalPairPrompt {
  pair: MinimalPairItem;
  targetSide: "single" | "double";
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function buildSessionQueue(
  sourcePairs: readonly MinimalPairItem[],
  limit?: number
): MinimalPairPrompt[] {
  const picked =
    limit && limit < sourcePairs.length
      ? shuffleArray(sourcePairs).slice(0, limit)
      : shuffleArray(sourcePairs);

  return picked.map((pair) => ({
    pair,
    targetSide: Math.random() < 0.5 ? "single" : "double",
  }));
}

export function MinimalPairsTab({ noAudioMode }: MinimalPairsTabProps) {
  const [sessionSize, setSessionSize] = React.useState<10 | 21>(10);
  const [queue, setQueue] = React.useState<MinimalPairPrompt[]>(() =>
    buildSessionQueue(MINIMAL_PAIRS, 10)
  );
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [chosenSide, setChosenSide] = React.useState<
    "single" | "double" | null
  >(null);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [missedPairs, setMissedPairs] = React.useState<MinimalPairItem[]>([]);
  const [completed, setCompleted] = React.useState(false);
  const [ttsAvailable, setTtsAvailable] = React.useState(true);
  const [activeAudioButton, setActiveAudioButton] = React.useState<
    string | null
  >(null);

  React.useEffect(() => {
    setTtsAvailable(isItalianTtsSupported());
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const currentPrompt = queue[currentIdx];
  const effectiveNoAudio = noAudioMode || !ttsAvailable;

  const playTargetWord = React.useCallback(
    (rate: number, key: string) => {
      if (effectiveNoAudio || !currentPrompt) return;
      const word =
        currentPrompt.targetSide === "single"
          ? currentPrompt.pair.single.word
          : currentPrompt.pair.double.word;
      setActiveAudioButton(key);
      speakItalian(word, {
        rate,
        useApiCache: false,
        onEnd: () =>
          setActiveAudioButton((prev) => (prev === key ? null : prev)),
        onError: () =>
          setActiveAudioButton((prev) => (prev === key ? null : prev)),
      });
    },
    [currentPrompt, effectiveNoAudio]
  );

  // Auto-play target word when advancing to a new prompt (if audio enabled)
  React.useEffect(() => {
    if (completed || effectiveNoAudio || !currentPrompt) return;
    const timer = window.setTimeout(() => {
      playTargetWord(0.95, "main");
    }, 180);
    return () => window.clearTimeout(timer);
  }, [currentIdx, completed, effectiveNoAudio, currentPrompt, playTargetWord]);

  const playContrastWord = (word: string, key: string) => {
    if (effectiveNoAudio) return;
    setActiveAudioButton(key);
    speakItalian(word, {
      rate: 0.85,
      useApiCache: false,
      onEnd: () => setActiveAudioButton((prev) => (prev === key ? null : prev)),
      onError: () =>
        setActiveAudioButton((prev) => (prev === key ? null : prev)),
    });
  };

  const handleChoose = (side: "single" | "double") => {
    if (chosenSide !== null || !currentPrompt) return;
    setChosenSide(side);
    const isCorrect = side === currentPrompt.targetSide;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      playCorrectChime();
      triggerHaptic("correct");
    } else {
      const targetWord =
        currentPrompt.targetSide === "single"
          ? currentPrompt.pair.single
          : currentPrompt.pair.double;
      const otherWord =
        currentPrompt.targetSide === "single"
          ? currentPrompt.pair.double
          : currentPrompt.pair.single;
      recordWeakSpot({
        category: "slusanje",
        italianTarget: targetWord.word,
        croatianCue: `${targetWord.croatian} (kontrast: ${otherWord.word} — ${otherWord.croatian})`,
        hintOrOptions: [currentPrompt.pair.single.word, currentPrompt.pair.double.word],
        whyExplanation: currentPrompt.pair.tipHr,
        sourceLabel: "Minimalni parovi",
      });
      setMissedPairs((prev) =>
        prev.some((p) => p.id === currentPrompt.pair.id)
          ? prev
          : [...prev, currentPrompt.pair]
      );
      playErrorThud();
      triggerHaptic("error");
    }
  };

  const handleNext = () => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= queue.length) {
      triggerHaptic("complete");
      setCompleted(true);
      const mins = Math.max(1, Math.round((queue.length * 10) / 60));
      void recordReviewActivity({
        deltaReviews: queue.length,
        addedMinutes: mins,
      });
      recordSkillActivity("speaking", mins);
      return;
    }
    setCurrentIdx(nextIdx);
    setChosenSide(null);
  };

  useDrillShortcuts({
    enabled: !completed && Boolean(currentPrompt),
    onSelectOption: (idx) => {
      if (chosenSide !== null) return;
      if (idx === 0) {
        triggerHaptic("tap");
        handleChoose("single");
      } else if (idx === 1) {
        triggerHaptic("tap");
        handleChoose("double");
      }
    },
    onPrimaryAction: () => {
      if (chosenSide !== null) {
        handleNext();
      }
    },
    onPlayAudio: () => {
      playTargetWord(0.95, "main");
    },
  });

  const startFreshSession = (
    size: 10 | 21 = sessionSize,
    customPairs?: readonly MinimalPairItem[]
  ) => {
    const nextQueue = customPairs
      ? buildSessionQueue(customPairs)
      : buildSessionQueue(MINIMAL_PAIRS, size);
    setQueue(nextQueue);
    setCurrentIdx(0);
    setChosenSide(null);
    setCorrectCount(0);
    setMissedPairs([]);
    setCompleted(false);
  };

  if (completed) {
    const accuracy = Math.round(
      (correctCount / Math.max(1, queue.length)) * 100
    );
    const xp = correctCount * 10;

    return (
      <section className="mx-auto flex w-full max-w-xl flex-col items-center rounded-3xl border border-black/[0.06] bg-white/85 p-6 text-center shadow-sm backdrop-blur-md dark:border-white/[0.08] dark:bg-[#121D19]/85">
        <span className="flex size-14 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 aria-hidden="true" className="size-8" />
        </span>
        <h2 className="mt-3 font-serif text-2xl font-semibold text-foreground">
          Trening sluha završen!
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pogodio/la si {correctCount} od {queue.length} parova dvostrukih
          suglasnika.
        </p>

        <div className="mt-5 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border bg-background/70 p-4">
            <p className="text-xs text-muted-foreground">Točnost</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {accuracy}%
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
            <p className="text-xs text-emerald-800 dark:text-emerald-200">
              Osvojeni XP
            </p>
            <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              <Flame aria-hidden="true" className="size-5" />+{xp}
            </p>
          </div>
        </div>

        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
          {missedPairs.length > 0 && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => startFreshSession(sessionSize, missedPairs)}
              className="flex-1"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Ponovi propuštene ({missedPairs.length})</span>
            </Button>
          )}
          <Button
            size="lg"
            onClick={() => startFreshSession(sessionSize)}
            className="flex-1"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            <span>Nova sesija</span>
          </Button>
        </div>
      </section>
    );
  }

  if (!currentPrompt) return null;

  const { pair, targetSide } = currentPrompt;
  const targetWord = targetSide === "single" ? pair.single : pair.double;
  const isRevealed = chosenSide !== null;
  const isCorrect = chosenSide === targetSide;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      {/* Session Size Selector */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Par {currentIdx + 1} / {queue.length}
        </span>
        <div className="flex items-center gap-1.5">
          {([10, 21] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => {
                setSessionSize(sz);
                startFreshSession(sz);
              }}
              className={cn(
                "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                sessionSize === sz
                  ? "border-primary bg-accent text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {sz === 21 ? "Svi (21)" : "10 parova"}
            </button>
          ))}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{
            width: `${Math.round(((currentIdx + 1) / queue.length) * 100)}%`,
          }}
        />
      </div>

      {/* Audio-First Drill Card */}
      <section className="flex flex-col gap-5 rounded-3xl border border-black/[0.06] bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:border-white/[0.08] dark:bg-[#121D19]/85">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="accent" className="inline-flex items-center gap-1.5">
            <Ear aria-hidden="true" className="size-3.5" />
            <span>Suglasnik: {pair.consonant}</span>
          </Badge>
          <span className="text-xs text-muted-foreground">
            {effectiveNoAudio
              ? "Način bez zvuka · dopuni rečenicu"
              : "Poslušaj i odaberi riječ"}
          </span>
        </div>

        {/* Audio Controls OR noAudioMode Contextual Sentence Cue */}
        {effectiveNoAudio ? (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-4 text-center">
            <p lang="it" className="font-serif text-lg font-medium text-foreground">
              {targetWord.blankSentenceIt}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Prijevod: “{targetWord.sentenceHr}”
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3 py-2">
            <Button
              size="lg"
              onClick={() => playTargetWord(0.95, "main")}
              className={cn(
                "min-h-13 rounded-2xl px-6 text-sm font-semibold",
                activeAudioButton === "main" && "ring-2 ring-primary/40"
              )}
            >
              <Volume2 aria-hidden="true" className="size-5" />
              <span>Poslušaj riječ</span>
            </Button>

            <Button
              size="lg"
              variant="outline"
              onClick={() => playTargetWord(0.7, "slow")}
              aria-label="Poslušaj sporo (0.7x)"
              className={cn(
                "min-h-13 rounded-2xl px-4 text-xs font-semibold",
                activeAudioButton === "slow" && "border-primary bg-accent"
              )}
            >
              <Turtle aria-hidden="true" className="size-4" />
              <span>0.7×</span>
            </Button>
          </div>
        )}

        {/* 2 Large Tactile Option Buttons */}
        <div className="grid grid-cols-2 gap-3">
          {(["single", "double"] as const).map((side) => {
            const option = side === "single" ? pair.single : pair.double;
            const isChosen = chosenSide === side;
            const isTarget = targetSide === side;

            return (
              <button
                key={side}
                type="button"
                disabled={isRevealed}
                onClick={() => handleChoose(side)}
                className={cn(
                  "flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border p-4 text-center transition-all active:scale-[0.98]",
                  !isRevealed &&
                    "border-border bg-background/75 hover:border-primary/50 hover:bg-accent/45",
                  isRevealed &&
                    isTarget &&
                    "border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200",
                  isRevealed &&
                    isChosen &&
                    !isTarget &&
                    "border-destructive bg-destructive/12 text-destructive",
                  isRevealed && !isChosen && !isTarget && "opacity-65"
                )}
              >
                <span
                  lang="it"
                  className="font-serif text-2xl font-semibold tracking-tight"
                >
                  {option.word}
                </span>
                {isRevealed ? (
                  <span className="text-xs text-muted-foreground">
                    {option.croatian}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {side === "single" ? "Jednostruki" : "Dvostruki"}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Instant Bottom Feedback Drawer: Side-by-side contrast + Croatian tip */}
        {isRevealed && (
          <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-secondary/45 p-4">
            <div className="flex items-center gap-2">
              {isCorrect ? (
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4 shrink-0 text-emerald-600"
                />
              ) : (
                <XCircle
                  aria-hidden="true"
                  className="size-4 shrink-0 text-destructive"
                />
              )}
              <p className="text-xs font-semibold text-foreground">
                {isCorrect
                  ? `Točno! Riječ je bila '${targetWord.word}' (${targetWord.croatian}).`
                  : `Točan odgovor je '${targetWord.word}' (${targetWord.croatian}).`}
              </p>
            </div>

            <p lang="it" className="text-xs text-foreground/90">
              “{targetWord.fullSentenceIt}” —{" "}
              <span className="text-muted-foreground">{targetWord.sentenceHr}</span>
            </p>

            {/* Side-by-side tap to hear contrast */}
            {!effectiveNoAudio && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playContrastWord(pair.single.word, "contrast-single")
                  }
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent",
                    activeAudioButton === "contrast-single" &&
                      "border-primary bg-accent text-primary"
                  )}
                >
                  <Volume2 aria-hidden="true" className="size-3.5 text-primary" />
                  <span lang="it">{pair.single.word}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    playContrastWord(pair.double.word, "contrast-double")
                  }
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent",
                    activeAudioButton === "contrast-double" &&
                      "border-primary bg-accent text-primary"
                  )}
                >
                  <Volume2 aria-hidden="true" className="size-3.5 text-primary" />
                  <span lang="it">{pair.double.word}</span>
                </button>
              </div>
            )}

            <p className="text-xs leading-relaxed text-muted-foreground">
              {pair.tipHr}
            </p>

            <div className="flex justify-end">
              <Button size="sm" onClick={handleNext}>
                <span>
                  {currentIdx + 1 >= queue.length ? "Završi sesiju" : "Sljedeći par"}
                </span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
