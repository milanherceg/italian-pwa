const HAPTICS_STORAGE_KEY = "italiano_haptics_enabled";

export type HapticPatternName = "tap" | "correct" | "error" | "complete";

export const HAPTIC_PATTERNS: Record<HapticPatternName, number | number[]> = {
  tap: 8,
  correct: [12, 30, 18],
  error: [28, 35, 28],
  complete: [15, 30, 15, 30, 25],
};

export function isHapticsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      HAPTICS_STORAGE_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    // Ignore storage errors
  }
}

export function isVibrationSupported(): boolean {
  return (
    typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
  );
}

/**
 * Safely triggers subtle haptic feedback if supported by the browser/device
 * and enabled by the user. Never throws on iOS Safari or desktop.
 */
export function triggerHaptic(pattern: HapticPatternName): void {
  if (typeof window === "undefined") return;
  if (!isHapticsEnabled()) return;
  if (!isVibrationSupported()) return;

  try {
    navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}
