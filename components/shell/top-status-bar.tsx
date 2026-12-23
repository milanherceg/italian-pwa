"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Search, Settings, Snowflake, Star } from "lucide-react";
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
      className="sticky top-0 z-30 border-b-[1.5px] border-parla-ink bg-[#FDF8EE] dark:bg-[#141210]"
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

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Parla wordmark + current tab context */}
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/today"
            prefetch={true}
            aria-label="Parla — Danas"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <ParlaLogo variant="wordmark" size="sm" />
            {showWinter && (
              <Snowflake
                aria-hidden="true"
                className="size-3.5 shrink-0 text-poster-terracotta"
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
            <span className="font-brand-serif text-lg font-bold tracking-tight text-foreground">
              {tabTitle}
            </span>
            <span className="parla-pill rounded-full bg-poster-ochre-tint px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-foreground">
              CEFR {activeLevel}
            </span>
          </div>
        </div>

        {/* Right: Tactile outlined pills — Streak, XP, Search, Avatar (fits 375px with zero wrapping) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/progress"
            prefetch={true}
            title="Dnevni niz učenja"
            className="parla-pill parla-btn inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-poster-ochre-tint px-2 text-xs font-bold text-[#1C1917] dark:text-[#FAF5EB]"
          >
            <Flame
              aria-hidden="true"
              className="size-3.5 shrink-0 fill-[#D45B32] text-[#D45B32] dark:fill-[#EAB844] dark:text-[#EAB844]"
            />
            <span className="tabular-nums">{streakDays}</span>
          </Link>

          <Link
            href="/progress"
            prefetch={true}
            title={`Ukupni XP · Razina ${activeLevel}`}
            className="parla-pill parla-btn inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-poster-sage-tint px-2 text-xs font-bold text-[#1B4332] dark:text-[#FAF5EB]"
          >
            <Star
              aria-hidden="true"
              className="size-3.5 shrink-0 fill-[#F6C945] text-[#1C1917] dark:text-[#F6C945]"
            />
            <span className="whitespace-nowrap tabular-nums">{totalXp} XP</span>
          </Link>

          <button
            type="button"
            onClick={openQuickLookupModal}
            aria-label={t.nav.quickLookupAria}
            title={`${t.nav.quickLookup} (Ctrl+K / Cmd+K)`}
            className="parla-pill parla-btn inline-flex size-8 items-center justify-center rounded-full bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
          >
            <Search aria-hidden="true" className="size-3.5 text-foreground sm:size-4" />
          </button>

          <Link
            href="/settings"
            prefetch={true}
            aria-label={t.nav.openSettings}
            aria-current={isSettings ? "page" : undefined}
            title={username ? `${username} · Postavke` : t.nav.settings}
            className={cn(
              "parla-pill parla-btn inline-flex size-8 items-center justify-center rounded-full text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-9",
              isSettings
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground"
            )}
          >
            {userInitial ? (
              <span>{userInitial}</span>
            ) : (
              <Settings aria-hidden="true" className="size-3.5 sm:size-4" />
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
