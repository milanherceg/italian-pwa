/**
 * Client-side color-scheme preference manager following Modern Web Guidance:
 * - Default is system preference (`<meta name="color-scheme" content="light dark">`, no stored key).
 * - Explicit override is stored literally as `"light"` or `"dark"` in `localStorage`.
 * - Two-state toggles revert to system (`removeItem`) when target matches current system preference.
 */
export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "color-scheme";

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return "system";
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === "system" ? getSystemTheme() : pref;
}

export function applyThemePreference(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document === "undefined") return resolved;

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta) {
    meta.content = pref === "system" ? "light dark" : pref;
  }
  document.documentElement.classList.toggle("dark", resolved === "dark");
  return resolved;
}

export function setThemePreference(pref: ThemePreference): ResolvedTheme {
  if (typeof window !== "undefined") {
    try {
      if (pref === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return applyThemePreference(pref);
}

/**
 * Two-state toggle: switches to the opposite of the currently rendered theme.
 * If the target matches the OS preference, removes the stored override so the
 * app returns to following system changes automatically.
 */
export function toggleResolvedTheme(): {
  preference: ThemePreference;
  resolved: ResolvedTheme;
} {
  const currentResolved = resolveTheme(getStoredThemePreference());
  const target: ResolvedTheme = currentResolved === "dark" ? "light" : "dark";
  const nextPref: ThemePreference =
    target === getSystemTheme() ? "system" : target;
  const resolved = setThemePreference(nextPref);
  return { preference: nextPref, resolved };
}
