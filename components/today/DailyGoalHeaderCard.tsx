"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Shield } from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import type { WeekDaySlot } from "@/lib/date";
import { computeWeeklyPaceAndRestDays } from "@/lib/progress/pace";
import { cn } from "@/lib/utils";

interface DailyGoalHeaderCardProps {
  minutesToday: number;
  dailyGoalMinutes: number;
  weekSlots: WeekDaySlot[];
  activeDates: Set<string>;
  username: string | null;
}

function getGreetingForHour(hour: number): string {
  if (hour < 11) return "Dobro jutro";
  if (hour < 18) return "Dobar dan";
  return "Dobra večer";
}

export function DailyGoalHeaderCard({
  minutesToday,
  dailyGoalMinutes: _dailyGoalMinutes,
  weekSlots,
  activeDates,
  username,
}: DailyGoalHeaderCardProps) {
  const { settings } = useSettings();

  const [greeting, setGreeting] = React.useState("Dobar dan");
  React.useEffect(() => {
    setGreeting(getGreetingForHour(new Date().getHours()));
  }, []);

  const paceSummary = React.useMemo(
    () =>
      computeWeeklyPaceAndRestDays({
        activeDates,
        weeklyTarget: settings.weeklyPaceTarget,
      }),
    [activeDates, settings.weeklyPaceTarget]
  );

  return (
    <div className="flex flex-col gap-2.5">
      {/* 1. Editorial Serif Greeting */}
      <h1 className="font-brand-serif text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-[1.75rem]">
        {greeting}
        {username ? `, ${username}` : ""}!
      </h1>

      {/* 2. Sleek Single-Row Weekly Rhythm Strip (tappable -> /progress) */}
      <Link
        href="/progress"
        prefetch={true}
        aria-label="Tjedni ritam učenja — otvori detaljan napredak"
        className="parla-card parla-btn group flex items-center justify-between gap-2.5 rounded-2xl bg-card px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
      >
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-foreground sm:text-sm">
            <span className="tabular-nums">
              {paceSummary.activeDaysThisWeek} / {paceSummary.weeklyTarget}
            </span>{" "}
            dana ovaj tjedan{" "}
            <span className="font-semibold text-muted-foreground">
              · {minutesToday} min
            </span>
          </p>
        </div>

        {/* 7 compact circular outlined day badges */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {weekSlots.map((slot) => {
            const isDone = activeDates.has(slot.dateStr);
            const isRestDay = !isDone && paceSummary.restDates.has(slot.dateStr);
            return (
              <div
                key={slot.dateStr}
                title={slot.shortLabel}
                className={cn(
                  "flex size-7 flex-col items-center justify-center rounded-full border-[1.5px] text-[10px] font-bold leading-none transition-colors sm:size-8",
                  isDone
                    ? "border-parla-ink bg-poster-emerald text-[#FAF5EB] dark:bg-[#2B3E31] dark:text-[#FAF5EB]"
                    : isRestDay
                      ? "border-parla-ink bg-poster-cobalt text-white"
                      : slot.isToday
                        ? "border-parla-ink bg-poster-ochre text-[#1C1917]"
                        : "border-parla-ink/55 bg-background text-muted-foreground"
                )}
              >
                {isDone ? (
                  <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
                ) : isRestDay ? (
                  <Shield aria-hidden="true" className="size-3" strokeWidth={2.5} />
                ) : (
                  <span>{slot.shortLabel}</span>
                )}
              </div>
            );
          })}
        </div>
      </Link>
    </div>
  );
}
