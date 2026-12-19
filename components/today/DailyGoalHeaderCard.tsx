"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Shield, SlidersHorizontal, Sparkles } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/MotionPrimitives";
import { useSettings } from "@/components/providers/SettingsProvider";
import { CHAPTER_STORIES } from "@/lib/curriculum/story-journey";
import type { WeekDaySlot } from "@/lib/date";
import {
  computeWeeklyPaceAndRestDays,
  WEEKLY_PACE_META,
  WEEKLY_PACE_OPTIONS,
  writeLocalWeeklyPace,
  type WeeklyPaceTarget,
} from "@/lib/progress/pace";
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

function getGoalIntensityLabel(minutes: number): string {
  if (minutes <= 10) return "Ležerno · 10 min";
  if (minutes <= 20) return "Standardno · 20 min";
  return "Intenzivno · 30+ min";
}

export function DailyGoalHeaderCard({
  minutesToday,
  dailyGoalMinutes,
  weekSlots,
  activeDates,
  username,
}: DailyGoalHeaderCardProps) {
  const { settings, updateSetting } = useSettings();
  const shouldReduceMotion = useReducedMotion();
  const [sliderOpen, setSliderOpen] = React.useState(false);

  const [greeting, setGreeting] = React.useState("Dobar dan");
  React.useEffect(() => {
    setGreeting(getGreetingForHour(new Date().getHours()));
  }, []);

  const activeLevel = settings.activeCefrLevel;
  const chapterMeta = CHAPTER_STORIES[activeLevel];

  const progressRatio = Math.min(1, minutesToday / Math.max(5, dailyGoalMinutes));
  const progressPercent = Math.round(progressRatio * 100);
  const goalDone = minutesToday >= dailyGoalMinutes;

  // SVG ring geometry
  const ringSize = 96;
  const strokeWidth = 8;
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

  const sliderPercent = Math.round(((dailyGoalMinutes - 5) / 40) * 100);

  return (
    <section
      aria-label="Dnevni cilj i tjedni ritam"
      className="relative overflow-hidden rounded-3xl border border-black/[0.06] bg-white/92 p-5 shadow-sm sm:p-6 dark:border-white/[0.08] dark:bg-[#121D19]/92"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Greeting + Chapter pill + 7-day momentum strip */}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles aria-hidden="true" className="size-3.5" />
              {activeLevel} · {chapterMeta.chapterTitle.replace(/^Poglavlje \d+:\s*/, "")}
            </span>
            <button
              type="button"
              onClick={() => setSliderOpen((prev) => !prev)}
              aria-expanded={sliderOpen}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/70 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/35 hover:text-foreground active:scale-[0.97] dark:border-white/[0.1] dark:bg-white/[0.04]"
            >
              <SlidersHorizontal aria-hidden="true" className="size-3.5 text-primary" />
              <span>Cilj: {dailyGoalMinutes} min</span>
            </button>
          </div>

          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-[1.85rem]">
              {greeting}
              {username ? `, ${username}` : ""}!
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {goalDone
                ? "Današnji cilj je ispunjen. Svaki dodatni korak učvršćuje pamćenje."
                : `Još ${Math.max(0, dailyGoalMinutes - minutesToday)} min do ispunjenja dnevnog cilja.`}
            </p>
          </div>

          {/* 7-Day Momentum Strip */}
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-muted-foreground">
                  Ritam učenja
                </span>
                <span
                  title="Svakih 5 aktivnih dana zaredom donosi 1 štit «Dan odmora» (maks. 2) koji automatski čuva niz."
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    paceSummary.bankedRestDays > 0
                      ? "border-sky-500/30 bg-sky-500/12 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/12 dark:text-sky-300"
                      : "border-black/[0.07] bg-black/[0.03] text-muted-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
                  )}
                >
                  <Shield aria-hidden="true" className="size-3" />
                  <span>
                    {paceSummary.bankedRestDays > 0
                      ? `${paceSummary.bankedRestDays} ${
                          paceSummary.bankedRestDays === 1
                            ? "dan odmora"
                            : "dana odmora"
                        }`
                      : `Još ${paceSummary.daysUntilNextRestShield} d. do štita`}
                  </span>
                </span>
              </div>
              <span className="font-semibold text-foreground tabular-nums">
                {paceSummary.activeDaysThisWeek} / {paceSummary.weeklyTarget} dana ovaj tjedan
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:max-w-sm">
              {weekSlots.map((slot) => {
                const isDone = activeDates.has(slot.dateStr);
                const isRestDay = !isDone && paceSummary.restDates.has(slot.dateStr);
                return (
                  <div
                    key={slot.dateStr}
                    title={
                      isRestDay
                        ? `${slot.shortLabel} (${slot.dateStr}) · Dan odmora`
                        : `${slot.shortLabel} (${slot.dateStr})`
                    }
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-2xl border py-1.5 text-[11px] font-medium transition-colors",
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
                        "flex size-4 items-center justify-center rounded-full",
                        isDone
                          ? "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-[#0B1210]"
                          : isRestDay
                            ? "bg-sky-600/85 text-white dark:bg-sky-400 dark:text-[#0B1210]"
                            : slot.isToday
                              ? "animate-pulse bg-primary/25 ring-2 ring-primary/30"
                              : "bg-black/[0.08] dark:bg-white/[0.1]"
                      )}
                    >
                      {isDone && (
                        <Check aria-hidden="true" className="size-2.5" strokeWidth={3} />
                      )}
                      {isRestDay && (
                        <Shield aria-hidden="true" className="size-2.5" strokeWidth={2.5} />
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Animated Circular SVG Progress Ring */}
        <div className="flex shrink-0 items-center gap-4 self-start sm:self-center">
          <div className="relative flex size-24 items-center justify-center">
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
                style={
                  goalDone
                    ? { filter: "drop-shadow(0 0 8px rgba(16, 185, 129, 0.45))" }
                    : undefined
                }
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
                  className="text-xl font-bold text-foreground"
                />
                <span className="text-xs font-medium text-muted-foreground">
                  /{dailyGoalMinutes}
                </span>
              </div>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                min
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:hidden">
            <span className="text-sm font-semibold text-foreground">
              {progressPercent}% cilja
            </span>
            <span className="text-xs text-muted-foreground">
              {getGoalIntensityLabel(dailyGoalMinutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Interactive Daily Goal Slider */}
      <AnimatePresence initial={false}>
        {sliderOpen && (
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, height: 0, marginTop: 0 }
            }
            animate={{ opacity: 1, height: "auto", marginTop: 18 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, height: 0, marginTop: 0 }
            }
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden border-t border-black/[0.06] pt-4 dark:border-white/[0.08]"
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="daily-goal-range"
                  className="font-semibold text-foreground"
                >
                  Prilagodi dnevni cilj
                </label>
                <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-semibold text-primary">
                  {getGoalIntensityLabel(dailyGoalMinutes)}
                </span>
              </div>

              <input
                id="daily-goal-range"
                type="range"
                min={5}
                max={45}
                step={5}
                value={Math.min(45, Math.max(5, dailyGoalMinutes))}
                onChange={(e) =>
                  updateSetting("dailyGoalMinutes", Number(e.target.value))
                }
                aria-label="Dnevni cilj učenja u minutama"
                className="goal-range-slider w-full cursor-pointer"
                style={{
                  background: `linear-gradient(to right, var(--primary) ${sliderPercent}%, rgba(128,128,128,0.22) ${sliderPercent}%)`,
                }}
              />

              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>Ležerno 10 min</span>
                <span>Standardno 20 min</span>
                <span>Intenzivno 30+ min</span>
              </div>

              <div className="mt-2 flex flex-col gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    Ritam učenja (tjedni cilj)
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {WEEKLY_PACE_META[settings.weeklyPaceTarget].badge}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Odaberi tjedni ritam učenja"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {WEEKLY_PACE_OPTIONS.map((days) => {
                    const active = settings.weeklyPaceTarget === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const target = days as WeeklyPaceTarget;
                          writeLocalWeeklyPace(target);
                          updateSetting("weeklyPaceTarget", target);
                        }}
                        className={cn(
                          "min-h-10 rounded-xl border px-2 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "border-primary/50 bg-primary/12 font-semibold text-primary"
                            : "border-black/[0.08] bg-white/70 text-muted-foreground hover:text-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
                        )}
                      >
                        {WEEKLY_PACE_META[days].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
