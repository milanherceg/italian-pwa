"use client";

import * as React from "react";
import {
  BookOpen,
  Check,
  MessageCircle,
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
  WordBankExercise,
} from "@/lib/lesson/buildExerciseQueue";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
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
  const [selectedIt, setSelectedIt] = React.useState<string | null>(null);
  const [selectedHr, setSelectedHr] = React.useState<string | null>(null);
  const [matchedIds, setMatchedIds] = React.useState<string[]>([]);
  const [wrongPair, setWrongPair] = React.useState<{
    it: string;
    hr: string;
  } | null>(null);
  const [mistakes, setMistakes] = React.useState(0);

  // Deterministically order right column differently from left column
  const shuffledRight = React.useMemo(() => {
    const arr = [...exercise.pairs];
    if (arr.length > 2) {
      return [...arr.slice(2), arr[0], arr[1]].reverse();
    }
    return arr.reverse();
  }, [exercise.pairs]);

  React.useEffect(() => {
    setSelectedIt(null);
    setSelectedHr(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMistakes(0);
  }, [exercise.id]);

  const checkPair = (itId: string, hrId: string) => {
    if (itId === hrId) {
      playTilePop();
      triggerHaptic("tap");
      const nextMatched = [...matchedIds, itId];
      setMatchedIds(nextMatched);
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
    if (disabled || matchedIds.includes(id) || wrongPair) return;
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
    if (disabled || matchedIds.includes(id) || wrongPair) return;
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
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2.5">
          {exercise.pairs.map((pair) => {
            const isMatched = matchedIds.includes(pair.id);
            const isSelected = selectedIt === pair.id;
            const isWrong = wrongPair?.it === pair.id;
            return (
              <button
                key={`it-${pair.id}`}
                type="button"
                disabled={disabled || isMatched}
                onClick={() => handleTapItalian(pair.id, pair.italian)}
                lang="it"
                className={cn(
                  "flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-3.5 py-2.5 text-left text-sm font-semibold transition-all",
                  isMatched
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 opacity-70 dark:text-emerald-300"
                    : isWrong
                      ? "animate-tactile-shake border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : isSelected
                        ? "border-primary bg-accent text-primary shadow-xs"
                        : "border-border bg-card text-foreground hover:border-primary/40 active:translate-y-0.5"
                )}
              >
                <span className="min-w-0 flex-1 break-words">{pair.italian}</span>
                {isMatched ? (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <Volume2
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {shuffledRight.map((pair) => {
            const isMatched = matchedIds.includes(pair.id);
            const isSelected = selectedHr === pair.id;
            const isWrong = wrongPair?.hr === pair.id;
            return (
              <button
                key={`hr-${pair.id}`}
                type="button"
                disabled={disabled || isMatched}
                onClick={() => handleTapCroatian(pair.id)}
                className={cn(
                  "flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl border border-b-4 px-3.5 py-2.5 text-left text-sm font-medium transition-all",
                  isMatched
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 opacity-70 dark:text-emerald-300"
                    : isWrong
                      ? "animate-tactile-shake border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : isSelected
                        ? "border-primary bg-accent text-primary shadow-xs"
                        : "border-border bg-card text-foreground hover:border-primary/40 active:translate-y-0.5"
                )}
              >
                <span className="min-w-0 flex-1 break-words">{pair.croatian}</span>
                {isMatched && (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            );
          })}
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
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Prevedi na talijanski
        </div>
        <p className="mt-2 text-lg font-semibold leading-snug text-foreground sm:text-xl">
          {exercise.cueCroatian}
        </p>
      </div>

      {/* Answer Tray */}
      <div className="min-h-[72px] rounded-2xl border-2 border-dashed border-border bg-secondary/35 p-3">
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
                className="inline-flex min-h-11 items-center rounded-xl border border-primary/40 border-b-4 bg-card px-3.5 text-sm font-semibold text-foreground shadow-xs transition-all active:translate-y-0.5"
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
                "inline-flex min-h-11 items-center rounded-xl border border-b-4 px-3.5 text-sm font-semibold transition-all",
                isUsed
                  ? "border-border/40 bg-secondary/40 text-transparent select-none"
                  : "border-border bg-card text-foreground shadow-xs hover:border-primary/40 hover:bg-accent/40 active:translate-y-0.5"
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
          {before}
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
          {after}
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
          {exercise.italianText}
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
              {exercise.contextItalian}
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
  }
}
