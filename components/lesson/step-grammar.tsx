"use client";

import { AlertCircle } from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Lesson } from "@/lib/schemas/lesson";
import { getGrammarExampleHr } from "@/lib/lesson/croatian-fields";

interface StepGrammarProps {
  grammarNote: Lesson["grammarNote"];
}

export function StepGrammar({ grammarNote }: StepGrammarProps) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
          Korak 1 · Pregled gramatike
        </span>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          {grammarNote.headline}
        </h1>
      </div>

      {/* Concise Rule + Pattern Formula */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Glavno pravilo</CardTitle>
          <CardDescription className="text-sm leading-relaxed text-foreground/90">
            {grammarNote.conciseRule}
          </CardDescription>
        </CardHeader>
        {grammarNote.patternFormula && (
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-primary/20 bg-accent/60 px-3.5 py-2.5 font-mono text-xs font-medium text-primary">
              {grammarNote.patternFormula}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Pattern Table */}
      {grammarNote.patternTable.length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-border/80 bg-secondary/55 px-4 py-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.07em] text-muted-foreground">
              Pregled oblika
            </h2>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[280px] divide-y divide-border/70">
              {grammarNote.patternTable.map((row, idx) => (
                <div
                  key={`${row.cue}-${idx}`}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-3 px-4 py-3 text-xs"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-muted-foreground">{row.cue}</span>
                    <span
                      lang="it"
                      className="text-sm font-semibold text-primary"
                    >
                      <InteractiveItalianText text={row.form} />
                    </span>
                  </div>
                  <div
                    lang="it"
                    className="min-w-0 self-center leading-relaxed text-foreground/90"
                  >
                    <InteractiveItalianText text={row.example} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Examples with Play-Audio Buttons */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Primjeri u kontekstu
        </h2>
        {grammarNote.examples.map((ex, idx) => (
          <Card key={`${ex.italian}-${idx}`} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p
                  lang="it"
                  className="text-base font-medium leading-snug text-foreground"
                >
                  <InteractiveItalianText
                    text={ex.italian}
                    sentenceHr={getGrammarExampleHr(ex)}
                  />
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {getGrammarExampleHr(ex)}
                </p>
                {ex.highlight && (
                  <span
                    lang="it"
                    className="mt-2 inline-block rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-primary"
                  >
                    Fokus: {ex.highlight}
                  </span>
                )}
              </div>
              <AudioButton text={ex.italian} className="shrink-0" />
            </div>
          </Card>
        ))}
      </section>

      {/* Common Traps */}
      {grammarNote.commonTraps.length > 0 && (
        <Card className="border-border bg-secondary/45">
          <CardHeader className="pb-1">
            <div className="flex items-center gap-2 text-foreground">
              <AlertCircle
                aria-hidden="true"
                className="size-4 text-primary shrink-0"
              />
              <CardTitle className="text-sm">Česte zamke</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
              {grammarNote.commonTraps.map((trap, idx) => (
                <li key={idx} className="flex gap-2">
                  <span aria-hidden="true" className="font-bold text-primary">
                    ·
                  </span>
                  <span>{trap}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
