"use client";

import * as React from "react";
import { CalendarDays, Flame } from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  DailyBarPoint,
  Heatmap16Cell,
  Heatmap16WeekSummary,
  HeatLevel5,
} from "@/lib/analytics";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { cn } from "@/lib/utils";

const HEAT_5_CLASSES: Record<HeatLevel5, string> = {
  0: "bg-[#f2f0ea] border-[#e5e2da] dark:bg-[#242321] dark:border-[#2e2c29]",
  1: "bg-[#dcebe2] border-[#cae0d3] dark:bg-[#193325] dark:border-[#234733]",
  2: "bg-[#9ec5ae] border-[#8bb89d] dark:bg-[#24523a] dark:border-[#2f6649]",
  3: "bg-[#4f8b6a] border-[#437c5d] dark:bg-[#357a55] dark:border-[#408d63]",
  4: "bg-[#1B4332] border-[#163829] dark:bg-[#52b788] dark:border-[#64c799]",
};

function parseLocalNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

function formatFullDayPill(
  dateStr: string,
  locale: "hr-HR" | "en-US"
): string {
  return parseLocalNoon(dateStr).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatShortWeekday(
  dateStr: string,
  locale: "hr-HR" | "en-US"
): string {
  return parseLocalNoon(dateStr).toLocaleDateString(locale, {
    weekday: "short",
  });
}

function formatShortDate(
  dateStr: string,
  locale: "hr-HR" | "en-US"
): string {
  return parseLocalNoon(dateStr).toLocaleDateString(locale, {
    day: "numeric",
    month: "numeric",
  });
}

function formatMonthAbbrev(
  dateStr: string,
  locale: "hr-HR" | "en-US"
): string {
  return parseLocalNoon(dateStr).toLocaleDateString(locale, {
    month: "short",
  });
}

export function ActivityHeatmapCard({
  daily7,
  daily30,
  heatmap16,
}: {
  daily7: DailyBarPoint[];
  daily30: DailyBarPoint[];
  heatmap16: Heatmap16WeekSummary;
}) {
  const { t, locale } = useTranslation();
  const { settings } = useSettings();
  const [range, setRange] = React.useState<"7D" | "30D">("7D");
  const [selectedBarDate, setSelectedBarDate] = React.useState<string | null>(
    null
  );
  const [selectedHeatCell, setSelectedHeatCell] =
    React.useState<Heatmap16Cell | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const series = range === "7D" ? daily7 : daily30;
  const dailyGoal = Math.max(5, settings.dailyGoalMinutes || 20);

  // Default inspected bar: user selection, or today
  const activeBar = React.useMemo(() => {
    if (selectedBarDate) {
      const found = series.find((d) => d.dateStr === selectedBarDate);
      if (found) return found;
    }
    return series[series.length - 1] ?? null;
  }, [series, selectedBarDate]);

  // Scroll 16-week heatmap to the latest week on mount
  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [heatmap16.weeks.length]);

  // Compute month header labels for the 16 week columns
  const monthHeaders = React.useMemo(() => {
    let lastMonth = -1;
    return heatmap16.weeks.map((week, idx) => {
      const firstCell = week[0];
      if (!firstCell) return "";
      const month = parseLocalNoon(firstCell.dateStr).getMonth();
      if (idx === 0 || month !== lastMonth) {
        lastMonth = month;
        return formatMonthAbbrev(firstCell.dateStr, locale);
      }
      return "";
    });
  }, [heatmap16.weeks, locale]);

  // SVG chart dimensions
  const chartW = 600;
  const chartH = 172;
  const padLeft = 6;
  const padRight = 6;
  const padTop = 18;
  const padBottom = 26;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const maxMinutes = Math.max(
    dailyGoal * 1.25,
    ...series.map((d) => d.minutes),
    20
  );
  const goalY = padTop + plotH - (dailyGoal / maxMinutes) * plotH;
  const slotW = plotW / Math.max(1, series.length);
  const barW =
    range === "7D"
      ? Math.min(34, slotW * 0.56)
      : Math.min(13, slotW * 0.68);
  const barRadius = range === "7D" ? 6 : 3;

  const formatDayDetails = (item: {
    dateStr: string;
    minutes: number;
    lessons: number;
    reviews: number;
  }) => {
    const datePart = formatFullDayPill(item.dateStr, locale);
    const hasActivity =
      item.minutes > 0 || item.lessons > 0 || item.reviews > 0;
    if (!hasActivity) {
      return `${datePart} · ${t.progress.noActivityRecorded}`;
    }
    const parts = [`${datePart}`, `${item.minutes} ${t.common.min}`];
    if (item.lessons > 0) {
      parts.push(
        `${item.lessons} ${
          item.lessons === 1
            ? t.progress.lessonSingular
            : t.progress.lessonPlural
        }`
      );
    }
    if (item.reviews > 0) {
      parts.push(
        `${item.reviews} ${
          item.reviews === 1
            ? t.progress.reviewSingular
            : t.progress.reviewPlural
        }`
      );
    }
    return parts.join(" · ");
  };

  return (
    <Card className="overflow-hidden border-border/80 bg-card shadow-xs">
      <CardHeader className="gap-3 border-b border-border/60 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Flame aria-hidden="true" className="size-4 text-primary" />
              <span>{t.progress.studyActivityTitle}</span>
            </CardTitle>
            <CardDescription>{t.progress.studyActivitySubtitle}</CardDescription>
          </div>

          {/* 7 days | 30 days segmented toggle */}
          <div
            role="group"
            aria-label={t.progress.timeframeAria}
            className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-border/80 bg-secondary p-1"
          >
            {(["7D", "30D"] as const).map((opt) => {
              const active = range === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRange(opt);
                    setSelectedBarDate(null);
                  }}
                  className={cn(
                    "min-h-9 rounded-lg px-3 text-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card font-semibold text-primary shadow-xs"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt === "7D" ? t.progress.last7Days : t.progress.last30Days}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline selection detail pill (replaces clipped hover tooltips on mobile) */}
        {activeBar && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/45 px-3 py-2 text-xs">
            <span className="font-medium tabular-nums text-foreground">
              {formatDayDetails(activeBar)}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {t.progress.dailyGoalLabel.replace(
                "{min}",
                String(dailyGoal)
              )}
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-6 pt-5">
        {/* Part 1: Pure-SVG Daily Minutes Bar Chart */}
        <div className="w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-label={t.progress.barChartAria}
            className="h-auto w-full select-none overflow-visible"
          >
            {/* Baseline */}
            <line
              x1={padLeft}
              y1={padTop + plotH}
              x2={chartW - padRight}
              y2={padTop + plotH}
              className="stroke-border"
              strokeWidth={1}
            />

            {/* Daily Goal Dashed Line */}
            <line
              x1={padLeft}
              y1={goalY}
              x2={chartW - padRight}
              y2={goalY}
              className="stroke-primary/45"
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <text
              x={chartW - padRight}
              y={Math.max(11, goalY - 5)}
              textAnchor="end"
              className="fill-primary/80 text-[10px] font-medium"
            >
              {t.progress.dailyGoalLabel.replace("{min}", String(dailyGoal))}
            </text>

            {/* Bars */}
            {series.map((point, idx) => {
              const cx = padLeft + idx * slotW + slotW / 2;
              const x = cx - barW / 2;
              const rawH = (point.minutes / maxMinutes) * plotH;
              const barH = point.minutes > 0 ? Math.max(5, rawH) : 3;
              const y = padTop + plotH - barH;
              const hitGoal = point.minutes >= dailyGoal;
              const isSelected = activeBar?.dateStr === point.dateStr;

              const showLabel =
                range === "7D" ||
                idx === 0 ||
                idx === series.length - 1 ||
                idx % 7 === 0;

              return (
                <g
                  key={point.dateStr}
                  className="cursor-pointer"
                  onMouseEnter={() => setSelectedBarDate(point.dateStr)}
                  onClick={() => setSelectedBarDate(point.dateStr)}
                >
                  {/* Invisible wider touch target */}
                  <rect
                    x={padLeft + idx * slotW}
                    y={padTop}
                    width={slotW}
                    height={plotH + padBottom}
                    fill="transparent"
                  />

                  {/* Bar */}
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={barRadius}
                    className={cn(
                      "transition-all duration-150",
                      point.minutes === 0
                        ? "fill-secondary stroke-border/60"
                        : hitGoal
                          ? "fill-[#1B4332] dark:fill-[#52b788]"
                          : "fill-[#529471] dark:fill-[#2d6a4f]",
                      isSelected && "opacity-100 stroke-foreground/60 stroke-[1.5]"
                    )}
                    opacity={
                      selectedBarDate && !isSelected && point.minutes > 0
                        ? 0.68
                        : 1
                    }
                  />

                  {/* X-axis label */}
                  {showLabel && (
                    <text
                      x={cx}
                      y={chartH - 6}
                      textAnchor="middle"
                      className={cn(
                        "text-[10px] tabular-nums",
                        isSelected
                          ? "fill-foreground font-semibold"
                          : "fill-muted-foreground"
                      )}
                    >
                      {range === "7D"
                        ? formatShortWeekday(point.dateStr, locale)
                        : formatShortDate(point.dateStr, locale)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Part 2: Editorial Consistency Heatmap (Last 16 Weeks) */}
        <div className="flex flex-col gap-3 border-t border-border/60 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <span className="text-sm font-semibold text-foreground">
                {t.progress.heatmap16Title}
              </span>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {heatmap16.activeDays}{" "}
              {heatmap16.activeDays === 1
                ? t.progress.activeDaySingular
                : t.progress.activeDayPlural}
            </span>
          </div>

          <div className="flex gap-2">
            {/* Weekday labels aligned with 7 rows */}
            <div
              aria-hidden="true"
              className="grid shrink-0 grid-rows-7 gap-[3px] pt-[18px] text-[9px] leading-[13px] text-muted-foreground"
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
              <div className="flex w-max flex-col gap-1">
                {/* Month headers */}
                <div className="flex gap-[3px] text-[10px] leading-none text-muted-foreground">
                  {monthHeaders.map((label, wIdx) => (
                    <span
                      key={wIdx}
                      className="w-[13px] shrink-0 overflow-visible whitespace-nowrap"
                    >
                      {label}
                    </span>
                  ))}
                </div>

                {/* 16 x 7 Contribution Grid */}
                <div
                  role="grid"
                  aria-label={t.progress.heatmap16Title}
                  className="flex gap-[3px]"
                >
                  {heatmap16.weeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                      {week.map((cell) => {
                        const isInspected =
                          selectedHeatCell?.dateStr === cell.dateStr;
                        return (
                          <button
                            key={cell.dateStr}
                            type="button"
                            disabled={cell.isFuture}
                            onClick={() => setSelectedHeatCell(cell)}
                            title={formatDayDetails(cell)}
                            aria-label={formatDayDetails(cell)}
                            className={cn(
                              "size-[13px] rounded-[3px] border transition-transform focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                              cell.isFuture
                                ? "cursor-default border-transparent bg-transparent"
                                : HEAT_5_CLASSES[cell.level],
                              cell.isToday &&
                                "ring-1 ring-foreground/60 ring-offset-1 ring-offset-background",
                              isInspected && "scale-110 ring-2 ring-primary"
                            )}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Tap-to-inspect day summary */}
            <span className="text-xs text-muted-foreground tabular-nums">
              {selectedHeatCell
                ? formatDayDetails(selectedHeatCell)
                : t.progress.tapDayHint}
            </span>

            {/* 5-step Less ... More legend */}
            <div
              aria-hidden="true"
              className="flex items-center gap-1.5 text-[10px] text-muted-foreground"
            >
              <span>{t.progress.lessLegend}</span>
              {([0, 1, 2, 3, 4] as const).map((level) => (
                <span
                  key={level}
                  className={cn(
                    "size-[11px] rounded-[3px] border",
                    HEAT_5_CLASSES[level]
                  )}
                />
              ))}
              <span>{t.progress.moreLegend}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
