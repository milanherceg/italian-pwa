"use client";

import * as React from "react";
import { CalendarDays, Clock, Flame } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  Heatmap16Cell,
  Heatmap16WeekSummary,
  HeatLevel5,
} from "@/lib/analytics";
import { cn } from "@/lib/utils";

const HEAT_5_CLASSES: Record<HeatLevel5, string> = {
  0: "bg-[#f2f0ea] border-[#e5e2da] dark:bg-[#242321] dark:border-[#2e2c29]",
  1: "bg-[#dcebe2] border-[#cae0d3] dark:bg-[#193325] dark:border-[#234733]",
  2: "bg-[#9ec5ae] border-[#8bb89d] dark:bg-[#24523a] dark:border-[#2f6649]",
  3: "bg-[#4f8b6a] border-[#437c5d] dark:bg-[#357a55] dark:border-[#408d63]",
  4: "bg-[#1B4332] border-[#163829] dark:bg-[#52b788] dark:border-[#64c799]",
};

const HR_MONTHS_SHORT = [
  "sij",
  "velj",
  "ožu",
  "tra",
  "svi",
  "lip",
  "srp",
  "kol",
  "ruj",
  "lis",
  "stu",
  "pro",
] as const;

const DAY_ROW_LABELS = ["Pon", "", "Sri", "", "Pet", "", ""] as const;

function parseLocalNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

function formatHrFullDate(dateStr: string): string {
  const dt = parseLocalNoon(dateStr);
  const day = dt.getDate();
  const month = HR_MONTHS_SHORT[dt.getMonth()] ?? "";
  const year = dt.getFullYear();
  return `${day}. ${month} ${year}.`;
}

function formatTotalHours(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  return `${hours.toLocaleString("hr-HR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} sati`;
}

function formatLessonPlural(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} lekcija`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} lekcije`;
  }
  return `${count} lekcija`;
}

function formatReviewPlural(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ponavljanje`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ponavljanja`;
  }
  return `${count} ponavljanja`;
}

const REST_DAY_CELL_CLASS =
  "bg-sky-500/18 border-sky-500/35 dark:bg-sky-400/20 dark:border-sky-400/35";

function formatDayDetail(cell: Heatmap16Cell, isRestDay: boolean): string {
  const datePart = formatHrFullDate(cell.dateStr);
  const hasActivity =
    cell.minutes > 0 ||
    cell.lessons > 0 ||
    cell.reviews > 0 ||
    cell.wordsRead > 0;
  if (!hasActivity) {
    return isRestDay
      ? `${datePart} · Dan odmora (niz sačuvan)`
      : `${datePart} · Nema zabilježene aktivnosti`;
  }

  const actions: string[] = [];
  if (cell.lessons > 0) actions.push(formatLessonPlural(cell.lessons));
  if (cell.reviews > 0) actions.push(formatReviewPlural(cell.reviews));
  if (cell.wordsRead > 0) actions.push(`${cell.wordsRead} pročitanih riječi`);

  const base = `${datePart} · ${cell.minutes} min`;
  return actions.length > 0 ? `${base} · ${actions.join(", ")}` : base;
}

interface ActivityHeatmapProps {
  heatmap12: Heatmap16WeekSummary;
  longestStreak: number;
  totalMinutes: number;
  restDates?: ReadonlySet<string>;
}

export function ActivityHeatmap({
  heatmap12,
  longestStreak,
  totalMinutes,
  restDates,
}: ActivityHeatmapProps) {
  const [selectedCell, setSelectedCell] = React.useState<Heatmap16Cell | null>(
    () => {
      for (let w = heatmap12.weeks.length - 1; w >= 0; w -= 1) {
        const week = heatmap12.weeks[w];
        if (!week) continue;
        for (let d = week.length - 1; d >= 0; d -= 1) {
          const c = week[d];
          if (c && c.isToday) return c;
        }
      }
      return null;
    }
  );

  const monthHeaders = React.useMemo(() => {
    let lastMonth = -1;
    return heatmap12.weeks.map((week, idx) => {
      const firstCell = week[0];
      if (!firstCell) return "";
      const month = parseLocalNoon(firstCell.dateStr).getMonth();
      if (idx === 0 || month !== lastMonth) {
        lastMonth = month;
        return HR_MONTHS_SHORT[month] ?? "";
      }
      return "";
    });
  }, [heatmap12.weeks]);

  return (
    <Card className="overflow-hidden border-border/80 bg-card shadow-xs">
      <CardHeader className="gap-3 border-b border-border/60 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays aria-hidden="true" className="size-4 text-primary" />
              <span>Aktivnost učenja (zadnjih 12 tj.)</span>
            </CardTitle>
            <CardDescription>
              Dodirni ili prijeđi preko bilo kojeg dana za detaljan uvid.
            </CardDescription>
          </div>
        </div>

        {/* Summary chips */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Aktivnih dana (12 tj.)
            </p>
            <p className="mt-0.5 font-serif text-lg font-semibold tabular-nums text-foreground">
              {heatmap12.activeDays}{" "}
              <span className="font-sans text-xs font-medium text-muted-foreground">
                {heatmap12.activeDays === 1 ? "dan" : "dana"}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <Flame aria-hidden="true" className="size-3 text-primary" />
              <span>Najdulji niz</span>
            </p>
            <p className="mt-0.5 font-serif text-lg font-semibold tabular-nums text-foreground">
              {longestStreak}{" "}
              <span className="font-sans text-xs font-medium text-muted-foreground">
                {longestStreak === 1 ? "dan" : "dana"}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <Clock aria-hidden="true" className="size-3 text-primary" />
              <span>Ukupno sati</span>
            </p>
            <p className="mt-0.5 font-serif text-lg font-semibold tabular-nums text-foreground">
              {formatTotalHours(totalMinutes)}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3.5 pt-5">
        {/* Contribution graph (12 weeks x 7 days) */}
        <div className="w-full overflow-x-auto pb-1">
          <div className="mx-auto flex w-max min-w-full flex-col gap-1.5">
            {/* Month header row */}
            <div className="flex items-center gap-1.5 pl-7">
              {heatmap12.weeks.map((_, idx) => (
                <div
                  key={`m-${idx}`}
                  className="w-4 flex-1 text-left text-[10px] font-medium lowercase text-muted-foreground sm:w-5"
                >
                  {monthHeaders[idx]}
                </div>
              ))}
            </div>

            {/* Grid body: day labels + 12 week columns */}
            <div className="flex items-stretch gap-1.5">
              <div className="grid w-6 shrink-0 grid-rows-7 gap-1 text-[10px] font-medium text-muted-foreground">
                {DAY_ROW_LABELS.map((lbl, rowIdx) => (
                  <span
                    key={`d-${rowIdx}`}
                    className="flex items-center justify-end pr-0.5 leading-none"
                  >
                    {lbl}
                  </span>
                ))}
              </div>

              <div
                role="grid"
                aria-label="Mreža aktivnosti u zadnjih 12 tjedana"
                className="flex flex-1 justify-between gap-1"
              >
                {heatmap12.weeks.map((week, wIdx) => (
                  <div
                    key={`w-${wIdx}`}
                    className="grid flex-1 grid-rows-7 gap-1"
                  >
                    {week.map((cell) => {
                      const isSelected =
                        selectedCell?.dateStr === cell.dateStr;
                      const isRestDay =
                        cell.level === 0 && Boolean(restDates?.has(cell.dateStr));
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          disabled={cell.isFuture}
                          onClick={() => setSelectedCell(cell)}
                          onMouseEnter={() => {
                            if (!cell.isFuture) setSelectedCell(cell);
                          }}
                          aria-label={formatDayDetail(cell, isRestDay)}
                          className={cn(
                            "aspect-square w-full min-w-[14px] max-w-[26px] rounded-[4px] border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            cell.isFuture
                              ? "cursor-default border-transparent bg-transparent"
                              : cn(
                                  isRestDay
                                    ? REST_DAY_CELL_CLASS
                                    : HEAT_5_CLASSES[cell.level],
                                  "hover:scale-110 active:scale-95"
                                ),
                            cell.isToday &&
                              !isSelected &&
                              "ring-1 ring-primary/60",
                            isSelected &&
                              "ring-2 ring-foreground/80 ring-offset-1 ring-offset-card"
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

        {/* Interactive detail line + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2 text-xs">
          <span className="font-medium tabular-nums text-foreground">
            {selectedCell
              ? formatDayDetail(
                  selectedCell,
                  selectedCell.level === 0 &&
                    Boolean(restDates?.has(selectedCell.dateStr))
                )
              : "Odaberi dan na mreži za detalje"}
          </span>

          <div
            className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground"
            aria-label="Legenda intenziteta"
          >
            <span className="inline-flex items-center gap-1">
              <span
                className={cn("size-2.5 rounded-[2px] border", REST_DAY_CELL_CLASS)}
              />
              <span>Dan odmora</span>
            </span>
            <span className="flex items-center gap-1">
              <span>Manje</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={cn(
                    "size-2.5 rounded-[2px] border",
                    HEAT_5_CLASSES[lvl]
                  )}
                />
              ))}
              <span>Više</span>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
