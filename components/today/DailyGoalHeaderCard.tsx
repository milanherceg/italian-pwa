"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Shield, Sparkles } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/MotionPrimitives";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { CHAPTER_STORIES } from "@/lib/curriculum/story-journey";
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
  dailyGoalMinutes,
  weekSlots,
  activeDates,
  username,
}: DailyGoalHeaderCardProps) {
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const shouldReduceMotion = useReducedMotion();

  const [greeting, setGreeting] = React.useState("Dobar dan");
  React.useEffect(() => {
    setGreeting(getGreetingForHour(new Date().getHours()));
  }, []);

  const chapterMeta = CHAPTER_STORIES[activeLevel];

  const progressRatio = Math.min(1, minutesToday / Math.max(5, dailyGoalMinutes));
  const goalDone = minutesToday >= dailyGoalMinutes;

  // SVG ring geometry
  const ringSize = 76;
  const strokeWidth = 6.5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const paceSummary = React.useMemo(
    () =>
      computeWeeklyPaceAndRestDays({
        activeDates,
        weeklyTarget: settings.weeklyPaceTarget,
      }),
    [activeDates, settings.weeklyPaceTarget]
  );

  return (
    <Link
      href="/progress"
      prefetch={true}
      aria-label="Dnevni cilj i tjedni ritam — otvori detaljan napredak"
      className="group block rounded-3xl border border-black/[0.06] bg-white/92 p-3.5 shadow-sm transition-colors hover:border-primary/30 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-4 dark:border-white/[0.08] dark:bg-[#121D19]/92"
    >
      <div className="flex items-center justify-between gap-3.5">
        {/* Left: Greeting + Chapter pill + Weekly pace strip */}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles aria-hidden="true" className="size-3" />
              {activeLevel} · {chapterMeta.chapterTitle.replace(/^Poglavlje \d+:\s*/, "")}
            </span>
            {paceSummary.bankedRestDays > 0 && (
              <span
                title="Štit «Dan odmora» automatski čuva tvoj niz učenja."
                className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/12 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/12 dark:text-sky-300"
              >
                <Shield aria-hidden="true" className="size-3" />
                <span>
                  {paceSummary.bankedRestDays}{" "}
                  {paceSummary.bankedRestDays === 1 ? "dan odmora" : "dana odmora"}
                </span>
              </span>
            )}
          </div>

          <div>
            <h1 className="font-serif text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {greeting}
              {username ? `, ${username}` : ""}!
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">
                {paceSummary.activeDaysThisWeek} / {paceSummary.weeklyTarget} dana ovaj tjedan
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {goalDone
                  ? "Cilj ispunjen ✓"
                  : `Još ${Math.max(0, dailyGoalMinutes - minutesToday)} min`}
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-3.5 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </p>
          </div>

          {/* Compact 7-day dots */}
          <div className="grid max-w-xs grid-cols-7 gap-1">
            {weekSlots.map((slot) => {
              const isDone = activeDates.has(slot.dateStr);
              const isRestDay = !isDone && paceSummary.restDates.has(slot.dateStr);
              return (
                <div
                  key={slot.dateStr}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1 text-[10px] font-medium",
                    isDone
                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200"
                      : isRestDay
                        ? "border-sky-500/30 bg-sky-500/12 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/12 dark:text-sky-200"
                        : slot.isToday
                          ? "border-primary/40 bg-primary/8 text-primary"
                          : "border-black/[0.05] bg-black/[0.02] text-muted-foreground dark:border-white/[0.06] dark:bg-white/[0.03]"
                  )}
                >
                  <span>{slot.shortLabel}</span>
                  <span
                    className={cn(
                      "flex size-3.5 items-center justify-center rounded-full",
                      isDone
                        ? "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-[#0B1210]"
                        : isRestDay
                          ? "bg-sky-600/85 text-white dark:bg-sky-400 dark:text-[#0B1210]"
                          : slot.isToday
                            ? "bg-primary/25 ring-2 ring-primary/30"
                            : "bg-black/[0.08] dark:bg-white/[0.1]"
                    )}
                  >
                    {isDone && (
                      <Check aria-hidden="true" className="size-2" strokeWidth={3} />
                    )}
                    {isRestDay && (
                      <Shield aria-hidden="true" className="size-2" strokeWidth={2.5} />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Compact Circular Minutes Ring */}
        <div className="relative flex size-[76px] shrink-0 items-center justify-center">
          <svg
            width={ringSize}
            height={ringSize}
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-black/[0.07] dark:text-white/[0.09]"
            />
            <motion.circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke="url(#dailyGoalGradient)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={
                shouldReduceMotion
                  ? { strokeDashoffset: dashOffset }
                  : { strokeDashoffset: circumference }
              }
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            />
            <defs>
              <linearGradient
                id="dailyGoalGradient"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#1B4332" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="flex items-baseline gap-0.5 leading-none">
              <AnimatedNumber
                value={minutesToday}
                className="text-lg font-bold text-foreground"
              />
              <span className="text-[11px] font-medium text-muted-foreground">
                /{dailyGoalMinutes}
              </span>
            </div>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
              min
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
