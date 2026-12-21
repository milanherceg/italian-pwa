"use client";

import * as React from "react";
import { Check, Eye, RotateCcw } from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { ActiveRecallDrill } from "@/lib/schemas/lesson";
import { getRecallCueHr } from "@/lib/lesson/croatian-fields";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";

interface StepRecallProps {
  drills: readonly ActiveRecallDrill[];
  onAllRecallsCompleted: (recallScore: number) => void;
}

export function StepRecall({
  drills,
  onAllRecallsCompleted,
}: StepRecallProps) {
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const current = drills[currentIndex];
  const initialSeconds = current?.spokenPauseSeconds ?? 6;

  const [secondsLeft, setSecondsLeft] = React.useState(initialSeconds);
  const [revealed, setRevealed] = React.useState(false);
  const [nailedCount, setNailedCount] = React.useState(0);

  const revealAndSpeak = React.useCallback((italianText: string) => {
    setSecondsLeft(0);
    setRevealed(true);
    speakItalian(italianText, { rate: 1.0 });
  }, []);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  React.useEffect(() => {
    if (!current || revealed || secondsLeft <= 0) return;

    const timer = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        revealAndSpeak(current.targetItalian);
      } else {
        setSecondsLeft((prev) => prev - 1);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [secondsLeft, revealed, current, revealAndSpeak]);

  if (!current) {
    return null;
  }

  const totalPause = Math.max(1, current.spokenPauseSeconds);
  const elapsedPercent = Math.min(
    100,
    Math.round(((totalPause - secondsLeft) / totalPause) * 100)
  );

  const handleGrade = (nailed: boolean) => {
    stopItalianSpeech();
    const updatedNailed = nailed ? nailedCount + 1 : nailedCount;
    if (nailed) {
      setNailedCount(updatedNailed);
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex < drills.length) {
      const nextDuration = drills[nextIndex]?.spokenPauseSeconds ?? 6;
      setCurrentIndex(nextIndex);
      setSecondsLeft(nextDuration);
      setRevealed(false);
    } else {
      const score = Math.round((updatedNailed / drills.length) * 100);
      onAllRecallsCompleted(score);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            Korak 4 · Aktivno prisjećanje
          </span>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
            Zadatak {currentIndex + 1} od {drills.length}
          </h1>
        </div>
        <Badge variant="secondary">Izgovori naglas</Badge>
      </div>

      {/* English Cue Card */}
      <Card>
        <CardHeader>
          <span className="text-xs font-medium text-muted-foreground">
            Izrazi na talijanskom:
          </span>
          <CardTitle className="text-lg leading-snug">
            „{getRecallCueHr(current)}”
          </CardTitle>
          {current.keyGrammarPoint && (
            <CardDescription className="text-xs">
              Fokus: {current.keyGrammarPoint}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent>
          {!revealed ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-secondary/50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">
                  Izgovori naglas prije prikaza…
                </span>
                <span className="font-mono text-sm font-semibold text-primary">
                  {secondsLeft}s
                </span>
              </div>
              <Progress
                value={elapsedPercent}
                label="Odbrojavanje za izgovor"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => revealAndSpeak(current.targetItalian)}
                className="w-full"
              >
                <Eye aria-hidden="true" />
                <span>Prikaži odgovor</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-xl border border-primary/35 bg-accent/55 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Ciljni talijanski
                  </span>
                  <p
                    lang="it"
                    className="mt-1 text-base font-semibold leading-snug text-foreground"
                  >
                    {current.targetItalian}
                  </p>
                </div>
                <AudioButton text={current.targetItalian} />
              </div>

              {current.acceptableVariants.length > 0 && (
                <div className="border-t border-primary/15 pt-2.5 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground/85">
                    Također prirodno:
                  </span>{" "}
                  <span lang="it">
                    {current.acceptableVariants.join(" · ")}
                  </span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Self-Grade Controls */}
      {revealed && (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            size="lg"
            onClick={() => handleGrade(false)}
            className="w-full"
          >
            <RotateCcw aria-hidden="true" />
            <span>Nisam znao/la</span>
          </Button>
          <Button
            variant="default"
            size="lg"
            onClick={() => handleGrade(true)}
            className="w-full"
          >
            <Check aria-hidden="true" />
            <span>Znao/la sam</span>
          </Button>
        </div>
      )}
    </div>
  );
}
