"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  APP_TABS,
  useDueReviewsCount,
} from "@/components/shell/nav-items";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const dueCount = useDueReviewsCount();
  const { t } = useTranslation();

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-[#F8F7F4]/75 shadow-[0_-8px_30px_rgba(28,31,29,0.06)] backdrop-blur-xl backdrop-saturate-150 md:hidden dark:border-white/10 dark:bg-[#141413]/75 dark:shadow-[0_-8px_30px_rgba(0,0,0,0.35)]"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
      }}
    >
      <nav
        aria-label={t.nav.primaryNav}
        className="mx-auto grid h-16 w-full max-w-lg grid-cols-5 items-stretch px-1.5"
      >
        {APP_TABS.map(({ href, labelKey, icon: Icon }) => {
          const label = t.nav[labelKey];
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          const showDueBadge = href === "/review" && dueCount > 0;

          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] leading-none transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150",
                  isActive
                    ? "bg-accent text-primary shadow-[inset_0_0_0_1px_rgba(27,67,50,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(64,145,108,0.25)]"
                    : "group-hover:bg-secondary/70"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className="size-[19px]"
                  strokeWidth={isActive ? 2.25 : 1.85}
                />
                {showDueBadge && (
                  <span
                    aria-label={`${dueCount} ${t.nav.dueSuffix}`}
                    className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-primary-foreground"
                  >
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
