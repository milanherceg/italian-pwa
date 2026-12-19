import { getCurrentLocalWeekSlots, getLocalDateString } from "@/lib/date";

export type WeeklyPaceTarget = 4 | 5 | 7;

export const WEEKLY_PACE_OPTIONS = [4, 5, 7] as const;

export const WEEKLY_PACE_META: Record<
  WeeklyPaceTarget,
  {
    label: string;
    shortLabel: string;
    badge: string;
    description: string;
  }
> = {
  4: {
    label: "4 dana / tj. (Opušteno)",
    shortLabel: "4 dana / tj.",
    badge: "Opušteno",
    description: "Opušteni ritam s do 3 dana odmora tjedno.",
  },
  5: {
    label: "5 dana / tj. (Uravnoteženo)",
    shortLabel: "5 dana / tj.",
    badge: "Uravnoteženo",
    description: "Uravnoteženi ritam učenja (preporučeno).",
  },
  7: {
    label: "7 dana / tj. (Svaki dan)",
    shortLabel: "7 dana / tj.",
    badge: "Svaki dan",
    description: "Svakodnevna navika bez preskakanja.",
  },
};

export const WEEKLY_PACE_STORAGE_KEY = "parla-weekly-pace-v1";

export function parseWeeklyPaceTarget(raw: unknown): WeeklyPaceTarget {
  if (raw === 4 || raw === "4") return 4;
  if (raw === 7 || raw === "7") return 7;
  return 5;
}

export function readLocalWeeklyPace(): WeeklyPaceTarget {
  if (typeof window === "undefined") return 5;
  try {
    const raw = window.localStorage.getItem(WEEKLY_PACE_STORAGE_KEY);
    if (!raw) return 5;
    return parseWeeklyPaceTarget(JSON.parse(raw));
  } catch {
    return 5;
  }
}

export function writeLocalWeeklyPace(target: WeeklyPaceTarget): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      WEEKLY_PACE_STORAGE_KEY,
      JSON.stringify(target)
    );
  } catch {
    // Ignore storage errors
  }
}

function parseLocalNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

function addDays(date: Date, delta: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + delta,
    12,
    0,
    0,
    0
  );
}

function getWeekMondayKey(date: Date): string {
  const mondayOffset = (date.getDay() + 6) % 7;
  return getLocalDateString(addDays(date, -mondayOffset));
}

export interface WeeklyPaceSummary {
  weeklyTarget: WeeklyPaceTarget;
  activeDaysThisWeek: number;
  bankedRestDays: number;
  daysUntilNextRestShield: number;
  streakDays: number;
  longestStreakDays: number;
  restDates: Set<string>;
  weekGoalMet: boolean;
}

/**
 * Computes weekly pace progress, earned "Dan odmora" shields (1 per 5 consecutive
 * active days, capped at 2), and protected rest days without resetting the streak.
 */
export function computeWeeklyPaceAndRestDays(params: {
  activeDates: ReadonlySet<string>;
  weeklyTarget: WeeklyPaceTarget;
  now?: Date;
}): WeeklyPaceSummary {
  const now = params.now ?? new Date();
  const { activeDates, weeklyTarget } = params;
  const todayStr = getLocalDateString(now);
  const yesterday = addDays(now, -1);
  const yesterdayStr = getLocalDateString(yesterday);

  // Count active days in the current Mon–Sun week
  const currentWeekSlots = getCurrentLocalWeekSlots(now);
  const activeDaysThisWeek = currentWeekSlots.filter((s) =>
    activeDates.has(s.dateStr)
  ).length;

  // Determine chronological range to evaluate shields & rest days
  let earliestDate = addDays(now, -120);
  for (const dStr of activeDates) {
    const parsed = parseLocalNoon(dStr);
    if (parsed.getTime() < earliestDate.getTime()) {
      earliestDate = parsed;
    }
  }

  const restDates = new Set<string>();
  const weeklyRestUsed = new Map<string, number>();

  // Pre-count active days per Mon–Sun week so past weeks only grant weekly-target rest if target was met
  const activePerWeek = new Map<string, number>();
  for (const dStr of activeDates) {
    const wk = getWeekMondayKey(parseLocalNoon(dStr));
    activePerWeek.set(wk, (activePerWeek.get(wk) ?? 0) + 1);
  }

  let bankedRestDays = 0;
  let consecutiveActiveForShield = 0;
  let runningActiveChain = 0;
  let prevWasRest = false;

  const currentWeekKey = getWeekMondayKey(now);
  const allowedWeeklyRest = Math.max(0, 7 - weeklyTarget);

  for (
    let cursor = new Date(earliestDate.getTime());
    getLocalDateString(cursor) <= yesterdayStr;
    cursor = addDays(cursor, 1)
  ) {
    const dStr = getLocalDateString(cursor);
    if (activeDates.has(dStr)) {
      runningActiveChain += 1;
      consecutiveActiveForShield += 1;
      prevWasRest = false;

      if (consecutiveActiveForShield >= 5) {
        bankedRestDays = Math.min(2, bankedRestDays + 1);
        consecutiveActiveForShield = 0;
      }
    } else if (runningActiveChain > 0 && !prevWasRest) {
      const wk = getWeekMondayKey(cursor);
      const restUsedThisWeek = weeklyRestUsed.get(wk) ?? 0;
      const weekActiveCount = activePerWeek.get(wk) ?? 0;
      const withinWeeklyTarget =
        weeklyTarget < 7 &&
        restUsedThisWeek < allowedWeeklyRest &&
        (wk === currentWeekKey
          ? weekActiveCount >= 1
          : weekActiveCount >= weeklyTarget);

      if (bankedRestDays > 0) {
        bankedRestDays -= 1;
        consecutiveActiveForShield = 0;
        restDates.add(dStr);
        weeklyRestUsed.set(wk, restUsedThisWeek + 1);
        prevWasRest = true;
      } else if (withinWeeklyTarget) {
        consecutiveActiveForShield = 0;
        restDates.add(dStr);
        weeklyRestUsed.set(wk, restUsedThisWeek + 1);
        prevWasRest = true;
      } else {
        runningActiveChain = 0;
        consecutiveActiveForShield = 0;
        prevWasRest = false;
      }
    } else {
      runningActiveChain = 0;
      consecutiveActiveForShield = 0;
      prevWasRest = false;
    }
  }

  // If today is already active, include it in the shield progress & streak
  let streakDays = 0;
  let longestStreakDays = 0;

  // Compute current streak walking backwards from today (or yesterday if today isn't active yet)
  let streakCursor = activeDates.has(todayStr) ? now : yesterday;
  for (let i = 0; i < 3650; i += 1) {
    const dStr = getLocalDateString(streakCursor);
    if (activeDates.has(dStr)) {
      streakDays += 1;
      streakCursor = addDays(streakCursor, -1);
    } else if (restDates.has(dStr)) {
      // Rest day preserves the streak without incrementing active day count
      streakCursor = addDays(streakCursor, -1);
    } else {
      break;
    }
  }

  // Compute longest streak across evaluated range + today
  let tempRun = 0;
  for (
    let cursor = new Date(earliestDate.getTime());
    getLocalDateString(cursor) <= todayStr;
    cursor = addDays(cursor, 1)
  ) {
    const dStr = getLocalDateString(cursor);
    if (activeDates.has(dStr)) {
      tempRun += 1;
      if (tempRun > longestStreakDays) longestStreakDays = tempRun;
    } else if (restDates.has(dStr)) {
      // Preserve run
    } else {
      tempRun = 0;
    }
  }

  if (activeDates.has(todayStr)) {
    consecutiveActiveForShield += 1;
    if (consecutiveActiveForShield >= 5) {
      bankedRestDays = Math.min(2, bankedRestDays + 1);
      consecutiveActiveForShield = 0;
    }
  }

  return {
    weeklyTarget,
    activeDaysThisWeek,
    bankedRestDays,
    daysUntilNextRestShield: Math.max(1, 5 - consecutiveActiveForShield),
    streakDays,
    longestStreakDays: Math.max(longestStreakDays, streakDays),
    restDates,
    weekGoalMet: activeDaysThisWeek >= weeklyTarget,
  };
}
