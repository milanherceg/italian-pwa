"use client";

import * as React from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Loader2,
  XCircle,
} from "lucide-react";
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
import type { StoryComprehensionQuestion } from "@/lib/schemas/story";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

interface StoryQuizCardProps {
  questions: readonly StoryComprehensionQuestion[];
  wordCount: number;
  initialQuizScore: number | null;
  onQuizCompleted: (quizScore: number) => Promise<void>;
  onNavigate: (path: "/reader" | "/today") => void;
}

export function StoryQuizCard({
  questions,
  wordCount,
  initialQuizScore,
  onQuizCompleted,
  onNavigate,
}: StoryQuizCardProps) {
  const { t } = useTranslation();
  const [started, setStarted] = React.useState(false);
  const [questionIndex, setQuestionIndex] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<number | null>(
    null
  );
  const [correctCount, setCorrectCount] = React.useState(0);
  const [savingCompletion, setSavingCompletion] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [finishedScore, setFinishedScore] = React.useState<number | null>(null);

  const currentQuestion = questions[questionIndex];

  if (!started) {
    return (
      <Card className="border-primary/30 bg-card">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="accent">{t.storyQuiz.badge}</Badge>
            {initialQuizScore !== null && (
              <span className="text-xs font-medium text-primary">
                {t.storyQuiz.bestScore}: {initialQuizScore}%
              </span>
            )}
          </div>
          <CardTitle className="pt-1 text-base">
            {t.storyQuiz.promptTitle} ({questions.length})
          </CardTitle>
          <CardDescription className="text-xs">
            {t.storyQuiz.promptDescription} ({wordCount} {t.common.words})
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button
            size="lg"
            onClick={() => {
              setStarted(true);
              setQuestionIndex(0);
              setSelectedOption(null);
              setCorrectCount(0);
              setFinishedScore(null);
            }}
            className="w-full justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpenCheck aria-hidden="true" />
              {t.storyQuiz.startButton}
            </span>
            <ArrowRight aria-hidden="true" />
          </Button>
        </CardFooter>
      </Card>
    );
  }

  if (finishedScore !== null) {
    return (
      <Card className="border-primary/35 bg-accent/45 text-center">
        <CardHeader className="items-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <CheckCircle2 aria-hidden="true" className="size-6" />
          </div>
          <CardTitle className="pt-2 text-lg">
            {t.storyQuiz.completedTitle} · {finishedScore}%
          </CardTitle>
          <CardDescription className="text-xs text-foreground/85">
            <strong>+{wordCount}</strong> {t.storyQuiz.completedDescription}
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2.5">
          <Button
            size="lg"
            onClick={() => onNavigate("/reader")}
            className="w-full"
          >
            {t.storyQuiz.backToReader}
          </Button>
          <Button
            variant="outline"
            onClick={() => onNavigate("/today")}
            className="w-full"
          >
            {t.storyQuiz.backToToday}
          </Button>
        </CardFooter>
      </Card>
    );
  }

  if (!currentQuestion) {
    return null;
  }

  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === currentQuestion.correctIndex;

  const handleSelectOption = (idx: number) => {
    if (isAnswered || savingCompletion) return;
    setSelectedOption(idx);
    if (idx === currentQuestion.correctIndex) {
      setCorrectCount((prev) => prev + 1);
    }
  };

  const handleAdvance = async () => {
    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((idx) => idx + 1);
      setSelectedOption(null);
      return;
    }

    const score = Math.round((correctCount / questions.length) * 100);
    setSavingCompletion(true);
    setSaveError(null);

    try {
      await onQuizCompleted(score);
      setFinishedScore(score);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : t.storyQuiz.saveErrorFallback
      );
    } finally {
      setSavingCompletion(false);
    }
  };

  return (
    <Card className="border-primary/35">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="accent">
            {t.storyQuiz.questionOf} {questionIndex + 1} / {questions.length}
          </Badge>
        </div>
        <CardTitle className="pt-1 text-base leading-snug">
          {currentQuestion.question}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5">
        {currentQuestion.options.map((opt, idx) => {
          const isThisCorrect = idx === currentQuestion.correctIndex;
          const isThisSelected = selectedOption === idx;

          return (
            <button
              key={`${currentQuestion.id}-${idx}`}
              type="button"
              disabled={isAnswered || savingCompletion}
              onClick={() => handleSelectOption(idx)}
              className={cn(
                "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !isAnswered &&
                  "border-border bg-card text-foreground hover:border-primary/45 hover:bg-accent/35",
                isAnswered &&
                  isThisCorrect &&
                  "border-primary bg-accent font-semibold text-primary",
                isAnswered &&
                  isThisSelected &&
                  !isThisCorrect &&
                  "border-destructive bg-destructive/10 text-destructive",
                isAnswered &&
                  !isThisCorrect &&
                  !isThisSelected &&
                  "border-border/60 bg-card/50 text-muted-foreground opacity-60"
              )}
            >
              <span>{opt}</span>
              {isAnswered && isThisCorrect && (
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              )}
              {isAnswered && isThisSelected && !isThisCorrect && (
                <XCircle
                  aria-hidden="true"
                  className="size-4 shrink-0 text-destructive"
                />
              )}
            </button>
          );
        })}

        {isAnswered && (
          <div className="mt-1 rounded-xl bg-secondary/65 p-3 text-xs leading-relaxed text-foreground/90">
            <strong className="font-semibold">
              {isCorrect ? t.storyQuiz.correctPrefix : t.storyQuiz.notePrefix}
            </strong>
            {currentQuestion.explanationEnglish}
          </div>
        )}

        {saveError && (
          <p className="text-xs text-destructive" role="alert">
            {saveError}
          </p>
        )}
      </CardContent>

      {isAnswered && (
        <CardFooter>
          <Button
            onClick={() => void handleAdvance()}
            disabled={savingCompletion}
            className="w-full justify-between"
          >
            {savingCompletion ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <Loader2 aria-hidden="true" className="animate-spin" />
                  {t.storyQuiz.savingProgress}
                </span>
                <span />
              </>
            ) : (
              <>
                <span>
                  {questionIndex + 1 < questions.length
                    ? t.storyQuiz.nextQuestion
                    : t.storyQuiz.completeStory}
                </span>
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
