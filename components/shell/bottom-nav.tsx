"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  APP_TABS,
  useDueReviewsCount,
} from "@/components/shell/nav-items";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

function isFocusedStudyRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/lesson/") ||
    pathname.startsWith("/exam/") ||
    pathname.startsWith("/review/session") ||
    pathname.startsWith("/review/verbs") ||
    pathname === "/login" ||
    /^\/reader\/[^/]+/.test(pathname) ||
    /^\/review\/missions\/[^/]+/.test(pathname)
  );
}

const TAB_INDICATOR_COLORS: Record<string, string> = {
  "/today": "bg-poster-ochre",
  "/path": "bg-poster-emerald dark:bg-[#40916C]",
  "/reader": "bg-poster-cobalt",
  "/review": "bg-poster-terracotta",
};

export function BottomNav() {
  const pathname = usePathname();
  const dueCount = useDueReviewsCount();
  const { t } = useTranslation();
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  if (isFocusedStudyRoute(pathname)) {
    return null;
  }

  const effectivePath = pendingHref ?? pathname;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-parla-ink bg-[#FDF8EE] md:hidden dark:bg-[#141210]"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <nav
        aria-label={t.nav.primaryNav}
        className="mx-auto grid h-16 w-full max-w-lg grid-cols-4 items-stretch px-1"
      >
        {APP_TABS.map(({ href, labelKey, icon: Icon }) => {
          const label = t.nav[labelKey];
          const isActive =
            effectivePath === href || effectivePath.startsWith(`${href}/`);
          const showDueBadge = href === "/review" && dueCount > 0;
          const indicatorColor = TAB_INDICATOR_COLORS[href] ?? "bg-primary";

          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              onClick={() => {
                if (pathname !== href) setPendingHref(href);
              }}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 px-1 text-[11px] leading-none transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isActive
                  ? "font-bold text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              )}
            >
              {/* Crisp 3px colored top active indicator bar */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 h-[3px] w-12 rounded-b-full",
                    indicatorColor
                  )}
                />
              )}

              <span className="relative flex h-7 w-10 items-center justify-center">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "size-5 transition-transform duration-150",
                    isActive ? "scale-105 text-foreground" : "text-muted-foreground"
                  )}
                  strokeWidth={isActive ? 2.4 : 1.85}
                />
                {showDueBadge && (
                  <span
                    aria-label={`${dueCount} ${t.nav.dueSuffix}`}
                    className="parla-pill absolute -right-1.5 -top-1 z-20 flex min-w-4 items-center justify-center rounded-full bg-poster-terracotta px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white"
                  >
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
