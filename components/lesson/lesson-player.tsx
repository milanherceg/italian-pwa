"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { GrammarGuideSheet } from "@/components/grammar/GrammarGuideSheet";
import { ExerciseRenderer } from "@/components/lesson/exercises/ExerciseRenderer";
import { Button } from "@/components/ui/button";
import {
  isSfxMuted,
  playCompletionTriad,
  playCorrectChime,
  playErrorThud,
  setSfxMuted,
} from "@/lib/audio/sfx";
import { getModuleGrammarGuide } from "@/lib/grammar/module-guides";
import {
  buildExerciseQueue,
  normalizeItalianForCompare,
  type LessonExercise,
} from "@/lib/lesson/buildExerciseQueue";
import type { Lesson } from "@/lib/schemas/lesson";
import {
  completeLessonAndIncrementActivity,
  saveVocabularyCardToSrs,
} from "@/lib/study-db";
import { speakItalian, stopItalianSpeech } from "@/lib/tts";
import { cn } from "@/lib/utils";

interface LessonPlayerProps {
  lesson: Lesson;
  initialStep?: number;
}

interface FeedbackState {
  isCorrect: boolean;
  xpEarned: number;
  correctAnswerDisplay: string;
  whyExplanation?: string;
}

export function LessonPlayer({ lesson }: LessonPlayerProps) {
  const router = useRouter();
  const guide = React.useMemo(
    () => getModuleGrammarGuide(lesson.meta.moduleId, lesson.grammarNote),
    [lesson.meta.moduleId, lesson.grammarNote]
  );

  const initialQueue = React.useMemo(() => buildExerciseQueue(lesson), [lesson]);
  const isL1Lesson =
    lesson.meta.orderIndex === 1 || lesson.meta.lessonId.endsWith(".L1");

  const [phase, setPhase] = React.useState<"warmup" | "playing" | "completed">(
    isL1Lesson ? "warmup" : "playing"
  );
  const [queue, setQueue] = React.useState<LessonExercise[]>(initialQueue);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [requeuedIds, setRequeuedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Per-exercise interaction state
  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );
  const [selectedTokens, setSelectedTokens] = React.useState<string[]>([]);
  const [speakFallbackMode, setSpeakFallbackMode] = React.useState(false);
  const [feedback, setFeedback] = React.useState<FeedbackState | null>(null);
  const [showWhyOnCorrect, setShowWhyOnCorrect] = React.useState(false);

  // Gamification & stats
  const [combo, setCombo] = React.useState(0);
  const [maxCombo, setMaxCombo] = React.useState(0);
  const [bonusXp, setBonusXp] = React.useState(0);
  const [firstPassTotal] = React.useState(initialQueue.length);
  const [firstPassCorrect, setFirstPassCorrect] = React.useState(0);
  const [startedAt] = React.useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

  // UI & audio controls
  const [muted, setMuted] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [guideTab, setGuideTab] = React.useState<
    "ukratko" | "tablica" | "kontrast" | "primjeri" | "zamke"
  >("ukratko");

  // Completion & SRS saving state
  const [savingCompletion, setSavingCompletion] = React.useState(false);
  const [completionSaved, setCompletionSaved] = React.useState(false);
  const [completionError, setCompletionError] = React.useState<string | null>(
    null
  );
  const [savedVocabLemmas, setSavedVocabLemmas] = React.useState<Set<string>>(
    () => new Set()
  );
  const [savingLemma, setSavingLemma] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMuted(isSfxMuted());
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const currentExercise = queue[currentIndex];
  const isReviewRound =
    currentExercise !== undefined && requeuedIds.has(currentExercise.id);
  const progressPercent =
    queue.length > 0
      ? Math.round(
          ((currentIndex + (feedback ? 1 : 0)) / queue.length) * 100
        )
      : 100;

  const resetPerCardState = () => {
    setSelectedOption(null);
    setSelectedTokens([]);
    setSpeakFallbackMode(false);
    setFeedback(null);
    setShowWhyOnCorrect(false);
  };

  const openGuide = (
    tab: "ukratko" | "tablica" | "kontrast" | "primjeri" | "zamke" = "ukratko"
  ) => {
    stopItalianSpeech();
    setGuideTab(tab);
    setGuideOpen(true);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
  };

  const handleExit = () => {
    stopItalianSpeech();
    router.push("/path");
    router.refresh();
  };

  const finalizeLesson = React.useCallback(
    async (finalCorrect: number, finalTotal: number) => {
      const secs = Math.max(15, Math.round((Date.now() - startedAt) / 1000));
      setElapsedSeconds(secs);
      setPhase("completed");
      playCompletionTriad();

      const accuracy =
        finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 100;

      setSavingCompletion(true);
      setCompletionError(null);
      try {
        await completeLessonAndIncrementActivity({
          lessonId: lesson.meta.lessonId,
          lastScore: accuracy,
          estimatedMinutes: Math.max(1, Math.round(secs / 60)),
        });
        setCompletionSaved(true);
      } catch (err) {
        setCompletionError(
          err instanceof Error
            ? err.message
            : "Nije moguće spremiti završetak lekcije."
        );
      } finally {
        setSavingCompletion(false);
      }
    },
    [lesson.meta.lessonId, startedAt]
  );

  const recordOutcome = (
    isCorrect: boolean,
    correctAnswerDisplay: string,
    whyExplanation?: string,
    autoSpeakItalian?: string
  ) => {
    if (isCorrect) {
      playCorrectChime();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo((prev) => Math.max(prev, nextCombo));
      const xp = 10 + (nextCombo >= 3 ? 5 : 0);
      setBonusXp((prev) => prev + xp);

      if (!isReviewRound) {
        setFirstPassCorrect((prev) => prev + 1);
      }

      if (autoSpeakItalian) {
        speakItalian(autoSpeakItalian, { rate: 1.0 });
      }

      setFeedback({
        isCorrect: true,
        xpEarned: xp,
        correctAnswerDisplay,
        whyExplanation,
      });
    } else {
      playErrorThud();
      setCombo(0);

      // Re-queue missed exercise at the end until mastered
      if (currentExercise) {
        setQueue((prev) => [...prev, currentExercise]);
        setRequeuedIds((prev) => {
          const next = new Set(prev);
          next.add(currentExercise.id);
          return next;
        });
      }

      setFeedback({
        isCorrect: false,
        xpEarned: 0,
        correctAnswerDisplay,
        whyExplanation,
      });
    }
  };

  const canCheck = React.useMemo(() => {
    if (!currentExercise || feedback) return false;
    switch (currentExercise.type) {
      case "fill_blank":
      case "listen_select":
      case "dialogue_choice":
        return selectedOption !== null;
      case "word_bank":
        return selectedTokens.length > 0;
      case "speak_mic":
        return speakFallbackMode && selectedTokens.length > 0;
      case "match_pairs":
        return false; // Auto-completes when all pairs are matched
    }
  }, [
    currentExercise,
    feedback,
    selectedOption,
    selectedTokens.length,
    speakFallbackMode,
  ]);

  const handleCheck = () => {
    if (!currentExercise || feedback) return;

    switch (currentExercise.type) {
      case "fill_blank": {
        const ok = selectedOption === currentExercise.answer;
        recordOutcome(
          ok,
          currentExercise.completedSentence,
          currentExercise.whyExplanation,
          ok ? currentExercise.completedSentence : undefined
        );
        break;
      }
      case "listen_select": {
        const ok = selectedOption === currentExercise.answerCroatian;
        recordOutcome(
          ok,
          `${currentExercise.audioTextItalian} — ${currentExercise.answerCroatian}`,
          currentExercise.whyExplanation
        );
        break;
      }
      case "dialogue_choice": {
        const ok = selectedOption === currentExercise.correctReplyItalian;
        recordOutcome(
          ok,
          currentExercise.correctReplyItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.correctReplyItalian : undefined
        );
        break;
      }
      case "word_bank": {
        const assembled = normalizeItalianForCompare(selectedTokens.join(" "));
        const candidates = [
          currentExercise.targetItalian,
          ...currentExercise.acceptableVariants,
        ].map(normalizeItalianForCompare);
        const ok = candidates.includes(assembled);
        recordOutcome(
          ok,
          currentExercise.targetItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.targetItalian : undefined
        );
        break;
      }
      case "speak_mic": {
        if (!speakFallbackMode) return;
        const assembled = normalizeItalianForCompare(selectedTokens.join(" "));
        const candidates = [
          currentExercise.targetItalian,
          ...currentExercise.acceptableVariants,
        ].map(normalizeItalianForCompare);
        const ok = candidates.includes(assembled);
        recordOutcome(
          ok,
          currentExercise.targetItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.targetItalian : undefined
        );
        break;
      }
    }
  };

  const handleContinue = () => {
    stopItalianSpeech();
    if (currentIndex + 1 >= queue.length) {
      void finalizeLesson(firstPassCorrect, firstPassTotal);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    resetPerCardState();
  };

  const handleSaveVocab = async (item: Lesson["vocabulary"][number]) => {
    if (savedVocabLemmas.has(item.lemma) || savingLemma === item.lemma) return;
    setSavingLemma(item.lemma);
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma: item.lemma,
        frontItalian: item.italian,
        backEnglish: item.english,
        contextSentence: item.exampleItalian,
        grammarTag: lesson.meta.grammarTags[0],
      });
      setSavedVocabLemmas((prev) => {
        const next = new Set(prev);
        next.add(item.lemma);
        return next;
      });
    } finally {
      setSavingLemma(null);
    }
  };

  // =========================================================================
  // WARM-UP CARD FOR L1 (5-second Micro-Tip Start)
  // =========================================================================
  if (phase === "warmup") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <header
          className="flex items-center justify-between border-b border-border/70 px-4 pb-3"
          style={{
            paddingTop:
              "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
          }}
        >
          <button
            type="button"
            onClick={handleExit}
            aria-label="Izađi iz lekcije"
            className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {lesson.meta.lessonId} · {lesson.meta.title}
          </span>
          <span className="size-11" aria-hidden="true" />
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
          <div className="rounded-3xl border border-primary/25 bg-card p-6 shadow-sm sm:p-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
              <Zap aria-hidden="true" className="size-3.5" />
              <span>Brzi trik prije starta</span>
            </div>

            <h1 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {guide.microRule.title}
            </h1>

            <div className="mt-4 rounded-2xl border border-border bg-secondary/60 px-4 py-3 font-mono text-sm font-semibold text-primary">
              {guide.microRule.formula}
            </div>

            <div className="mt-4 space-y-2.5">
              {guide.microRule.examples.slice(0, 2).map((ex, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/70 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-foreground" lang="it">
                      {ex.italian}
                    </p>
                    <p className="text-xs text-muted-foreground">{ex.croatian}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakItalian(ex.italian, { rate: 1.0 })}
                    aria-label={`Poslušaj: ${ex.italian}`}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary hover:bg-accent"
                  >
                    <Volume2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => openGuide("ukratko")}
                className="min-h-12 flex-1 gap-2 rounded-2xl"
              >
                <BookOpen aria-hidden="true" className="size-4" />
                <span>Pokaži cijeli vodič</span>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  stopItalianSpeech();
                  setPhase("playing");
                }}
                className="min-h-12 flex-1 gap-2 rounded-2xl border-b-4 border-emerald-900/40 text-base font-bold"
              >
                <span>Kreni na vježbe</span>
              </Button>
            </div>
          </div>
        </main>

        <GrammarGuideSheet
          open={guideOpen}
          onOpenChange={setGuideOpen}
          guide={guide}
          initialTab={guideTab}
        />
      </div>
    );
  }

  // =========================================================================
  // ENERGETIC COMPLETION SCREEN
  // =========================================================================
  if (phase === "completed") {
    const accuracy =
      firstPassTotal > 0
        ? Math.round((firstPassCorrect / firstPassTotal) * 100)
        : 100;
    const baseXp = 50;
    const comboBonus = maxCombo >= 3 ? maxCombo * 5 : 0;
    const totalXp = baseXp + comboBonus;
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    const timeFormatted = `${mins}:${String(secs).padStart(2, "0")}`;

    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
          <div className="rounded-3xl border border-primary/25 bg-card p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
              <Award aria-hidden="true" className="size-8" />
            </div>

            <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-foreground">
              Bravissimo! Lekcija završena
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {lesson.meta.lessonId} · {lesson.meta.title}
            </p>

            {/* Stats Grid */}
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Osvojeni XP
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xl font-extrabold text-foreground">
                  <Zap aria-hidden="true" className="size-4 text-amber-500" />
                  <span>+{totalXp}</span>
                </div>
                {comboBonus > 0 && (
                  <div className="text-[10px] text-muted-foreground">
                    +{comboBonus} niz bonus
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Točnost
                </div>
                <div className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                  {accuracy}%
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-secondary/60 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Vrijeme
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xl font-extrabold tabular-nums text-foreground">
                  <Clock aria-hidden="true" className="size-4 text-primary" />
                  <span>{timeFormatted}</span>
                </div>
              </div>
            </div>

            {completionError && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {completionError}
              </div>
            )}

            {/* Quick SRS Vocab Chips */}
            {lesson.vocabulary.length > 0 && (
              <div className="mt-6 rounded-2xl border border-border bg-background/70 p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Spremi ključne riječi u kartice
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Dodirni za FSRS
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {lesson.vocabulary.slice(0, 6).map((item) => {
                    const isSaved = savedVocabLemmas.has(item.lemma);
                    const isSaving = savingLemma === item.lemma;
                    return (
                      <button
                        key={item.lemma}
                        type="button"
                        disabled={isSaved || isSaving}
                        onClick={() => void handleSaveVocab(item)}
                        className={cn(
                          "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all",
                          isSaved
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent"
                        )}
                      >
                        {isSaved ? (
                          <Check aria-hidden="true" className="size-3.5" />
                        ) : (
                          <Plus aria-hidden="true" className="size-3.5 text-primary" />
                        )}
                        <span lang="it">{item.italian}</span>
                        <span className="text-muted-foreground">
                          · {item.english}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/path"
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-b-4 border-emerald-900/40 bg-primary px-6 text-base font-bold text-primary-foreground shadow-sm transition-all hover:brightness-110 active:translate-y-0.5"
              >
                {savingCompletion
                  ? "Spremanje napretka…"
                  : completionSaved
                    ? "Nastavi stazu"
                    : "Natrag na stazu"}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE INTERACTIVE EXERCISE STREAM
  // =========================================================================
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Bar */}
      <header
        className="shrink-0 border-b border-border/70 bg-card/85 px-4 pb-3 backdrop-blur-xl"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2.5">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Izađi iz lekcije"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>

          {/* Animated Progress Bar */}
          <div className="flex-1">
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3.5 w-full overflow-hidden rounded-full bg-secondary"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${Math.max(6, progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Live Combo Badge */}
          {combo >= 2 && (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
              <Flame aria-hidden="true" className="size-3.5 fill-current" />
              <span>{combo}x niz!</span>
            </div>
          )}

          {/* SFX Mute Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Uključi zvučne efekte" : "Utišaj zvučne efekte"}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {muted ? (
              <VolumeX aria-hidden="true" className="size-4" />
            ) : (
              <Volume2 aria-hidden="true" className="size-4" />
            )}
          </button>

          {/* Vodič Button */}
          <button
            type="button"
            onClick={() => openGuide("ukratko")}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary/70 px-3 text-xs font-bold text-foreground transition-colors hover:bg-accent hover:text-primary"
          >
            <BookOpen aria-hidden="true" className="size-4 text-primary" />
            <span>Vodič</span>
          </button>
        </div>
      </header>

      {/* Main Exercise Body */}
      <main className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-32">
          {isReviewRound && (
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Ponovimo greške</span>
            </div>
          )}

          {currentExercise && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {currentExercise.prompt}
                </h1>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {currentIndex + 1}/{queue.length}
                </span>
              </div>

              <ExerciseRenderer
                exercise={currentExercise}
                disabled={feedback !== null}
                selectedOption={selectedOption}
                onSelectOption={setSelectedOption}
                selectedTokens={selectedTokens}
                onChangeTokens={setSelectedTokens}
                onMatchPairsComplete={(mistakes) => {
                  const ok = mistakes <= 1;
                  recordOutcome(
                    ok,
                    mistakes === 0
                      ? "Svi parovi spojeni bez greške!"
                      : `Spojeno uz ${mistakes} pogrešna pokušaja`,
                    currentExercise.whyExplanation
                  );
                }}
                onSpeechEvaluated={(passed) => {
                  if (currentExercise.type !== "speak_mic") return;
                  recordOutcome(
                    passed,
                    currentExercise.targetItalian,
                    currentExercise.whyExplanation
                  );
                }}
                speakFallbackMode={speakFallbackMode}
                onSwitchSpeakFallback={() => {
                  setSpeakFallbackMode(true);
                  setSelectedTokens([]);
                }}
              />
            </>
          )}
        </div>
      </main>

      {/* Bottom Action Bar OR Instant Feedback Drawer */}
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
            <div className="flex items-center justify-between gap-3">
              <div className="hidden text-xs text-muted-foreground sm:block">
                {bonusXp > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <Sparkles aria-hidden="true" className="size-3.5" />+
                    {bonusXp} XP u ovoj lekciji
                  </span>
                )}
              </div>
              <Button
                type="button"
                disabled={!canCheck}
                onClick={handleCheck}
                className="min-h-12 w-full rounded-2xl border-b-4 border-emerald-900/40 text-base font-bold sm:ml-auto sm:w-auto sm:min-w-44"
              >
                Provjeri
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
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
                        {feedback.isCorrect ? "Točno!" : "Skoro! Točan odgovor:"}
                      </span>
                      {feedback.isCorrect && (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          +{feedback.xpEarned} XP
                        </span>
                      )}
                    </div>

                    {!feedback.isCorrect && (
                      <p
                        className="mt-1 text-sm font-semibold text-foreground"
                        lang="it"
                      >
                        {feedback.correctAnswerDisplay}
                      </p>
                    )}

                    {/* Incorrect: automatically show Zašto? + Otvori pravilo */}
                    {!feedback.isCorrect && feedback.whyExplanation && (
                      <div className="mt-2 rounded-xl border border-rose-500/25 bg-card/90 p-3 text-xs leading-relaxed text-foreground">
                        <span className="font-bold text-rose-700 dark:text-rose-300">
                          Zašto?{" "}
                        </span>
                        <span>{feedback.whyExplanation}</span>
                      </div>
                    )}

                    {/* Correct: subtle expandable Zašto? pill */}
                    {feedback.isCorrect && feedback.whyExplanation && (
                      <div className="mt-1.5">
                        {!showWhyOnCorrect ? (
                          <button
                            type="button"
                            onClick={() => setShowWhyOnCorrect(true)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-card/80 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-card dark:text-emerald-300"
                          >
                            <HelpCircle aria-hidden="true" className="size-3.5" />
                            <span>Zašto?</span>
                          </button>
                        ) : (
                          <p className="mt-1 rounded-xl border border-emerald-500/25 bg-card/90 p-2.5 text-xs leading-relaxed text-foreground">
                            {feedback.whyExplanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {!feedback.isCorrect && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openGuide("ukratko")}
                    className="min-h-11 gap-1.5 rounded-2xl bg-card"
                  >
                    <BookOpen aria-hidden="true" className="size-4" />
                    <span>Otvori pravilo</span>
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={handleContinue}
                  className={cn(
                    "min-h-12 flex-1 rounded-2xl border-b-4 text-base font-bold sm:flex-none sm:min-w-44",
                    feedback.isCorrect
                      ? "border-emerald-900/40 bg-emerald-600 text-white hover:bg-emerald-500"
                      : "border-rose-900/40 bg-rose-600 text-white hover:bg-rose-500"
                  )}
                >
                  Nastavi
                </Button>
              </div>
            </div>
          )}
        </div>
      </footer>

      <GrammarGuideSheet
        open={guideOpen}
        onOpenChange={setGuideOpen}
        guide={guide}
        initialTab={guideTab}
      />
    </div>
  );
}
