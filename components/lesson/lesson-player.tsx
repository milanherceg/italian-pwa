"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, X } from "lucide-react";
import { StepDialogue } from "@/components/lesson/step-dialogue";
import { StepDrills } from "@/components/lesson/step-drills";
import { StepGrammar } from "@/components/lesson/step-grammar";
import { StepProduction } from "@/components/lesson/step-production";
import { StepRecall } from "@/components/lesson/step-recall";
import { Button } from "@/components/ui/button";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  fetchLocalizedLesson,
  seedLessonCache,
} from "@/lib/localize-client";
import type { Lesson } from "@/lib/schemas/lesson";
import {
  completeLessonAndIncrementActivity,
  updateLessonStepProgress,
} from "@/lib/study-db";
import { stopItalianSpeech } from "@/lib/tts";
import { cn } from "@/lib/utils";

const STEP_TITLES = [
  "Grammar Briefing",
  "Contextual Dialogue",
  "Cloze & Verb Drills",
  "Active Recall",
  "AI Production",
] as const;

interface LessonPlayerProps {
  lesson: Lesson;
  initialStep?: number;
  initialLocalizedLesson?: Lesson | null;
}

export function LessonPlayer({
  lesson,
  initialStep = 1,
  initialLocalizedLesson = null,
}: LessonPlayerProps) {
  const router = useRouter();
  const { t, lang, hydrated } = useTranslation();
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);

  const [localizedLesson, setLocalizedLesson] = React.useState<Lesson | null>(
    initialLocalizedLesson
  );
  const [translating, setTranslating] = React.useState(false);
  const [translationError, setTranslationError] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  React.useEffect(() => {
    if (initialLocalizedLesson) {
      seedLessonCache("hr", initialLocalizedLesson);
    }
  }, [initialLocalizedLesson]);

  React.useEffect(() => {
    if (!hydrated) return;
    if (lang !== "hr") {
      setTranslating(false);
      setTranslationError(false);
      return;
    }
    if (localizedLesson?.meta.lessonId === lesson.meta.lessonId) {
      setTranslating(false);
      setTranslationError(false);
      return;
    }

    const controller = new AbortController();
    setTranslating(true);
    setTranslationError(false);

    fetchLocalizedLesson(lesson.meta.lessonId, "hr", controller.signal)
      .then((tr) => {
        if (!controller.signal.aborted) {
          setLocalizedLesson(tr);
          setTranslationError(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setTranslationError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTranslating(false);
      });

    return () => {
      controller.abort();
    };
  }, [hydrated, lang, lesson.meta.lessonId, localizedLesson?.meta.lessonId, retryNonce]);

  const activeLesson =
    lang === "hr" && localizedLesson?.meta.lessonId === lesson.meta.lessonId
      ? localizedLesson
      : lesson;

  const stepTitles = [
    t.lesson.stepGrammar,
    t.lesson.stepDialogue,
    t.lesson.stepDrills,
    t.lesson.stepRecall,
    t.lesson.stepProduction,
  ] as const;

  const clampedInitial = Math.min(5, Math.max(1, initialStep));
  const [step, setStep] = React.useState<number>(clampedInitial);
  const [furthestStep, setFurthestStep] = React.useState<number>(clampedInitial);
  const [drillAccuracy, setDrillAccuracy] = React.useState<number | null>(null);
  const [recallScore, setRecallScore] = React.useState<number | null>(null);
  const [completing, setCompleting] = React.useState(false);
  const [completionError, setCompletionError] = React.useState<string | null>(
    null
  );

  // Stop speech when switching steps or leaving the lesson player
  React.useEffect(() => {
    stopItalianSpeech();
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  // Persist in-progress step to Supabase smoothly in the background
  React.useEffect(() => {
    void updateLessonStepProgress(lesson.meta.lessonId, step).catch(() => {
      // Non-blocking background sync
    });
  }, [lesson.meta.lessonId, step]);

  const goToStep = (nextStep: number) => {
    const clamped = Math.min(5, Math.max(1, nextStep));
    setStep(clamped);
    setFurthestStep((prev) => Math.max(prev, clamped));
  };

  const handleExit = () => {
    stopItalianSpeech();
    router.push("/path");
    router.refresh();
  };

  const handleCompleteLesson = async (aiProductionScore: number) => {
    setCompleting(true);
    setCompletionError(null);
    stopItalianSpeech();

    // Blend drill accuracy, recall score, and AI production score if available
    const scores = [
      aiProductionScore,
      ...(drillAccuracy !== null ? [drillAccuracy] : []),
      ...(recallScore !== null ? [recallScore] : []),
    ];
    const compositeScore = Math.round(
      scores.reduce((sum, s) => sum + s, 0) / scores.length
    );

    try {
      await completeLessonAndIncrementActivity({
        lessonId: lesson.meta.lessonId,
        lastScore: compositeScore,
        estimatedMinutes: lesson.meta.estimatedMinutes,
      });
      router.push("/today");
      router.refresh();
    } catch (err) {
      setCompletionError(
        err instanceof Error
          ? err.message
          : t.lesson.saveCompletionError
      );
      setCompleting(false);
    }
  };

  const showFooterContinue = step === 1 || step === 2;

  useKeyboardShortcuts(
    (event) => {
      if (showFooterContinue && event.key === "Enter") {
        event.preventDefault();
        goToStep(step + 1);
      }
    },
    { enabled: showFooterContinue }
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Header with X Exit & 5-Segment Progress Bar */}
      <header
        className="shrink-0 border-b border-black/5 bg-[#F8F7F4]/80 px-4 pb-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/80"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleExit}
              aria-label={t.lesson.exitAria}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="truncate text-xs font-semibold text-foreground">
                {activeLesson.meta.lessonId} · {activeLesson.meta.title}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t.lesson.stepOf} {step} / 5 · {stepTitles[step - 1]}
              </div>
            </div>

            {step > 1 ? (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                aria-label="Previous step"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
              </button>
            ) : (
              <span className="size-11 shrink-0" aria-hidden="true" />
            )}
          </div>

          {/* 5-Segment Progress Bar */}
          <div
            role="group"
            aria-label="Lesson step progress"
            className="grid grid-cols-5 gap-1.5"
          >
            {STEP_TITLES.map((label, idx) => {
              const stepNum = idx + 1;
              const isCompletedOrActive = stepNum <= step;
              const isReachable = stepNum <= furthestStep;

              return (
                <button
                  key={label}
                  type="button"
                  disabled={!isReachable}
                  onClick={() => {
                    if (isReachable) goToStep(stepNum);
                  }}
                  aria-label={`Step ${stepNum}: ${label}`}
                  aria-current={stepNum === step ? "step" : undefined}
                  className="group flex min-h-6 items-center py-2 focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "block h-1.5 w-full rounded-full transition-colors",
                      isCompletedOrActive
                        ? "bg-primary"
                        : isReachable
                          ? "bg-primary/35"
                          : "bg-secondary"
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Scrollable Step Body */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6 lg:py-8"
      >
        <div className="mx-auto w-full max-w-3xl pb-8">
          {translating && (
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-xs">
              <Loader2
                aria-hidden="true"
                className="size-3.5 animate-spin text-primary"
              />
              <span>{t.lesson.translatingHint}</span>
            </div>
          )}

          {translationError && !translating && lang === "hr" && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2 text-xs text-destructive"
            >
              <div className="flex items-center gap-2">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                <span>{t.common.translationFailed}</span>
              </div>
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="rounded-lg border border-destructive/40 bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary"
              >
                {t.common.retry}
              </button>
            </div>
          )}

          {step === 1 && <StepGrammar grammarNote={activeLesson.grammarNote} />}

          {step === 2 && (
            <StepDialogue
              dialogue={activeLesson.dialogue}
              baseDialogue={lesson.dialogue}
            />
          )}

          {step === 3 && (
            <StepDrills
              clozeDrills={activeLesson.clozeDrills}
              verbDrills={activeLesson.verbDrills}
              onAllDrillsCompleted={(accuracy) => {
                setDrillAccuracy(accuracy);
                goToStep(4);
              }}
            />
          )}

          {step === 4 && (
            <StepRecall
              drills={activeLesson.activeRecallDrills}
              onAllRecallsCompleted={(score) => {
                setRecallScore(score);
                goToStep(5);
              }}
            />
          )}

          {step === 5 && (
            <StepProduction
              lesson={activeLesson}
              completing={completing}
              completionError={completionError}
              onCompleteLesson={handleCompleteLesson}
            />
          )}
        </div>
      </div>

      {/* Bottom Sticky Continue Footer for Reading/Briefing Steps (1 & 2) */}
      {showFooterContinue && (
        <footer
          className="shrink-0 border-t border-black/5 bg-[#F8F7F4]/80 px-4 pt-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/80"
          style={{
            paddingBottom:
              "max(0.875rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem))",
          }}
        >
          <div className="mx-auto w-full max-w-3xl">
            <Button
              size="lg"
              onClick={() => goToStep(step + 1)}
              className="w-full justify-between"
            >
              <span>{t.lesson.continueTo} {stepTitles[step]}</span>
              <span className="inline-flex items-center gap-2">
                <kbd className="hidden rounded border border-primary-foreground/30 bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-[10px] lg:inline-flex">
                  Enter
                </kbd>
                <ArrowRight aria-hidden="true" />
              </span>
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}
