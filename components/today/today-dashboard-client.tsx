"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookCheck,
  Coffee,
  Compass,
  Search,
} from "lucide-react";
import { openQuickLookupModal } from "@/lib/quick-lookup-trigger";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import {
  AnimatedNumber,
  AnimatedProgressBar,
  StaggerContainer,
  StaggerItem,
  TactilePress,
} from "@/components/motion/MotionPrimitives";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";
import {
  DailyActionsSlider,
  type DailyStoryCardData,
} from "@/components/today/DailyActionsSlider";
import { DailyGoalHeaderCard } from "@/components/today/DailyGoalHeaderCard";
import { DailyPhrasesSlider } from "@/components/today/DailyPhrasesSlider";
import {
  HeroLessonCard,
  type HeroLessonData,
} from "@/components/today/HeroLessonCard";
import { Card } from "@/components/ui/card";
import { computeKnownLemmaSet, isMatureSrsCard } from "@/lib/analytics";
import { extractPinUsername } from "@/lib/auth/pin-auth";
import {
  getCurrentLocalWeekSlots,
  getLocalDateString,
  type WeekDaySlot,
} from "@/lib/date";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import type { CefrLevel } from "@/lib/types";

interface TodayDashboardClientProps {
  geminiReady: boolean;
}

interface DashboardState {
  loading: boolean;
  error: string | null;
  username: string | null;
  minutesToday: number;
  reviewsToday: number;
  dueReviewsCount: number;
  knownLemmasCount: number;
  masteredSrsCount: number;
  weekSlots: WeekDaySlot[];
  activeDates: Set<string>;
  nextLesson: HeroLessonData | null;
  chapterCompleted: number;
  chapterTotal: number;
  continueStory: DailyStoryCardData | null;
}

const LEVEL_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
};

interface CachedDashboardPayload {
  activeLevel: CefrLevel;
  username: string | null;
  minutesToday: number;
  reviewsToday: number;
  dueReviewsCount: number;
  knownLemmasCount: number;
  masteredSrsCount: number;
  activeDatesList: string[];
  nextLesson: HeroLessonData | null;
  chapterCompleted: number;
  chapterTotal: number;
  continueStory: DailyStoryCardData | null;
}

function stateFromCache(
  cached: CachedDashboardPayload,
  now: Date
): DashboardState {
  return {
    loading: false,
    error: null,
    username: cached.username,
    minutesToday: cached.minutesToday,
    reviewsToday: cached.reviewsToday,
    dueReviewsCount: cached.dueReviewsCount,
    knownLemmasCount: cached.knownLemmasCount,
    masteredSrsCount: cached.masteredSrsCount,
    weekSlots: getCurrentLocalWeekSlots(now),
    activeDates: new Set(cached.activeDatesList),
    nextLesson: cached.nextLesson,
    chapterCompleted: cached.chapterCompleted,
    chapterTotal: cached.chapterTotal,
    continueStory: cached.continueStory,
  };
}

export function TodayDashboardClient({
  geminiReady: _geminiReady,
}: TodayDashboardClientProps) {
  const supabaseReady = isSupabaseConfigured();
  const { settings } = useSettings();
  const activeLevel = settings.activeCefrLevel;

  const [state, setState] = React.useState<DashboardState>(() => {
    const cached = getTabCache<CachedDashboardPayload>("today");
    if (cached && cached.data.activeLevel === activeLevel) {
      return stateFromCache(cached.data, new Date());
    }
    return {
      loading: supabaseReady,
      error: null,
      username: null,
      minutesToday: 0,
      reviewsToday: 0,
      dueReviewsCount: 0,
      knownLemmasCount: 0,
      masteredSrsCount: 0,
      weekSlots: getCurrentLocalWeekSlots(new Date()),
      activeDates: new Set<string>(),
      nextLesson: null,
      chapterCompleted: 0,
      chapterTotal: 0,
      continueStory: null,
    };
  });

  const fetchFreshDashboard = React.useCallback(async () => {
    if (!supabaseReady) {
      await Promise.resolve();
      setState((prev) => ({
        ...prev,
        loading: false,
        weekSlots: getCurrentLocalWeekSlots(new Date()),
      }));
      return;
    }

    try {
      const supabase = createClient();
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = getLocalDateString(now);
      const weekSlots = getCurrentLocalWeekSlots(now);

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
        modulesRes,
        lessonsRes,
        progressRes,
        storiesRes,
        storyProgRes,
        knownWordsRes,
        srsCardsRes,
        userRes,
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
          .from("modules")
          .select("id, cefr_level, order_index")
          .order("order_index", { ascending: true }),
        supabase
          .from("lessons")
          .select(
            "id, module_id, cefr_level, order_index, title, objective, estimated_minutes"
          )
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
          .select(
            "id, card_type, lemma, grammar_tag, due, reps, lapses, state, last_review"
          ),
        supabase.auth.getSession(),
      ]);

      if (activityRes.error) throw new Error(activityRes.error.message);
      if (dueRes.error) throw new Error(dueRes.error.message);
      if (lessonsRes.error) throw new Error(lessonsRes.error.message);
      if (storiesRes.error) throw new Error(storiesRes.error.message);

      const activeDates = new Set<string>();
      let minutesToday = 0;
      let reviewsToday = 0;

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
          reviewsToday = row.reviews_completed;
        }
      }

      const completedLessonIds = new Set(
        (progressRes.data ?? [])
          .filter((p) => p.status === "completed")
          .map((p) => p.lesson_id)
      );

      const moduleOrderMap = new Map<string, number>();
      for (const mod of modulesRes.data ?? []) {
        moduleOrderMap.set(mod.id, mod.order_index);
      }

      const lessons = [...(lessonsRes.data ?? [])].sort(
        (a, b) =>
          LEVEL_RANK[a.cefr_level] - LEVEL_RANK[b.cefr_level] ||
          (moduleOrderMap.get(a.module_id) ?? 999) -
            (moduleOrderMap.get(b.module_id) ?? 999) ||
          a.module_id.localeCompare(b.module_id, undefined, { numeric: true }) ||
          a.order_index - b.order_index ||
          a.id.localeCompare(b.id, undefined, { numeric: true })
      );
      const activeLevelLessons = lessons.filter(
        (l) => l.cefr_level === activeLevel
      );
      const candidateLesson =
        activeLevelLessons.find((l) => !completedLessonIds.has(l.id)) ??
        lessons.find((l) => !completedLessonIds.has(l.id)) ??
        activeLevelLessons[0] ??
        lessons[0] ??
        null;

      const targetLevel = candidateLesson?.cefr_level ?? activeLevel;
      const targetLevelLessons = lessons.filter(
        (l) => l.cefr_level === targetLevel
      );
      const chapterCompleted = targetLevelLessons.filter((l) =>
        completedLessonIds.has(l.id)
      ).length;
      const chapterTotal = targetLevelLessons.length;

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

      let continueStory: DailyStoryCardData | null = null;
      if (recentInProgressProg) {
        const s = storiesById.get(recentInProgressProg.story_id)!;
        continueStory = {
          id: s.id,
          title: s.title,
          cefrLevel: s.cefr_level,
          wordCount: s.word_count,
          isInProgress: true,
        };
      } else {
        const touchedSet = new Set(storyProgressRows.map((sp) => sp.story_id));
        const unreadForLevel = storiesSorted.find(
          (s) => s.cefr_level === activeLevel && !touchedSet.has(s.id)
        );
        const firstUnread =
          unreadForLevel ??
          storiesSorted.find((s) => !touchedSet.has(s.id)) ??
          storiesSorted[0] ??
          null;
        if (firstUnread) {
          continueStory = {
            id: firstUnread.id,
            title: firstUnread.title,
            cefrLevel: firstUnread.cefr_level,
            wordCount: firstUnread.word_count,
            isInProgress: false,
          };
        }
      }

      const srsCards = srsCardsRes.data ?? [];
      const knownLemmasCount = computeKnownLemmaSet(
        knownWordsRes.data ?? [],
        srsCards
      ).size;
      const masteredSrsCount = srsCards.filter((c) =>
        isMatureSrsCard(c)
      ).length;

      const username = extractPinUsername(
        userRes.data.session?.user?.email ?? null
      );

      const nextLesson: HeroLessonData | null = candidateLesson
        ? {
            id: candidateLesson.id,
            moduleId: candidateLesson.module_id,
            title: candidateLesson.title,
            objective: candidateLesson.objective,
            cefrLevel: candidateLesson.cefr_level,
            estimatedMinutes: candidateLesson.estimated_minutes,
            orderIndex: candidateLesson.order_index,
          }
        : null;

      const dueCount = dueRes.count ?? 0;

      setTabCache<CachedDashboardPayload>("today", {
        activeLevel,
        username,
        minutesToday,
        reviewsToday,
        dueReviewsCount: dueCount,
        knownLemmasCount,
        masteredSrsCount,
        activeDatesList: Array.from(activeDates),
        nextLesson,
        chapterCompleted,
        chapterTotal,
        continueStory,
      });

      setState({
        loading: false,
        error: null,
        username,
        minutesToday,
        reviewsToday,
        dueReviewsCount: dueCount,
        knownLemmasCount,
        masteredSrsCount,
        weekSlots,
        activeDates,
        nextLesson,
        chapterCompleted,
        chapterTotal,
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
            : "Učitavanje današnjeg napretka nije uspjelo.",
      }));
    }
  }, [supabaseReady, activeLevel]);

  React.useEffect(() => {
    const cached = getTabCache<CachedDashboardPayload>("today");
    if (cached && cached.data.activeLevel === activeLevel) {
      setState(stateFromCache(cached.data, new Date()));
      if (cached.isStale) {
        void fetchFreshDashboard();
      }
    } else {
      void fetchFreshDashboard();
    }

    const unsub = subscribeTabCache("today", () => {
      const latest = getTabCache<CachedDashboardPayload>("today");
      if (!latest || latest.isStale) {
        void fetchFreshDashboard();
      }
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const latest = getTabCache<CachedDashboardPayload>("today");
        if (!latest || latest.isStale) {
          void fetchFreshDashboard();
        }
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      unsub();
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [activeLevel, fetchFreshDashboard]);

  const chapterPercent =
    state.chapterTotal > 0
      ? Math.round((state.chapterCompleted / state.chapterTotal) * 100)
      : 0;

  return (
    <StaggerContainer className="flex flex-col gap-6">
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

      {/* Inline Quick Search Pill */}
      <StaggerItem>
        <button
          type="button"
          onClick={openQuickLookupModal}
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/92 px-4 py-2.5 text-left shadow-xs transition-colors hover:border-primary/40 hover:bg-white active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/[0.08] dark:bg-[#121D19]/92 dark:hover:bg-[#121D19]"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Search aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="truncate text-sm text-muted-foreground">
              Pretraži glagole, gramatiku, lekcije ili AI rječnik…
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
            ⌘K
          </kbd>
        </button>
      </StaggerItem>

      {/* 1. Greeting & Interactive Daily Goal Ring Header Card */}
      <StaggerItem>
        <DailyGoalHeaderCard
          minutesToday={state.minutesToday}
          dailyGoalMinutes={settings.dailyGoalMinutes}
          weekSlots={state.weekSlots}
          activeDates={state.activeDates}
          username={state.username}
        />
      </StaggerItem>

      {/* 1b. Espresso runda — 90-second quick sprint CTA */}
      <StaggerItem>
        <TactilePress>
          <Link
            href="/review/espresso"
            prefetch={true}
            className="group flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-r from-amber-500/12 via-amber-500/6 to-transparent px-4 py-3 shadow-xs transition-colors hover:border-amber-500/45 dark:border-amber-400/25 dark:from-amber-400/12 dark:via-amber-400/5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/18 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300">
                <Coffee aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
                  <span>Espresso runda · 90 s</span>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                    +25 XP
                  </span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  Nemaš vremena? Odradi brzi sprint i sačuvaj ritam
                </p>
              </div>
            </div>
            <ArrowRight
              aria-hidden="true"
              className="size-4 shrink-0 text-amber-700 transition-transform group-hover:translate-x-0.5 dark:text-amber-300"
            />
          </Link>
        </TactilePress>
      </StaggerItem>

      {/* 2. Hero Card — Nastavi svoju priču */}
      <StaggerItem>
        <HeroLessonCard
          lesson={state.nextLesson}
          chapterCompleted={state.chapterCompleted}
          chapterTotal={state.chapterTotal}
          activeLevel={activeLevel}
        />
      </StaggerItem>

      {/* 3. Horizontal Swipeable Slider — Brzi zadaci za danas */}
      <StaggerItem>
        <DailyActionsSlider
          dueReviewsCount={state.dueReviewsCount}
          reviewsToday={state.reviewsToday}
          continueStory={state.continueStory}
          activeLevel={activeLevel}
          levelCompleted={state.chapterCompleted}
          levelTotal={state.chapterTotal}
        />
      </StaggerItem>

      {/* 4. Interactive Phrase Deck Slider — Talijanski izrazi dana */}
      <StaggerItem>
        <DailyPhrasesSlider activeLevel={activeLevel} />
      </StaggerItem>

      {/* 5. Compact Learning Snapshot Footer Row (2-column grid on mobile) */}
      <StaggerItem>
        <section
          aria-label="Sažetak napretka"
          className="grid grid-cols-2 gap-3.5 sm:gap-4"
        >
          <TactilePress>
            <Link
              href="/progress"
              prefetch={false}
              className="flex h-full flex-col justify-between gap-3 rounded-3xl border border-black/[0.06] bg-white/92 p-4 shadow-sm transition-colors hover:border-primary/35 sm:p-5 dark:border-white/[0.08] dark:bg-[#121D19]/92"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <BookCheck aria-hidden="true" className="size-4" />
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Poznate riječi & SRS
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <AnimatedNumber
                    value={state.knownLemmasCount}
                    className="text-2xl font-bold text-foreground"
                  />
                  <span className="text-xs text-muted-foreground">riječi</span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                  {state.masteredSrsCount} trajno usvojeno
                </p>
              </div>
            </Link>
          </TactilePress>

          <TactilePress>
            <Link
              href="/path"
              prefetch={false}
              className="flex h-full flex-col justify-between gap-3 rounded-3xl border border-black/[0.06] bg-white/92 p-4 shadow-sm transition-colors hover:border-primary/35 sm:p-5 dark:border-white/[0.08] dark:bg-[#121D19]/92"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-700 dark:text-amber-300">
                  <Compass aria-hidden="true" className="size-4" />
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              </div>

              <div className="space-y-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Sljedeći cilj na stazi
                  </p>
                  <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                    {state.chapterCompleted}/{state.chapterTotal || 1}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({activeLevel})
                    </span>
                  </p>
                </div>
                <AnimatedProgressBar
                  percent={chapterPercent}
                  heightClassName="h-1.5"
                />
              </div>
            </Link>
          </TactilePress>
        </section>
      </StaggerItem>
    </StaggerContainer>
  );
}
