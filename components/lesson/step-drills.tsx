"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import type { ClozeDrill, VerbDrill } from "@/lib/schemas/lesson";
import {
  getDrillExplanationHr,
  getDrillTranslationHr,
} from "@/lib/lesson/croatian-fields";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { cn } from "@/lib/utils";

interface StepDrillsProps {
  clozeDrills: readonly ClozeDrill[];
  verbDrills: readonly VerbDrill[];
  onAllDrillsCompleted: (accuracyScore: number) => void;
}

type DrillMode = "tap" | "type";

interface UnifiedDrillItem {
  key: string;
  kind: "cloze" | "verb";
  badgeLabel: string;
  sentenceWithBlank: string;
  answer: string;
  options: string[];
  englishTranslation: string;
  explanationEnglish: string;
}

function normalizeForComparison(
  text: string,
  tolerant: boolean
): string {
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

function deterministicShuffle(items: string[], seedStr: string): string[] {
  const copy = [...items];
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) | 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) | 0;
    const j = Math.abs(hash) % (i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function StepDrills({
  clozeDrills,
  verbDrills,
  onAllDrillsCompleted,
}: StepDrillsProps) {
  const { settings } = useSettings();
  const isTolerant = settings.accentGrading === "tolerant";
  const drills = React.useMemo<UnifiedDrillItem[]>(() => {
    const clozeItems: UnifiedDrillItem[] = clozeDrills.map((c) => ({
      key: `cloze-${c.id}`,
      kind: "cloze",
      badgeLabel: "Dopunjavanje",
      sentenceWithBlank: c.sentenceWithBlank,
      answer: c.answer,
      options: deterministicShuffle(
        [c.answer, ...c.distractors.slice(0, 3)],
        `cloze-${c.id}-${c.answer}`
      ),
      englishTranslation: getDrillTranslationHr(c),
      explanationEnglish: getDrillExplanationHr(c),
    }));

    const verbItems: UnifiedDrillItem[] = verbDrills.map((v) => ({
      key: `verb-${v.id}`,
      kind: "verb",
      badgeLabel: `${v.infinitive} · ${v.tense} (${v.person})`,
      sentenceWithBlank: v.contextSentenceWithBlank,
      answer: v.conjugatedAnswer,
      options: deterministicShuffle(
        [v.conjugatedAnswer, ...v.distractors.slice(0, 3)],
        `verb-${v.id}-${v.conjugatedAnswer}`
      ),
      englishTranslation: getDrillTranslationHr(v),
      explanationEnglish: getDrillExplanationHr(v),
    }));

    return [...clozeItems, ...verbItems];
  }, [clozeDrills, verbDrills]);

  const [mode, setMode] = React.useState<DrillMode>(settings.defaultDrillMode);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [typedValue, setTypedValue] = React.useState("");
  const [submittedAnswer, setSubmittedAnswer] = React.useState<string | null>(
    null
  );
  const [correctCount, setCorrectCount] = React.useState(0);

  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const currentDrill = drills[currentIndex];
  const isAnswered = submittedAnswer !== null;
  const isCorrect =
    currentDrill &&
    submittedAnswer !== null &&
    normalizeForComparison(submittedAnswer, isTolerant) ===
      normalizeForComparison(currentDrill.answer, isTolerant);

  const completedSentence = currentDrill
    ? currentDrill.sentenceWithBlank.replace("___", currentDrill.answer)
    : "";

  const submitAnswer = (candidate: string) => {
    if (!currentDrill || isAnswered) return;
    const trimmed = candidate.trim();
    if (!trimmed) return;

    setSubmittedAnswer(trimmed);
    if (
      normalizeForComparison(trimmed, isTolerant) ===
      normalizeForComparison(currentDrill.answer, isTolerant)
    ) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    stopItalianSpeech();
    if (currentIndex + 1 < drills.length) {
      setCurrentIndex((idx) => idx + 1);
      setSubmittedAnswer(null);
      setTypedValue("");
    } else {
      const accuracy = Math.round((correctCount / drills.length) * 100);
      onAllDrillsCompleted(accuracy);
    }
  };

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  useKeyboardShortcuts(
    (event) => {
      if (!currentDrill) return;
      if (event.key.toLowerCase() === "r" && isAnswered) {
        event.preventDefault();
        speakItalian(completedSentence, { rate: 1.0 });
        return;
      }

      if (event.key === "Enter" && isAnswered) {
        event.preventDefault();
        handleNext();
        return;
      }

      if (mode === "tap" && !isAnswered) {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < currentDrill.options.length) {
          event.preventDefault();
          submitAnswer(currentDrill.options[idx]!);
        }
      }
    },
    { enabled: Boolean(currentDrill), allowEnterInInput: true }
  );

  if (!currentDrill) {
    return null;
  }

  const blankParts = currentDrill.sentenceWithBlank.split("___");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            Korak 3 · Vježbe i glagoli
          </span>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
            Zadatak {currentIndex + 1} od {drills.length}
          </h1>
        </div>

        {/* Tap | Type Segmented Control */}
        <div
          role="group"
          aria-label="Način unosa odgovora"
          className="inline-flex rounded-xl border border-border bg-secondary p-1"
        >
          {(["tap", "type"] as const).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMode(m);
                  if (m === "type" && !isAnswered) {
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }
                }}
                className={cn(
                  "min-h-9 min-w-14 rounded-lg px-3 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card font-semibold text-primary shadow-xs"
                    : "font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                {m === "tap" ? "Odabir" : "Upis"}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sentence Prompt Card */}
      <Card>
        <CardHeader className="pb-1">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={currentDrill.kind === "verb" ? "accent" : "secondary"}>
              {currentDrill.badgeLabel}
            </Badge>
            {isAnswered && (
              <div className="flex items-center gap-1.5">
                <AudioButton text={completedSentence} showSlowButton={false} />
                <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                  R
                </kbd>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p
            lang="it"
            className="text-lg font-medium leading-relaxed text-foreground"
          >
            {blankParts[0]}
            <span
              className={cn(
                "mx-1 inline-block min-w-16 rounded-md border-b-2 px-2 py-0.5 text-center font-semibold",
                !isAnswered
                  ? "border-primary bg-secondary/80 text-muted-foreground"
                  : isCorrect
                    ? "border-primary bg-accent text-primary"
                    : "border-destructive bg-destructive/10 text-destructive"
              )}
            >
              {isAnswered ? currentDrill.answer : "___"}
            </span>
            {blankParts.slice(1).join("___")}
          </p>
          <p className="text-xs text-muted-foreground">
            {currentDrill.englishTranslation}
          </p>
        </CardContent>
      </Card>

      {/* Tap Mode vs Type Mode */}
      {mode === "tap" ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
          {currentDrill.options.map((option, optIdx) => {
            const isOptionCorrect =
              normalizeForComparison(option, isTolerant) ===
              normalizeForComparison(currentDrill.answer, isTolerant);
            const isOptionPicked =
              submittedAnswer !== null &&
              normalizeForComparison(option, isTolerant) ===
                normalizeForComparison(submittedAnswer, isTolerant);

            return (
              <button
                key={option}
                type="button"
                lang="it"
                disabled={isAnswered}
                onClick={() => submitAnswer(option)}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3.5 py-3 text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !isAnswered &&
                    "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent/40",
                  isAnswered &&
                    isOptionCorrect &&
                    "border-primary bg-accent font-semibold text-primary",
                  isAnswered &&
                    isOptionPicked &&
                    !isOptionCorrect &&
                    "border-destructive bg-destructive/10 text-destructive",
                  isAnswered &&
                    !isOptionCorrect &&
                    !isOptionPicked &&
                    "border-border/60 bg-card/50 text-muted-foreground opacity-60"
                )}
              >
                <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                  {optIdx + 1}
                </kbd>
                <span>{option}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <input
            ref={inputRef}
            type="text"
            lang="it"
            value={typedValue}
            disabled={isAnswered}
            onChange={(e) => setTypedValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submitAnswer(typedValue);
              }
            }}
            placeholder="Upiši talijansku riječ koja nedostaje…"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-12 w-full rounded-xl border border-border bg-card px-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 lg:text-sm"
          />

          <ItalianAccentBar
            targetRef={inputRef}
            value={typedValue}
            onChange={setTypedValue}
            disabled={isAnswered}
          />

          {!isAnswered && (
            <Button
              onClick={() => submitAnswer(typedValue)}
              disabled={typedValue.trim().length === 0}
              className="w-full"
            >
              Provjeri odgovor
            </Button>
          )}
        </div>
      )}

      {/* Instant 1-Sentence Feedback */}
      {isAnswered && (
        <Card
          role="status"
          className={cn(
            "gap-3 p-4",
            isCorrect
              ? "border-primary/40 bg-accent/55"
              : "border-destructive/40 bg-card"
          )}
        >
          <div className="flex items-start gap-2.5">
            {isCorrect ? (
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
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">
                {isCorrect
                  ? "Točno!"
                  : `Točan odgovor: „${currentDrill.answer}”`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {currentDrill.explanationEnglish}
              </p>
            </div>
          </div>

          <Button onClick={handleNext} className="w-full justify-between">
            <span>
              {currentIndex + 1 < drills.length
                ? "Sljedeći zadatak"
                : "Nastavi na aktivno prisjećanje"}
            </span>
            <ArrowRight aria-hidden="true" />
          </Button>
        </Card>
      )}
    </div>
  );
}
