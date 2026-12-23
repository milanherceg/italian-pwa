"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Coffee,
  Layers,
} from "lucide-react";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/MotionPrimitives";
import { useSettings } from "@/components/providers/SettingsProvider";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { DailyGoalHeaderCard } from "@/components/today/DailyGoalHeaderCard";
import {
  HeroLessonCard,
  type HeroLessonData,
} from "@/components/today/HeroLessonCard";
import { Card } from "@/components/ui/card";
import { extractPinUsername } from "@/lib/auth/pin-auth";
import {
  getCurrentLocalWeekSlots,
  getLocalDateString,
  type WeekDaySlot,
} from "@/lib/date";
import { getWeakSpotCount } from "@/lib/progress/weak-spots";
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
  dueReviewsCount: number;
  weekSlots: WeekDaySlot[];
  activeDates: Set<string>;
  nextLesson: HeroLessonData | null;
  chapterCompleted: number;
  chapterTotal: number;
}

const LEVEL_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

interface CachedDashboardPayload {
  activeLevel: CefrLevel;
  username: string | null;
  minutesToday: number;
  dueReviewsCount: number;
  activeDatesList: string[];
  nextLesson: HeroLessonData | null;
  chapterCompleted: number;
  chapterTotal: number;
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
    dueReviewsCount: cached.dueReviewsCount,
    weekSlots: getCurrentLocalWeekSlots(now),
    activeDates: new Set(cached.activeDatesList),
    nextLesson: cached.nextLesson,
    chapterCompleted: cached.chapterCompleted,
    chapterTotal: cached.chapterTotal,
  };
}

export function TodayDashboardClient({
  geminiReady: _geminiReady,
}: TodayDashboardClientProps) {
  const supabaseReady = isSupabaseConfigured();
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const [weakSpotCount, setWeakSpotCount] = React.useState(0);

  React.useEffect(() => {
    const syncWeakSpots = () => setWeakSpotCount(getWeakSpotCount());
    syncWeakSpots();
    window.addEventListener("italiano-weak-spots-changed", syncWeakSpots);
    return () => {
      window.removeEventListener("italiano-weak-spots-changed", syncWeakSpots);
    };
  }, []);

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
      dueReviewsCount: 0,
      weekSlots: getCurrentLocalWeekSlots(new Date()),
      activeDates: new Set<string>(),
      nextLesson: null,
      chapterCompleted: 0,
      chapterTotal: 0,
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
        supabase.auth.getSession(),
      ]);

      if (activityRes.error) throw new Error(activityRes.error.message);
      if (dueRes.error) throw new Error(dueRes.error.message);
      if (lessonsRes.error) throw new Error(lessonsRes.error.message);

      const activeDates = new Set<string>();
      let minutesToday = 0;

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
        dueReviewsCount: dueCount,
        activeDatesList: Array.from(activeDates),
        nextLesson,
        chapterCompleted,
        chapterTotal,
      });

      setState({
        loading: false,
        error: null,
        username,
        minutesToday,
        dueReviewsCount: dueCount,
        weekSlots,
        activeDates,
        nextLesson,
        chapterCompleted,
        chapterTotal,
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

  const combinedReviewCount = state.dueReviewsCount + weakSpotCount;
  const reviewHref =
    state.dueReviewsCount > 0
      ? "/review/session"
      : weakSpotCount > 0
        ? "/review/weak-spots"
        : "/review/session";

  return (
    <StaggerContainer className="flex flex-col gap-3.5 sm:gap-4">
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

      {/* 1. Compact Header & Weekly Pace Strip (tappable -> /progress) */}
      <StaggerItem>
        <DailyGoalHeaderCard
          minutesToday={state.minutesToday}
          dailyGoalMinutes={settings.dailyGoalMinutes}
          weekSlots={state.weekSlots}
          activeDates={state.activeDates}
          username={state.username}
        />
      </StaggerItem>

      {/* 2. Primary Hero Card — Nastavi putovanje */}
      <StaggerItem>
        <HeroLessonCard
          lesson={state.nextLesson}
          chapterCompleted={state.chapterCompleted}
          chapterTotal={state.chapterTotal}
          activeLevel={activeLevel}
        />
      </StaggerItem>

      {/* 3. Two Tactile Quick-Action Cards (side-by-side 2-column grid on mobile) */}
      <StaggerItem>
        <section
          aria-label="Brze radnje"
          className="grid grid-cols-2 gap-3.5 sm:gap-4"
        >
          <Link
            href={reviewHref}
            prefetch={true}
            className="parla-card parla-btn group relative flex h-full flex-col justify-between gap-3 overflow-hidden rounded-3xl bg-poster-sage-tint p-4 sm:p-5"
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 hidden h-1.5 bg-poster-sage dark:block"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="parla-pill flex size-10 items-center justify-center rounded-2xl bg-poster-sage text-[#1C1917] dark:text-[#FAF5EB]">
                {combinedReviewCount > 0 ? (
                  <Layers aria-hidden="true" className="size-5" />
                ) : (
                  <CheckCircle2 aria-hidden="true" className="size-5" />
                )}
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 text-foreground transition-transform group-hover:translate-x-0.5"
              />
            </div>

            <div>
              <p className="font-brand-serif text-base font-bold text-foreground">
                Ponovi
              </p>
              <p className="mt-0.5 text-xs font-semibold text-foreground/80">
                {combinedReviewCount > 0
                  ? `${combinedReviewCount} riječi za danas`
                  : "Sve čisto ✓"}
              </p>
            </div>
          </Link>

          <Link
            href="/review/espresso"
            prefetch={true}
            className="parla-card parla-btn group relative flex h-full flex-col justify-between gap-3 overflow-hidden rounded-3xl bg-poster-terracotta-tint p-4 sm:p-5"
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 hidden h-1.5 bg-poster-terracotta dark:block"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="parla-pill flex size-10 items-center justify-center rounded-2xl bg-poster-terracotta text-white">
                <Coffee aria-hidden="true" className="size-5" />
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 text-foreground transition-transform group-hover:translate-x-0.5"
              />
            </div>

            <div>
              <p className="font-brand-serif text-base font-bold text-foreground">
                Espresso
              </p>
              <p className="mt-0.5 text-xs font-semibold text-foreground/80">
                90 s brzi sprint
              </p>
            </div>
          </Link>
        </section>
      </StaggerItem>
    </StaggerContainer>
  );
}
