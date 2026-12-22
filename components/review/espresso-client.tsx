"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  TimerOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { useSettings } from "@/components/providers/SettingsProvider";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  speakItalian,
  stopItalianSpeech,
  type TtsPlaybackRate,
} from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import { getTabCache } from "@/lib/cache/tab-cache";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import {
  buildEspressoSprint,
  type EspressoSprintItem,
  type EspressoSrsSeed,
} from "@/lib/review/espresso-builder";
import { recordReviewActivity } from "@/lib/study-db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

const TARGET_SECONDS = 90;

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function EspressoClient() {
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  const [items, setItems] = React.useState<EspressoSprintItem[]>(() => {
    const cachedReview = getTabCache<{
      cards?: Array<{
        id: string;
        front_italian: string;
        back_english: string;
      }>;
    }>("review");
    const srsSeeds: EspressoSrsSeed[] = (cachedReview?.data?.cards ?? [])
      .slice(0, 12)
      .map((c) => ({
        id: c.id,
        front_italian: c.front_italian,
        back_english: c.back_english,
      }));
    return buildEspressoSprint({
      activeLevel,
      srsSeeds,
      noAudioMode: false,
    });
  });
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [correctCount, setCorrectCount] = React.useState(0);

  // Answer state
  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );
  const [builtTileIndices, setBuiltTileIndices] = React.useState<number[]>([]);
  const [answered, setAnswered] = React.useState<boolean>(false);
  const [wasCorrect, setWasCorrect] = React.useState<boolean>(false);

  // Timer state (90s pace ring, optional & non-punitive)
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [timerPaused, setTimerPaused] = React.useState(false);
  const [timerHidden, setTimerHidden] = React.useState(false);

  // Completion state
  const [completed, setCompleted] = React.useState(false);
  const [savingActivity, setSavingActivity] = React.useState(false);
  const activitySavedRef = React.useRef(false);

  const startNewSprint = React.useCallback(() => {
    stopItalianSpeech();
    const cachedReview = getTabCache<{
      cards?: Array<{
        id: string;
        front_italian: string;
        back_english: string;
      }>;
    }>("review");
    const srsSeeds: EspressoSrsSeed[] = (cachedReview?.data?.cards ?? [])
      .slice(0, 12)
      .map((c) => ({
        id: c.id,
        front_italian: c.front_italian,
        back_english: c.back_english,
      }));

    const sprint = buildEspressoSprint({
      activeLevel,
      srsSeeds,
      noAudioMode,
    });
    setItems(sprint);
    setCurrentIndex(0);
    setCorrectCount(0);
    setSelectedOption(null);
    setBuiltTileIndices([]);
    setAnswered(false);
    setWasCorrect(false);
    setElapsedSeconds(0);
    setTimerPaused(false);
    setCompleted(false);
    activitySavedRef.current = false;
  }, [activeLevel, noAudioMode]);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  // Tick timer
  React.useEffect(() => {
    if (completed || timerPaused || timerHidden || items.length === 0) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [completed, timerPaused, timerHidden, items.length]);

  const currentItem = items[currentIndex] ?? null;

  // Auto-play audio for audio_comprehension item
  React.useEffect(() => {
    if (
      !completed &&
      !answered &&
      currentItem?.kind === "audio_comprehension" &&
      !noAudioMode
    ) {
      void speakItalian(currentItem.italianAudioText, {
        rate: (settings.defaultPlaybackSpeed as TtsPlaybackRate) ?? 1.0,
      });
    }
  }, [currentItem, completed, answered, noAudioMode, settings.defaultPlaybackSpeed]);

  const speakText = React.useCallback(
    (text: string) => {
      if (noAudioMode) return;
      void speakItalian(text, {
        rate: (settings.defaultPlaybackSpeed as TtsPlaybackRate) ?? 1.0,
      });
    },
    [noAudioMode, settings.defaultPlaybackSpeed]
  );

  const handleSelectOption = React.useCallback(
    (opt: string) => {
      if (answered || !currentItem || currentItem.kind === "sentence_build") {
        return;
      }
      const isRight = opt === currentItem.correctAnswer;
      setSelectedOption(opt);
      setAnswered(true);
      setWasCorrect(isRight);
      if (isRight) {
        setCorrectCount((c) => c + 1);
        triggerHaptic("correct");
      } else {
        triggerHaptic("error");
      }

      if (!noAudioMode) {
        if (currentItem.kind === "vocab") {
          speakText(currentItem.italianSpeakText);
        } else if (currentItem.kind === "verb") {
          speakText(currentItem.completedSentence);
        }
      }
    },
    [answered, currentItem, noAudioMode, speakText]
  );

  const handleToggleTile = (tileIdx: number) => {
    if (answered || currentItem?.kind !== "sentence_build") return;
    triggerHaptic("tap");
    setBuiltTileIndices((prev) =>
      prev.includes(tileIdx)
        ? prev.filter((i) => i !== tileIdx)
        : [...prev, tileIdx]
    );
  };

  const handleCheckSentenceBuild = () => {
    if (answered || currentItem?.kind !== "sentence_build") return;
    const builtWords = builtTileIndices.map((i) => currentItem.tiles[i]!);
    const isRight =
      builtWords.join(" ").toLowerCase() ===
      currentItem.expectedTokens.join(" ").toLowerCase();
    setAnswered(true);
    setWasCorrect(isRight);
    if (isRight) {
      setCorrectCount((c) => c + 1);
      triggerHaptic("correct");
    } else {
      triggerHaptic("error");
    }
    if (!noAudioMode) {
      speakText(currentItem.italianTarget);
    }
  };

  const finishSprint = React.useCallback(async () => {
    setCompleted(true);
    triggerHaptic("complete");
    stopItalianSpeech();

    if (activitySavedRef.current) return;
    activitySavedRef.current = true;

    recordSkillActivity("srs", 2, 1);

    if (isSupabaseConfigured()) {
      setSavingActivity(true);
      try {
        await recordReviewActivity({ deltaReviews: 5, addedMinutes: 2 });
      } catch {
        // Offline queue or unauthenticated fallback already handled safely
      } finally {
        setSavingActivity(false);
      }
    }
  }, []);

  const handleNext = React.useCallback(() => {
    if (!answered) return;
    triggerHaptic("tap");
    stopItalianSpeech();
    if (currentIndex + 1 >= items.length) {
      void finishSprint();
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setBuiltTileIndices([]);
      setAnswered(false);
      setWasCorrect(false);
    }
  }, [answered, currentIndex, items.length, finishSprint]);

  // Keyboard shortcuts: 1-4 for options, Enter to advance
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completed || !currentItem) return;
      if (e.key === "Enter" && answered) {
        e.preventDefault();
        handleNext();
        return;
      }
      if (!answered && currentItem.kind !== "sentence_build") {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentItem.options.length) {
          e.preventDefault();
          handleSelectOption(currentItem.options[idx]!);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [completed, currentItem, answered, handleNext, handleSelectOption]);

  // Pace ring math
  const remaining = Math.max(0, TARGET_SECONDS - elapsedSeconds);
  const ringRatio = Math.max(0, Math.min(1, remaining / TARGET_SECONDS));
  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = ringCircumference * (1 - ringRatio);

  if (completed) {
    const accuracy =
      items.length > 0 ? Math.round((correctCount / items.length) * 100) : 100;
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-6 px-4 py-8">
        <Card className="w-full overflow-hidden border-emerald-500/30 bg-card shadow-md">
          <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Coffee aria-hidden="true" className="size-8" />
            </div>

            <div className="space-y-1.5">
              <Badge variant="accent" className="gap-1">
                <Sparkles aria-hidden="true" className="size-3" />
                +25 XP · Ritam sačuvan
              </Badge>
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Espresso završen za {formatSeconds(elapsedSeconds)}!
              </h1>
              <p className="text-sm text-muted-foreground">
                Kratki sprint je zabilježen kao današnja aktivnost i štiti tvoj
                tjedni ritam.
              </p>
            </div>

            <div className="grid w-full grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-border/70 bg-secondary/50 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Točnost
                </p>
                <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-foreground">
                  {correctCount}/{items.length}
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  {accuracy}%
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-secondary/50 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Vrijeme
                </p>
                <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-foreground">
                  {formatSeconds(elapsedSeconds)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {elapsedSeconds <= 90 ? "Unutar 90 s" : "Vlastiti tempo"}
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-secondary/50 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Nagrada
                </p>
                <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-primary">
                  +25 XP
                </p>
                <p className="flex items-center justify-center gap-1 text-[11px] text-amber-600 dark:text-amber-300">
                  <Flame aria-hidden="true" className="size-3" />
                  Aktivno
                </p>
              </div>
            </div>

            {savingActivity && (
              <p className="text-xs text-muted-foreground">
                Spremam današnju aktivnost…
              </p>
            )}

            <div className="flex w-full flex-col gap-2.5 sm:flex-row">
              <Link href="/today" className="flex-1">
                <Button className="min-h-12 w-full rounded-2xl text-sm">
                  Natrag na Danas
                </Button>
              </Link>
              <Button
                type="button"
                variant="outline"
                onClick={startNewSprint}
                className="min-h-12 flex-1 gap-2 rounded-2xl text-sm"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Još jedan Espresso</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-5 sm:py-8">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <Link href="/today">
          <Button variant="ghost" size="sm" className="gap-1.5 px-2.5">
            <ArrowLeft aria-hidden="true" className="size-4" />
            <span>Danas</span>
          </Button>
        </Link>

        <div className="flex items-center gap-1.5">
          <Coffee aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-400" />
          <span className="text-sm font-semibold text-foreground">
            Espresso runda
          </span>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {currentIndex + 1}/{items.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNoAudioMode(!noAudioMode)}
            aria-label={noAudioMode ? "Uključi zvuk" : "Utišaj zvuk"}
            title={noAudioMode ? "Uključi zvuk" : "Tihi način"}
            className="inline-flex size-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground transition-colors hover:text-foreground"
          >
            {noAudioMode ? (
              <VolumeX aria-hidden="true" className="size-4" />
            ) : (
              <Volume2 aria-hidden="true" className="size-4" />
            )}
          </button>

          {!timerHidden ? (
            <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-card px-2 py-1">
              <button
                type="button"
                onClick={() => setTimerPaused((p) => !p)}
                aria-label={timerPaused ? "Nastavi mjerač" : "Pauziraj mjerač"}
                className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-foreground"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 40 40"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    className="text-border"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="text-amber-500 transition-all duration-500"
                  />
                </svg>
                <span>{formatSeconds(elapsedSeconds)}</span>
                {timerPaused ? (
                  <Play aria-hidden="true" className="size-3 text-muted-foreground" />
                ) : (
                  <Pause aria-hidden="true" className="size-3 text-muted-foreground" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setTimerHidden(true)}
                aria-label="Sakrij mjerač vremena"
                title="Sakrij mjerač"
                className="ml-0.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <TimerOff aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setTimerHidden(false)}
              aria-label="Prikaži mjerač vremena"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground hover:text-foreground"
            >
              <Timer aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      </header>

      {/* Progress dots */}
      <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              idx < currentIndex
                ? "bg-emerald-500"
                : idx === currentIndex
                  ? "bg-amber-500"
                  : "bg-border"
            )}
          />
        ))}
      </div>

      {/* Active Card */}
      {currentItem && (
        <Card className="border-border/80 bg-card shadow-sm">
          <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary">{currentItem.badge}</Badge>
              {currentItem.kind === "vocab" && !noAudioMode && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => speakText(currentItem.italianSpeakText)}
                  className="gap-1.5 text-xs"
                >
                  <Volume2 aria-hidden="true" className="size-3.5" />
                  <span>Izgovori</span>
                </Button>
              )}
            </div>

            {/* 1. Vocab / Phrase */}
            {currentItem.kind === "vocab" && (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    {currentItem.promptLabel}
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
                    {currentItem.promptText}
                  </h2>
                </div>
                <OptionGrid
                  options={currentItem.options}
                  correctAnswer={currentItem.correctAnswer}
                  selectedOption={selectedOption}
                  answered={answered}
                  showKeyboardHints={settings.showKeyboardHints}
                  onSelect={handleSelectOption}
                />
              </>
            )}

            {/* 2. Verb Conjugation */}
            {currentItem.kind === "verb" && (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-primary">
                      {currentItem.infinitive}
                    </span>
                    <span>·</span>
                    <span>{currentItem.person}</span>
                    <span>·</span>
                    <span>{currentItem.tenseLabel}</span>
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
                    <InteractiveItalianText
                      text={
                        answered
                          ? currentItem.completedSentence
                          : currentItem.sentenceWithBlank
                      }
                      fullSentence={currentItem.completedSentence}
                      sentenceHr={currentItem.croatianCue}
                      sourceLabel="Espresso runda"
                    />
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {currentItem.croatianCue}
                  </p>
                </div>
                <OptionGrid
                  options={currentItem.options}
                  correctAnswer={currentItem.correctAnswer}
                  selectedOption={selectedOption}
                  answered={answered}
                  showKeyboardHints={settings.showKeyboardHints}
                  onSelect={handleSelectOption}
                />
              </>
            )}

            {/* 3. Audio Comprehension */}
            {currentItem.kind === "audio_comprehension" && (
              <>
                <div className="flex flex-col items-start gap-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Poslušaj rečenicu i odaberi točan prijevod
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => speakText(currentItem.italianAudioText)}
                    className="min-h-12 gap-2 rounded-2xl px-4 text-sm font-semibold"
                  >
                    <Volume2 aria-hidden="true" className="size-4 text-primary" />
                    <span>Poslušaj ponovno</span>
                  </Button>
                  {answered && (
                    <p className="text-sm font-medium text-foreground">
                      «<InteractiveItalianText
                        text={currentItem.italianAudioText}
                        sourceLabel="Espresso runda"
                      />»
                    </p>
                  )}
                </div>
                <OptionGrid
                  options={currentItem.options}
                  correctAnswer={currentItem.correctAnswer}
                  selectedOption={selectedOption}
                  answered={answered}
                  showKeyboardHints={settings.showKeyboardHints}
                  onSelect={handleSelectOption}
                />
              </>
            )}

            {/* 4. Sentence Build */}
            {currentItem.kind === "sentence_build" && (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Složi talijansku rečenicu
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-foreground">
                    {currentItem.croatianPrompt}
                  </h2>
                </div>

                {/* Built answer tray */}
                <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/40 p-3">
                  {builtTileIndices.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      Dodirni riječi ispod redom…
                    </span>
                  ) : (
                    builtTileIndices.map((tileIdx) => (
                      <button
                        key={`sel-${tileIdx}`}
                        type="button"
                        disabled={answered}
                        onClick={() => handleToggleTile(tileIdx)}
                        className="min-h-9 rounded-xl border border-primary/35 bg-primary/12 px-3 py-1 text-sm font-medium text-foreground transition-transform active:scale-95"
                      >
                        {currentItem.tiles[tileIdx]}
                      </button>
                    ))
                  )}
                </div>

                {/* Available tiles */}
                <div className="flex flex-wrap gap-2">
                  {currentItem.tiles.map((word, idx) => {
                    const used = builtTileIndices.includes(idx);
                    return (
                      <button
                        key={`tile-${idx}-${word}`}
                        type="button"
                        disabled={answered || used}
                        onClick={() => handleToggleTile(idx)}
                        className={cn(
                          "min-h-10 rounded-xl border px-3.5 py-1.5 text-sm font-medium transition-all",
                          used
                            ? "border-border/40 bg-secondary/40 text-transparent select-none"
                            : "border-border bg-card text-foreground hover:border-primary/40 active:scale-95"
                        )}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>

                {!answered && (
                  <Button
                    type="button"
                    disabled={builtTileIndices.length === 0}
                    onClick={handleCheckSentenceBuild}
                    className="min-h-11 rounded-2xl"
                  >
                    Provjeri
                  </Button>
                )}
              </>
            )}

            {/* Feedback & Continue */}
            {answered && (
              <div
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border p-4",
                  wasCorrect
                    ? "border-emerald-500/35 bg-emerald-500/10"
                    : "border-amber-500/35 bg-amber-500/10"
                )}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {wasCorrect ? (
                    <>
                      <Check
                        aria-hidden="true"
                        className="size-4 text-emerald-600 dark:text-emerald-400"
                      />
                      <span className="text-emerald-800 dark:text-emerald-200">
                        Točno!
                      </span>
                    </>
                  ) : (
                    <>
                      <X
                        aria-hidden="true"
                        className="size-4 text-amber-600 dark:text-amber-400"
                      />
                      <span className="text-amber-900 dark:text-amber-200">
                        Točan odgovor:{" "}
                        {currentItem.kind === "sentence_build"
                          ? currentItem.italianTarget
                          : currentItem.correctAnswer}
                      </span>
                    </>
                  )}
                </div>

                {currentItem.kind === "vocab" && currentItem.explanation && (
                  <p className="text-xs text-muted-foreground">
                    {currentItem.explanation}
                  </p>
                )}
                {currentItem.kind === "verb" && currentItem.tip && (
                  <p className="text-xs text-muted-foreground">
                    {currentItem.tip}
                  </p>
                )}

                <Button
                  type="button"
                  onClick={handleNext}
                  className="min-h-11 w-full rounded-xl"
                >
                  {currentIndex + 1 >= items.length ? "Završi sprint" : "Dalje"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function OptionGrid({
  options,
  correctAnswer,
  selectedOption,
  answered,
  showKeyboardHints,
  onSelect,
}: {
  options: readonly string[];
  correctAnswer: string;
  selectedOption: string | null;
  answered: boolean;
  showKeyboardHints: boolean;
  onSelect: (opt: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2.5">
      {options.map((opt, idx) => {
        const isSelected = selectedOption === opt;
        const isCorrect = opt === correctAnswer;
        return (
          <button
            key={`${idx}-${opt}`}
            type="button"
            disabled={answered}
            onClick={() => onSelect(opt)}
            className={cn(
              "flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              !answered &&
                "border-border bg-secondary/35 text-foreground hover:border-primary/45 hover:bg-secondary/70 active:scale-[0.99]",
              answered &&
                isCorrect &&
                "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-100",
              answered &&
                isSelected &&
                !isCorrect &&
                "border-destructive/50 bg-destructive/12 text-destructive",
              answered &&
                !isSelected &&
                !isCorrect &&
                "border-border/50 bg-secondary/20 text-muted-foreground opacity-65"
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {showKeyboardHints && (
                <kbd className="hidden size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card font-mono text-[11px] text-muted-foreground sm:inline-flex">
                  {idx + 1}
                </kbd>
              )}
              <span>{opt}</span>
            </span>
            {answered && isCorrect && (
              <Check
                aria-hidden="true"
                className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              />
            )}
            {answered && isSelected && !isCorrect && (
              <X aria-hidden="true" className="size-4 shrink-0 text-destructive" />
            )}
          </button>
        );
      })}
    </div>
  );
}
