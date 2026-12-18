"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Settings, Snowflake } from "lucide-react";
import { openQuickLookupModal } from "@/components/features/reference/QuickLookupModal";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

export function MobileHeader() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { settings, hydrated } = useSettings();
  const showWinter = hydrated && settings.winterAtmosphere;
  const isSettings = pathname === "/settings";

  return (
    <header
      className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md lg:hidden"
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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/today"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-serif text-base font-semibold italic text-primary ring-1 ring-primary/15">
            I
          </span>
          <span className="inline-flex items-center gap-1.5 font-serif text-lg font-semibold tracking-tight text-foreground whitespace-nowrap">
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
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={openQuickLookupModal}
            aria-label={t.nav.quickLookupAria}
            className="inline-flex size-11 items-center justify-center rounded-xl border border-border/80 bg-card/80 text-foreground transition-all hover:border-primary/35 hover:bg-accent/60 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search aria-hidden="true" className="size-4 text-primary" />
          </button>
          <Link
            href="/settings"
            prefetch={false}
            aria-label={t.nav.openSettings}
            aria-current={isSettings ? "page" : undefined}
            className={cn(
              "inline-flex size-11 items-center justify-center rounded-xl border transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isSettings
                ? "border-primary/35 bg-accent text-primary"
                : "border-border/80 bg-card/80 text-muted-foreground hover:border-primary/35 hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <Settings aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
