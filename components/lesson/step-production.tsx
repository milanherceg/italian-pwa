"use client";

import * as React from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { EvaluationResponse } from "@/lib/schemas/evaluate";
import type { Lesson } from "@/lib/schemas/lesson";
import { saveRepairClozeCardsToSrs } from "@/lib/study-db";

interface StepProductionProps {
  lesson: Lesson;
  completing: boolean;
  completionError: string | null;
  onCompleteLesson: (aiScore: number) => Promise<void>;
}

export function StepProduction({
  lesson,
  completing,
  completionError,
  onCompleteLesson,
}: StepProductionProps) {
  const { t, lang } = useTranslation();
  const { meta } = lesson;
  const productionTask = lesson.productionTask ?? {
    prompt: "",
    targetSentencesCount: 3,
    targetStructures: [],
    modelResponseItalian: "",
    modelResponseEnglish: "",
  };
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [userResponse, setUserResponse] = React.useState("");
  const [evaluating, setEvaluating] = React.useState(false);
  const [evalError, setEvalError] = React.useState<string | null>(null);
  const [evaluation, setEvaluation] =
    React.useState<EvaluationResponse | null>(null);

  const [savingRepairs, setSavingRepairs] = React.useState(false);
  const [repairsSavedCount, setRepairsSavedCount] = React.useState<
    number | null
  >(null);
  const [repairError, setRepairError] = React.useState<string | null>(null);

  const handleSubmitForReview = async () => {
    const trimmed = userResponse.trim();
    if (!trimmed || evaluating) return;

    setEvaluating(true);
    setEvalError(null);
    setRepairsSavedCount(null);
    setRepairError(null);

    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: meta.lessonId,
          cefrLevel: meta.cefrLevel,
          prompt: productionTask.prompt,
          targetStructures: productionTask.targetStructures,
          userResponse: trimmed,
        }),
      });

      const payload: unknown = await res.json();
      if (!res.ok) {
        const errMsg =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof (payload as { error: unknown }).error === "string"
            ? (payload as { error: string }).error
            : "Zahtjev za ocjenjivanje nije uspio.";
        throw new Error(errMsg);
      }

      setEvaluation(payload as EvaluationResponse);
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : "AI ocjenjivač trenutno nije dostupan."
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleSaveRepairCards = async () => {
    if (!evaluation || savingRepairs || repairsSavedCount !== null) return;
    setSavingRepairs(true);
    setRepairError(null);

    try {
      const inserted = await saveRepairClozeCardsToSrs(
        evaluation.repairClozeCards
      );
      setRepairsSavedCount(inserted);
    } catch (err) {
      setRepairError(
        err instanceof Error ? err.message : "Nije moguće spremiti kartice za ispravak."
      );
    } finally {
      setSavingRepairs(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
          Korak 5 · AI pisanje
        </span>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          Piši na talijanskom
        </h1>
      </div>

      {/* Scenario & Target Structures */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Zadatak</CardTitle>
          <CardDescription className="text-sm leading-relaxed text-foreground/90">
            {productionTask.prompt}
          </CardDescription>
        </CardHeader>

        {productionTask.targetStructures.length > 0 && (
          <CardContent className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Uključi ove strukture
            </span>
            <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              {productionTask.targetStructures.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="font-bold text-primary">
                    ·
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      {/* Response Textarea + Italian Accent Bar */}
      <div className="flex flex-col gap-2.5">
        <label htmlFor="production-textarea" className="sr-only">
          Tvoj odgovor na talijanskom
        </label>
        <textarea
          id="production-textarea"
          ref={textareaRef}
          lang="it"
          rows={4}
          value={userResponse}
          disabled={evaluating || completing}
          onChange={(e) => setUserResponse(e.target.value)}
          placeholder={`Napiši ${productionTask.targetSentencesCount} ${
            productionTask.targetSentencesCount === 1
              ? "rečenicu"
              : productionTask.targetSentencesCount >= 2 &&
                  productionTask.targetSentencesCount <= 4
                ? "rečenice"
                : "rečenica"
          } na talijanskom…`}
          className="w-full rounded-xl border border-border bg-card p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 lg:text-sm"
        />

        <ItalianAccentBar
          targetRef={textareaRef}
          value={userResponse}
          onChange={setUserResponse}
          disabled={evaluating || completing}
        />

        <Button
          onClick={handleSubmitForReview}
          disabled={userResponse.trim().length < 2 || evaluating || completing}
          variant={evaluation ? "outline" : "default"}
          className="w-full"
        >
          {evaluating ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              <span>Gemini ocjenjuje…</span>
            </>
          ) : (
            <>
              <Sparkles aria-hidden="true" />
              <span>
                {evaluation ? "Ponovno pošalji uređeni odgovor" : "Pošalji na pregled"}
              </span>
            </>
          )}
        </Button>

        {evalError && (
          <p className="text-xs text-destructive" role="alert">
            {evalError}
          </p>
        )}
      </div>

      {/* Live AI Evaluation Results */}
      {evaluation && (
        <div className="flex flex-col gap-3.5">
          {/* Score & Summary */}
          <Card className="border-primary/35 bg-accent/45">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">{t.lesson.productionEyebrow}</CardTitle>
                <Badge variant="default">
                  {t.lesson.scoreLabel} {evaluation.overallScore}/100
                </Badge>
              </div>
              <CardDescription className="text-xs leading-relaxed text-foreground/90">
                {evaluation.shortFeedback}
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Two-Layer Correction: Grammatically Corrected vs. More Natural Italian */}
          <Card className="gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.lesson.correctedLayer}
                </span>
                <p
                  lang="it"
                  className="mt-1 text-sm font-medium leading-relaxed text-foreground"
                >
                  {evaluation.grammaticallyCorrected}
                </p>
              </div>
              <AudioButton
                text={evaluation.grammaticallyCorrected}
                showSlowButton={false}
              />
            </div>

            <div className="border-t border-border/80 pt-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {t.lesson.naturalLayer}
                </span>
                <p
                  lang="it"
                  className="mt-1 text-sm font-semibold leading-relaxed text-foreground"
                >
                  {evaluation.naturalItalian}
                </p>
              </div>
              <AudioButton
                text={evaluation.naturalItalian}
                showSlowButton={false}
              />
            </div>
          </Card>

          {/* Mistakes Breakdown */}
          {evaluation.mistakes.length === 0 ? (
            <Card className="flex-row items-center gap-2.5 border-primary/30 bg-card p-3.5">
              <CheckCircle2
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              <span className="text-xs font-medium text-foreground">
                {t.lesson.noMistakes}
              </span>
            </Card>
          ) : (
            <Card className="gap-3 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t.lesson.mistakesFound} ({evaluation.mistakes.length})
              </h2>
              <ul className="flex flex-col gap-3 divide-y divide-border/70">
                {evaluation.mistakes.map((m, idx) => (
                  <li key={idx} className={idx > 0 ? "pt-3" : undefined}>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        lang="it"
                        className="rounded bg-destructive/10 px-1.5 py-0.5 font-medium text-destructive line-through"
                      >
                        {m.originalSpan}
                      </span>
                      <span aria-hidden="true" className="text-muted-foreground">
                        →
                      </span>
                      <span
                        lang="it"
                        className="rounded bg-accent px-1.5 py-0.5 font-semibold text-primary"
                      >
                        {m.correction}
                      </span>
                      <Badge variant="secondary" className="ml-auto">
                        {m.category}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {m.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* One-Tap Add Repair Cards to SRS */}
          {evaluation.repairClozeCards.length > 0 && (
            <Card className="gap-3 p-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.lesson.repairCardsTitle} (
                  {evaluation.repairClozeCards.length})
                </h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs text-foreground/90">
                  {evaluation.repairClozeCards.map((card, idx) => (
                    <li
                      key={idx}
                      lang="it"
                      className="rounded-lg bg-secondary/60 px-3 py-2"
                    >
                      {card.frontItalian}
                    </li>
                  ))}
                </ul>
              </div>

              {repairError && (
                <p className="text-xs text-destructive" role="alert">
                  {repairError}
                </p>
              )}

              <Button
                variant={repairsSavedCount !== null ? "secondary" : "outline"}
                onClick={handleSaveRepairCards}
                disabled={savingRepairs || repairsSavedCount !== null}
                className="w-full"
              >
                {repairsSavedCount !== null ? (
                  <>
                    <BookmarkCheck aria-hidden="true" />
                    <span>{t.lesson.repairCardsSaved} ({repairsSavedCount})</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus aria-hidden="true" />
                    <span>
                      {savingRepairs
                        ? t.common.saving
                        : t.lesson.saveRepairCards}
                    </span>
                  </>
                )}
              </Button>
            </Card>
          )}

          {/* Complete Lesson CTA */}
          {completionError && (
            <p className="text-xs text-destructive" role="alert">
              {completionError}
            </p>
          )}

          <Button
            size="lg"
            disabled={completing}
            onClick={() => onCompleteLesson(evaluation.overallScore)}
            className="w-full"
          >
            {completing ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" />
                <span>{t.lesson.completingLesson}</span>
              </>
            ) : (
              <>
                <CheckCircle2 aria-hidden="true" />
                <span>{t.lesson.completeLesson}</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
