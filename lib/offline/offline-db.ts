import type { SessionSrsCard } from "@/lib/fsrs";
import type { Lesson } from "@/lib/schemas/lesson";
import type { Story } from "@/lib/schemas/story";
import type { CefrLevel } from "@/lib/types";

const DB_NAME = "italiano-studio-offline-v1";
const DB_VERSION = 2;

export type OfflineStoreName = "curriculum" | "stories" | "srs" | "syncQueue";

export type SyncMutationType =
  | "lesson_completed"
  | "srs_card_saved"
  | "srs_card_reviewed"
  | "story_completed"
  | "daily_goal_updated"
  | "study_activity_logged";

export interface SyncQueueItem {
  id: string;
  type: SyncMutationType;
  dedupeKey: string;
  payload: Record<string, unknown>;
  createdAt: string;
  retries: number;
  status: "pending" | "syncing" | "failed";
  lastError?: string;
}

export interface OfflineLessonRecord {
  id: string;
  lessonId: string;
  cefrLevel: CefrLevel;
  lesson: Lesson;
  updatedAt: string;
}

export interface OfflineStoryRecord {
  id: string;
  storyId: string;
  story: Story;
  wordCount: number;
  coverImage: string;
  updatedAt: string;
}

export interface OfflineStats {
  lessonsCount: number;
  storiesCount: number;
  srsCardsCount: number;
  pendingSyncCount: number;
  hasCurriculumIndex: boolean;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const tx = request.transaction;
        if (!db.objectStoreNames.contains("curriculum")) {
          db.createObjectStore("curriculum", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("stories")) {
          db.createObjectStore("stories", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("srs")) {
          db.createObjectStore("srs", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("syncQueue")) {
          const store = db.createObjectStore("syncQueue", { keyPath: "id" });
          store.createIndex("dedupeKey", "dedupeKey", { unique: false });
          store.createIndex("createdAt", "createdAt", { unique: false });
        }
        // Purge cached lesson/story/SRS server payloads on schema upgrade without wiping pending syncQueue
        if (event.oldVersion > 0 && event.oldVersion < 2 && tx) {
          if (db.objectStoreNames.contains("curriculum")) {
            tx.objectStore("curriculum").clear();
          }
          if (db.objectStoreNames.contains("stories")) {
            tx.objectStore("stories").clear();
          }
          if (db.objectStoreNames.contains("srs")) {
            tx.objectStore("srs").clear();
          }
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function getRecord<T>(
  storeName: OfflineStoreName,
  key: string
): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;

  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getAllRecords<T>(storeName: OfflineStoreName): Promise<T[]> {
  const db = await openOfflineDb();
  if (!db) return [];

  return new Promise<T[]>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[] | undefined) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function putRecord<T>(
  storeName: OfflineStoreName,
  value: T
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function deleteRecord(
  storeName: OfflineStoreName,
  key: string
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function clearStore(storeName: OfflineStoreName): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

// ---------------------------------------------------------------------------
// Curriculum & Lessons
// ---------------------------------------------------------------------------

export async function saveCurriculumModules<T>(modules: T[]): Promise<void> {
  await putRecord("curriculum", {
    id: "path:modules",
    modules,
    updatedAt: new Date().toISOString(),
  });
}

export async function getCurriculumModules<T>(): Promise<T[] | null> {
  const record = await getRecord<{ id: string; modules: T[] }>(
    "curriculum",
    "path:modules"
  );
  return record?.modules ?? null;
}

export async function saveLessonContent(
  lessonId: string,
  cefrLevel: CefrLevel,
  lesson: Lesson
): Promise<void> {
  await putRecord<OfflineLessonRecord>("curriculum", {
    id: `lesson:${lessonId}`,
    lessonId,
    cefrLevel,
    lesson,
    updatedAt: new Date().toISOString(),
  });
}

export async function getLessonContent(
  lessonId: string
): Promise<OfflineLessonRecord | null> {
  return getRecord<OfflineLessonRecord>("curriculum", `lesson:${lessonId}`);
}

// ---------------------------------------------------------------------------
// Stories & Dialogues
// ---------------------------------------------------------------------------

export async function saveStoryContent(
  storyId: string,
  story: Story,
  wordCount: number,
  coverImage: string
): Promise<void> {
  await putRecord<OfflineStoryRecord>("stories", {
    id: `story:${storyId}`,
    storyId,
    story,
    wordCount,
    coverImage,
    updatedAt: new Date().toISOString(),
  });
}

export async function getStoryContent(
  storyId: string
): Promise<OfflineStoryRecord | null> {
  return getRecord<OfflineStoryRecord>("stories", `story:${storyId}`);
}

export async function saveStoryLibrarySnapshot<T>(entries: T[]): Promise<void> {
  await putRecord("stories", {
    id: "stories:list",
    entries,
    updatedAt: new Date().toISOString(),
  });
}

export async function getStoryLibrarySnapshot<T>(): Promise<T[] | null> {
  const record = await getRecord<{ id: string; entries: T[] }>(
    "stories",
    "stories:list"
  );
  return record?.entries ?? null;
}

// ---------------------------------------------------------------------------
// SRS Deck & Known Words
// ---------------------------------------------------------------------------

export async function saveSrsDeckSnapshot(
  cards: SessionSrsCard[]
): Promise<void> {
  await putRecord("srs", {
    id: "deck",
    cards,
    updatedAt: new Date().toISOString(),
  });
}

export async function getSrsDeckSnapshot(): Promise<SessionSrsCard[] | null> {
  const record = await getRecord<{ id: string; cards: SessionSrsCard[] }>(
    "srs",
    "deck"
  );
  return record?.cards ?? null;
}

export async function updateSrsCardInSnapshot(
  updatedCard: SessionSrsCard
): Promise<void> {
  const existing = (await getSrsDeckSnapshot()) ?? [];
  const idx = existing.findIndex((c) => c.id === updatedCard.id);
  const next =
    idx >= 0
      ? existing.map((c, i) => (i === idx ? updatedCard : c))
      : [...existing, updatedCard];
  await saveSrsDeckSnapshot(next);
}

export async function removeSrsCardFromSnapshot(cardId: string): Promise<void> {
  const existing = await getSrsDeckSnapshot();
  if (!existing) return;
  const next = existing.filter((c) => c.id !== cardId);
  await saveSrsDeckSnapshot(next);
}

export async function saveKnownWordsSnapshot(lemmas: string[]): Promise<void> {
  await putRecord("srs", {
    id: "known_words",
    lemmas,
    updatedAt: new Date().toISOString(),
  });
}

export async function getKnownWordsSnapshot(): Promise<string[] | null> {
  const record = await getRecord<{ id: string; lemmas: string[] }>(
    "srs",
    "known_words"
  );
  return record?.lemmas ?? null;
}

// ---------------------------------------------------------------------------
// Sync Queue
// ---------------------------------------------------------------------------

export async function getSyncQueueItems(): Promise<SyncQueueItem[]> {
  const items = await getAllRecords<SyncQueueItem>("syncQueue");
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function putSyncQueueItem(item: SyncQueueItem): Promise<boolean> {
  return putRecord("syncQueue", item);
}

export async function deleteSyncQueueItem(id: string): Promise<boolean> {
  return deleteRecord("syncQueue", id);
}

export async function clearSyncQueue(): Promise<boolean> {
  return clearStore("syncQueue");
}

// ---------------------------------------------------------------------------
// Stats & Cleanup
// ---------------------------------------------------------------------------

export async function getOfflineStats(): Promise<OfflineStats> {
  const [curriculumRows, storyRows, deck, queue] = await Promise.all([
    getAllRecords<{ id: string }>("curriculum"),
    getAllRecords<{ id: string }>("stories"),
    getSrsDeckSnapshot(),
    getSyncQueueItems(),
  ]);

  const lessonsCount = curriculumRows.filter((r) =>
    r.id.startsWith("lesson:")
  ).length;
  const hasCurriculumIndex = curriculumRows.some(
    (r) => r.id === "path:modules"
  );
  const storiesCount = storyRows.filter((r) =>
    r.id.startsWith("story:")
  ).length;

  return {
    lessonsCount,
    storiesCount,
    srsCardsCount: deck?.length ?? 0,
    pendingSyncCount: queue.length,
    hasCurriculumIndex,
  };
}

export async function clearOfflineContentCache(options?: {
  includeSyncQueue?: boolean;
}): Promise<void> {
  await Promise.all([
    clearStore("curriculum"),
    clearStore("stories"),
    clearStore("srs"),
    ...(options?.includeSyncQueue ? [clearStore("syncQueue")] : []),
  ]);

  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.endsWith("-pages") || k.endsWith("-audio") || k === "italiano-tts-audio-v1")
          .map((k) => window.caches.delete(k))
      );
    } catch {
      // Ignore cache API errors
    }
  }
}
