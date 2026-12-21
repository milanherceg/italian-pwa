"use client";

import * as React from "react";
import {
  BookOpen,
  Compass,
  Layers,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { extractPinUsername } from "@/lib/auth/pin-auth";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import {
  getActiveCefrLevel,
  migrateStaleLocalCefrLevel,
} from "@/lib/curriculum/cefr-level";
import type { LevelCountsMap } from "@/lib/progression";
import { computeWeeklyPaceAndRestDays } from "@/lib/progress/pace";
import { readLocalSettings } from "@/lib/settings";
import type { Translations } from "@/lib/i18n/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import type { CefrLevel } from "@/lib/types";

export interface NavTab {
  href: "/today" | "/path" | "/reader" | "/review";
  labelKey: keyof Pick<
    Translations["nav"],
    "today" | "path" | "reader" | "review"
  >;
  label: string;
  icon: LucideIcon;
}

export const APP_TABS: readonly NavTab[] = [
  { href: "/today", labelKey: "today", label: "Danas", icon: Sun },
  { href: "/path", labelKey: "path", label: "Putovanje", icon: Compass },
  { href: "/reader", labelKey: "reader", label: "Čitač", icon: BookOpen },
  { href: "/review", labelKey: "review", label: "Vježba", icon: Layers },
] as const;

export function getTabTitleForPath(pathname: string): string {
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return "Postavke";
  }
  if (pathname === "/progress" || pathname.startsWith("/progress/")) {
    return "Napredak";
  }
  if (pathname === "/passport" || pathname.startsWith("/passport/")) {
    return "Putovnica";
  }
  const match = APP_TABS.find(
    (tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`)
  );
  return match?.label ?? "Parla";
}

export interface UserStatusMetrics {
  dueCount: number;
  streakDays: number;
  totalXp: number;
  username: string | null;
  countsByLevel: LevelCountsMap;
}

const DEFAULT_METRICS: UserStatusMetrics = {
  dueCount: 0,
  streakDays: 0,
  totalXp: 0,
  username: null,
  countsByLevel: {},
};

// Shared module-level store so TopStatusBar, DesktopSidebar, and BottomNav
// share one single Supabase fetch & in-flight promise instead of 3x duplicates.
let sharedMetrics: UserStatusMetrics = DEFAULT_METRICS;
let inflightMetricsPromise: Promise<void> | null = null;
const metricsSubscribers = new Set<() => void>();
let visibilityListenerAttached = false;

function notifyMetricsSubscribers(): void {
  for (const fn of metricsSubscribers) {
    fn();
  }
}

async function fetchSharedMetrics(force = false): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const cached = getTabCache<UserStatusMetrics>("shell-metrics");
  if (cached) {
    sharedMetrics = cached.data;
    notifyMetricsSubscribers();
    if (!force && !cached.isStale) {
      return;
    }
  }

  if (inflightMetricsPromise) {
    return inflightMetricsPromise;
  }

  inflightMetricsPromise = (async () => {
    try {
      const supabase = createClient();
      const now = new Date();
      const nowIso = now.toISOString();

      const [dueRes, activityRes, sessionRes, lessonsRes, lessonProgressRes] =
        await Promise.all([
          supabase
            .from("srs_cards")
            .select("id", { count: "exact", head: true })
            .lte("due", nowIso),
          supabase
            .from("daily_activity")
            .select(
              "activity_date, minutes_studied, lessons_completed, reviews_completed, words_read"
            )
            .order("activity_date", { ascending: false })
            .limit(90),
          supabase.auth.getSession(),
          supabase.from("lessons").select("id, cefr_level"),
          supabase.from("lesson_progress").select("lesson_id, status"),
        ]);

      const activeDates = new Set<string>();
      let totalXp = 0;

      for (const row of activityRes.data ?? []) {
        const hasActivity =
          row.minutes_studied > 0 ||
          row.lessons_completed > 0 ||
          row.reviews_completed > 0 ||
          row.words_read > 0;
        if (hasActivity) {
          activeDates.add(row.activity_date);
        }
        totalXp +=
          row.lessons_completed * 50 +
          row.reviews_completed * 5 +
          Math.floor(row.words_read / 10) * 2 +
          row.minutes_studied * 2;
      }

      const completedLessonIds = new Set(
        (lessonProgressRes.data ?? [])
          .filter((row) => row.status === "completed")
          .map((row) => row.lesson_id)
      );
      const countsByLevel: LevelCountsMap = {};
      for (const lesson of lessonsRes.data ?? []) {
        const lvl = lesson.cefr_level as CefrLevel;
        const curr = countsByLevel[lvl] ?? { total: 0, completed: 0 };
        curr.total += 1;
        if (completedLessonIds.has(lesson.id)) {
          curr.completed += 1;
        }
        countsByLevel[lvl] = curr;
      }

      const userId = sessionRes.data.session?.user?.id ?? null;
      migrateStaleLocalCefrLevel(countsByLevel, userId);

      const localPaceTarget = readLocalSettings(userId).weeklyPaceTarget;
      const streakDays = computeWeeklyPaceAndRestDays({
        activeDates,
        weeklyTarget: localPaceTarget,
        now,
      }).streakDays;
      const email = sessionRes.data.session?.user?.email ?? null;
      const username = extractPinUsername(email);

      const next: UserStatusMetrics = {
        dueCount:
          !dueRes.error && typeof dueRes.count === "number" ? dueRes.count : 0,
        streakDays,
        totalXp,
        username,
        countsByLevel,
      };
      sharedMetrics = next;
      setTabCache("shell-metrics", next);
      notifyMetricsSubscribers();
    } catch {
      // Non-blocking status sync
    } finally {
      inflightMetricsPromise = null;
    }
  })();

  return inflightMetricsPromise;
}

export function useUserStatusMetrics(): UserStatusMetrics {
  const [metrics, setMetrics] = React.useState<UserStatusMetrics>(() => {
    const cached = getTabCache<UserStatusMetrics>("shell-metrics");
    if (cached) {
      sharedMetrics = cached.data;
    }
    return sharedMetrics;
  });

  React.useEffect(() => {
    const update = () => setMetrics(sharedMetrics);
    metricsSubscribers.add(update);

    const unsubCache = subscribeTabCache("shell-metrics", () => {
      const cached = getTabCache<UserStatusMetrics>("shell-metrics");
      if (!cached || cached.isStale) {
        void fetchSharedMetrics(true);
      } else {
        sharedMetrics = cached.data;
        update();
      }
    });

    if (!visibilityListenerAttached && typeof document !== "undefined") {
      visibilityListenerAttached = true;
      const onVisible = () => {
        if (document.visibilityState === "visible") {
          void fetchSharedMetrics(false);
        }
      };
      window.addEventListener("focus", onVisible);
      document.addEventListener("visibilitychange", onVisible);
    }

    void fetchSharedMetrics(false);

    return () => {
      metricsSubscribers.delete(update);
      unsubCache();
    };
  }, []);

  return metrics;
}

export function useDueReviewsCount(): number {
  return useUserStatusMetrics().dueCount;
}

/**
 * Canonical hook for the user's active CEFR level across shell & pages.
 */
export function useActiveCefrLevel(): CefrLevel {
  const { countsByLevel } = useUserStatusMetrics();
  const { settings } = useSettings();
  return React.useMemo(
    () =>
      getActiveCefrLevel({
        passedLevels: settings.passedLevels,
        countsByLevel,
        preferredLevel: settings.activeCefrLevel,
      }),
    [settings.passedLevels, settings.activeCefrLevel, countsByLevel]
  );
}
