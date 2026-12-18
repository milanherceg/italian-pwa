"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  Loader2,
  Lock,
  PlayCircle,
  X,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  fetchLocalizedModulesBatch,
  seedModuleBatchCache,
} from "@/lib/localize-client";
import {
  getLevelCompletion,
  getNextCefrLevel,
  getPreviousCefrLevel,
  isLevelPassed,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import type { LocalizedModuleOverlay } from "@/lib/schemas/localize";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export type LessonStatus = "not_started" | "in_progress" | "completed";

export interface PathLessonItem {
  id: string;
  moduleId: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  objective: string;
  estimatedMinutes: number;
  status: LessonStatus;
  lastScore: number | null;
}

export interface PathModuleItem {
  id: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  grammarFocus: string;
  lexicalFocus: string;
  lessons: PathLessonItem[];
}

interface CurriculumPathClientProps {
  modules: PathModuleItem[];
  initialLevel?: CefrLevel;
  lockedNoticeLevel?: CefrLevel | null;
  initialHrOverlays?: Record<string, LocalizedModuleOverlay>;
}

const STATUS_META: Record<
  LessonStatus,
  {
    label: "Not Started" | "In Progress" | "Completed";
    badgeVariant: "secondary" | "accent" | "default";
    icon: typeof Circle;
  }
> = {
  not_started: {
    label: "Not Started",
    badgeVariant: "secondary",
    icon: Circle,
  },
  in_progress: {
    label: "In Progress",
    badgeVariant: "accent",
    icon: PlayCircle,
  },
  completed: {
    label: "Completed",
    badgeVariant: "default",
    icon: CheckCircle2,
  },
};

export function CurriculumPathClient({
  modules,
  initialLevel = "A1",
  lockedNoticeLevel = null,
  initialHrOverlays,
}: CurriculumPathClientProps) {
  const { t, lang, hydrated } = useTranslation();
  const { settings } = useSettings();
  const [selectedLevel, setSelectedLevel] =
    React.useState<CefrLevel>(initialLevel);
  const [dismissedLockedNotice, setDismissedLockedNotice] =
    React.useState(false);
  const [hrOverlays, setHrOverlays] = React.useState<Record<
    string,
    LocalizedModuleOverlay
  > | null>(() =>
    initialHrOverlays && Object.keys(initialHrOverlays).length > 0
      ? initialHrOverlays
      : null
  );
  const [translating, setTranslating] = React.useState(false);
  const [translationError, setTranslationError] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  const expectedIds = React.useMemo(
    () => modules.map((m) => m.id),
    [modules]
  );

  React.useEffect(() => {
    if (initialHrOverlays && Object.keys(initialHrOverlays).length > 0) {
      seedModuleBatchCache("hr", initialHrOverlays);
    }
  }, [initialHrOverlays]);

  React.useEffect(() => {
    if (!hydrated) return;
    if (lang !== "hr") {
      setTranslating(false);
      setTranslationError(false);
      return;
    }

    const hasAll =
      hrOverlays !== null &&
      expectedIds.every((id) => Boolean(hrOverlays[id]));
    if (hasAll) {
      setTranslating(false);
      setTranslationError(false);
      return;
    }

    const controller = new AbortController();
    setTranslating(true);
    setTranslationError(false);

    fetchLocalizedModulesBatch("hr", {
      expectedIds,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) {
          setHrOverlays(items);
          setTranslationError(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setTranslationError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTranslating(false);
      });

    return () => {
      controller.abort();
    };
  }, [hydrated, lang, hrOverlays, expectedIds, retryNonce]);

  const localizedModules = React.useMemo(() => {
    if (lang !== "hr" || !hrOverlays) return modules;
    return modules.map((mod) => {
      const ov = hrOverlays[mod.id];
      if (!ov) return mod;
      const lessonOvById = new Map(ov.lessons.map((l) => [l.id, l]));
      return {
        ...mod,
        title: ov.title || mod.title,
        grammarFocus: ov.grammarFocus || mod.grammarFocus,
        lexicalFocus: ov.lexicalFocus || mod.lexicalFocus,
        lessons: mod.lessons.map((lesson) => {
          const lov = lessonOvById.get(lesson.id);
          if (!lov) return lesson;
          return {
            ...lesson,
            title: lov.title || lesson.title,
            objective: lov.objective || lesson.objective,
          };
        }),
      };
    });
  }, [modules, lang, hrOverlays]);

  const statusLabels: Record<LessonStatus, string> = {
    not_started: t.path.notStarted,
    in_progress: t.path.inProgress,
    completed: t.path.completed,
  };

  const filteredModules = React.useMemo(
    () => localizedModules.filter((mod) => mod.cefrLevel === selectedLevel),
    [localizedModules, selectedLevel]
  );

  const countByLevel = React.useMemo(() => {
    const counts: Record<CefrLevel, number> = { A1: 0, A2: 0, B1: 0, B2: 0 };
    for (const mod of modules) {
      counts[mod.cefrLevel] += 1;
    }
    return counts;
  }, [modules]);

  const lessonCountsByLevel = React.useMemo<LevelCountsMap>(() => {
    const map: LevelCountsMap = {};
    for (const mod of modules) {
      const curr = map[mod.cefrLevel] ?? { total: 0, completed: 0 };
      curr.total += mod.lessons.length;
      curr.completed += mod.lessons.filter((l) => l.status === "completed").length;
      map[mod.cefrLevel] = curr;
    }
    return map;
  }, [modules]);

  const isSelectedUnlocked = isLevelUnlocked(
    selectedLevel,
    settings,
    lessonCountsByLevel
  );
  const isSelectedPassed = isLevelPassed(
    selectedLevel,
    settings,
    lessonCountsByLevel
  );
  const prevLevel = getPreviousCefrLevel(selectedLevel);
  const nextLevel = getNextCefrLevel(selectedLevel);
  const prevCompletion = prevLevel
    ? getLevelCompletion(prevLevel, lessonCountsByLevel)
    : null;

  return (
    <div className="flex flex-col gap-5">
      {lockedNoticeLevel && !dismissedLockedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-accent/35 px-4 py-3 text-xs text-foreground"
        >
          <div className="flex items-center gap-2.5">
            <Lock aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span>
              {t.path.redirectLockedNotice.replace("{level}", lockedNoticeLevel)}
            </span>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setDismissedLockedNotice(true)}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      )}
      {/* Sticky Glassmorphic 4-option CEFR Segmented Control */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top,0px)+0.5rem)] z-20 rounded-2xl border border-black/5 bg-[#F8F7F4]/85 p-1.5 shadow-sm backdrop-blur-xl backdrop-saturate-150 lg:top-3 dark:border-white/10 dark:bg-[#1C1B1A]/85">
        <div
          role="group"
          aria-label={t.path.filterAria}
          className="grid grid-cols-4 gap-1"
        >
          {CEFR_LEVELS.map((level) => {
            const isSelected = selectedLevel === level;
            const moduleCount = countByLevel[level];
            const unlocked = isLevelUnlocked(
              level,
              settings,
              lessonCountsByLevel
            );

            return (
              <button
                key={level}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedLevel(level)}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-card font-semibold text-primary shadow-xs"
                    : unlocked
                      ? "font-medium text-muted-foreground hover:bg-card/50 hover:text-foreground"
                      : "font-medium text-muted-foreground/75 hover:bg-card/40 hover:text-muted-foreground"
                )}
              >
                {!unlocked && (
                  <Lock
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                )}
                <span>{level}</span>
                {moduleCount > 0 && unlocked && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                      isSelected
                        ? "bg-accent text-primary"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {moduleCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {translating && (
        <div className="flex items-center gap-2 self-start rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-xs">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-primary" />
          <span>{t.path.translatingHint}</span>
        </div>
      )}

      {translationError && !translating && lang === "hr" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.common.translationFailed}</span>
          </div>
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="rounded-lg border border-destructive/40 bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {/* Locked Level Card OR Unlocked Module Accordion Cards */}
      {!isSelectedUnlocked && prevLevel && prevCompletion ? (
        <Card className="border-border/80 bg-card/95 p-6 shadow-xs">
          <CardContent className="mx-auto flex max-w-md flex-col items-center gap-5 p-0 py-4 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border/80 bg-secondary text-muted-foreground">
              <Lock aria-hidden="true" className="size-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                {t.path.lockedTitle.replace("{level}", selectedLevel)}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t.path.lockedDescription
                  .replace("{prev}", prevLevel)
                  .replace("{level}", selectedLevel)}
              </p>
            </div>

            <div className="w-full rounded-xl border border-border/75 bg-background/70 p-4 text-left">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">
                  {t.path.prerequisiteProgressLabel.replace("{prev}", prevLevel)}
                </span>
                <span className="font-mono font-semibold tabular-nums text-muted-foreground">
                  {prevCompletion.completed} / {prevCompletion.total} ({prevCompletion.percent}%)
                </span>
              </div>
              <Progress
                value={prevCompletion.percent}
                label={t.path.prerequisiteProgressLabel.replace("{prev}", prevLevel)}
              />
            </div>

            <div className="flex w-full flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                onClick={() => setSelectedLevel(prevLevel)}
                className="min-h-11 flex-1 gap-2"
              >
                {t.path.continuePrevLevel.replace("{prev}", prevLevel)}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
              <Link
                href={`/exam/${prevLevel}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "min-h-11 flex-1 gap-2"
                )}
              >
                <Award aria-hidden="true" className="size-4" />
                {t.path.takePrevExam.replace("{prev}", prevLevel)}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : filteredModules.length === 0 ? (
        <Card className="bg-secondary/35 text-center">
          <CardContent className="flex flex-col items-center gap-1.5 py-8">
            <p className="text-sm font-medium text-foreground">
              {t.path.noModulesTitle.replace("{level}", selectedLevel)}
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              {t.path.noModulesDescription}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div
            aria-label={`CEFR ${selectedLevel} modules`}
            className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2"
          >
            {filteredModules.map((mod) => {
              const completedCount = mod.lessons.filter(
                (lesson) => lesson.status === "completed"
              ).length;

              return (
                <details
                  key={mod.id}
                  open
                  className="group rounded-2xl border border-border/80 bg-card text-card-foreground shadow-[0_1px_2px_rgba(28,31,29,0.04)] transition-colors hover:border-primary/30"
                >
                  <summary className="flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl p-5 transition-colors hover:bg-secondary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ChevronDown
                      aria-hidden="true"
                      className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 -rotate-90 group-open:rotate-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2">
                          <Badge variant="accent">{mod.id}</Badge>
                          <span className="text-xs font-medium text-muted-foreground">
                            {completedCount}/{mod.lessons.length}{" "}
                            {t.path.completedCountSuffix}
                          </span>
                        </span>
                      </div>
                      <div className="mt-2 font-serif text-lg font-semibold leading-snug tracking-tight text-foreground">
                        {mod.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        <span className="font-medium text-foreground/85">
                          {t.path.grammarFocus}:
                        </span>{" "}
                        {mod.grammarFocus}
                      </p>
                    </div>
                  </summary>

                  <div className="border-t border-border/70 px-4 pb-4 pt-3">
                    {mod.lessons.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {t.path.noLessonsInModule}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-2.5">
                        {mod.lessons.map((lesson) => {
                          const statusInfo = STATUS_META[lesson.status];
                          const StatusIcon = statusInfo.icon;

                          return (
                            <li key={lesson.id}>
                              <Link
                                href={`/lesson/${encodeURIComponent(lesson.id)}`}
                                className="flex min-h-14 items-start justify-between gap-2.5 rounded-lg border border-border/75 bg-background/65 p-3 transition-all hover:border-primary/40 hover:bg-accent/35 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:p-3.5"
                              >
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  <StatusIcon
                                    aria-hidden="true"
                                    className={cn(
                                      "mt-0.5 size-4 shrink-0",
                                      lesson.status === "completed"
                                        ? "text-primary"
                                        : lesson.status === "in_progress"
                                          ? "text-primary/80"
                                          : "text-muted-foreground"
                                    )}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold leading-snug text-foreground">
                                      {lesson.title}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                      <span className="inline-flex items-center gap-1">
                                        <Clock
                                          aria-hidden="true"
                                          className="size-3"
                                        />
                                        {lesson.estimatedMinutes} {t.common.min}
                                      </span>
                                      {lesson.lastScore !== null && (
                                        <span>
                                          · {t.path.scoreLabel} {lesson.lastScore}%
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <Badge
                                  variant={statusInfo.badgeVariant}
                                  className="shrink-0"
                                >
                                  {statusLabels[lesson.status]}
                                </Badge>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}
          </div>

          {/* Level Mastery Exam Capstone Card */}
          <Card className="border-primary/20 bg-accent/20">
            <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-xl",
                    isSelectedPassed
                      ? "bg-primary text-primary-foreground"
                      : "border border-primary/20 bg-card text-primary"
                  )}
                >
                  <Award aria-hidden="true" className="size-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg font-semibold text-foreground">
                      {t.path.capstoneExamTitle.replace("{level}", selectedLevel)}
                    </h3>
                    <Badge variant={isSelectedPassed ? "default" : "accent"}>
                      {isSelectedPassed
                        ? t.path.examPassedBadge
                        : t.path.examThresholdBadge}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {nextLevel
                      ? t.path.capstoneExamDescNext
                          .replace("{level}", selectedLevel)
                          .replace("{next}", nextLevel)
                      : t.path.capstoneExamDescFinal.replace(
                          "{level}",
                          selectedLevel
                        )}
                  </p>
                </div>
              </div>

              <Link
                href={`/exam/${selectedLevel}`}
                className={cn(
                  buttonVariants({
                    variant: isSelectedPassed ? "outline" : "default",
                  }),
                  "min-h-11 shrink-0 gap-2"
                )}
              >
                <span>
                  {isSelectedPassed
                    ? t.path.retakeExamButton
                    : t.path.takeExamButton}
                </span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
