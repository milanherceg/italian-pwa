"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Flame,
  Loader2,
  RotateCcw,
  Volume2,
  XCircle,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import { speakItalian } from "@/lib/audio/italian-tts";
import { playCorrectChime, playErrorThud } from "@/lib/audio/sfx";
import {
  FALSE_FRIENDS,
  type FalseFriendItem,
} from "@/lib/curriculum/false-friends";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { recordReviewActivity, saveReaderTokenToSrs } from "@/lib/study-db";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

interface FalseFriendsTabProps {
  noAudioMode: boolean;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function FalseFriendsTab({ noAudioMode }: FalseFriendsTabProps) {
  const { settings } = useSettings();
  const [mode, setMode] = React.useState<"browse" | "quiz">("browse");
  const [levelFilter, setLevelFilter] = React.useState<"all" | CefrLevel>("all");

  // Browse state
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [srsError, setSrsError] = React.useState<string | null>(null);

  // Quiz state
  const [quizLength, setQuizLength] = React.useState<8 | 12>(8);
  const [quizQueue, setQuizQueue] = React.useState<FalseFriendItem[]>([]);
  const [quizIndex, setQuizIndex] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<number | null>(
    null
  );
  const [shuffledOptions, setShuffledOptions] = React.useState<
    Array<{ text: string; isCorrect: boolean }>
  >([]);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [quizFinished, setQuizFinished] = React.useState(false);

  const filteredItems = React.useMemo(() => {
    if (levelFilter === "all") return FALSE_FRIENDS;
    return FALSE_FRIENDS.filter((item) => item.cefrLevel === levelFilter);
  }, [levelFilter]);

  const prepareQuestionOptions = React.useCallback((item: FalseFriendItem) => {
    const opts = item.quizOptionsHr.map((text, idx) => ({
      text,
      isCorrect: idx === item.quizCorrectIndex,
    }));
    setShuffledOptions(shuffleArray(opts));
  }, []);

  const startQuiz = React.useCallback(
    (len: 8 | 12 = quizLength) => {
      const picked = shuffleArray(FALSE_FRIENDS).slice(0, len);
      setQuizQueue(picked);
      setQuizIndex(0);
      setSelectedOption(null);
      setCorrectCount(0);
      setQuizFinished(false);
      if (picked[0]) {
        prepareQuestionOptions(picked[0]);
      }
      setMode("quiz");
    },
    [prepareQuestionOptions, quizLength]
  );

  const handleSpeak = (text: string) => {
    if (noAudioMode) return;
    speakItalian(text, { rate: settings.defaultPlaybackSpeed ?? 0.9 });
  };

  const handleSaveToSrs = async (item: FalseFriendItem) => {
    if (savedIds[item.id] || savingId === item.id) return;
    setSavingId(item.id);
    setSrsError(null);
    try {
      await saveReaderTokenToSrs({
        lemma: item.lemma,
        surface: item.italianWord,
        contextualMeaning: `${item.trueCroatian} (NE: ${item.trapCroatian})`,
        contextSentence: item.exampleItalian,
        grammarNote: "lažni prijatelj",
        exampleIt: item.exampleItalian,
        exampleHr: item.exampleCroatian,
        sourceLabel: "Lažni prijatelji",
      });
      setSavedIds((prev) => ({ ...prev, [item.id]: true }));
    } catch (err) {
      setSrsError(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingId(null);
    }
  };

  const currentQuizItem = quizQueue[quizIndex];

  const handleAnswerQuiz = (optIndex: number) => {
    if (selectedOption !== null || !currentQuizItem) return;
    setSelectedOption(optIndex);
    const chosen = shuffledOptions[optIndex];
    if (chosen?.isCorrect) {
      setCorrectCount((c) => c + 1);
      playCorrectChime();
      triggerHaptic("correct");
    } else {
      playErrorThud();
      triggerHaptic("error");
      recordWeakSpot({
        category: "rijec",
        italianTarget: currentQuizItem.italianWord,
        croatianCue: `${currentQuizItem.trueCroatian} (pazi: nije "${currentQuizItem.trapCroatian}")`,
        hintOrOptions: [...currentQuizItem.quizOptionsHr],
        whyExplanation: currentQuizItem.explanationHr,
        sourceLabel: "Lažni prijatelji",
      });
    }
  };

  const handleNextQuizQuestion = () => {
    const nextIdx = quizIndex + 1;
    if (nextIdx >= quizQueue.length) {
      triggerHaptic("complete");
      setQuizFinished(true);
      const mins = Math.max(1, Math.round((quizQueue.length * 12) / 60));
      void recordReviewActivity({
        deltaReviews: quizQueue.length,
        addedMinutes: mins,
      });
      recordSkillActivity("srs", mins);
      return;
    }
    setQuizIndex(nextIdx);
    setSelectedOption(null);
    const nextItem = quizQueue[nextIdx];
    if (nextItem) {
      prepareQuestionOptions(nextItem);
    }
  };

  useDrillShortcuts({
    enabled: mode === "quiz" && !quizFinished && Boolean(currentQuizItem),
    onSelectOption: (idx) => {
      if (selectedOption !== null) return;
      if (idx >= 0 && idx < shuffledOptions.length) {
        triggerHaptic("tap");
        handleAnswerQuiz(idx);
      }
    },
    onPrimaryAction: () => {
      if (selectedOption !== null) {
        handleNextQuizQuestion();
      }
    },
    onPlayAudio: () => {
      if (currentQuizItem) {
        handleSpeak(currentQuizItem.italianWord);
      }
    },
  });

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-mode Switcher: Browse vs Quiz */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Način rada za lažne prijatelje"
          className="inline-flex rounded-2xl border border-border/80 bg-card/90 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "browse"}
            onClick={() => setMode("browse")}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-semibold transition-colors",
              mode === "browse"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Pregled kartica ({FALSE_FRIENDS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "quiz"}
            onClick={() => {
              if (quizQueue.length === 0) {
                startQuiz(quizLength);
              } else {
                setMode("quiz");
              }
            }}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-semibold transition-colors",
              mode === "quiz"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Kviz ({quizLength} pitanja)
          </button>
        </div>

        {mode === "browse" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", ...CEFR_LEVELS] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={cn(
                  "min-h-8 rounded-full border px-2.5 text-xs font-medium transition-colors",
                  levelFilter === lvl
                    ? "border-primary/60 bg-accent text-primary"
                    : "border-transparent bg-secondary/70 text-muted-foreground hover:text-foreground"
                )}
              >
                {lvl === "all" ? "Sve" : lvl}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {([8, 12] as const).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => {
                  setQuizLength(len);
                  startQuiz(len);
                }}
                className={cn(
                  "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                  quizLength === len
                    ? "border-primary bg-accent text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {len} pitanja
              </button>
            ))}
          </div>
        )}
      </div>

      {srsError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {srsError}
        </div>
      )}

      {/* BROWSE MODE */}
      {mode === "browse" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const isSaved = Boolean(savedIds[item.id]);
            const isSaving = savingId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3.5 rounded-3xl border border-black/[0.06] bg-white/85 p-5 shadow-xs backdrop-blur-md transition-colors hover:border-primary/30 dark:border-white/[0.08] dark:bg-[#121D19]/85"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3
                          lang="it"
                          className="font-serif text-xl font-semibold text-foreground"
                        >
                          {item.italianWord}
                        </h3>
                        <Badge variant="accent" className="text-[11px]">
                          {item.cefrLevel}
                        </Badge>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={noAudioMode}
                      onClick={() => handleSpeak(item.italianWord)}
                      aria-label={`Izgovori ${item.italianWord}`}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-primary transition-colors hover:bg-accent disabled:opacity-40"
                    >
                      <Volume2 aria-hidden="true" className="size-4" />
                    </button>
                  </div>

                  {/* Warning Badge: Ne znači... */}
                  <div className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                    <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Ne znači: {item.trapCroatian}</span>
                  </div>

                  {/* True Meaning */}
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      Pravo značenje: {item.trueCroatian}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      (“{item.trapCroatian}” ={" "}
                      <span lang="it" className="font-medium text-foreground">
                        {item.trueItalianForTrap}
                      </span>
                      )
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.explanationHr}
                  </p>

                  {/* Example Sentence */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/70 bg-background/65 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p lang="it" className="text-xs font-medium text-foreground">
                        {item.exampleItalian}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {item.exampleCroatian}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={noAudioMode}
                      onClick={() => handleSpeak(item.exampleItalian)}
                      aria-label="Poslušaj rečenicu"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-accent disabled:opacity-40"
                    >
                      <Volume2 aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex justify-end border-t border-border/50 pt-2.5">
                  <Button
                    size="sm"
                    variant={isSaved ? "secondary" : "outline"}
                    disabled={isSaved || isSaving}
                    onClick={() => void handleSaveToSrs(item)}
                    className={cn(
                      isSaved && "border-primary/30 bg-accent text-primary"
                    )}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                        <span>Spremanje…</span>
                      </>
                    ) : isSaved ? (
                      <>
                        <BookmarkCheck aria-hidden="true" className="size-3.5" />
                        <span>Spremljeno ✓</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus aria-hidden="true" className="size-3.5" />
                        <span>Spremi riječ</span>
                      </>
                    )}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* QUIZ MODE */}
      {mode === "quiz" && quizFinished && (
        <section className="mx-auto flex w-full max-w-xl flex-col items-center rounded-3xl border border-black/[0.06] bg-white/85 p-6 text-center shadow-sm backdrop-blur-md dark:border-white/[0.08] dark:bg-[#121D19]/85">
          <span className="flex size-14 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
            <CheckCircle2 aria-hidden="true" className="size-8" />
          </span>
          <h2 className="mt-3 font-serif text-2xl font-semibold text-foreground">
            Kviz završen!
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Točno si odgovorio/la na {correctCount} od {quizQueue.length} pitanja.
          </p>

          <div className="mt-5 grid w-full grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-background/70 p-4">
              <p className="text-xs text-muted-foreground">Točnost</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {Math.round((correctCount / Math.max(1, quizQueue.length)) * 100)}%
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
              <p className="text-xs text-emerald-800 dark:text-emerald-200">
                Osvojeni XP
              </p>
              <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                <Flame aria-hidden="true" className="size-5" />+{correctCount * 10}
              </p>
            </div>
          </div>

          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
            <Button
              size="lg"
              onClick={() => startQuiz(quizLength)}
              className="flex-1"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Novi kviz</span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setMode("browse")}
              className="flex-1"
            >
              Pregled kartica
            </Button>
          </div>
        </section>
      )}

      {mode === "quiz" && !quizFinished && currentQuizItem && (
        <section className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-3xl border border-black/[0.06] bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:border-white/[0.08] dark:bg-[#121D19]/85">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Pitanje {quizIndex + 1} / {quizQueue.length}
            </span>
            <Badge variant="accent">{currentQuizItem.cefrLevel}</Badge>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{
                width: `${Math.round(((quizIndex + 1) / quizQueue.length) * 100)}%`,
              }}
            />
          </div>

          <div className="flex items-start justify-between gap-3 pt-1">
            <h2 className="font-serif text-lg font-semibold leading-snug text-foreground sm:text-xl">
              {currentQuizItem.quizQuestionHr}
            </h2>
            <button
              type="button"
              disabled={noAudioMode}
              onClick={() => handleSpeak(currentQuizItem.italianWord)}
              aria-label="Poslušaj riječ"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary hover:bg-accent disabled:opacity-40"
            >
              <Volume2 aria-hidden="true" className="size-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {shuffledOptions.map((opt, idx) => {
              const isChosen = selectedOption === idx;
              const isRevealed = selectedOption !== null;
              const isRight = opt.isCorrect;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isRevealed}
                  onClick={() => handleAnswerQuiz(idx)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-all",
                    !isRevealed &&
                      "border-border bg-background/70 hover:border-primary/50 hover:bg-accent/50",
                    isRevealed &&
                      isRight &&
                      "border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200",
                    isRevealed &&
                      isChosen &&
                      !isRight &&
                      "border-destructive bg-destructive/12 text-destructive",
                    isRevealed && !isChosen && !isRight && "opacity-55"
                  )}
                >
                  <span>{opt.text}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {!isRevealed && idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
                    {isRevealed && isRight && (
                      <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
                    )}
                    {isRevealed && isChosen && !isRight && (
                      <XCircle aria-hidden="true" className="size-4 shrink-0 text-destructive" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Feedback Drawer */}
          {selectedOption !== null && (
            <div className="mt-1 flex flex-col gap-3 rounded-2xl border border-border/80 bg-secondary/45 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {shuffledOptions[selectedOption]?.isCorrect
                      ? "Točno! Izvrsno prepoznato."
                      : `Pazi na zamku — '${currentQuizItem.italianWord}' znači: ${currentQuizItem.trueCroatian}`}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {currentQuizItem.explanationHr}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={noAudioMode}
                  onClick={() => handleSpeak(currentQuizItem.exampleItalian)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline disabled:opacity-40"
                >
                  <Volume2 aria-hidden="true" className="size-3.5" />
                  <span>Poslušaj primjer</span>
                </button>

                <Button size="sm" onClick={handleNextQuizQuestion}>
                  <span>
                    {quizIndex + 1 >= quizQueue.length ? "Završi kviz" : "Dalje"}
                  </span>
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
