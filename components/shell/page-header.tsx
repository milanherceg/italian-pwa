"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Settings } from "lucide-react";
import { openQuickLookupModal } from "@/components/features/reference/QuickLookupModal";
import { ThemeToggleButton } from "@/components/shell/theme-toggle";
import { Badge } from "@/components/ui/badge";
import type { Translations } from "@/lib/i18n/types";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { CefrLevel } from "@/lib/types";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  i18nKey?: keyof Translations["headers"];
  cefrBadge?: CefrLevel | `${CefrLevel}–${CefrLevel}`;
  action?: React.ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  i18nKey,
  cefrBadge,
  action,
}: PageHeaderProps) {
  const { t } = useTranslation();
  const localized = i18nKey ? t.headers[i18nKey] : null;
  const resolvedEyebrow = localized?.eyebrow ?? eyebrow;
  const resolvedTitle = localized?.title ?? title;
  const resolvedDescription = localized?.description ?? description;

  return (
    <header className="flex flex-col gap-2 border-b border-border/60 pb-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {resolvedEyebrow}
        </span>
        <div className="flex items-center gap-2">
          {cefrBadge && <Badge variant="accent">CEFR {cefrBadge}</Badge>}
          {action}
          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={openQuickLookupModal}
              aria-label={t.nav.quickLookupAria}
              className="inline-flex size-11 items-center justify-center rounded-xl border border-border/80 bg-background/70 text-foreground transition-colors hover:border-primary/35 hover:bg-accent/60"
            >
              <Search aria-hidden="true" className="size-4 text-primary" />
            </button>
            <ThemeToggleButton compact />
            <Link
              href="/settings"
              prefetch={false}
              aria-label={t.nav.openSettings}
              className="inline-flex size-11 items-center justify-center rounded-xl border border-border/80 bg-background/70 text-muted-foreground transition-colors hover:border-primary/35 hover:bg-accent/60 hover:text-foreground"
            >
              <Settings aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </div>
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-[2.125rem] sm:leading-[1.15]">
        {resolvedTitle}
      </h1>
      {resolvedDescription && (
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {resolvedDescription}
        </p>
      )}
    </header>
  );
}
