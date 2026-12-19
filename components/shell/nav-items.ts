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
  { href: "/path", labelKey: "path", label: "Tečaj", icon: Compass },
  { href: "/reader", labelKey: "reader", label: "Čitač", icon: BookOpen },
  { href: "/review", labelKey: "review", label: "Ponavljanje", icon: Layers },
  { href: "/progress", labelKey: "progress", label: "Napredak", icon: BarChart3 },
] as const;

export function useDueReviewsCount(): number {
  const pathname = usePathname();
  const [dueCount, setDueCount] = React.useState(0);

  const refreshDueCount = React.useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    await Promise.resolve();
    try {
      const supabase = createClient();
      const nowIso = new Date().toISOString();
      const { count, error } = await supabase
        .from("srs_cards")
        .select("id", { count: "exact", head: true })
        .lte("due", nowIso);

      if (!error && typeof count === "number") {
        setDueCount(count);
      }
    } catch {
      // Non-blocking badge sync
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const run = () => {
      if (active) void refreshDueCount();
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
  }, [pathname, refreshDueCount]);

  return dueCount;
}
