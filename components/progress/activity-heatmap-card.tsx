"use client";

import * as React from "react";
import { BookOpen, Clock, Layers, RotateCcw } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatStudyTime,
  type ActivitySummary,
  type HeatLevel,
  type Timeframe,
} from "@/lib/analytics";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

const HEAT_CLASSES: Record<HeatLevel, string> = {
  0: "bg-[#f2f0ea] border-[#e5e2da] dark:bg-[#242321] dark:border-[#2c2a28]",
  1: "bg-[#d3e4d9] border-[#c2d9ca] dark:bg-[#1f3b2c] dark:border-[#2a4f3b]",
  2: "bg-[#6f9f84] border-[#6f9f84] dark:bg-[#2e6b4e] dark:border-[#2e6b4e]",
  3: "bg-primary border-primary",
};

function formatDayLabel(dateStr: string, locale: "hr-HR" | "en-US"): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12).toLocaleDateString(
    locale,
    { month: "short", day: "numeric" }
  );
}

export function ActivityHeatmapCard({
  activity,
  timeframe,
}: {
  activity: ActivitySummary;
  timeframe: Timeframe;
}) {
  const { t, locale } = useTranslation();
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const heatLabels: Record<HeatLevel, string> = {
    0: t.progress.noActivity,
    1: t.progress.lightActivity,
    2: t.progress.mediumActivity,
    3: t.progress.highActivity,
  };

  const timeframeLabel: Record<Timeframe, string> = {
    "30D": t.progress.timeframe30d,
    "90D": t.progress.timeframe90d,
    ALL: t.progress.timeframeAll,
  };

  // Keep the most recent days in view whenever the range changes.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [activity.startDate, activity.weeks.length]);

  const { totals } = activity;
  const summary = [
    {
      label: t.progress.studyTimeLabel,
      value: formatStudyTime(totals.minutesStudied),
      icon: Clock,
    },
    {
      label: t.progress.wordsReadLabel,
      value: totals.wordsRead.toLocaleString(locale),
      icon: BookOpen,
    },
    {
      label: t.progress.reviewsDoneLabel,
      value: totals.reviewsCompleted.toLocaleString(locale),
      icon: RotateCcw,
    },
    {
      label: t.progress.lessonsDoneLabel,
      value: totals.lessonsCompleted.toLocaleString(locale),
      icon: Layers,
    },
  ] as const;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.progress.studyActivityTitle}</CardTitle>
        <CardDescription>
          {totals.activeDays}{" "}
          {totals.activeDays === 1
            ? t.progress.activeDaySingular
            : t.progress.activeDayPlural}{" "}
          · {formatDayLabel(activity.startDate, locale)} –{" "}
          {formatDayLabel(activity.endDate, locale)}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-2">
          <div
            aria-hidden="true"
            className="grid shrink-0 grid-rows-7 gap-[3px] pt-px text-[9px] leading-[13px] text-muted-foreground"
          >
            {t.progress.weekdayLabels.map((label, i) => (
              <span key={i} className="h-[13px]">
                {label}
              </span>
            ))}
          </div>

          <div
            ref={scrollRef}
            className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]"
          >
            <div
              role="img"
              aria-label={`${t.progress.studyActivityTitle}, ${timeframeLabel[timeframe]}: ${totals.activeDays}`}
              className="flex w-max gap-[3px]"
            >
              {activity.weeks.map((week) => (
                <div
                  key={week[0]?.dateStr}
                  className="grid grid-rows-7 gap-[3px]"
                >
                  {week.map((cell) =>
                    cell.isPadding ? (
                      <span key={cell.dateStr} className="size-[13px]" />
                    ) : (
                      <span
                        key={cell.dateStr}
                        title={`${formatDayLabel(cell.dateStr, locale)} · ${heatLabels[cell.level]}: ${cell.minutes} ${t.common.min}, ${cell.reviews} ${t.today.todayReviews}, ${cell.lessons} ${t.today.todayLessons}, ${cell.wordsRead} ${t.today.todayWords}`}
                        className={cn(
                          "size-[13px] rounded-[3px] border",
                          HEAT_CLASSES[cell.level],
                          cell.isToday && "ring-1 ring-foreground/50 ring-offset-1"
                        )}
                      />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground"
        >
          <span>{t.progress.lessLegend}</span>
          {([0, 1, 2, 3] as const).map((level) => (
            <span
              key={level}
              className={cn("size-[11px] rounded-[3px] border", HEAT_CLASSES[level])}
            />
          ))}
          <span>{t.progress.moreLegend}</span>
        </div>

        <dl className="grid grid-cols-2 gap-2.5">
          {summary.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex flex-col gap-1 rounded-xl border border-border/80 bg-background px-3.5 py-3"
            >
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </dt>
              <dd className="text-lg font-semibold tabular-nums tracking-tight text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
