"use client";

import * as React from "react";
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
    <header className="flex flex-col gap-1.5 pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="font-serif text-2xl leading-[1.15] font-semibold tracking-tight text-foreground sm:text-[1.875rem]">
          {resolvedTitle}
        </h1>
        {(cefrBadge || action) && (
          <div className="flex flex-wrap items-center gap-2">
            {cefrBadge && <Badge variant="accent">CEFR {cefrBadge}</Badge>}
            {action}
          </div>
        )}
      </div>
      {resolvedDescription && (
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {resolvedDescription}
        </p>
      )}
    </header>
  );
}
