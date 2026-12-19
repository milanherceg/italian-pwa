"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Compass,
  Layers,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { extractPinUsername } from "@/lib/auth/pin-auth";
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

export function useUserStatusMetrics(): UserStatusMetrics {
  const pathname = usePathname();
  const [metrics, setMetrics] = React.useState<UserStatusMetrics>({
    dueCount: 0,
    streakDays: 0,
    totalXp: 0,
    username: null,
  });

  const refreshMetrics = React.useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    await Promise.resolve();
    try {
      const supabase = createClient();
      const now = new Date();
      const nowIso = now.toISOString();

      const [dueRes, activityRes, userRes] = await Promise.all([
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
        supabase.auth.getUser(),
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
      const email = userRes.data.user?.email ?? null;
      const username = extractPinUsername(email);

      setMetrics({
        dueCount:
          !dueRes.error && typeof dueRes.count === "number" ? dueRes.count : 0,
        streakDays,
        totalXp,
        username,
      });
    } catch {
      // Non-blocking status sync
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const run = () => {
      if (active) void refreshMetrics();
    };
    queueMicrotask(run);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        run();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname, refreshMetrics]);

  return metrics;
}

export function useDueReviewsCount(): number {
  return useUserStatusMetrics().dueCount;
}
