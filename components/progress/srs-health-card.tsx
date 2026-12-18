"use client";

import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SrsHealthStats } from "@/lib/analytics";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

export function SrsHealthCard({ srs }: { srs: SrsHealthStats }) {
  const { t, locale } = useTranslation();

  const segments = [
    {
      key: "new",
      label: t.progress.srsNew,
      count: srs.newCount,
      color: "bg-[#b9c9dc] dark:bg-[#385470]",
      dot: "bg-[#b9c9dc] dark:bg-[#385470]",
    },
    {
      key: "learning",
      label: t.progress.srsLearning,
      count: srs.learningCount,
      color: "bg-[#e6cf98] dark:bg-[#b58d3d]",
      dot: "bg-[#e6cf98] dark:bg-[#b58d3d]",
    },
    {
      key: "review",
      label: t.progress.srsReview,
      count: srs.reviewCount,
      color: "bg-[#529471] dark:bg-[#2d6a4f]",
      dot: "bg-[#529471] dark:bg-[#2d6a4f]",
    },
    {
      key: "mastered",
      label: t.progress.srsMastered,
      count: srs.masteredCount,
      color: "bg-[#1B4332] dark:bg-[#52b788]",
      dot: "bg-[#1B4332] dark:bg-[#52b788]",
    },
  ] as const;

  return (
    <Card className="border-border/80 bg-card shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Layers aria-hidden="true" className="size-4 text-primary" />
              <span>{t.progress.srsHealthTitle}</span>
            </CardTitle>
            <CardDescription>{t.progress.srsHealthDescription}</CardDescription>
          </div>
          {srs.retentionPercent !== null && (
            <Badge variant="accent" className="tabular-nums">
              {t.progress.retentionLabel}: {srs.retentionPercent}%
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Segmented horizontal bar */}
        <div
          role="img"
          aria-label={t.progress.srsHealthTitle}
          className="flex h-3 w-full overflow-hidden rounded-full bg-secondary"
        >
          {srs.total > 0 &&
            segments.map((seg) => {
              const pct = (seg.count / srs.total) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={seg.key}
                  style={{ width: `${pct}%` }}
                  className={cn("h-full transition-all duration-300", seg.color)}
                />
              );
            })}
        </div>

        {/* Localized counts */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {segments.map((seg) => (
            <div
              key={seg.key}
              className="flex flex-col gap-1 rounded-xl border border-border/75 bg-background/70 px-3 py-2.5"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className={cn("size-2 rounded-full", seg.dot)} />
                <span className="truncate">{seg.label}</span>
              </div>
              <span className="font-serif text-xl font-semibold tabular-nums text-foreground">
                {seg.count.toLocaleString(locale)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Link
            href="/review"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-10 gap-1.5"
            )}
          >
            <span>{t.today.openReviewHub}</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
