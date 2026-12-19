"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { LogOut, Search, Settings, Snowflake } from "lucide-react";
import { openQuickLookupModal } from "@/lib/quick-lookup-trigger";
import { useSettings } from "@/components/providers/SettingsProvider";
import {
  APP_TABS,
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
  const shouldReduceMotion = useReducedMotion();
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
      className="sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r border-black/[0.06] bg-white/75 backdrop-blur-xl md:flex md:w-20 lg:w-64 dark:border-white/[0.08] dark:bg-[#121D19]/75"
    >
      {showWinter && (
        <div
          aria-hidden="true"
          className="winter-hairline absolute inset-x-0 top-0 h-[1.5px]"
        />
      )}
      {/* Top Editorial Brand Mark + Navigation */}
      <div className="flex flex-col gap-6 p-5">
        <Link
          href="/today"
          prefetch={true}
          onClick={() => {
            if (pathname !== "/today") setPendingHref("/today");
          }}
          className="group flex items-center justify-start gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-serif text-lg font-semibold italic text-primary ring-1 ring-primary/15">
            I
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="inline-flex items-center gap-1.5 font-serif text-xl font-semibold tracking-tight text-foreground">
              Italiano
              {showWinter ? (
                <Snowflake
                  aria-hidden="true"
                  className="size-3.5 text-amber-600/75 dark:text-amber-300/80"
                  strokeWidth={2}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-primary"
                />
              )}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Studio · CEFR A1–B2
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={openQuickLookupModal}
          aria-label={t.nav.quickLookupAria}
          title={`${t.nav.quickLookup} (Ctrl+K / Cmd+K)`}
          className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border/80 bg-background/70 px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/35 hover:bg-accent/50 hover:text-foreground md:justify-center md:px-0 lg:justify-between lg:px-3"
        >
          <span className="inline-flex items-center gap-2">
            <Search aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="hidden lg:inline">{t.nav.quickLookup}</span>
          </span>
          <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
            ⌘K
          </kbd>
        </button>

        <nav aria-label={t.nav.primaryNav} className="flex flex-col gap-1.5">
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
                  "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:justify-center lg:justify-start",
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground hover:bg-secondary/75 hover:text-foreground"
                )}
              >
                {isActive &&
                  (shouldReduceMotion ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-accent shadow-[inset_0_0_0_1px_rgba(27,67,50,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(64,145,108,0.22)]"
                    />
                  ) : (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      aria-hidden="true"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-accent shadow-[inset_0_0_0_1px_rgba(27,67,50,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(64,145,108,0.22)]"
                    />
                  ))}
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 size-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105",
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                  )}
                  strokeWidth={isActive ? 2.25 : 1.85}
                />
                <span className="relative z-10 hidden flex-1 truncate lg:inline">
                  {label}
                </span>

                {showDueBadge && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary lg:hidden"
                    />
                    <span className="hidden rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold leading-none text-primary-foreground lg:inline-flex">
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
      <div className="flex flex-col gap-2.5 border-t border-border/75 p-3.5 lg:p-4">
        <div className="hidden items-center justify-between rounded-xl border border-border/75 bg-background/65 px-3 py-2.5 lg:flex">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
              {t.nav.studyTrack}
            </p>
            <p className="text-xs font-semibold text-foreground">
              {t.nav.adultImmersion}
            </p>
          </div>
          <Badge variant="accent">A1–B2</Badge>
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
              "inline-flex min-h-11 w-11 items-center justify-center gap-2.5 rounded-xl border px-0 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full lg:justify-start lg:px-3",
              effectivePath === "/settings"
                ? "border-primary/35 bg-accent font-semibold text-primary"
                : "border-border/80 bg-background/70 text-muted-foreground hover:border-primary/35 hover:bg-accent/60 hover:text-foreground"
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
          className="inline-flex min-h-10 w-11 items-center justify-center gap-2.5 self-center rounded-xl border border-border/80 bg-background/70 px-0 text-xs font-medium text-muted-foreground transition-all hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 lg:w-full lg:justify-start lg:px-3"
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
