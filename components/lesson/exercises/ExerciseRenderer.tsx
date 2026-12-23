"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  MessageCircle,
  PenLine,
  Sparkles,
  Turtle,
  Volume2,
  VolumeX,
} from "lucide-react";
import { playErrorThud, playTilePop } from "@/lib/audio/sfx";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { triggerHaptic } from "@/lib/ui/haptics";
import type {
  DialogueChoiceExercise,
  FillBlankExercise,
  LessonExercise,
  ListenSelectExercise,
  MatchPairsExercise,
  ReadSelectExercise,
  TypeOpenExercise,
  WordBankExercise,
} from "@/lib/lesson/buildExerciseQueue";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { cn } from "@/lib/utils";
import { SpeakMicCard } from "./SpeakMicCard";

interface ExerciseRendererProps {
  exercise: LessonExercise;
  disabled: boolean;
  selectedOption: string | null;
  onSelectOption: (value: string) => void;
  selectedTokens: string[];
  onChangeTokens: (tokens: string[]) => void;
  onMatchPairsComplete: (mistakes: number) => void;
  onSpeechEvaluated: (passed: boolean, transcript: string) => void;
  speakFallbackMode: boolean;
  onSwitchSpeakFallback: (reason?: string) => void;
  noAudioMode: boolean;
  onSwitchNoAudio: () => void;
  typedAnswer?: string;
  onChangeTypedAnswer?: (value: string) => void;
}

interface PairTheme {
  card: string;
  cardHighlighted: string;
  dot: string;
  stroke: string;
}

const MATCH_PAIR_THEMES: readonly PairTheme[] = [
  {
    card: "border-emerald-500/55 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/50 dark:bg-emerald-500/15 dark:text-emerald-200",
    cardHighlighted:
      "border-emerald-500 bg-emerald-500/20 text-emerald-900 ring-2 ring-emerald-500/35 shadow-sm dark:border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100 dark:ring-emerald-400/35",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    stroke: "stroke-emerald-500 dark:stroke-emerald-400",
  },
  {
    card: "border-amber-500/55 bg-amber-500/12 text-amber-900 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200",
    cardHighlighted:
      "border-amber-500 bg-amber-500/20 text-amber-950 ring-2 ring-amber-500/35 shadow-sm dark:border-amber-400 dark:bg-amber-500/25 dark:text-amber-100 dark:ring-amber-400/35",
    dot: "bg-amber-500 dark:bg-amber-400",
    stroke: "stroke-amber-500 dark:stroke-amber-400",
  },
  {
    card: "border-sky-500/55 bg-sky-500/12 text-sky-900 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200",
    cardHighlighted:
      "border-sky-500 bg-sky-500/20 text-sky-950 ring-2 ring-sky-500/35 shadow-sm dark:border-sky-400 dark:bg-sky-500/25 dark:text-sky-100 dark:ring-sky-400/35",
    dot: "bg-sky-500 dark:bg-sky-400",
    stroke: "stroke-sky-500 dark:stroke-sky-400",
  },
  {
    card: "border-violet-500/55 bg-violet-500/12 text-violet-900 dark:border-violet-400/50 dark:bg-violet-500/15 dark:text-violet-200",
    cardHighlighted:
      "border-violet-500 bg-violet-500/20 text-violet-950 ring-2 ring-violet-500/35 shadow-sm dark:border-violet-400 dark:bg-violet-500/25 dark:text-violet-100 dark:ring-violet-400/35",
    dot: "bg-violet-500 dark:bg-violet-400",
    stroke: "stroke-violet-500 dark:stroke-violet-400",
  },
  {
    card: "border-rose-500/55 bg-rose-500/12 text-rose-900 dark:border-rose-400/50 dark:bg-rose-500/15 dark:text-rose-200",
    cardHighlighted:
      "border-rose-500 bg-rose-500/20 text-rose-950 ring-2 ring-rose-500/35 shadow-sm dark:border-rose-400 dark:bg-rose-500/25 dark:text-rose-100 dark:ring-rose-400/35",
    dot: "bg-rose-500 dark:bg-rose-400",
    stroke: "stroke-rose-500 dark:stroke-rose-400",
  },
];

interface ConnectorLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  themeIndex: number;
}

function MatchPairsCard({
  exercise,
  disabled,
  noAudioMode,
  onComplete,
}: {
  exercise: MatchPairsExercise;
  disabled: boolean;
  noAudioMode: boolean;
  onComplete: (mistakes: number) => void;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedIt, setSelectedIt] = React.useState<string | null>(null);
  const [selectedHr, setSelectedHr] = React.useState<string | null>(null);
  const [matchedIds, setMatchedIds] = React.useState<string[]>([]);
  const [recentMatchId, setRecentMatchId] = React.useState<string | null>(null);
  const [highlightedPairId, setHighlightedPairId] = React.useState<string | null>(
    null
  );
  const [hoveredPairId, setHoveredPairId] = React.useState<string | null>(null);
  const [wrongPair, setWrongPair] = React.useState<{
    it: string;
    hr: string;
  } | null>(null);
  const [mistakes, setMistakes] = React.useState(0);
  const [connectors, setConnectors] = React.useState<ConnectorLine[]>([]);

  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const leftRefs = React.useRef<Map<string, HTMLButtonElement | null>>(
    new Map()
  );
  const rightRefs = React.useRef<Map<string, HTMLButtonElement | null>>(
    new Map()
  );
  const recentTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const highlightTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Deterministically order right column differently from left column
  const shuffledRight = React.useMemo(() => {
    const arr = [...exercise.pairs];
    if (arr.length > 2) {
      return [...arr.slice(2), arr[0], arr[1]].reverse();
    }
    return arr.reverse();
  }, [exercise.pairs]);

  const italianById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const p of exercise.pairs) {
      map.set(p.id, p.italian);
    }
    return map;
  }, [exercise.pairs]);

  React.useEffect(() => {
    setSelectedIt(null);
    setSelectedHr(null);
    setMatchedIds([]);
    setRecentMatchId(null);
    setHighlightedPairId(null);
    setHoveredPairId(null);
    setWrongPair(null);
    setMistakes(0);
    setConnectors([]);
    if (recentTimerRef.current) clearTimeout(recentTimerRef.current);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
  }, [exercise.id]);

  React.useEffect(() => {
    return () => {
      if (recentTimerRef.current) clearTimeout(recentTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const measureConnectors = React.useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || matchedIds.length === 0) {
      setConnectors([]);
      return;
    }

    const wrapRect = wrapper.getBoundingClientRect();
    const next: ConnectorLine[] = [];

    matchedIds.forEach((id, idx) => {
      const leftEl = leftRefs.current.get(id);
      const rightEl = rightRefs.current.get(id);
      if (!leftEl || !rightEl) return;

      const lRect = leftEl.getBoundingClientRect();
      const rRect = rightEl.getBoundingClientRect();

      next.push({
        id,
        x1: lRect.right - wrapRect.left,
        y1: lRect.top + lRect.height / 2 - wrapRect.top,
        x2: rRect.left - wrapRect.left,
        y2: rRect.top + rRect.height / 2 - wrapRect.top,
        themeIndex: idx % MATCH_PAIR_THEMES.length,
      });
    });

    setConnectors(next);
  }, [matchedIds]);

  React.useLayoutEffect(() => {
    measureConnectors();
  }, [measureConnectors, exercise.id, shuffledRight]);

  React.useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handleResize = () => measureConnectors();
    window.addEventListener("resize", handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measureConnectors());
      observer.observe(wrapper);
      leftRefs.current.forEach((el) => {
        if (el) observer?.observe(el);
      });
      rightRefs.current.forEach((el) => {
        if (el) observer?.observe(el);
      });
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [measureConnectors, exercise.id, shuffledRight]);

  const highlightMatchedPair = (id: string) => {
    setHighlightedPairId(id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedPairId((curr) => (curr === id ? null : curr));
    }, 1500);

    const italian = italianById.get(id);
    if (!noAudioMode && italian) {
      speakItalian(italian, { rate: 1.0 });
    }
  };

  const checkPair = (itId: string, hrId: string) => {
    if (itId === hrId) {
      playTilePop();
      triggerHaptic("tap");
      const nextMatched = [...matchedIds, itId];
      setMatchedIds(nextMatched);
      setRecentMatchId(itId);
      if (recentTimerRef.current) clearTimeout(recentTimerRef.current);
      recentTimerRef.current = setTimeout(() => {
        setRecentMatchId((curr) => (curr === itId ? null : curr));
      }, 900);
      setSelectedIt(null);
      setSelectedHr(null);
      if (nextMatched.length === exercise.pairs.length) {
        onComplete(mistakes);
      }
    } else {
      playErrorThud();
      triggerHaptic("error");
      setMistakes((m) => m + 1);
      setWrongPair({ it: itId, hr: hrId });
      setTimeout(() => {
        setWrongPair(null);
        setSelectedIt(null);
        setSelectedHr(null);
      }, 420);
    }
  };

  const handleTapItalian = (id: string, italian: string) => {
    if (disabled || wrongPair) return;
    if (matchedIds.includes(id)) {
      highlightMatchedPair(id);
      return;
    }
    if (!noAudioMode) {
      speakItalian(italian, { rate: 1.0 });
    }
    if (selectedHr) {
      checkPair(id, selectedHr);
    } else {
      playTilePop();
      triggerHaptic("tap");
      setSelectedIt(selectedIt === id ? null : id);
    }
  };

  const handleTapCroatian = (id: string) => {
    if (disabled || wrongPair) return;
    if (matchedIds.includes(id)) {
      highlightMatchedPair(id);
      return;
    }
    if (selectedIt) {
      checkPair(selectedIt, id);
    } else {
      playTilePop();
      triggerHaptic("tap");
      setSelectedHr(selectedHr === id ? null : id);
    }
  };

  return (
    <div className="space-y-4">
      <div ref={wrapperRef} className="relative">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
        >
          {connectors.map((line) => {
            const theme =
              MATCH_PAIR_THEMES[line.themeIndex] ?? MATCH_PAIR_THEMES[0]!;
            const cx = (line.x1 + line.x2) / 2;
            const d = `M ${line.x1} ${line.y1} C ${cx} ${line.y1}, ${cx} ${line.y2}, ${line.x2} ${line.y2}`;
            const isHighlighted =
              highlightedPairId === line.id || hoveredPairId === line.id;
            const isRecent = recentMatchId === line.id;

            return (
              <motion.path
                key={line.id}
                d={d}
                fill="none"
                strokeLinecap="round"
                className={theme.stroke}
                initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
                animate={{
                  pathLength: 1,
                  strokeOpacity: isHighlighted ? 1 : isRecent ? 0.95 : 0.5,
                  strokeWidth: isHighlighted ? 2.75 : isRecent ? 2.5 : 2,
                }}
                transition={{
                  pathLength: {
                    duration: shouldReduceMotion ? 0 : 0.26,
                    ease: "easeOut",
                  },
                  strokeOpacity: {
                    duration: shouldReduceMotion ? 0 : 0.25,
                  },
                  strokeWidth: {
                    duration: shouldReduceMotion ? 0 : 0.2,
                  },
                }}
              />
            );
          })}
        </svg>

        <div className="grid grid-cols-2 gap-6 sm:gap-8">
          <div className="space-y-2.5">
            {exercise.pairs.map((pair) => {
              const matchIdx = matchedIds.indexOf(pair.id);
              const isMatched = matchIdx !== -1;
              const theme = isMatched
                ? MATCH_PAIR_THEMES[matchIdx % MATCH_PAIR_THEMES.length]!
                : null;
              const isHighlighted =
                isMatched &&
                (highlightedPairId === pair.id || hoveredPairId === pair.id);
              const isSelected = selectedIt === pair.id;
              const isWrong = wrongPair?.it === pair.id;

              return (
                <button
                  key={`it-${pair.id}`}
                  ref={(el) => {
                    leftRefs.current.set(pair.id, el);
                  }}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleTapItalian(pair.id, pair.italian)}
                  onMouseEnter={() => {
                    if (isMatched) setHoveredPairId(pair.id);
                  }}
                  onMouseLeave={() => {
                    if (isMatched) {
                      setHoveredPairId((curr) =>
                        curr === pair.id ? null : curr
                      );
                    }
                  }}
                  lang="it"
                  className={cn(
                    "relative flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-3 py-2.5 text-left text-sm font-semibold transition-all sm:px-3.5",
                    isMatched && theme
                      ? isHighlighted
                        ? cn(theme.cardHighlighted, "opacity-100")
                        : cn(theme.card, "opacity-85 hover:opacity-100")
                      : isWrong
                        ? "animate-tactile-shake border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : isSelected
                          ? "border-primary bg-accent text-primary shadow-xs"
                          : "border-border bg-card text-foreground hover:border-primary/40 active:translate-y-0.5"
                  )}
                >
                  <span className="min-w-0 flex-1 break-words">
                    {pair.italian}
                  </span>
                  {isMatched ? (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <Volume2
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  )}
                  {isMatched && theme && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-1/2 right-0 z-20 size-[7px] translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background transition-transform duration-200",
                        theme.dot,
                        isHighlighted && "scale-125"
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {shuffledRight.map((pair) => {
              const matchIdx = matchedIds.indexOf(pair.id);
              const isMatched = matchIdx !== -1;
              const theme = isMatched
                ? MATCH_PAIR_THEMES[matchIdx % MATCH_PAIR_THEMES.length]!
                : null;
              const isHighlighted =
                isMatched &&
                (highlightedPairId === pair.id || hoveredPairId === pair.id);
              const isSelected = selectedHr === pair.id;
              const isWrong = wrongPair?.hr === pair.id;

              return (
                <button
                  key={`hr-${pair.id}`}
                  ref={(el) => {
                    rightRefs.current.set(pair.id, el);
                  }}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleTapCroatian(pair.id)}
                  onMouseEnter={() => {
                    if (isMatched) setHoveredPairId(pair.id);
                  }}
                  onMouseLeave={() => {
                    if (isMatched) {
                      setHoveredPairId((curr) =>
                        curr === pair.id ? null : curr
                      );
                    }
                  }}
                  className={cn(
                    "relative flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-3 py-2.5 text-left text-sm font-medium transition-all sm:px-3.5",
                    isMatched && theme
                      ? isHighlighted
                        ? cn(theme.cardHighlighted, "opacity-100")
                        : cn(theme.card, "opacity-85 hover:opacity-100")
                      : isWrong
                        ? "animate-tactile-shake border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : isSelected
                          ? "border-primary bg-accent text-primary shadow-xs"
                          : "border-border bg-card text-foreground hover:border-primary/40 active:translate-y-0.5"
                  )}
                >
                  {isMatched && theme && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-1/2 left-0 z-20 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background transition-transform duration-200",
                        theme.dot,
                        isHighlighted && "scale-125"
                      )}
                    />
                  )}
                  <span className="min-w-0 flex-1 break-words">
                    {pair.croatian}
                  </span>
                  {isMatched && (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function WordBankCard({
  exercise,
  disabled,
  onChangeTokens,
}: {
  exercise: WordBankExercise;
  disabled: boolean;
  onChangeTokens: (tokens: string[]) => void;
}) {
  const [chosenIndices, setChosenIndices] = React.useState<number[]>([]);

  React.useEffect(() => {
    setChosenIndices([]);
  }, [exercise.id]);

  const toggleIndex = (idx: number) => {
    if (disabled) return;
    playTilePop();
    triggerHaptic("tap");
    const next = chosenIndices.includes(idx)
      ? chosenIndices.filter((i) => i !== idx)
      : [...chosenIndices, idx];
    setChosenIndices(next);
    onChangeTokens(next.map((i) => exercise.bankTokens[i]));
  };

  return (
    <div className="space-y-4">
      <div className="parla-card rounded-2xl bg-card p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Prevedi na talijanski
        </div>
        <p className="mt-2 font-brand-serif text-lg font-bold leading-snug text-foreground sm:text-xl">
          {exercise.cueCroatian}
        </p>
      </div>

      {/* Answer Tray */}
      <div className="min-h-[72px] rounded-2xl border-2 border-dashed border-parla-ink/45 bg-secondary/45 p-3">
        {chosenIndices.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">
            Dodirni riječi ispod da složiš rečenicu
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {chosenIndices.map((bankIdx) => (
              <button
                key={`tray-${bankIdx}`}
                type="button"
                disabled={disabled}
                onClick={() => toggleIndex(bankIdx)}
                lang="it"
                className="parla-btn inline-flex min-h-11 items-center rounded-xl bg-poster-ochre-tint px-3.5 text-sm font-bold text-foreground"
              >
                {exercise.bankTokens[bankIdx]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Word Bank */}
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        {exercise.bankTokens.map((token, idx) => {
          const isUsed = chosenIndices.includes(idx);
          return (
            <button
              key={`bank-${idx}`}
              type="button"
              disabled={disabled || isUsed}
              onClick={() => toggleIndex(idx)}
              lang="it"
              className={cn(
                "inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-bold transition-all",
                isUsed
                  ? "border-[1.5px] border-dashed border-parla-ink/30 bg-secondary/40 text-transparent select-none"
                  : "parla-btn bg-card text-foreground hover:bg-secondary"
              )}
            >
              {token}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FillBlankCard({
  exercise,
  disabled,
  selectedOption,
  onSelectOption,
}: {
  exercise: FillBlankExercise;
  disabled: boolean;
  selectedOption: string | null;
  onSelectOption: (value: string) => void;
}) {
  const parts = exercise.sentenceWithBlank.split("___");
  const before = parts[0] ?? "";
  const after = parts.slice(1).join("___");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        {exercise.badgeLabel && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
            <Sparkles aria-hidden="true" className="size-3" />
            <span>{exercise.badgeLabel}</span>
          </span>
        )}
        <p
          className="mt-3 text-lg font-semibold leading-relaxed text-foreground sm:text-xl"
          lang="it"
        >
          <InteractiveItalianText
            text={before}
            fullSentence={exercise.sentenceWithBlank.replace(
              "___",
              selectedOption ?? "___"
            )}
            sentenceHr={exercise.cueCroatian}
          />
          <span
            className={cn(
              "mx-1 inline-flex min-w-20 items-center justify-center rounded-xl border-b-2 px-3 py-0.5 text-center font-bold transition-colors",
              selectedOption
                ? "border-primary bg-accent text-primary"
                : "border-dashed border-muted-foreground/50 bg-secondary text-muted-foreground"
            )}
          >
            {selectedOption ?? "___"}
          </span>
          <InteractiveItalianText
            text={after}
            fullSentence={exercise.sentenceWithBlank.replace(
              "___",
              selectedOption ?? "___"
            )}
            sentenceHr={exercise.cueCroatian}
          />
        </p>
        <p className="mt-2.5 text-sm text-muted-foreground">
          {exercise.cueCroatian}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {exercise.options.map((opt, idx) => {
          const isSelected = selectedOption === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => {
                playTilePop();
                triggerHaptic("tap");
                onSelectOption(opt);
              }}
              lang="it"
              className={cn(
                "flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-b-4 px-4 py-3 text-base font-semibold transition-all",
                isSelected
                  ? "border-primary bg-accent text-primary shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/50 active:translate-y-0.5"
              )}
            >
              <span className="flex-1 text-center">{opt}</span>
              {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ListenSelectCard({
  exercise,
  disabled,
  selectedOption,
  onSelectOption,
  onSwitchNoAudio,
}: {
  exercise: ListenSelectExercise;
  disabled: boolean;
  selectedOption: string | null;
  onSelectOption: (value: string) => void;
  onSwitchNoAudio: () => void;
}) {
  const [playingRate, setPlayingRate] = React.useState<number | null>(null);
  const playingRateRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    playingRateRef.current = playingRate;
  }, [playingRate]);

  React.useEffect(() => {
    setPlayingRate(null);
    return () => {
      if (playingRateRef.current !== null) {
        stopItalianSpeech();
      }
    };
  }, [exercise.id]);

  const playAudio = (rate: 1.0 | 0.75) => {
    if (playingRate === rate) {
      stopItalianSpeech();
      setPlayingRate(null);
      return;
    }
    void speakItalian(exercise.audioTextItalian, {
      rate,
      onStart: () => setPlayingRate(rate),
      onEnd: () => setPlayingRate(null),
      onError: () => setPlayingRate(null),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => playAudio(1.0)}
            aria-label="Poslušaj rečenicu normalnom brzinom"
            className={cn(
              "relative inline-flex size-16 items-center justify-center rounded-2xl border border-b-4 transition-all active:translate-y-0.5",
              playingRate === 1.0
                ? "border-emerald-900/40 bg-primary text-primary-foreground"
                : "border-primary/30 bg-accent text-primary hover:bg-primary hover:text-primary-foreground"
            )}
          >
            <Volume2 aria-hidden="true" className="size-7" />
            <KeycapBadge className="absolute -bottom-2 bg-card text-foreground">
              Space
            </KeycapBadge>
          </button>

          <button
            type="button"
            onClick={() => playAudio(0.75)}
            aria-label="Poslušaj usporeno"
            className={cn(
              "inline-flex h-14 items-center gap-2 rounded-2xl border border-b-4 px-4 text-sm font-semibold transition-all active:translate-y-0.5",
              playingRate === 0.75
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary text-foreground hover:bg-accent"
            )}
          >
            <Turtle aria-hidden="true" className="size-5" />
            <span>0.75×</span>
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Dodirni zvučnik i odaberi točan hrvatski prijevod
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={onSwitchNoAudio}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-secondary/60 px-4 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-accent"
        >
          <VolumeX aria-hidden="true" className="size-4 text-muted-foreground" />
          <span>Ne mogu sada slušati</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {exercise.options.map((opt, idx) => {
          const isSelected = selectedOption === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => {
                playTilePop();
                triggerHaptic("tap");
                onSelectOption(opt);
              }}
              className={cn(
                "flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-4 py-3 text-left text-sm font-semibold transition-all sm:text-base",
                isSelected
                  ? "border-primary bg-accent text-primary shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/50 active:translate-y-0.5"
              )}
            >
              <span>{opt}</span>
              {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReadSelectCard({
  exercise,
  disabled,
  selectedOption,
  onSelectOption,
}: {
  exercise: ReadSelectExercise;
  disabled: boolean;
  selectedOption: string | null;
  onSelectOption: (value: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
          <BookOpen aria-hidden="true" className="size-3.5" />
          <span>Bez zvuka · čitanje</span>
        </span>
        <p
          className="mt-3 text-lg font-semibold leading-snug text-foreground sm:text-xl"
          lang="it"
        >
          <InteractiveItalianText text={exercise.italianText} />
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Pročitaj talijansku rečenicu i odaberi točan hrvatski prijevod
        </p>
      </div>

      <div className="space-y-2.5">
        {exercise.options.map((opt, idx) => {
          const isSelected = selectedOption === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => {
                playTilePop();
                triggerHaptic("tap");
                onSelectOption(opt);
              }}
              className={cn(
                "flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-4 py-3 text-left text-sm font-semibold transition-all sm:text-base",
                isSelected
                  ? "border-primary bg-accent text-primary shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/50 active:translate-y-0.5"
              )}
            >
              <span>{opt}</span>
              {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DialogueChoiceCard({
  exercise,
  disabled,
  selectedOption,
  onSelectOption,
}: {
  exercise: DialogueChoiceExercise;
  disabled: boolean;
  selectedOption: string | null;
  onSelectOption: (value: string) => void;
}) {
  const [isPlayingContext, setIsPlayingContext] = React.useState(false);
  const isPlayingContextRef = React.useRef(false);

  React.useEffect(() => {
    isPlayingContextRef.current = isPlayingContext;
  }, [isPlayingContext]);

  React.useEffect(() => {
    setIsPlayingContext(false);
    return () => {
      if (isPlayingContextRef.current) {
        stopItalianSpeech();
      }
    };
  }, [exercise.id]);

  const handlePlayContext = () => {
    if (isPlayingContext) {
      stopItalianSpeech();
      setIsPlayingContext(false);
      return;
    }
    void speakItalian(exercise.contextItalian, {
      rate: 1.0,
      onStart: () => setIsPlayingContext(true),
      onEnd: () => setIsPlayingContext(false),
      onError: () => setIsPlayingContext(false),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <MessageCircle aria-hidden="true" className="size-3.5 text-primary" />
          <span>Situacija</span>
        </div>
        {exercise.setting && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {exercise.setting}
          </p>
        )}

        {/* Chat Bubble */}
        <div className="mt-4 flex items-start gap-2.5">
          <button
            type="button"
            onClick={handlePlayContext}
            aria-label={
              isPlayingContext
                ? "Zaustavi zvuk sugovornika"
                : "Poslušaj sugovornika"
            }
            className={cn(
              "mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors",
              isPlayingContext
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary text-primary hover:bg-accent"
            )}
          >
            <Volume2 aria-hidden="true" className="size-4" />
          </button>
          <div className="rounded-2xl rounded-tl-sm border border-border/80 bg-secondary/60 px-4 py-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {exercise.contextSpeaker}
            </div>
            <p className="mt-0.5 text-base font-semibold text-foreground" lang="it">
              <InteractiveItalianText
                text={exercise.contextItalian}
                sentenceHr={exercise.contextCroatian}
              />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {exercise.contextCroatian}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {exercise.replySpeaker} odgovara:
        </div>
        {exercise.options.map((opt, idx) => {
          const isSelected = selectedOption === opt;
          return (
            <div
              key={opt}
              className={cn(
                "flex items-center gap-2 rounded-2xl border border-b-4 p-1.5 transition-all",
                isSelected
                  ? "border-primary bg-accent shadow-xs"
                  : "border-border bg-card hover:border-primary/40"
              )}
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  playTilePop();
                  triggerHaptic("tap");
                  onSelectOption(opt);
                }}
                lang="it"
                className="flex min-h-12 flex-1 items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold text-foreground sm:text-base"
              >
                <span>{opt}</span>
                {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
              </button>
              <button
                type="button"
                onClick={() => speakItalian(opt, { rate: 1.0 })}
                aria-label={`Poslušaj opciju: ${opt}`}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-primary"
              >
                <Volume2 aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TypeOpenCard({
  exercise,
  disabled,
  typedAnswer,
  onChangeTypedAnswer,
  noAudioMode,
}: {
  exercise: TypeOpenExercise;
  disabled: boolean;
  typedAnswer: string;
  onChangeTypedAnswer: (value: string) => void;
  noAudioMode: boolean;
}) {
  const [showHint, setShowHint] = React.useState(false);

  React.useEffect(() => {
    setShowHint(false);
  }, [exercise.id]);

  return (
    <div className="space-y-4">
      <div className="parla-card rounded-2xl bg-card p-5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
          <PenLine aria-hidden="true" className="size-3.5" />
          <span>Napiši odgovor na talijanskom</span>
        </div>
        <p className="mt-3 font-brand-serif text-lg font-bold leading-snug text-foreground sm:text-xl">
          {exercise.taskPromptHr}
        </p>
      </div>

      <div className="space-y-2.5">
        <textarea
          value={typedAnswer}
          onChange={(e) => onChangeTypedAnswer(e.target.value)}
          disabled={disabled}
          rows={3}
          lang="it"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Napiši svoj odgovor na talijanskom..."
          aria-label="Odgovor na talijanskom"
          className="w-full resize-none rounded-2xl border-2 border-border bg-card px-4 py-3 text-base font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-60"
        />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {showHint ? (
              <EyeOff aria-hidden="true" className="size-3.5" />
            ) : (
              <Eye aria-hidden="true" className="size-3.5" />
            )}
            <span>{showHint ? "Sakrij primjer" : "Pokaži primjer"}</span>
          </button>
        </div>

        {showHint && (
          <div className="rounded-2xl border border-border/80 bg-secondary/50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Primjer odgovora
              </span>
              {!noAudioMode && (
                <button
                  type="button"
                  onClick={() =>
                    speakItalian(exercise.sampleAnswerIt, { rate: 0.9 })
                  }
                  aria-label="Poslušaj primjer odgovora"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-primary hover:bg-accent"
                >
                  <Volume2 aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
            <p className="mt-1 font-semibold text-foreground" lang="it">
              <InteractiveItalianText
                text={exercise.sampleAnswerIt}
                sentenceHr={exercise.sampleAnswerHr ?? exercise.taskPromptHr}
              />
            </p>
            {exercise.sampleAnswerHr && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {exercise.sampleAnswerHr}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ExerciseRenderer({
  exercise,
  disabled,
  selectedOption,
  onSelectOption,
  onChangeTokens,
  onMatchPairsComplete,
  onSpeechEvaluated,
  speakFallbackMode,
  onSwitchSpeakFallback,
  noAudioMode,
  onSwitchNoAudio,
  typedAnswer = "",
  onChangeTypedAnswer,
}: ExerciseRendererProps) {
  switch (exercise.type) {
    case "match_pairs":
      return (
        <MatchPairsCard
          exercise={exercise}
          disabled={disabled}
          noAudioMode={noAudioMode}
          onComplete={onMatchPairsComplete}
        />
      );
    case "word_bank":
      return (
        <WordBankCard
          exercise={exercise}
          disabled={disabled}
          onChangeTokens={onChangeTokens}
        />
      );
    case "fill_blank":
      return (
        <FillBlankCard
          exercise={exercise}
          disabled={disabled}
          selectedOption={selectedOption}
          onSelectOption={onSelectOption}
        />
      );
    case "listen_select":
      return (
        <ListenSelectCard
          exercise={exercise}
          disabled={disabled}
          selectedOption={selectedOption}
          onSelectOption={onSelectOption}
          onSwitchNoAudio={onSwitchNoAudio}
        />
      );
    case "read_select":
      return (
        <ReadSelectCard
          exercise={exercise}
          disabled={disabled}
          selectedOption={selectedOption}
          onSelectOption={onSelectOption}
        />
      );
    case "dialogue_choice":
      return (
        <DialogueChoiceCard
          exercise={exercise}
          disabled={disabled}
          selectedOption={selectedOption}
          onSelectOption={onSelectOption}
        />
      );
    case "speak_mic":
      return (
        <SpeakMicCard
          exercise={exercise}
          disabled={disabled}
          onSpeechEvaluated={onSpeechEvaluated}
          onFallbackSelectionChange={onChangeTokens}
          fallbackMode={speakFallbackMode}
          onSwitchToFallback={onSwitchSpeakFallback}
        />
      );
    case "type_open":
      return (
        <TypeOpenCard
          exercise={exercise}
          disabled={disabled}
          typedAnswer={typedAnswer}
          onChangeTypedAnswer={onChangeTypedAnswer ?? (() => {})}
          noAudioMode={noAudioMode}
        />
      );
  }
}
