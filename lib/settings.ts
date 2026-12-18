import * as z from "zod";
import { CEFR_LEVELS } from "@/lib/types";

export const NATIVE_LANGUAGES = ["en", "hr"] as const;
export type NativeLanguage = (typeof NATIVE_LANGUAGES)[number];

export const DAILY_GOAL_OPTIONS = [10, 15, 20, 30, 45, 60] as const;
export const FSRS_RETENTION_OPTIONS = [0.85, 0.9, 0.92, 0.95] as const;
export const DAILY_NEW_LIMIT_OPTIONS = [10, 20, 30, 999] as const;
export const DAILY_REVIEW_LIMIT_OPTIONS = [50, 100, 200, 999] as const;
export const PLAYBACK_SPEED_OPTIONS = [0.75, 0.85, 1.0, 1.15] as const;

export const AppSettingsSchema = z.object({
  // Language & Onboarding
  nativeLanguage: z.enum(NATIVE_LANGUAGES).default("en"),
  onboardingCompleted: z.boolean().default(false),

  // Learning
  activeCefrLevel: z.enum(CEFR_LEVELS).default("A2"),
  passedLevels: z.array(z.enum(CEFR_LEVELS)).default([]),
  dailyGoalMinutes: z.number().int().min(5).max(180).default(20),
  defaultDrillMode: z.enum(["tap", "type"]).default("tap"),
  accentGrading: z.enum(["tolerant", "strict"]).default("tolerant"),

  // FSRS Spaced Repetition
  fsrsRetention: z.number().min(0.75).max(0.98).default(0.9),
  dailyNewCardLimit: z.number().int().min(1).max(999).default(20),
  dailyReviewLimit: z.number().int().min(1).max(999).default(100),
  autoPlayReviewAudio: z.boolean().default(true),

  // Audio & Reader
  defaultPlaybackSpeed: z.number().min(0.5).max(1.5).default(1.0),
  preferredVoiceURI: z.string().nullable().default(null),
  readerTranslationMode: z.enum(["off", "tap", "parallel"]).default("tap"),
  readerFontSize: z.enum(["normal", "large", "xl"]).default("normal"),
  keepScreenAwake: z.boolean().default(true),

  // Interface
  theme: z.enum(["light", "dark", "system"]).default("system"),
  showKeyboardHints: z.boolean().default(true),
  winterAtmosphere: z.boolean().default(true),
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const DEFAULT_APP_SETTINGS: AppSettings = AppSettingsSchema.parse({});

export const SETTINGS_STORAGE_KEY = "italiano-studio-settings";

export function parseAppSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return DEFAULT_APP_SETTINGS;
  }
  const merged = { ...DEFAULT_APP_SETTINGS, ...(raw as Record<string, unknown>) };
  const parsed = AppSettingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_APP_SETTINGS;
}

export function getSettingsStorageKey(userId?: string | null): string {
  return userId ? `${SETTINGS_STORAGE_KEY}:${userId}` : SETTINGS_STORAGE_KEY;
}

export function readLocalSettings(userId?: string | null): AppSettings {
  if (typeof window === "undefined") return DEFAULT_APP_SETTINGS;
  try {
    const raw =
      (userId
        ? window.localStorage.getItem(getSettingsStorageKey(userId))
        : null) ?? window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return parseAppSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function writeLocalSettings(
  settings: AppSettings,
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(settings);
    window.localStorage.setItem(getSettingsStorageKey(userId), serialized);
    // Keep base key in sync so initial mount before auth resolves has the latest language/theme.
    if (userId) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearUserLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith("lesson-") ||
          key === SETTINGS_STORAGE_KEY ||
          key.startsWith(`${SETTINGS_STORAGE_KEY}:`))
      ) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors
  }
}
