"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Search, Settings, Snowflake, Sparkles } from "lucide-react";
import { ParlaLogo } from "@/components/brand/ParlaLogo";
import { openQuickLookupModal } from "@/lib/quick-lookup-trigger";
import { useSettings } from "@/components/providers/SettingsProvider";
import {
  getTabTitleForPath,
  useActiveCefrLevel,
  useUserStatusMetrics,
} from "@/components/shell/nav-items";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

export function TopStatusBar() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { settings, hydrated } = useSettings();
  const { streakDays, totalXp, username } = useUserStatusMetrics();

  const showWinter = hydrated && settings.winterAtmosphere;
  const activeLevel = useActiveCefrLevel();
  const tabTitle = getTabTitleForPath(pathname);
  const isSettings = pathname === "/settings";
  const userInitial = username ? username.charAt(0).toUpperCase() : null;

  return (
    <header
      className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#FAF9F6]/75 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#0B1210]/75"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    >
      {showWinter && (
        <div
          aria-hidden="true"
          className="winter-hairline h-[1.5px] w-full"
        />
      )}

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        {/* Left: Parla wordmark + current tab context */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/today"
            prefetch={true}
            aria-label="Parla — Danas"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <ParlaLogo variant="wordmark" size="sm" />
            {showWinter && (
              <Snowflake
                aria-hidden="true"
                className="size-3.5 shrink-0 text-amber-600/75 dark:text-amber-300/80"
                strokeWidth={2}
              />
            )}
          </Link>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/today"
              prefetch={true}
              aria-label="Parla — Danas"
              className="inline-flex items-center rounded-lg py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
            >
              <ParlaLogo variant="wordmark" size="sm" />
            </Link>
            <span className="font-serif text-lg font-semibold tracking-tight text-foreground">
              {tabTitle}
            </span>
            <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-primary">
              CEFR {activeLevel}
            </span>
          </div>
        </div>

        {/* Right: Streak pill, XP/Level pill, Cmd+K, Settings/Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/progress"
            prefetch={true}
            title="Dnevni niz učenja"
            className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-700 transition-transform hover:scale-[1.02] active:scale-[0.97] dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
          >
            <Flame
              aria-hidden="true"
              className="size-3.5 shrink-0 fill-amber-500/30 text-amber-500 dark:text-amber-400"
            />
            <span className="tabular-nums">{streakDays}</span>
          </Link>

          <Link
            href="/progress"
            prefetch={true}
            title={`Ukupni XP · Razina ${activeLevel}`}
            className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-600/10 px-2.5 text-xs font-semibold text-emerald-800 transition-transform hover:scale-[1.02] active:scale-[0.97] dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
          >
            <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="tabular-nums">{totalXp} XP</span>
            <span className="hidden rounded-full bg-emerald-700/15 px-1.5 py-0.5 text-[10px] font-bold sm:inline dark:bg-emerald-300/15">
              {activeLevel}
            </span>
          </Link>

          <button
            type="button"
            onClick={openQuickLookupModal}
            aria-label={t.nav.quickLookupAria}
            title={`${t.nav.quickLookup} (Ctrl+K / Cmd+K)`}
            className="inline-flex size-10 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-all hover:border-primary/35 hover:bg-accent/60 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <Search aria-hidden="true" className="size-4 text-primary" />
          </button>

          <Link
            href="/settings"
            prefetch={true}
            aria-label={t.nav.openSettings}
            aria-current={isSettings ? "page" : undefined}
            title={username ? `${username} · Postavke` : t.nav.settings}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full border text-xs font-bold transition-all active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isSettings
                ? "border-primary/40 bg-primary text-primary-foreground shadow-sm"
                : "border-black/[0.08] bg-white/80 text-foreground hover:border-primary/35 hover:bg-accent/60 dark:border-white/[0.1] dark:bg-[#121D19]/80"
            )}
          >
            {userInitial ? (
              <span>{userInitial}</span>
            ) : (
              <Settings aria-hidden="true" className="size-4" />
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
