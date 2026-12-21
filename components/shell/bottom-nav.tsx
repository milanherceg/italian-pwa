"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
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

export function BottomNav() {
  const pathname = usePathname();
  const dueCount = useDueReviewsCount();
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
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
      className="fixed inset-x-3 z-40 rounded-3xl border border-black/[0.07] bg-white/85 shadow-[0_12px_36px_rgba(11,18,16,0.12)] backdrop-blur-xl backdrop-saturate-150 md:hidden dark:border-white/[0.1] dark:bg-[#121D19]/85 dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
      style={{
        bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
      }}
    >
      <nav
        aria-label={t.nav.primaryNav}
        className="mx-auto grid h-16 w-full max-w-lg grid-cols-4 items-stretch px-1.5"
      >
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
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] leading-none transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="relative flex h-8 w-12 items-center justify-center rounded-full">
                {isActive &&
                  (shouldReduceMotion ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-primary/14 ring-1 ring-primary/20 dark:bg-primary/20 dark:ring-primary/30"
                    />
                  ) : (
                    <motion.span
                      layoutId="bottom-nav-active-pill"
                      aria-hidden="true"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full bg-primary/14 ring-1 ring-primary/20 dark:bg-primary/20 dark:ring-primary/30"
                    />
                  ))}
                <Icon
                  aria-hidden="true"
                  className="relative z-10 size-[19px]"
                  strokeWidth={isActive ? 2.25 : 1.85}
                />
                {showDueBadge && (
                  <span
                    aria-label={`${dueCount} ${t.nav.dueSuffix}`}
                    className="absolute -right-0.5 -top-0.5 z-20 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-primary-foreground shadow-sm"
                  >
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </span>
              <span className="relative z-10 max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
