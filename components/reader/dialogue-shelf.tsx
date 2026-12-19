"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Clock, MessageSquareText, PlayCircle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  readDialogueProgressMap,
  type DialogueProgressRecord,
  type DialogueReadingStatus,
} from "@/lib/curriculum/dialogue-progress";
import {
  computeDialogueWordCount,
  MINI_DIALOGUES,
} from "@/lib/curriculum/mini-dialogues";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type DialogueFilter = "ALL" | CefrLevel;

const STATUS_DISPLAY: Record<
  DialogueReadingStatus,
  {
    label: string;
    variant: "secondary" | "accent" | "default";
    icon: typeof Sparkles;
  }
> = {
  unread: { label: "Novo", variant: "secondary", icon: Sparkles },
  in_progress: { label: "U tijeku", variant: "accent", icon: PlayCircle },
  finished: { label: "Pročitano ✓", variant: "default", icon: CheckCircle2 },
};

export function DialogueShelf() {
  const [levelFilter, setLevelFilter] = React.useState<DialogueFilter>("ALL");
  const [progressMap, setProgressMap] = React.useState<
    Record<string, DialogueProgressRecord>
  >({});

  React.useEffect(() => {
    setProgressMap(readDialogueProgressMap());
    const handleFocus = () => setProgressMap(readDialogueProgressMap());
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  const filteredDialogues = React.useMemo(() => {
    if (levelFilter === "ALL") return MINI_DIALOGUES;
    return MINI_DIALOGUES.filter((d) => d.cefrLevel === levelFilter);
  }, [levelFilter]);

  const completedCount = MINI_DIALOGUES.filter(
    (d) => progressMap[d.dialogueId]?.status === "finished"
  ).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Stats + Level Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <MessageSquareText aria-hidden="true" className="size-4" />
          </span>
          <div>
            <p className="font-semibold text-foreground">
              Situacijski dijalozi ({completedCount} / {MINI_DIALOGUES.length} pročitano)
            </p>
            <p className="text-muted-foreground">
              Svakodnevne situacije s govornicima, audio reprodukcijom i klikabilnim riječima.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtriraj dijaloge po CEFR razini"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(["ALL", ...CEFR_LEVELS] as const).map((lvl) => {
            const active = levelFilter === lvl;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={active}
                onClick={() => setLevelFilter(lvl)}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center rounded-full border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary font-semibold text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {lvl === "ALL" ? "Sve" : lvl}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dialogues Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredDialogues.map((dlg) => {
          const progress = progressMap[dlg.dialogueId];
          const status: DialogueReadingStatus = progress?.status ?? "unread";
          const statusMeta = STATUS_DISPLAY[status];
          const StatusIcon = statusMeta.icon;
          const wordCount = computeDialogueWordCount(dlg);
          const estMinutes = Math.max(1, Math.round(wordCount / 85));
          const uniqueSpeakers = Array.from(
            new Set(dlg.turns.map((t) => t.speaker))
          );

          return (
            <Link
              key={dlg.dialogueId}
              href={`/reader/dialogue/${encodeURIComponent(dlg.dialogueId)}`}
              prefetch={false}
              className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="relative flex h-full flex-col justify-between gap-4 border-border/80 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
                <CardHeader className="gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge variant="accent">{dlg.cefrLevel}</Badge>
                      <span className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        {dlg.topicTag}
                      </span>
                    </div>

                    <Badge
                      variant={statusMeta.variant}
                      className="inline-flex shrink-0 items-center gap-1"
                    >
                      <StatusIcon aria-hidden="true" className="size-3" />
                      <span>{statusMeta.label}</span>
                    </Badge>
                  </div>

                  <CardTitle
                    lang="it"
                    className="pt-0.5 font-serif text-xl font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
                  >
                    {dlg.title}
                  </CardTitle>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {dlg.settingCroatian}
                  </p>
                </CardHeader>

                <CardContent className="flex flex-col gap-2 border-t border-border/60 pt-3.5">
                  <CardDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock aria-hidden="true" className="size-3.5" />
                      <span>
                        ~{estMinutes} min · {dlg.turns.length} replika
                      </span>
                    </span>

                    <span className="font-medium text-foreground/85">
                      {progress?.quizScore !== null &&
                      progress?.quizScore !== undefined
                        ? `Kviz ${progress.quizScore}%`
                        : uniqueSpeakers.join(" & ")}
                    </span>
                  </CardDescription>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
