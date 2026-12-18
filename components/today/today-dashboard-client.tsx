"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Snowflake,
  Sparkles,
} from "lucide-react";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSettings } from "@/components/providers/SettingsProvider";
import { computeKnownLemmaSet } from "@/lib/analytics";
import {
  getCurrentLocalWeekSlots,
  getLocalDateString,
  type WeekDaySlot,
} from "@/lib/date";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { fetchLocalizedModulesBatch } from "@/lib/localize-client";
import type { LocalizedModuleOverlay } from "@/lib/schemas/localize";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TodayDashboardClientProps {
  geminiReady: boolean;
}

interface NextLessonSummary {
  id: string;
  title: string;
  objective: string;
  cefrLevel: string;
  estimatedMinutes: number;
}

interface ContinueStorySummary {
  id: string;
  title: string;
  topicTag: string;
  cefrLevel: CefrLevel;
  wordCount: number;
  isInProgress: boolean;
}

interface DashboardState {
  loading: boolean;
  error: string | null;
  minutesToday: number;
  lessonsToday: number;
  reviewsToday: number;
  wordsReadToday: number;
  dueReviewsCount: number;
  knownLemmasCount: number;
  weekSlots: WeekDaySlot[];
  activeDates: Set<string>;
  nextLesson: NextLessonSummary | null;
  continueStory: ContinueStorySummary | null;
}

const LEVEL_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
};

export function TodayDashboardClient({
  geminiReady,
}: TodayDashboardClientProps) {
  const supabaseReady = isSupabaseConfigured();
  const { settings, hydrated } = useSettings();
  const { t, lang } = useTranslation();
  const showWinter = hydrated && settings.winterAtmosphere;
  const [hrModules, setHrModules] = React.useState<Record<
    string,
    LocalizedModuleOverlay
  > | null>(null);

  React.useEffect(() => {
    if (!hydrated || lang !== "hr" || hrModules) return;
    const controller = new AbortController();
    fetchLocalizedModulesBatch("hr", { signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setHrModules(items);
      })
      .catch(() => {});
    return () => {
      controller.abort();
    };
  }, [hydrated, lang, hrModules]);

  const [state, setState] = React.useState<DashboardState>({
    loading: supabaseReady,
    error: null,
    minutesToday: 0,
    lessonsToday: 0,
    reviewsToday: 0,
    wordsReadToday: 0,
    dueReviewsCount: 0,
    knownLemmasCount: 0,
    weekSlots: [],
    activeDates: new Set<string>(),
    nextLesson: null,
    continueStory: null,
  });

  const fetchFreshDashboard = React.useCallback(async () => {
    if (!supabaseReady) {
      await Promise.resolve();
      setState((prev) => ({
        ...prev,
        weekSlots: getCurrentLocalWeekSlots(new Date(), lang),
      }));
      return;
    }

    try {
      const supabase = createClient();
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = getLocalDateString(now);
      const weekSlots = getCurrentLocalWeekSlots(now, lang);

      const thirtyDaysAgo = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 30,
        12,
        0,
        0
      );
      const minDateStr = getLocalDateString(thirtyDaysAgo);

      const [
        activityRes,
        dueRes,
        lessonsRes,
        progressRes,
        storiesRes,
        storyProgRes,
        knownWordsRes,
        srsCardsRes,
      ] = await Promise.all([
        supabase
          .from("daily_activity")
          .select(
            "activity_date, minutes_studied, lessons_completed, reviews_completed, words_read"
          )
          .gte("activity_date", minDateStr)
          .order("activity_date", { ascending: false }),
        supabase
          .from("srs_cards")
          .select("id", { count: "exact", head: true })
          .lte("due", nowIso),
        supabase
          .from("lessons")
          .select("id, cefr_level, order_index, title, objective, estimated_minutes")
          .order("cefr_level", { ascending: true })
          .order("order_index", { ascending: true }),
        supabase.from("lesson_progress").select("lesson_id, status"),
        supabase
          .from("stories")
          .select("id, cefr_level, title, topic_tag, word_count")
          .order("id", { ascending: true }),
        supabase
          .from("story_progress")
          .select("story_id, status, updated_at")
          .order("updated_at", { ascending: false }),
        supabase.from("known_words").select("lemma"),
        supabase
          .from("srs_cards")
          .select("id, card_type, lemma, grammar_tag, due, reps, lapses, state, last_review"),
      ]);

      if (activityRes.error) throw new Error(activityRes.error.message);
      if (dueRes.error) throw new Error(dueRes.error.message);
      if (lessonsRes.error) throw new Error(lessonsRes.error.message);
      if (storiesRes.error) throw new Error(storiesRes.error.message);

      const activeDates = new Set<string>();
      let minutesToday = 0;
      let lessonsToday = 0;
      let reviewsToday = 0;
      let wordsReadToday = 0;

      for (const row of activityRes.data ?? []) {
        const hasActivity =
          row.minutes_studied > 0 ||
          row.lessons_completed > 0 ||
          row.reviews_completed > 0 ||
          row.words_read > 0;

        if (hasActivity) {
          activeDates.add(row.activity_date);
        }

        if (row.activity_date === todayStr) {
          minutesToday = row.minutes_studied;
          lessonsToday = row.lessons_completed;
          reviewsToday = row.reviews_completed;
          wordsReadToday = row.words_read;
        }
      }

      const completedLessonIds = new Set(
        (progressRes.data ?? [])
          .filter((p) => p.status === "completed")
          .map((p) => p.lesson_id)
      );

      const lessons = lessonsRes.data ?? [];
      const candidateLesson =
        lessons.find((l) => !completedLessonIds.has(l.id)) ??
        lessons[0] ??
        null;

      const storiesSorted = [...(storiesRes.data ?? [])].sort(
        (a, b) =>
          LEVEL_RANK[a.cefr_level] - LEVEL_RANK[b.cefr_level] ||
          a.id.localeCompare(b.id)
      );
      const storiesById = new Map(storiesSorted.map((s) => [s.id, s]));
      const storyProgressRows = storyProgRes.data ?? [];

      const recentInProgressProg = storyProgressRows.find(
        (sp) => sp.status === "in_progress" && storiesById.has(sp.story_id)
      );

      let continueStory: ContinueStorySummary | null = null;
      if (recentInProgressProg) {
        const s = storiesById.get(recentInProgressProg.story_id)!;
        continueStory = {
          id: s.id,
          title: s.title,
          topicTag: s.topic_tag,
          cefrLevel: s.cefr_level,
          wordCount: s.word_count,
          isInProgress: true,
        };
      } else {
        const touchedSet = new Set(storyProgressRows.map((sp) => sp.story_id));
        const firstUnread =
          storiesSorted.find((s) => !touchedSet.has(s.id)) ??
          storiesSorted[0] ??
          null;
        if (firstUnread) {
          continueStory = {
            id: firstUnread.id,
            title: firstUnread.title,
            topicTag: firstUnread.topic_tag,
            cefrLevel: firstUnread.cefr_level,
            wordCount: firstUnread.word_count,
            isInProgress: false,
          };
        }
      }

      const knownLemmasCount = computeKnownLemmaSet(
        knownWordsRes.data ?? [],
        srsCardsRes.data ?? []
      ).size;

      setState({
        loading: false,
        error: null,
        minutesToday,
        lessonsToday,
        reviewsToday,
        wordsReadToday,
        dueReviewsCount: dueRes.count ?? 0,
        knownLemmasCount,
        weekSlots,
        activeDates,
        nextLesson: candidateLesson
          ? {
              id: candidateLesson.id,
              title: candidateLesson.title,
              objective: candidateLesson.objective,
              cefrLevel: candidateLesson.cefr_level,
              estimatedMinutes: candidateLesson.estimated_minutes,
            }
          : null,
        continueStory,
      });
    } catch (err) {
      console.error("[today] Failed to load dashboard data:", err);
      setState((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to load today's progress.",
      }));
    }
  }, [supabaseReady, lang]);

  React.useEffect(() => {
    void fetchFreshDashboard();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchFreshDashboard();
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchFreshDashboard]);

  const dailyGoalMinutes = settings.dailyGoalMinutes;
  const progressPercent = Math.min(
    100,
    Math.round((state.minutesToday / dailyGoalMinutes) * 100)
  );
  const activeDaysThisWeek = state.weekSlots.filter((s) =>
    state.activeDates.has(s.dateStr)
  ).length;

  const localizedNextLesson = React.useMemo(() => {
    if (!state.nextLesson || lang !== "hr" || !hrModules) {
      return state.nextLesson;
    }
    for (const mod of Object.values(hrModules)) {
      const found = mod.lessons.find((l) => l.id === state.nextLesson!.id);
      if (found) {
        return {
          ...state.nextLesson,
          title: found.title || state.nextLesson.title,
          objective: found.objective || state.nextLesson.objective,
        };
      }
    }
    return state.nextLesson;
  }, [state.nextLesson, lang, hrModules]);

  const lessonHref = localizedNextLesson
    ? `/lesson/${encodeURIComponent(localizedNextLesson.id)}`
    : "/path";
  const reviewHref = state.dueReviewsCount > 0 ? "/review/session" : "/review";
  const readerHref = state.continueStory
    ? `/reader/${encodeURIComponent(state.continueStory.id)}`
    : "/reader";

  return (
    <div className="flex flex-col gap-5">
      {state.error && (
        <Card
          role="alert"
          className="border-destructive/50 bg-destructive/5 p-3.5 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        </Card>
      )}

      <PwaInstallBanner />

      {/* 12-Column Desktop Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        {/* Top Row Left: 7-col Hero Next Lesson & Daily Focus */}
        <Card
          className={cn(
            "relative justify-between overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-accent/50 p-5 sm:p-6 lg:col-span-7",
            showWinter &&
              "ring-1 ring-amber-500/20 shadow-[0_6px_28px_rgba(212,175,55,0.08)] dark:ring-amber-300/15 dark:shadow-[0_6px_28px_rgba(251,191,36,0.05)]"
          )}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex min-w-0 items-center gap-2">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Sparkles aria-hidden="true" className="size-4" />
                </span>
                <span className="truncate text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                  {t.today.nextLesson} · {localizedNextLesson?.id ?? t.nav.path}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {showWinter && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-300/25 dark:bg-amber-300/10 dark:text-amber-200">
                    <Snowflake aria-hidden="true" className="size-3" />
                    {t.today.winterBadge}
                  </span>
                )}
                {localizedNextLesson && (
                  <Badge variant="accent">CEFR {localizedNextLesson.cefrLevel}</Badge>
                )}
                <Badge variant="outline" className="gap-1">
                  <Clock aria-hidden="true" className="size-3" />
                  {localizedNextLesson?.estimatedMinutes ?? 15} {t.common.min}
                </Badge>
              </div>
            </div>

            <div>
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
                {state.loading
                  ? t.common.loading
                  : localizedNextLesson?.title ?? t.today.allCaughtUpLessons}
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                {localizedNextLesson?.objective ??
                  t.headers.today.description}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4 border-t border-border/70 pt-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <span className="font-medium text-foreground">
                  {t.today.dailyGoal} · {state.minutesToday}/{dailyGoalMinutes} {t.common.min}
                </span>
                <span className="font-mono text-muted-foreground">
                  {state.lessonsToday} {t.today.todayLessons} · {state.wordsReadToday} {t.today.todayWords}
                </span>
              </div>
              <Progress
                value={progressPercent}
                label={t.today.dailyGoal}
              />
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Link
                href={lessonHref}
                prefetch={false}
                className="w-full sm:w-auto"
              >
                <Button size="lg" className="w-full justify-between gap-4 sm:w-auto">
                  <span>
                    {localizedNextLesson
                      ? `${t.today.startLesson} · ${localizedNextLesson.id}`
                      : t.nav.path}
                  </span>
                  <ArrowRight aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/path" prefetch={false} className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  {t.nav.path}
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        {/* Top Row Right: 5-col Due Reviews Card */}
        <Card className="justify-between p-6 hover:border-primary/30 lg:col-span-5">
          <CardHeader className="gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <Layers aria-hidden="true" className="size-4 text-primary" />
                Spaced Repetition
              </span>
              <Badge
                variant={state.dueReviewsCount > 0 ? "default" : "secondary"}
              >
                FSRS v6
              </Badge>
            </div>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="font-serif text-5xl font-semibold tabular-nums tracking-tight text-foreground">
                {state.loading ? "–" : state.dueReviewsCount}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {state.dueReviewsCount === 1 ? "card due" : "cards due"}
              </span>
            </div>

            <CardDescription>
              {state.loading
                ? "Checking your FSRS review queue..."
                : state.dueReviewsCount > 0
                  ? "90% target retention. Cards rated Again stay in-session until recalled."
                  : state.reviewsToday > 0
                    ? `All caught up for now — ${state.reviewsToday} review${state.reviewsToday === 1 ? "" : "s"} completed today.`
                    : "Save words from stories or repair cards from lessons to build your deck."}
            </CardDescription>
          </CardHeader>

          <CardFooter className="mt-4 flex flex-col gap-2.5 pt-4">
            <Link href={reviewHref} prefetch={false} className="w-full">
              <Button
                size="lg"
                variant={state.dueReviewsCount > 0 ? "default" : "outline"}
                className="w-full justify-between"
              >
                <span>
                  {state.dueReviewsCount > 0
                    ? `${t.today.reviewNow} (${state.dueReviewsCount})`
                    : t.today.openReviewHub}
                </span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>

        {/* Second Row: 3-col Bento (4 + 4 + 4 on lg:) */}
        {/* 1. Continue Reading */}
        <Link
          href={readerHref}
          prefetch={false}
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:col-span-4"
        >
          <Card className="h-full justify-between p-5 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <BookOpen aria-hidden="true" className="size-3.5 text-primary" />
                  {state.continueStory?.isInProgress
                    ? "Continue Reading"
                    : "Graded Reader"}
                </span>
                <Badge
                  variant={state.continueStory?.isInProgress ? "accent" : "secondary"}
                >
                  {state.continueStory
                    ? `CEFR ${state.continueStory.cefrLevel}`
                    : "Library"}
                </Badge>
              </div>

              <div>
                <h3
                  lang="it"
                  className="font-serif text-xl font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
                >
                  {state.continueStory
                    ? state.continueStory.title
                    : "Explore Italian Stories"}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {state.continueStory
                    ? `${state.continueStory.topicTag} · ${state.continueStory.wordCount} words`
                    : "Tap words for live glosses, audio, and SRS capture."}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-medium text-primary">
              <span>
                {state.continueStory?.isInProgress
                  ? "Resume story"
                  : "Start reading"}
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Card>
        </Link>

        {/* 2. This Week Consistency Strip */}
        <Card className="h-full justify-between p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              This Week
            </span>
            <Badge variant="secondary">
              {activeDaysThisWeek}/7 active days
            </Badge>
          </div>

          <div className="grid grid-cols-7 gap-1 py-2 sm:gap-1.5">
            {state.weekSlots.map((slot) => {
              const isActive = state.activeDates.has(slot.dateStr);

              return (
                <div
                  key={slot.dateStr}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "text-[11px] font-medium",
                      slot.isToday
                        ? "font-semibold text-primary"
                        : "text-muted-foreground"
                    )}
                  >
                    {slot.shortLabel}
                  </span>
                  <div
                    aria-label={`${slot.dayName} (${slot.dateStr}): ${
                      isActive ? "Active study day" : "No activity recorded"
                    }`}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full text-xs transition-colors sm:size-9",
                      isActive
                        ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                        : slot.isToday
                          ? "border-2 border-primary/55 bg-accent/50 font-semibold text-primary"
                          : "border border-border bg-secondary/45 text-muted-foreground"
                    )}
                  >
                    {isActive ? (
                      <Check aria-hidden="true" className="size-4 stroke-[2.5]" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 rounded-full",
                          slot.isToday ? "bg-primary/65" : "bg-border"
                        )}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="border-t border-border/60 pt-3 text-xs text-muted-foreground">
            Today: {state.minutesToday} / {dailyGoalMinutes} min · Steady
            sessions build durable FSRS stability.
          </p>
        </Card>

        {/* 3. Vocabulary & Focus Snapshot */}
        <Link
          href="/progress"
          prefetch={false}
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:col-span-4"
        >
          <Card className="h-full justify-between p-5 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <BarChart3 aria-hidden="true" className="size-3.5 text-primary" />
                  Vocabulary &amp; Focus
                </span>
                <Badge variant="outline">Analytics</Badge>
              </div>

              <div className="flex items-baseline gap-2.5">
                <span className="font-serif text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                  {state.loading
                    ? "–"
                    : state.knownLemmasCount.toLocaleString("en-US")}
                </span>
                <span className="text-xs text-muted-foreground">
                  known lemmas
                </span>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Today: {state.reviewsToday} reviews · {state.wordsReadToday} words
                read · {state.minutesToday} min studied.
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-medium text-primary">
              <span>View CEFR profile &amp; heatmap</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Card>
        </Link>
      </div>

      {/* Subtle Environment Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-secondary/40 px-4 py-2.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground/80">Studio Sync</span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            {geminiReady ? (
              <CheckCircle2 aria-hidden="true" className="size-3.5 text-primary" />
            ) : (
              <Circle aria-hidden="true" className="size-3.5" />
            )}
            <span>
              Gemini AI {geminiReady ? "Ready" : "Awaiting key"}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            {supabaseReady ? (
              <CheckCircle2 aria-hidden="true" className="size-3.5 text-primary" />
            ) : (
              <Circle aria-hidden="true" className="size-3.5" />
            )}
            <span>
              Supabase {supabaseReady ? "Connected" : "Awaiting keys"}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
