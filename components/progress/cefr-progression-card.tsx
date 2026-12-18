"use client";

import Link from "next/link";
import { ArrowRight, Award, Lock } from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  getLevelCompletion,
  isLevelPassed,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import { CEFR_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CefrProgressionCard({
  lessonCountsByLevel,
}: {
  lessonCountsByLevel: LevelCountsMap;
}) {
  const { t } = useTranslation();
  const { settings } = useSettings();

  return (
    <Card className="border-border/80 bg-card shadow-xs">
      <CardHeader className="pb-4">
        <CardTitle>{t.progress.cefrProgressionTitle}</CardTitle>
        <CardDescription>{t.progress.cefrProgressionDescription}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {CEFR_LEVELS.map((level) => {
          const unlocked = isLevelUnlocked(
            level,
            settings,
            lessonCountsByLevel
          );
          const passed = isLevelPassed(level, settings, lessonCountsByLevel);
          const { completed, total, percent } = getLevelCompletion(
            level,
            lessonCountsByLevel
          );

          const statusLabel = passed
            ? t.progress.statusPassed
            : unlocked
              ? t.progress.statusInProgress
              : t.progress.statusLocked;

          return (
            <div
              key={level}
              className={cn(
                "flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                unlocked
                  ? "border-border/80 bg-background/70"
                  : "border-border/50 bg-secondary/35 opacity-80"
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex min-w-9 items-center justify-center rounded-lg border border-primary/20 bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                    {level}
                  </span>
                  <Badge
                    variant={
                      passed
                        ? "default"
                        : unlocked
                          ? "accent"
                          : "secondary"
                    }
                  >
                    {statusLabel}
                  </Badge>
                  <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-muted-foreground sm:ml-0">
                    {completed} / {total} ({percent}%)
                  </span>
                </div>

                <Progress
                  value={percent}
                  label={`${level}: ${percent}%`}
                  className="h-2"
                />
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {unlocked ? (
                  <>
                    <Link
                      href={`/path?level=${level}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "min-h-10 gap-1.5"
                      )}
                    >
                      <span>{t.progress.continueAction}</span>
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                    <Link
                      href={`/exam/${level}`}
                      className={cn(
                        buttonVariants({
                          variant: passed ? "ghost" : "default",
                          size: "sm",
                        }),
                        "min-h-10 gap-1.5"
                      )}
                    >
                      <Award aria-hidden="true" className="size-3.5" />
                      <span>{t.progress.levelExamAction}</span>
                    </Link>
                  </>
                ) : (
                  <div className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-3 text-xs font-medium text-muted-foreground">
                    <Lock aria-hidden="true" className="size-3.5" />
                    <span>{t.progress.statusLocked}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
