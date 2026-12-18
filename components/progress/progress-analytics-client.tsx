"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { ActivityHeatmapCard } from "@/components/progress/activity-heatmap-card";
import { GrammarMatrixCard } from "@/components/progress/grammar-matrix-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  computeLearningAnalytics,
  TIMEFRAMES,
  type AnalyticsRows,
  type SkillProfileEntry,
  type Timeframe,
} from "@/lib/analytics";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const TIMEFRAME_OPTIONS: Record<Timeframe, string> = {
  "30D": "30D",
  "90D": "90D",
  ALL: "All",
};

interface FetchState {
  loading: boolean;
  error: string | null;
  rows: AnalyticsRows | null;
  /** Timestamp captured when rows were fetched (never during render). */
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
      .select("id, card_type, lemma, grammar_tag, due, reps, lapses, state, last_review"),
    supabase.from("known_words").select("lemma"),
    supabase.from("stories").select("id, cefr_level, word_count"),
    supabase
      .from("story_progress")
      .select("story_id, status, quiz_score, completed_at"),
    supabase
      .from("daily_activity")
      .select("activity_date, minutes_studied, lessons_completed, reviews_completed, words_read")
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
      throw new Error(`Failed to load ${name}: ${result.error.message}`);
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
  const supabaseReady = isSupabaseConfigured();
  const [timeframe, setTimeframe] = React.useState<Timeframe>("30D");
  const [state, setState] = React.useState<FetchState>({
    loading: supabaseReady,
    error: supabaseReady
      ? null
      : "Supabase is not configured. Add your credentials to .env.local.",
    rows: null,
    fetchedAt: 0,
  });

  const load = React.useCallback(async () => {
    if (!supabaseReady) return;
    await Promise.resolve();
    try {
      const rows = await fetchAnalyticsRows();
      setState({ loading: false, error: null, rows, fetchedAt: Date.now() });
    } catch (err) {
      console.error("[progress] Failed to load analytics:", err);
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to load analytics.",
      }));
    }
  }, [supabaseReady]);

  React.useEffect(() => {
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const analytics = React.useMemo(
    () =>
      state.rows
        ? computeLearningAnalytics(state.rows, timeframe, new Date(state.fetchedAt))
        : null,
    [state.rows, state.fetchedAt, timeframe]
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-5">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Progress
          </span>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-[2.125rem] sm:leading-[1.15]">
            Learning Analytics
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Activity timeframe"
            className="grid shrink-0 grid-cols-3 gap-0.5 rounded-xl border border-border/80 bg-secondary p-1"
          >
            {TIMEFRAMES.map((option) => {
              const isSelected = option === timeframe;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setTimeframe(option)}
                  className={cn(
                    "flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2.5 text-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "bg-card font-semibold text-primary shadow-xs"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  )}
                >
                  {TIMEFRAME_OPTIONS[option]}
                </button>
              );
            })}
          </div>
        </div>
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
        !state.error && <ProgressSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Top Row: 7-col CEFR Skill Profile + 5-col Vocabulary & Coverage KPIs */}
          <div className="lg:col-span-7">
            <SkillProfileCard skills={analytics.skills} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5 lg:grid-cols-1">
            <Card className="justify-between gap-2 p-4 hover:border-primary/30 sm:p-5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Known Lemmas
              </span>
              <span className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-5xl">
                {analytics.knownLemmaCount.toLocaleString("en-US")}
              </span>
              <span className="text-xs text-muted-foreground">
                {analytics.vocabulary.level} target:{" "}
                {analytics.vocabulary.target.toLocaleString("en-US")}
              </span>
            </Card>
            <Card className="justify-between gap-2 p-4 hover:border-primary/30 sm:p-5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Text Coverage
              </span>
              <span className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-5xl">
                {analytics.textCoveragePercent}%
              </span>
              <span className="text-xs text-muted-foreground">
                Estimated everyday Italian Zipf coverage
              </span>
            </Card>
          </div>

          {/* Bottom Row: Grammar Mastery Matrix + Study Activity Heatmap */}
          <div className="lg:col-span-6">
            <GrammarMatrixCard matrix={analytics.matrix} />
          </div>

          <div className="lg:col-span-6">
            <ActivityHeatmapCard activity={analytics.activity} timeframe={timeframe} />
          </div>
        </div>
      )}
    </div>
  );
}

function SkillProfileCard({ skills }: { skills: SkillProfileEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>CEFR Skill Profile</CardTitle>
        <CardDescription>
          Estimated level and progress within that level for each skill.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {skills.map((entry) => (
          <div key={entry.skill} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex-1 text-sm font-medium text-foreground">
                {entry.skill}
              </span>
              <span className="rounded-md border border-primary/15 bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                {entry.level}
              </span>
              <span className="w-9 text-right text-xs font-semibold tabular-nums text-foreground">
                {entry.progressPercent}%
              </span>
            </div>
            <Progress
              value={entry.progressPercent}
              label={`${entry.skill}: ${entry.progressPercent}% through ${entry.level}`}
            />
            <span className="text-[11px] text-muted-foreground">{entry.detail}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ProgressSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading analytics">
      <Card className="h-64 animate-pulse bg-card/75" />
      <div className="grid grid-cols-2 gap-3">
        <Card className="h-28 animate-pulse bg-card/75" />
        <Card className="h-28 animate-pulse bg-card/75" />
      </div>
      <Card className="h-56 animate-pulse bg-card/75" />
      <Card className="h-64 animate-pulse bg-card/75" />
    </div>
  );
}
