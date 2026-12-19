export type WeakSpotCategory =
  | "rijec"
  | "glagol"
  | "gramatika"
  | "izgovor"
  | "slusanje";

export interface WeakSpotItem {
  id: string;
  category: WeakSpotCategory;
  italianTarget: string;
  croatianCue: string;
  hintOrOptions?: string[];
  whyExplanation?: string;
  sourceLabel: string;
  missCount: number;
  correctStreak: number;
  lastMissedAt: string;
}

export interface RecordWeakSpotInput {
  category: WeakSpotCategory;
  italianTarget: string;
  croatianCue: string;
  hintOrOptions?: string[];
  whyExplanation?: string;
  sourceLabel: string;
}

const WEAK_SPOTS_KEY_PREFIX = "weak_spots_v1";
const ACTIVE_USER_ID_KEY = "italiano_active_user_id";
const MAX_ACTIVE_WEAK_SPOTS = 150;
const WEAK_SPOTS_EVENT = "italiano-weak-spots-changed";
export const WEAK_SPOT_MASTERY_STREAK = 2;

export function setActiveWeakSpotsUserId(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.setItem(ACTIVE_USER_ID_KEY, userId);
    } else {
      window.localStorage.removeItem(ACTIVE_USER_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getActiveWeakSpotsUserId(): string {
  if (typeof window === "undefined") return "anon";
  try {
    return window.localStorage.getItem(ACTIVE_USER_ID_KEY) || "anon";
  } catch {
    return "anon";
  }
}

function getWeakSpotsStorageKey(userId?: string | null): string {
  const scope =
    userId && userId.trim()
      ? userId.trim()
      : getActiveWeakSpotsUserId();
  return `${WEAK_SPOTS_KEY_PREFIX}:${scope}`;
}

export function normalizeWeakSpotTarget(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"«»()[\]—–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function createWeakSpotId(
  category: WeakSpotCategory,
  normalizedTarget: string
): string {
  return `${category}:${normalizedTarget}`;
}

function emitWeakSpotsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(WEAK_SPOTS_EVENT));
}

function readRawWeakSpots(userId?: string | null): WeakSpotItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getWeakSpotsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WeakSpotItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.italianTarget === "string" &&
        typeof item.croatianCue === "string"
    );
  } catch {
    return [];
  }
}

function writeRawWeakSpots(
  items: WeakSpotItem[],
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  try {
    const capped = [...items]
      .sort(
        (a, b) =>
          new Date(b.lastMissedAt).getTime() -
          new Date(a.lastMissedAt).getTime()
      )
      .slice(0, MAX_ACTIVE_WEAK_SPOTS);
    window.localStorage.setItem(
      getWeakSpotsStorageKey(userId),
      JSON.stringify(capped)
    );
    emitWeakSpotsChanged();
  } catch {
    // Ignore storage errors
  }
}

export function listWeakSpots(userId?: string | null): WeakSpotItem[] {
  return readRawWeakSpots(userId).sort((a, b) => {
    if (a.correctStreak !== b.correctStreak) {
      return a.correctStreak - b.correctStreak;
    }
    return (
      new Date(b.lastMissedAt).getTime() - new Date(a.lastMissedAt).getTime()
    );
  });
}

export function getWeakSpotCount(userId?: string | null): number {
  return readRawWeakSpots(userId).length;
}

export function recordWeakSpot(
  input: RecordWeakSpotInput,
  userId?: string | null
): WeakSpotItem | null {
  const target = input.italianTarget.trim();
  const cue = input.croatianCue.trim();
  if (!target || !cue) return null;

  const normalized = normalizeWeakSpotTarget(target);
  if (!normalized) return null;

  const items = readRawWeakSpots(userId);
  const nowIso = new Date().toISOString();

  // Deduplicate by normalized target (prefer matching same normalized target regardless of category)
  const existingIndex = items.findIndex(
    (item) => normalizeWeakSpotTarget(item.italianTarget) === normalized
  );

  if (existingIndex >= 0) {
    const existing = items[existingIndex]!;
    const updated: WeakSpotItem = {
      ...existing,
      category: input.category,
      italianTarget: target,
      croatianCue: cue,
      hintOrOptions:
        input.hintOrOptions && input.hintOrOptions.length > 0
          ? input.hintOrOptions
          : existing.hintOrOptions,
      whyExplanation: input.whyExplanation?.trim() || existing.whyExplanation,
      sourceLabel: input.sourceLabel.trim() || existing.sourceLabel,
      missCount: existing.missCount + 1,
      correctStreak: 0,
      lastMissedAt: nowIso,
    };
    const next = [...items];
    next[existingIndex] = updated;
    writeRawWeakSpots(next, userId);
    return updated;
  }

  const created: WeakSpotItem = {
    id: createWeakSpotId(input.category, normalized),
    category: input.category,
    italianTarget: target,
    croatianCue: cue,
    hintOrOptions:
      input.hintOrOptions && input.hintOrOptions.length > 0
        ? input.hintOrOptions
        : undefined,
    whyExplanation: input.whyExplanation?.trim() || undefined,
    sourceLabel: input.sourceLabel.trim(),
    missCount: 1,
    correctStreak: 0,
    lastMissedAt: nowIso,
  };

  writeRawWeakSpots([created, ...items], userId);
  return created;
}

export function recordWeakSpotAttempt(
  id: string,
  isCorrect: boolean,
  userId?: string | null
): { resolved: boolean; item: WeakSpotItem | null; remainingCount: number } {
  const items = readRawWeakSpots(userId);
  const idx = items.findIndex((item) => item.id === id);
  if (idx < 0) {
    return { resolved: false, item: null, remainingCount: items.length };
  }

  const existing = items[idx]!;
  if (isCorrect) {
    const nextStreak = existing.correctStreak + 1;
    if (nextStreak >= WEAK_SPOT_MASTERY_STREAK) {
      const next = items.filter((item) => item.id !== id);
      writeRawWeakSpots(next, userId);
      return { resolved: true, item: null, remainingCount: next.length };
    }
    const updated: WeakSpotItem = {
      ...existing,
      correctStreak: nextStreak,
    };
    const next = [...items];
    next[idx] = updated;
    writeRawWeakSpots(next, userId);
    return { resolved: false, item: updated, remainingCount: next.length };
  }

  const updated: WeakSpotItem = {
    ...existing,
    missCount: existing.missCount + 1,
    correctStreak: 0,
    lastMissedAt: new Date().toISOString(),
  };
  const next = [...items];
  next[idx] = updated;
  writeRawWeakSpots(next, userId);
  return { resolved: false, item: updated, remainingCount: next.length };
}

export function clearAllWeakSpots(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getWeakSpotsStorageKey(userId));
    emitWeakSpotsChanged();
  } catch {
    // Ignore storage errors
  }
}

export function subscribeWeakSpots(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith(WEAK_SPOTS_KEY_PREFIX)) {
      listener();
    }
  };
  window.addEventListener(WEAK_SPOTS_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(WEAK_SPOTS_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
