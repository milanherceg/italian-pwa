"use client";

import * as React from "react";
import {
  BarChart3,
  BookOpen,
  Compass,
  Layers,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { extractPinUsername } from "@/lib/auth/pin-auth";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import { getLocalDateString } from "@/lib/date";
import type { Translations } from "@/lib/i18n/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

export interface NavTab {
  href: "/today" | "/path" | "/reader" | "/review" | "/progress";
  labelKey: keyof Pick<
    Translations["nav"],
    "today" | "path" | "reader" | "review" | "progress"
  >;
  label: string;
  icon: LucideIcon;
}

export const APP_TABS: readonly NavTab[] = [
  { href: "/today", labelKey: "today", label: "Danas", icon: Sun },
  { href: "/path", labelKey: "path", label: "Staza", icon: Compass },
  { href: "/reader", labelKey: "reader", label: "Čitač", icon: BookOpen },
  { href: "/review", labelKey: "review", label: "Ponovi", icon: Layers },
  { href: "/progress", labelKey: "progress", label: "Napredak", icon: BarChart3 },
] as const;

export function getTabTitleForPath(pathname: string): string {
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return "Postavke";
  }
  const match = APP_TABS.find(
    (tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`)
  );
  return match?.label ?? "Italiano";
}

export interface UserStatusMetrics {
  dueCount: number;
  streakDays: number;
  totalXp: number;
  username: string | null;
}

const DEFAULT_METRICS: UserStatusMetrics = {
  dueCount: 0,
  streakDays: 0,
  totalXp: 0,
  username: null,
};

function computeStreakFromDates(activeDates: Set<string>, now: Date): number {
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const todayStr = getLocalDateString(cursor);

  // If today has no activity yet, start checking from yesterday so an active streak isn't lost mid-day.
  if (!activeDates.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const dateStr = getLocalDateString(cursor);
    if (!activeDates.has(dateStr)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
    if (streak > 3650) break;
  }

  return streak;
}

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

      const [dueRes, activityRes, sessionRes] = await Promise.all([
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

      const streakDays = computeStreakFromDates(activeDates, now);
      const email = sessionRes.data.session?.user?.email ?? null;
      const username = extractPinUsername(email);

      const next: UserStatusMetrics = {
        dueCount:
          !dueRes.error && typeof dueRes.count === "number" ? dueRes.count : 0,
        streakDays,
        totalXp,
        username,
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
