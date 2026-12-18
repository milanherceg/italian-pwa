/**
 * Formats a Date as a local `YYYY-MM-DD` string so client components, review
 * sessions, lesson completions, and weekly activity strips never diverge across
 * UTC midnight boundaries.
 */
export function getLocalDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface WeekDaySlot {
  dateStr: string;
  shortLabel: string;
  dayName: string;
  isToday: boolean;
  isFuture: boolean;
}

const SHORT_LABELS = ["P", "U", "S", "Č", "P", "S", "N"] as const;
const DAY_NAMES = ["Pon", "Uto", "Sri", "Čet", "Pet", "Sub", "Ned"] as const;

/**
 * Returns the 7 Monday–Sunday slots for the current local week using the same
 * `YYYY-MM-DD` local date format stored in `public.daily_activity.activity_date`.
 */
export function getCurrentLocalWeekSlots(
  now: Date = new Date()
): WeekDaySlot[] {
  const todayStr = getLocalDateString(now);
  // JS getDay(): 0 = Sunday, 1 = Monday, ..., 6 = Saturday -> convert to 0 = Monday .. 6 = Sunday
  const mondayOffset = (now.getDay() + 6) % 7;

  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - mondayOffset,
    12,
    0,
    0,
    0
  );

  return SHORT_LABELS.map((shortLabel, idx) => {
    const slotDate = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx,
      12,
      0,
      0,
      0
    );
    const dateStr = getLocalDateString(slotDate);
    return {
      dateStr,
      shortLabel,
      dayName: DAY_NAMES[idx]!,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
    };
  });
}
