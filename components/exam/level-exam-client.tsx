"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { getNextCefrLevel } from "@/lib/progression";
import {
  EXAM_PASS_PERCENT,
  type ExamQuestion,
} from "@/lib/schemas/exam";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

function normalizeExamAnswer(text: string, tolerant: boolean): string {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ");
  if (!tolerant) return base;
  const critical = new Set(["è", "dà", "lì", "là", "sì"]);
  if (base.split(" ").some((w) => critical.has(w))) return base;
  return base.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function isQuestionCorrect(
  question: ExamQuestion,
  userAnswer: string,
  tolerant: boolean
): boolean {
  const trimmed = userAnswer.trim();
  if (!trimmed) return false;
  if (question.type === "multiple_choice") {
    return trimmed === question.correctAnswer.trim();
  }
  const normalizedUser = normalizeExamAnswer(trimmed, tolerant);
  const candidates = [question.correctAnswer, ...question.acceptableAnswers];
  return candidates.some(
    (candidate) =>
      candidate.trim().length > 0 &&
      normalizeExamAnswer(candidate, tolerant) === normalizedUser
  );
}

function renderSentenceWithBlank(sentence: string) {
  const parts = sentence.split("___");
  if (parts.length === 1) {
    return <span>{sentence}</span>;
  }
  return (
    <>
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          <span>{part}</span>
          {idx < parts.length - 1 && (
            <span className="mx-1 inline-block min-w-14 border-b-2 border-primary/70 px-1.5 text-center font-mono text-primary">
              _____
            </span>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

interface GradedItem {
  question: ExamQuestion;
  userAnswer: string;
  correct: boolean;
}

export function LevelExamClient({ level }: { level: CefrLevel }) {
  const router = useRouter();
  const { t, lang, hydrated } = useTranslation();
  const { settings, updateSettings } = useSettings();
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const [questions, setQuestions] = React.useState<ExamQuestion[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [attemptNonce, setAttemptNonce] = React.useState(0);

  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [submitted, setSubmitted] = React.useState(false);
  const [savingPass, setSavingPass] = React.useState(false);
  const [switchLevelOnNext, setSwitchLevelOnNext] = React.useState(true);

  const nextLevel = getNextCefrLevel(level);
  const isTolerant = settings.accentGrading === "tolerant";

  React.useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();

    async function loadExam() {
      setLoading(true);
      setError(null);
      setQuestions([]);
      setAnswers({});
      setCurrentIndex(0);
      setSubmitted(false);

      try {
        const res = await fetch("/api/exam", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ level, nativeLanguage: lang }),
          signal: controller.signal,
        });

        const payload = (await res.json()) as {
          questions?: ExamQuestion[];
          error?: string;
        };

        if (!res.ok || !payload.questions) {
          throw new Error(payload.error || t.exam.generateError);
        }

        if (!controller.signal.aborted) {
          setQuestions(payload.questions);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : t.exam.generateError);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadExam();
    return () => controller.abort();
  }, [hydrated, level, lang, attemptNonce, t.exam.generateError]);

  const currentQuestion = questions[currentIndex] ?? null;
  const totalCount = questions.length;
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] ?? "" : "";
  const canProceed = currentAnswer.trim().length > 0;

  const gradedResults = React.useMemo<GradedItem[]>(() => {
    if (!submitted) return [];
    return questions.map((q) => {
      const userAnswer = answers[q.id] ?? "";
      return {
        question: q,
        userAnswer,
        correct: isQuestionCorrect(q, userAnswer, isTolerant),
      };
    });
  }, [submitted, questions, answers, isTolerant]);

  const correctCount = gradedResults.filter((r) => r.correct).length;
  const scorePercent =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = scorePercent >= EXAM_PASS_PERCENT;
  const mistakes = gradedResults.filter((r) => !r.correct);

  const handleFinishExam = React.useCallback(async () => {
    setSubmitted(true);
    const results = questions.map((q) =>
      isQuestionCorrect(q, answers[q.id] ?? "", isTolerant)
    );
    const score =
      questions.length > 0
        ? Math.round((results.filter(Boolean).length / questions.length) * 100)
        : 0;

    if (score >= EXAM_PASS_PERCENT && !settings.passedLevels.includes(level)) {
      setSavingPass(true);
      try {
        await updateSettings({
          passedLevels: [...settings.passedLevels, level],
        });
      } finally {
        setSavingPass(false);
      }
    }
  }, [questions, answers, isTolerant, settings.passedLevels, level, updateSettings]);

  const handleAdvanceToNextLevel = async () => {
    if (nextLevel && switchLevelOnNext && settings.activeCefrLevel !== nextLevel) {
      await updateSettings({ activeCefrLevel: nextLevel });
    }
    router.push(nextLevel ? `/path?level=${nextLevel}` : "/path");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Top Distraction-Free Header */}
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t.exam.exitAria}
            onClick={() => router.push("/path")}
            className="size-11 shrink-0 rounded-xl"
          >
            <X aria-hidden="true" className="size-5" />
          </Button>

          <div className="flex min-w-0 flex-1 flex-col items-center">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              CEFR {level}
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              {t.exam.headerTitle}
            </span>
          </div>

          <div className="flex min-w-11 items-center justify-end font-mono text-xs font-semibold tabular-nums text-muted-foreground">
            {totalCount > 0 && !submitted
              ? `${currentIndex + 1} / ${totalCount}`
              : `${level}`}
          </div>
        </div>

        {totalCount > 0 && !submitted && (
          <div className="mx-auto w-full max-w-2xl px-4 pb-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{
                  width: `${Math.round(((currentIndex + 1) / totalCount) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6">
        {loading && (
          <Card className="border-border/80 bg-card p-6 text-center">
            <CardContent className="flex flex-col items-center gap-3 py-8">
              <Loader2
                aria-hidden="true"
                className="size-8 animate-spin text-primary"
              />
              <p className="font-serif text-lg font-semibold text-foreground">
                {t.exam.generatingTitle.replace("{level}", level)}
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                {t.exam.generatingSubtitle}
              </p>
            </CardContent>
          </Card>
        )}

        {!loading && error && (
          <Card role="alert" className="border-destructive/40 bg-destructive/5 p-6">
            <CardContent className="flex flex-col items-center gap-4 py-4 text-center">
              <AlertCircle
                aria-hidden="true"
                className="size-8 text-destructive"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {t.exam.generateError}
                </p>
                <p className="text-xs text-muted-foreground">{error}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button
                  type="button"
                  onClick={() => setAttemptNonce((n) => n + 1)}
                  className="min-h-11 gap-2"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {t.common.retry}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/path")}
                  className="min-h-11"
                >
                  {t.exam.backToPath}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && !error && !submitted && currentQuestion && (
          <Card className="border-border/80 bg-card shadow-xs">
            <CardHeader className="gap-2 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="accent">{currentQuestion.topic}</Badge>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {currentQuestion.type === "multiple_choice"
                    ? t.exam.multipleChoiceLabel
                    : t.exam.clozeLabel}
                </span>
              </div>
              <p className="text-sm font-medium leading-relaxed text-foreground">
                {currentQuestion.prompt}
              </p>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              {currentQuestion.italianSentence && (
                <div className="rounded-xl border border-border/70 bg-secondary/40 px-4 py-3.5 font-serif text-lg leading-relaxed text-foreground">
                  {renderSentenceWithBlank(currentQuestion.italianSentence)}
                </div>
              )}

              {currentQuestion.type === "multiple_choice" ? (
                <div className="grid grid-cols-1 gap-2.5">
                  {currentQuestion.options.map((option) => {
                    const isSelected = currentAnswer === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [currentQuestion.id]: option,
                          }))
                        }
                        className={cn(
                          "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-base font-medium transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected
                            ? "border-primary bg-accent/60 text-primary shadow-xs"
                            : "border-border/80 bg-background/70 text-foreground hover:border-primary/40 hover:bg-secondary/40"
                        )}
                      >
                        <span>{option}</span>
                        <span
                          className={cn(
                            "size-4 shrink-0 rounded-full border-2",
                            isSelected
                              ? "border-primary bg-primary"
                              : "border-muted-foreground/40"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <input
                    ref={inputRef}
                    type="text"
                    value={currentAnswer}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && canProceed) {
                        e.preventDefault();
                        if (currentIndex < totalCount - 1) {
                          setCurrentIndex((i) => i + 1);
                        } else {
                          void handleFinishExam();
                        }
                      }
                    }}
                    placeholder={t.exam.inputPlaceholder}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="min-h-12 w-full rounded-xl border border-border bg-background px-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <ItalianAccentBar
                    targetRef={inputRef}
                    value={currentAnswer}
                    onChange={(nextValue) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: nextValue,
                      }))
                    }
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={currentIndex === 0}
                  className="min-h-11 gap-1.5"
                >
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  {t.common.back}
                </Button>

                {currentIndex < totalCount - 1 ? (
                  <Button
                    type="button"
                    disabled={!canProceed}
                    onClick={() => setCurrentIndex((i) => i + 1)}
                    className="min-h-11 gap-1.5"
                  >
                    {t.common.next}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled={!canProceed}
                    onClick={() => void handleFinishExam()}
                    className="min-h-11 gap-1.5"
                  >
                    {t.exam.submitExam}
                    <CheckCircle2 aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && !error && submitted && (
          <div className="flex flex-col gap-5">
            <Card
              className={cn(
                "border p-6",
                passed
                  ? "border-primary/35 bg-accent/25"
                  : "border-border/80 bg-card"
              )}
            >
              <CardContent className="flex flex-col items-center gap-4 p-0 text-center">
                <div
                  className={cn(
                    "flex size-14 items-center justify-center rounded-2xl",
                    passed
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground"
                  )}
                >
                  {passed ? (
                    <Award aria-hidden="true" className="size-7" />
                  ) : (
                    <XCircle aria-hidden="true" className="size-7" />
                  )}
                </div>

                <div className="space-y-1.5">
                  <Badge variant={passed ? "default" : "secondary"}>
                    {passed ? t.exam.passedBadge : t.exam.failedBadge}
                  </Badge>
                  <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {passed
                      ? t.exam.passedTitle.replace("{level}", level)
                      : t.exam.failedTitle.replace("{level}", level)}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {passed
                      ? nextLevel
                        ? t.exam.passedSubtitleNext.replace(
                            "{nextLevel}",
                            nextLevel
                          )
                        : t.exam.passedSubtitleFinal
                      : t.exam.failedSubtitle.replace(
                          "{threshold}",
                          String(EXAM_PASS_PERCENT)
                        )}
                  </p>
                </div>

                <div className="grid w-full max-w-xs grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-border/70 bg-background/80 p-3">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t.exam.scoreLabel}
                    </div>
                    <div className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-foreground">
                      {scorePercent}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/80 p-3">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t.exam.correctLabel}
                    </div>
                    <div className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-foreground">
                      {correctCount} / {totalCount}
                    </div>
                  </div>
                </div>

                {passed && nextLevel && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={switchLevelOnNext}
                      onChange={(e) => setSwitchLevelOnNext(e.target.checked)}
                      className="size-4 rounded border-border accent-primary"
                    />
                    <span>
                      {t.exam.switchActiveLevelLabel.replace(
                        "{nextLevel}",
                        nextLevel
                      )}
                    </span>
                  </label>
                )}

                <div className="flex w-full flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
                  {passed ? (
                    <>
                      {nextLevel && (
                        <Button
                          type="button"
                          disabled={savingPass}
                          onClick={() => void handleAdvanceToNextLevel()}
                          className="min-h-11 gap-2"
                        >
                          {t.exam.startNextLevel.replace(
                            "{nextLevel}",
                            nextLevel
                          )}
                          <ArrowRight aria-hidden="true" className="size-4" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant={nextLevel ? "outline" : "default"}
                        onClick={() => router.push("/path")}
                        className="min-h-11"
                      >
                        {t.exam.backToPath}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        onClick={() => setAttemptNonce((n) => n + 1)}
                        className="min-h-11 gap-2"
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                        {t.exam.tryAgain}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.push("/path")}
                        className="min-h-11"
                      >
                        {t.exam.backToPath}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Mistakes Review */}
            <Card className="border-border/80 bg-card">
              <CardHeader className="pb-3">
                <h2 className="font-serif text-lg font-semibold text-foreground">
                  {mistakes.length === 0
                    ? t.exam.perfectTitle
                    : t.exam.mistakesTitle.replace(
                        "{count}",
                        String(mistakes.length)
                      )}
                </h2>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {mistakes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t.exam.perfectDescription}
                  </p>
                ) : (
                  mistakes.map(({ question, userAnswer }) => (
                    <div
                      key={question.id}
                      className="flex flex-col gap-2 rounded-xl border border-border/75 bg-background/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary">{question.topic}</Badge>
                      </div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {question.prompt}
                      </p>
                      {question.italianSentence && (
                        <p className="font-serif text-base text-foreground">
                          {question.italianSentence}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        <span className="text-destructive">
                          {t.exam.yourAnswer}:{" "}
                          <strong className="font-semibold">
                            {userAnswer || "—"}
                          </strong>
                        </span>
                        <span className="text-primary">
                          {t.exam.correctAnswer}:{" "}
                          <strong className="font-semibold">
                            {question.correctAnswer}
                          </strong>
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {question.explanation}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
