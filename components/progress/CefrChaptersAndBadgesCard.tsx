"use client";

import Link from "next/link";
import { ArrowRight, Award, Check, Lock } from "lucide-react";
import { StoryUnitIcon } from "@/components/path/StoryUnitIcon";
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
import {
  CHAPTER_STORIES,
  type EarnedBadgesSummary,
} from "@/lib/curriculum/story-journey";
import {
  getLevelCompletion,
  isLevelPassed,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import { readExamScoresLocal } from "@/lib/progress/skill-tracker";
import { CEFR_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CefrChaptersAndBadgesCard({
  lessonCountsByLevel,
  badgesSummary,
}: {
  lessonCountsByLevel: LevelCountsMap;
  badgesSummary: EarnedBadgesSummary;
}) {
  const { settings } = useSettings();
  const examScores = readExamScoresLocal();

  return (
    <Card className="border-border/80 bg-card shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>CEFR poglavlja i značke cjelina</CardTitle>
            <CardDescription>
              Pregled razina A1–B2, status ispita i osvojene značke završenih
              cjelina.
            </CardDescription>
          </div>
          <Badge variant="accent" className="tabular-nums">
            Značke: {badgesSummary.earnedCount} / {badgesSummary.totalCount}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {/* 4-level CEFR overview */}
        <div className="flex flex-col gap-3">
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
            const chapter = CHAPTER_STORIES[level];
            const score = examScores[level];

            const statusLabel = passed
              ? typeof score === "number"
                ? `Ispit položen · ${score} %`
                : "Ispit položen"
              : unlocked
                ? "U tijeku"
                : "Zaključano";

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
                    <span className="truncate text-xs font-semibold text-foreground">
                      {chapter.chapterTitle}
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
                      {completed} / {total} ({percent} %)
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
                        <span>Nastavi</span>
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
                        <span>Ispit</span>
                      </Link>
                    </>
                  ) : (
                    <div className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-3 text-xs font-medium text-muted-foreground">
                      <Lock aria-hidden="true" className="size-3.5" />
                      <span>Zaključano</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Earned Unit Badges Shelf */}
        <div className="border-t border-border/60 pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <Award aria-hidden="true" className="size-3.5 text-primary" />
              <span>Osvojene značke cjelina</span>
            </h3>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {badgesSummary.earnedCount} osvojeno
            </span>
          </div>

          {badgesSummary.earnedBadges.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/75 bg-secondary/25 px-3.5 py-3 text-xs text-muted-foreground">
              Završi sve lekcije unutar bilo koje cjeline na stazi da osvojiš
              njezinu prvu značku.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {badgesSummary.earnedBadges.map((badge) => (
                <div
                  key={badge.moduleId}
                  className="flex items-center gap-2.5 rounded-xl border border-emerald-600/25 bg-emerald-500/8 px-3 py-2.5 dark:border-emerald-400/25 dark:bg-emerald-500/12"
                >
                  <span className="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950">
                    <StoryUnitIcon icon={badge.icon} className="size-4" />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 flex size-3.5 items-center justify-center rounded-full border border-card bg-emerald-700 text-white"
                    >
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {badge.cefrLevel} · Cjelina {badge.unitNumber}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {badge.location}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
