"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Stamp,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { ActivityHeatmap } from "@/components/progress/ActivityHeatmap";
import { CefrChaptersAndBadgesCard } from "@/components/progress/CefrChaptersAndBadgesCard";
import { GrammarMatrixCard } from "@/components/progress/grammar-matrix-card";
import { SkillBreakdownCard } from "@/components/progress/SkillBreakdownCard";
import { SrsHealthCard } from "@/components/progress/srs-health-card";
import { VocabularyGrowthChart } from "@/components/progress/VocabularyGrowthChart";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  computeLearningAnalytics,
  formatStudyTime,
  type AnalyticsRows,
} from "@/lib/analytics";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import { computeEarnedBadges } from "@/lib/curriculum/story-journey";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { computeWeeklyPaceAndRestDays } from "@/lib/progress/pace";
import {
  computeSkillBreakdown,
  readSkillActivityLog,
} from "@/lib/progress/skill-tracker";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

interface FetchState {
  loading: boolean;
  error: string | null;
  rows: AnalyticsRows | null;
  fetchedAt: number;
}

async function fetchAnalyticsRows(): Promise<AnalyticsRows> {
  const supabase = createClient();
  const [
    modules,
    lessons,
    lessonProgress,
    srsCards,
    knownWords,
    stories,
    storyProgress,
    dailyActivity,
  ] = await Promise.all([
    supabase
      .from("modules")
      .select("id, cefr_level, order_index, title, grammar_focus"),
    supabase
      .from("lessons")
      .select("id, module_id, cefr_level, order_index, title, grammar_tags"),
    supabase
      .from("lesson_progress")
      .select("lesson_id, status, last_score, completed_at, updated_at"),
    supabase
      .from("srs_cards")
      .select(
        "id, card_type, lemma, grammar_tag, due, reps, lapses, state, last_review, created_at"
      ),
    supabase.from("known_words").select("lemma, marked_at"),
    supabase.from("stories").select("id, cefr_level, word_count"),
    supabase
      .from("story_progress")
      .select("story_id, status, quiz_score, completed_at"),
    supabase
      .from("daily_activity")
      .select(
        "activity_date, minutes_studied, lessons_completed, reviews_completed, words_read"
      )
      .order("activity_date", { ascending: true }),
  ]);

  const results = {
    modules,
    lessons,
    lessonProgress,
    srsCards,
    knownWords,
    stories,
    storyProgress,
    dailyActivity,
  };
  for (const [name, result] of Object.entries(results)) {
    if (result.error) {
      throw new Error(`${name}: ${result.error.message}`);
    }
  }

  return {
    modules: modules.data ?? [],
    lessons: lessons.data ?? [],
    lessonProgress: lessonProgress.data ?? [],
    srsCards: srsCards.data ?? [],
    knownWords: knownWords.data ?? [],
    stories: stories.data ?? [],
    storyProgress: storyProgress.data ?? [],
    dailyActivity: dailyActivity.data ?? [],
  };
}

export function ProgressAnalyticsClient() {
  const { t, locale } = useTranslation();
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const supabaseReady = isSupabaseConfigured();
  const [state, setState] = React.useState<FetchState>(() => {
    const cached = getTabCache<{ rows: AnalyticsRows; fetchedAt: number }>(
      "progress"
    );
    if (cached) {
      return {
        loading: false,
        error: null,
        rows: cached.data.rows,
        fetchedAt: cached.data.fetchedAt,
      };
    }
    return {
      loading: supabaseReady,
      error: supabaseReady ? null : t.settings.supabaseMissing,
      rows: null,
      fetchedAt: 0,
    };
  });

  const load = React.useCallback(async () => {
    if (!supabaseReady) return;
    await Promise.resolve();
    try {
      const rows = await fetchAnalyticsRows();
      const fetchedAt = Date.now();
      setTabCache("progress", { rows, fetchedAt });
      setState({ loading: false, error: null, rows, fetchedAt });
    } catch (err) {
      console.error("[progress] Failed to load analytics:", err);
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : t.progress.loadError,
      }));
    }
  }, [supabaseReady, t.progress.loadError]);

  React.useEffect(() => {
    const cached = getTabCache<{ rows: AnalyticsRows; fetchedAt: number }>(
      "progress"
    );
    if (cached) {
      setState({
        loading: false,
        error: null,
        rows: cached.data.rows,
        fetchedAt: cached.data.fetchedAt,
      });
      if (cached.isStale) {
        void load();
      }
    } else {
      void load();
    }

    const unsub = subscribeTabCache("progress", () => {
      const latest = getTabCache<{ rows: AnalyticsRows; fetchedAt: number }>(
        "progress"
      );
      if (!latest || latest.isStale) {
        void load();
      }
    });

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        const latest = getTabCache<{ rows: AnalyticsRows; fetchedAt: number }>(
          "progress"
        );
        if (!latest || latest.isStale) {
          void load();
        }
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsub();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const analytics = React.useMemo(
    () =>
      state.rows
        ? computeLearningAnalytics(
            state.rows,
            "30D",
            new Date(state.fetchedAt)
          )
        : null,
    [state.rows, state.fetchedAt]
  );

  const skillBreakdown = React.useMemo(() => {
    if (!state.rows) return null;
    return computeSkillBreakdown(state.rows, readSkillActivityLog());
  }, [state.rows]);

  const badgesSummary = React.useMemo(() => {
    if (!state.rows) return null;
    const completedLessonIds = new Set(
      state.rows.lessonProgress
        .filter((lp) => lp.status === "completed")
        .map((lp) => lp.lesson_id)
    );
    const countsByMod = new Map<string, { total: number; completed: number }>();
    for (const lesson of state.rows.lessons) {
      const curr = countsByMod.get(lesson.module_id) ?? {
        total: 0,
        completed: 0,
      };
      curr.total += 1;
      if (completedLessonIds.has(lesson.id)) curr.completed += 1;
      countsByMod.set(lesson.module_id, curr);
    }

    return computeEarnedBadges(
      state.rows.modules.map((mod) => {
        const counts = countsByMod.get(mod.id) ?? { total: 0, completed: 0 };
        return {
          id: mod.id,
          cefrLevel: mod.cefr_level,
          orderIndex: mod.order_index,
          title: mod.title,
          totalLessons: counts.total,
          completedLessons: counts.completed,
        };
      })
    );
  }, [state.rows]);

  const paceSummary = React.useMemo(() => {
    if (!state.rows) return null;
    const activeDates = new Set<string>();
    for (const row of state.rows.dailyActivity) {
      if (
        row.minutes_studied > 0 ||
        row.lessons_completed > 0 ||
        row.reviews_completed > 0 ||
        row.words_read > 0
      ) {
        activeDates.add(row.activity_date);
      }
    }
    return computeWeeklyPaceAndRestDays({
      activeDates,
      weeklyTarget: settings.weeklyPaceTarget,
    });
  }, [state.rows, settings.weeklyPaceTarget]);

  const effectiveCurrentStreak = paceSummary
    ? paceSummary.streakDays
    : (analytics?.streak.currentStreak ?? 0);
  const effectiveLongestStreak = paceSummary
    ? Math.max(
        analytics?.streak.longestStreak ?? 0,
        paceSummary.longestStreakDays
      )
    : (analytics?.streak.longestStreak ?? 0);

  const lessonsPercent =
    analytics && analytics.totalLessonsCount > 0
      ? Math.round(
          (analytics.totalLessonsCompleted / analytics.totalLessonsCount) * 100
        )
      : 0;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {t.progress.eyebrow}
            </span>
            <Badge variant="accent">CEFR {activeLevel}</Badge>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-[2.125rem] sm:leading-[1.15]">
            {t.progress.title}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t.progress.description}
          </p>
        </div>

        <Link
          href="/passport"
          prefetch={false}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 self-start rounded-full border border-amber-500/30 bg-amber-500/10 px-4 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/15 dark:text-amber-300 sm:self-auto"
        >
          <Stamp aria-hidden="true" className="size-3.5" />
          <span>Parla Putovnica</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </header>

      {state.error && (
        <Card role="alert" className="border-destructive/50 bg-destructive/5 p-4">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-destructive"
            />
            <p className="leading-relaxed text-foreground/90">{state.error}</p>
          </div>
        </Card>
      )}

      {state.loading || !analytics ? (
        !state.error && <ProgressSkeleton label={t.common.loading} />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Top Summary Metrics (grid-cols-2 lg:grid-cols-4 gap-3) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="justify-between gap-2 border-border/80 bg-card p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.progress.currentStreakLabel}
                </span>
                <Flame
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </div>
              <div className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl">
                {effectiveCurrentStreak.toLocaleString(locale)}{" "}
                <span className="font-sans text-sm font-medium text-muted-foreground">
                  {effectiveCurrentStreak === 1
                    ? t.progress.daySingular
                    : t.progress.dayPlural}
                </span>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t.progress.longestStreakLabel}:{" "}
                {effectiveLongestStreak.toLocaleString(locale)}{" "}
                {effectiveLongestStreak === 1
                  ? t.progress.daySingular
                  : t.progress.dayPlural}
              </span>
            </Card>

            <Card className="justify-between gap-2 border-border/80 bg-card p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.progress.totalStudyTimeLabel}
                </span>
                <Clock
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </div>
              <div className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl">
                {formatStudyTime(analytics.streak.totalMinutes)}
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t.progress.thisWeekLabel}:{" "}
                {analytics.streak.thisWeekMinutes.toLocaleString(locale)}{" "}
                {t.common.min}
              </span>
            </Card>

            <Card className="justify-between gap-2 border-border/80 bg-card p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.progress.completedLessonsLabel}
                </span>
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </div>
              <div className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl">
                {analytics.totalLessonsCompleted.toLocaleString(locale)}
                <span className="font-sans text-base font-medium text-muted-foreground">
                  {" "}
                  / {analytics.totalLessonsCount.toLocaleString(locale)}
                </span>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {lessonsPercent}% {t.progress.curriculumCompleteSuffix}
              </span>
            </Card>

            <Card className="justify-between gap-2 border-border/80 bg-card p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.progress.vocabAndSrsLabel}
                </span>
                <BookOpen
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </div>
              <div className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl">
                {analytics.knownLemmaCount.toLocaleString(locale)}
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {analytics.srsHealth.masteredCount.toLocaleString(locale)}{" "}
                {t.progress.masteredCardsSuffix}
              </span>
            </Card>
          </div>

          {/* 12-Week Activity Heatmap */}
          <ActivityHeatmap
            heatmap12={analytics.heatmap12}
            longestStreak={effectiveLongestStreak}
            totalMinutes={analytics.streak.totalMinutes}
            restDates={paceSummary?.restDates}
          />

          {/* Skill Breakdown + Vocabulary Growth Curve */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {skillBreakdown && (
              <div className="lg:col-span-5">
                <SkillBreakdownCard breakdown={skillBreakdown} />
              </div>
            )}
            <div className={skillBreakdown ? "lg:col-span-7" : "lg:col-span-12"}>
              <VocabularyGrowthChart growth={analytics.vocabGrowth} />
            </div>
          </div>

          {/* CEFR Chapters & Earned Badges + SRS Health */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {badgesSummary && (
                <CefrChaptersAndBadgesCard
                  lessonCountsByLevel={analytics.lessonCountsByLevel}
                  badgesSummary={badgesSummary}
                />
              )}
            </div>
            <div className="lg:col-span-5">
              <SrsHealthCard srs={analytics.srsHealth} />
            </div>
          </div>

          {/* Grammar Mastery Matrix */}
          <GrammarMatrixCard matrix={analytics.matrix} />
        </div>
      )}
    </div>
  );
}

function ProgressSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={label}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="h-28 animate-pulse bg-card/75" />
        <Card className="h-28 animate-pulse bg-card/75" />
        <Card className="h-28 animate-pulse bg-card/75" />
        <Card className="h-28 animate-pulse bg-card/75" />
      </div>
      <Card className="h-72 animate-pulse bg-card/75" />
      <Card className="h-56 animate-pulse bg-card/75" />
    </div>
  );
}
