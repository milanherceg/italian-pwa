"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Dumbbell,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  VERB_TENSE_OPTIONS,
  type VerbDrillItem,
} from "@/lib/schemas/verb-drill";
import {
  recordReviewActivity,
  saveVocabularyCardToSrs,
} from "@/lib/study-db";
import { speakItalian, stopItalianSpeech } from "@/lib/tts";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

const CRITICAL_ACCENT_WORDS = new Set(["è", "dà", "lì", "là", "sì"]);

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function gradeVerbAnswer(
  userInput: string,
  expected: string
): { isCorrect: boolean; accentWarning: boolean } {
  const cleanUser = userInput.trim().toLowerCase().replace(/\s+/g, " ");
  const cleanExpected = expected.trim().toLowerCase().replace(/\s+/g, " ");

  if (cleanUser === cleanExpected) {
    return { isCorrect: true, accentWarning: false };
  }

  // Strict on meaning-changing accented words like è vs e, dà vs da
  const expectedWords = cleanExpected.split(" ");
  const hasCriticalAccent = expectedWords.some((w) =>
    CRITICAL_ACCENT_WORDS.has(w)
  );
  if (hasCriticalAccent) {
    return { isCorrect: false, accentWarning: false };
  }

  if (stripAccents(cleanUser) === stripAccents(cleanExpected)) {
    return { isCorrect: true, accentWarning: true };
  }

  return { isCorrect: false, accentWarning: false };
}

export function VerbTrainerClient() {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const startTimeRef = React.useRef<number>(0);

  // Setup state
  const [selectedTenses, setSelectedTenses] = React.useState<string[]>([
    "Presente",
    "Passato Prossimo",
  ]);
  const [cefrLevel, setCefrLevel] = React.useState<CefrLevel>("A2");
  const [drillCount, setDrillCount] = React.useState<5 | 10>(5);
  const [generating, setGenerating] = React.useState(false);
  const [setupError, setSetupError] = React.useState<string | null>(null);

  // Active drill state
  const [drills, setDrills] = React.useState<VerbDrillItem[]>([]);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [typedAnswer, setTypedAnswer] = React.useState("");
  const [checkedResult, setCheckedResult] = React.useState<{
    isCorrect: boolean;
    accentWarning: boolean;
  } | null>(null);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [savedIndices, setSavedIndices] = React.useState<Record<number, boolean>>(
    {}
  );
  const [savingIdx, setSavingIdx] = React.useState<number | null>(null);
  const [completed, setCompleted] = React.useState(false);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const toggleTense = (tense: string) => {
    setSelectedTenses((prev) =>
      prev.includes(tense)
        ? prev.length > 1
          ? prev.filter((t) => t !== tense)
          : prev
        : [...prev, tense]
    );
  };

  const handleStart = async () => {
    if (generating) return;
    setGenerating(true);
    setSetupError(null);
    try {
      const res = await fetch("/api/verbs/drill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenses: selectedTenses,
          cefrLevel,
          count: drillCount,
        }),
      });
      const data = (await res.json()) as {
        drills?: VerbDrillItem[];
        error?: string;
      };
      if (!res.ok || !data.drills?.length) {
        throw new Error(data.error ?? t.verbTrainer.generateError);
      }
      setDrills(data.drills);
      setCurrentIdx(0);
      setTypedAnswer("");
      setCheckedResult(null);
      setCorrectCount(0);
      setSavedIndices({});
      setCompleted(false);
      startTimeRef.current = Date.now();
      queueMicrotask(() => inputRef.current?.focus());
    } catch (err) {
      setSetupError(
        err instanceof Error ? err.message : "Nije moguće pokrenuti vježbač glagola."
      );
    } finally {
      setGenerating(false);
    }
  };

  const currentDrill = drills[currentIdx] ?? null;

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDrill || checkedResult || !typedAnswer.trim()) return;

    const grade = gradeVerbAnswer(typedAnswer, currentDrill.answer);
    setCheckedResult(grade);
    if (grade.isCorrect) {
      setCorrectCount((prev) => prev + 1);
    }

    const fullSentence = currentDrill.sentenceWithBlank.replace(
      "___",
      currentDrill.answer
    );
    speakItalian(fullSentence, { rate: 1.0 });
  };

  const handleNext = async () => {
    stopItalianSpeech();
    if (currentIdx + 1 < drills.length) {
      setCurrentIdx((prev) => prev + 1);
      setTypedAnswer("");
      setCheckedResult(null);
      queueMicrotask(() => inputRef.current?.focus());
    } else {
      setCompleted(true);
      const elapsedMin = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 60_000)
      );
      await recordReviewActivity({
        deltaReviews: drills.length,
        addedMinutes: elapsedMin,
      }).catch(() => {});
    }
  };

  const handleSaveToSrs = async () => {
    if (!currentDrill || savedIndices[currentIdx] || savingIdx === currentIdx) {
      return;
    }
    setSavingIdx(currentIdx);
    try {
      const fullSentence = currentDrill.sentenceWithBlank.replace(
        "___",
        currentDrill.answer
      );
      await saveVocabularyCardToSrs({
        cardType: "cloze",
        lemma: currentDrill.infinitive.toLowerCase(),
        frontItalian: `${currentDrill.sentenceWithBlank} (${currentDrill.infinitive} · ${currentDrill.targetTense})`,
        backEnglish: `${currentDrill.answer} — ${currentDrill.englishTranslation}`,
        contextSentence: fullSentence,
        grammarTag: currentDrill.targetTense
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_"),
      });
      setSavedIndices((prev) => ({ ...prev, [currentIdx]: true }));
    } finally {
      setSavingIdx(null);
    }
  };

  const inSession = drills.length > 0 && !completed;
  const progressPercent =
    drills.length > 0
      ? Math.round(
          ((currentIdx + (checkedResult ? 1 : 0)) / drills.length) * 100
        )
      : 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Focus Header */}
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
              onClick={() => {
                stopItalianSpeech();
                router.push("/review");
              }}
              aria-label={t.verbTrainer.exitAria}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-xs font-semibold text-foreground">
                {t.verbTrainer.title}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {inSession
                  ? `Zadatak ${currentIdx + 1} od ${drills.length} · CEFR ${cefrLevel}`
                  : completed
                    ? "Vježba završena"
                    : "Odaberi glagolska vremena i razinu"}
              </div>
            </div>

            <span className="size-11 shrink-0" aria-hidden="true" />
          </div>

          {inSession && (
            <Progress value={progressPercent} label="Napredak vježbe glagola" />
          )}
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6 lg:py-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-8">
          {/* State 1: Setup Screen */}
          {drills.length === 0 && (
            <Card className="gap-5 p-6">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Dumbbell aria-hidden="true" className="size-4 text-primary" />
                  <CardTitle className="font-serif text-2xl">
                    Postavi vježbu glagola
                  </CardTitle>
                </div>
                <CardDescription>
                  {t.verbTrainer.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t.verbTrainer.tensesLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {VERB_TENSE_OPTIONS.map((tense) => {
                      const active = selectedTenses.includes(tense);
                      return (
                        <button
                          key={tense}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleTense(tense)}
                          className={cn(
                            "min-h-10 rounded-full border px-3.5 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {tense}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {t.verbTrainer.levelLabel}
                    </span>
                    <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-secondary p-1">
                      {CEFR_LEVELS.map((lvl) => {
                        const active = cefrLevel === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setCefrLevel(lvl)}
                            className={cn(
                              "min-h-10 rounded-lg text-xs transition-all",
                              active
                                ? "bg-card font-semibold text-primary shadow-xs"
                                : "font-medium text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {lvl}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {t.verbTrainer.countLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary p-1">
                      {([5, 10] as const).map((len) => {
                        const active = drillCount === len;
                        return (
                          <button
                            key={len}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setDrillCount(len)}
                            className={cn(
                              "min-h-10 rounded-lg text-xs transition-all",
                              active
                                ? "bg-card font-semibold text-primary shadow-xs"
                                : "font-medium text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {len} {t.verbTrainer.drillsSuffix}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {setupError && (
                  <p className="text-xs text-destructive" role="alert">
                    {setupError}
                  </p>
                )}
              </CardContent>

              <CardFooter>
                <Button
                  size="lg"
                  onClick={() => void handleStart()}
                  disabled={generating}
                  className="w-full"
                >
                  {generating ? (
                    <>
                      <Loader2 aria-hidden="true" className="animate-spin" />
                      <span>Generiranje {drillCount} zadataka…</span>
                    </>
                  ) : (
                    <>
                      <span>{t.verbTrainer.startButton}</span>
                      <ArrowRight aria-hidden="true" />
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* State 2: Active Drill */}
          {inSession && currentDrill && (
            <Card className="gap-5 p-6">
              <CardHeader className="gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="accent">{currentDrill.targetTense}</Badge>
                    <Badge variant="secondary">
                      {currentDrill.infinitive} · {currentDrill.subjectPronoun}
                    </Badge>
                  </div>
                </div>

                <CardTitle
                  lang="it"
                  className="pt-2 font-serif text-2xl font-semibold leading-relaxed text-foreground"
                >
                  {currentDrill.sentenceWithBlank}
                </CardTitle>
                <CardDescription className="text-xs">
                  {currentDrill.englishTranslation}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-col gap-3">
                <form onSubmit={handleCheck} className="flex flex-col gap-3">
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedAnswer}
                    disabled={checkedResult !== null}
                    onChange={(e) => setTypedAnswer(e.target.value)}
                    placeholder={`Konjugiraj „${currentDrill.infinitive}”…`}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="min-h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70 lg:text-sm"
                  />

                  {!checkedResult && (
                    <>
                      <ItalianAccentBar
                        targetRef={inputRef}
                        value={typedAnswer}
                        onChange={setTypedAnswer}
                        disabled={checkedResult !== null}
                      />
                      <Button
                        type="submit"
                        size="lg"
                        disabled={!typedAnswer.trim()}
                        className="w-full"
                      >
                        Provjeri konjugaciju
                      </Button>
                    </>
                  )}
                </form>

                {checkedResult && (
                  <div
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border p-4",
                      checkedResult.isCorrect
                        ? "border-primary/35 bg-accent/55"
                        : "border-destructive/40 bg-destructive/5"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {checkedResult.isCorrect ? (
                          <CheckCircle2
                            aria-hidden="true"
                            className="mt-0.5 size-5 shrink-0 text-primary"
                          />
                        ) : (
                          <XCircle
                            aria-hidden="true"
                            className="mt-0.5 size-5 shrink-0 text-destructive"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {checkedResult.isCorrect
                              ? checkedResult.accentWarning
                                ? `Točno! Pazi na naglasak: „${currentDrill.answer}”`
                                : `Točno: „${currentDrill.answer}”`
                              : `Točan oblik: „${currentDrill.answer}”`}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {currentDrill.shortRule}
                          </p>
                        </div>
                      </div>

                      <AudioButton
                        text={currentDrill.sentenceWithBlank.replace(
                          "___",
                          currentDrill.answer
                        )}
                        showSlowButton={false}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {!checkedResult.isCorrect && (
                        <Button
                          variant={
                            savedIndices[currentIdx] ? "secondary" : "outline"
                          }
                          disabled={
                            Boolean(savedIndices[currentIdx]) ||
                            savingIdx === currentIdx
                          }
                          onClick={() => void handleSaveToSrs()}
                          className="flex-1 sm:flex-none"
                        >
                          {savedIndices[currentIdx] ? (
                            <>
                              <BookmarkCheck aria-hidden="true" />
                              <span>{t.verbTrainer.savedToSrs}</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus aria-hidden="true" />
                              <span>{t.verbTrainer.saveToSrs}</span>
                            </>
                          )}
                        </Button>
                      )}

                      <Button
                        size="lg"
                        onClick={() => void handleNext()}
                        className="flex-1"
                      >
                        <span>
                          {currentIdx + 1 < drills.length
                            ? t.verbTrainer.nextDrill
                            : t.verbTrainer.finishSession}
                        </span>
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Completion Summary */}
          {completed && (
            <Card className="items-center py-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-accent text-primary">
                <CheckCircle2 aria-hidden="true" className="size-6" />
              </div>

              <CardHeader className="items-center">
                <CardTitle className="font-serif text-2xl">
                  {t.verbTrainer.completeTitle}
                </CardTitle>
                <CardDescription className="max-w-xs text-sm">
                  Točnost:{" "}
                  <strong className="text-foreground">
                    {Math.round((correctCount / drills.length) * 100)}%
                  </strong>{" "}
                  ({correctCount} od {drills.length} točno)
                </CardDescription>
              </CardHeader>

              <CardFooter className="flex w-full max-w-sm flex-col gap-2.5 pt-2">
                <Button
                  size="lg"
                  onClick={() => {
                    setDrills([]);
                    setCompleted(false);
                  }}
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>{t.verbTrainer.newSession}</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push("/review")}
                  className="w-full"
                >
                  {t.verbTrainer.backToReview}
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
