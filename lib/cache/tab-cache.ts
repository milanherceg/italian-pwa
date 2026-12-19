"use client";

export type TabCacheKey =
  | "today"
  | "path"
  | "reader"
  | "review"
  | "progress"
  | "shell-metrics";

interface CacheEntry<T = unknown> {
  data: T;
  updatedAt: number;
  dirty?: boolean;
}

const MEMORY_CACHE = new Map<TabCacheKey, CacheEntry>();
const LISTENERS = new Map<TabCacheKey, Set<() => void>>();
const SESSION_PREFIX = "italiano:tab-cache:v1:";

/** Default stale threshold: 30s; cached data still renders immediately while revalidating. */
export const DEFAULT_STALE_MS = 30_000;

function readSessionEntry<T>(key: TabCacheKey): CacheEntry<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (
      parsed &&
      typeof parsed === "object" &&
      "data" in parsed &&
      typeof parsed.updatedAt === "number"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionEntry<T>(key: TabCacheKey, entry: CacheEntry<T>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${SESSION_PREFIX}${key}`,
      JSON.stringify(entry)
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function removeSessionEntry(key: TabCacheKey): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
  } catch {
    // Ignore
  }
}

export function getTabCache<T>(
  key: TabCacheKey,
  staleMs: number = DEFAULT_STALE_MS
): { data: T; isStale: boolean; updatedAt: number } | null {
  let entry = MEMORY_CACHE.get(key) as CacheEntry<T> | undefined;
  if (!entry) {
    const fromSession = readSessionEntry<T>(key);
    if (fromSession) {
      entry = fromSession;
      MEMORY_CACHE.set(key, entry);
    }
  }
  if (!entry) return null;

  const isStale = Boolean(entry.dirty) || Date.now() - entry.updatedAt > staleMs;
  return {
    data: entry.data,
    isStale,
    updatedAt: entry.updatedAt,
  };
}

export function setTabCache<T>(
  key: TabCacheKey,
  data: T,
  options: { persistSession?: boolean } = {}
): void {
  const entry: CacheEntry<T> = {
    data,
    updatedAt: Date.now(),
    dirty: false,
  };
  MEMORY_CACHE.set(key, entry);
  if (options.persistSession !== false) {
    writeSessionEntry(key, entry);
  }
  notifyListeners(key);
}

export function invalidateTabCache(...keys: TabCacheKey[]): void {
  for (const key of keys) {
    const existing = MEMORY_CACHE.get(key);
    if (existing) {
      existing.dirty = true;
    }
    removeSessionEntry(key);
    notifyListeners(key);
  }
}

export function clearAllTabCaches(): void {
  const keys: TabCacheKey[] = [
    "today",
    "path",
    "reader",
    "review",
    "progress",
    "shell-metrics",
  ];
  MEMORY_CACHE.clear();
  for (const key of keys) {
    removeSessionEntry(key);
    notifyListeners(key);
  }
}

export function subscribeTabCache(
  key: TabCacheKey,
  listener: () => void
): () => void {
  let set = LISTENERS.get(key);
  if (!set) {
    set = new Set();
    LISTENERS.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

function notifyListeners(key: TabCacheKey): void {
  const set = LISTENERS.get(key);
  if (!set) return;
  for (const listener of set) {
    listener();
  }
}

export function invalidateLessonCaches(): void {
  invalidateTabCache("today", "path", "progress", "shell-metrics");
}

export function invalidateSrsCaches(): void {
  invalidateTabCache("today", "review", "reader", "progress", "shell-metrics");
}

export function invalidateStoryCaches(): void {
  invalidateTabCache("today", "reader", "progress", "shell-metrics");
}

export function invalidateGoalCaches(): void {
  invalidateTabCache("today", "progress");
}
