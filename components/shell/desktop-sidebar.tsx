"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Search, Settings, Snowflake } from "lucide-react";
import { ParlaLogo } from "@/components/brand/ParlaLogo";
import { openQuickLookupModal } from "@/lib/quick-lookup-trigger";
import { useSettings } from "@/components/providers/SettingsProvider";
import {
  APP_TABS,
  useActiveCefrLevel,
  useDueReviewsCount,
} from "@/components/shell/nav-items";
import { ThemeToggleButton } from "@/components/shell/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { signOutAndCleanup } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

export function DesktopSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const dueCount = useDueReviewsCount();
  const { t } = useTranslation();
  const { settings, hydrated } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const showWinter = hydrated && settings.winterAtmosphere;
  const [signingOut, setSigningOut] = React.useState(false);
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const effectivePath = pendingHref ?? pathname;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutAndCleanup();
      router.refresh();
      router.push("/login");
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <aside
      aria-label={t.nav.workspaceNav}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r-[1.5px] border-parla-ink bg-[#FDF8EE] md:flex md:w-20 lg:w-64 dark:bg-[#141210]"
    >
      {showWinter && (
        <div
          aria-hidden="true"
          className="winter-hairline absolute inset-x-0 top-0 h-[1.5px]"
        />
      )}
      {/* Top Editorial Brand Mark + Navigation */}
      <div className="flex flex-col gap-5 p-4 lg:p-5">
        <Link
          href="/today"
          prefetch={true}
          onClick={() => {
            if (pathname !== "/today") setPendingHref("/today");
          }}
          aria-label="Parla — Danas"
          className="group flex items-center justify-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:justify-start"
        >
          <ParlaLogo variant="mark" size="sm" className="lg:hidden" />
          <div className="hidden min-w-0 flex-col gap-1 lg:flex">
            <div className="flex items-center gap-2">
              <ParlaLogo variant="wordmark" size="md" />
              {showWinter && (
                <Snowflake
                  aria-hidden="true"
                  className="size-3.5 text-poster-terracotta"
                  strokeWidth={2}
                />
              )}
            </div>
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground">
              CEFR {activeLevel} · Putovanje
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={openQuickLookupModal}
          aria-label={t.nav.quickLookupAria}
          title={`${t.nav.quickLookup} (Ctrl+K / Cmd+K)`}
          className="parla-btn flex min-h-11 items-center justify-between gap-2 rounded-xl bg-card px-3 text-xs font-semibold text-foreground md:justify-center md:px-0 lg:justify-between lg:px-3"
        >
          <span className="inline-flex items-center gap-2">
            <Search aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="hidden lg:inline">{t.nav.quickLookup}</span>
          </span>
          <kbd className="hidden rounded border border-parla-ink bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground lg:inline-flex">
            ⌘K
          </kbd>
        </button>

        <nav aria-label={t.nav.primaryNav} className="flex flex-col gap-2">
          {APP_TABS.map(({ href, labelKey, icon: Icon }) => {
            const label = t.nav[labelKey];
            const isActive =
              effectivePath === href || effectivePath.startsWith(`${href}/`);
            const showDueBadge = href === "/review" && dueCount > 0;

            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                onClick={() => {
                  if (pathname !== href) setPendingHref(href);
                }}
                title={label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:justify-center lg:justify-start",
                  isActive
                    ? "parla-pill bg-poster-ochre font-bold text-[#1C1917]"
                    : "border-[1.5px] border-transparent font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 size-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105",
                    isActive
                      ? "text-[#1C1917]"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                  strokeWidth={isActive ? 2.35 : 1.9}
                />
                <span className="relative z-10 hidden flex-1 truncate lg:inline">
                  {label}
                </span>

                {showDueBadge && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute right-2.5 top-2.5 size-2 rounded-full bg-poster-terracotta lg:hidden"
                    />
                    <span className="hidden rounded-full border border-parla-ink bg-poster-terracotta px-2 py-0.5 font-mono text-[11px] font-bold leading-none text-white lg:inline-flex">
                      {dueCount}
                    </span>
                  </>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Pinned CEFR Track + Theme & Settings */}
      <div className="flex flex-col gap-2.5 border-t-[1.5px] border-parla-ink p-3.5 lg:p-4">
        <div className="parla-card hidden items-center justify-between rounded-xl bg-card px-3 py-2.5 lg:flex">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
              {t.nav.studyTrack}
            </p>
            <p className="text-xs font-bold text-foreground">
              {t.nav.adultImmersion}
            </p>
          </div>
          <Badge variant="accent">{activeLevel}</Badge>
        </div>

        <div className="flex flex-col items-center gap-2 lg:grid lg:grid-cols-2">
          <ThemeToggleButton className="w-11 justify-center px-0 lg:w-full lg:justify-start lg:px-3" />
          <Link
            href="/settings"
            prefetch={true}
            onClick={() => {
              if (pathname !== "/settings") setPendingHref("/settings");
            }}
            aria-label={t.nav.openSettings}
            aria-current={effectivePath === "/settings" ? "page" : undefined}
            title={t.nav.settings}
            className={cn(
              "parla-btn inline-flex min-h-11 w-11 items-center justify-center gap-2.5 rounded-xl px-0 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full lg:justify-start lg:px-3",
              effectivePath === "/settings"
                ? "bg-poster-ochre font-bold text-[#1C1917]"
                : "bg-card text-foreground hover:bg-secondary"
            )}
          >
            <Settings aria-hidden="true" className="size-4 shrink-0" />
            <span className="hidden truncate lg:inline">{t.nav.settings}</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
          aria-label={t.nav.signOut}
          title={t.nav.signOut}
          className="parla-btn inline-flex min-h-10 w-11 items-center justify-center gap-2.5 self-center rounded-xl bg-card px-0 text-xs font-semibold text-muted-foreground hover:bg-poster-terracotta-tint hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 lg:w-full lg:justify-start lg:px-3"
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0" />
          <span className="hidden truncate lg:inline">
            {signingOut ? t.nav.signingOut : t.nav.signOut}
          </span>
        </button>
      </div>
    </aside>
  );
}
