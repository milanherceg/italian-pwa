import { normalizeLessonContent, type Lesson } from "@/lib/schemas/lesson";
import {
  LocalizedModuleOverlaySchema,
  type LocalizedModuleOverlay,
} from "@/lib/schemas/localize";
import { StorySchema, type Story } from "@/lib/schemas/story";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

const moduleBatchCache = new Map<string, Record<string, LocalizedModuleOverlay>>();
const moduleBatchInFlight = new Map<
  string,
  Promise<Record<string, LocalizedModuleOverlay>>
>();

const lessonCache = new Map<string, Lesson>();
const lessonInFlight = new Map<string, Promise<Lesson>>();

const storyCache = new Map<string, Story>();
const storyInFlight = new Map<string, Promise<Story>>();

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

export function seedModuleBatchCache(
  lang: "hr",
  items: Record<string, LocalizedModuleOverlay>
): void {
  if (Object.keys(items).length === 0) return;
  const existing = moduleBatchCache.get(lang) ?? {};
  moduleBatchCache.set(lang, { ...existing, ...items });
}

export function seedLessonCache(lang: "hr", lesson: Lesson): void {
  lessonCache.set(`${lang}:${lesson.meta.lessonId}`, lesson);
}

export function seedStoryCache(lang: "hr", story: Story): void {
  storyCache.set(`${lang}:${story.storyId}`, story);
}

export async function fetchLocalizedModulesBatch(
  lang: "hr",
  options?: { expectedIds?: string[]; signal?: AbortSignal }
): Promise<Record<string, LocalizedModuleOverlay>> {
  const signal = options?.signal;
  const expectedIds = options?.expectedIds;

  const cached = moduleBatchCache.get(lang);
  if (
    cached &&
    (!expectedIds || expectedIds.every((id) => Boolean(cached[id])))
  ) {
    return cached;
  }

  const existing = moduleBatchInFlight.get(lang);
  if (existing) {
    return raceWithAbort(existing, signal);
  }

  const promise = (async () => {
    // 1. Direct DB cache read first (1 fast query, zero API calls on cache hit)
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const [cachedRes, modulesRes] = await Promise.all([
          supabase
            .from("content_localizations")
            .select("entity_id, content")
            .eq("entity_type", "module")
            .eq("lang", lang),
          expectedIds
            ? Promise.resolve({ data: null, error: null })
            : supabase.from("modules").select("id"),
        ]);

        if (!cachedRes.error && cachedRes.data) {
          const items: Record<string, LocalizedModuleOverlay> = {};
          for (const row of cachedRes.data) {
            const valid = LocalizedModuleOverlaySchema.safeParse(row.content);
            if (valid.success) {
              items[row.entity_id] = valid.data;
            }
          }

          const requiredIds =
            expectedIds ?? (modulesRes.data ?? []).map((m) => m.id);
          const allCached =
            requiredIds.length > 0 &&
            requiredIds.every((id) => Boolean(items[id]));

          if (allCached) {
            moduleBatchCache.set(lang, items);
            return items;
          }
        }
      } catch {
        // Fall through to API fallback
      }
    }

    // 2. Genuine cache miss: trigger server localization
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "module", batch: true, lang }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errBody?.error || "Failed to localize modules.");
    }
    const data = (await res.json()) as {
      items?: Record<string, LocalizedModuleOverlay>;
    };
    const items = data.items ?? {};
    if (Object.keys(items).length > 0) {
      moduleBatchCache.set(lang, items);
    }
    return items;
  })().finally(() => {
    moduleBatchInFlight.delete(lang);
  });

  moduleBatchInFlight.set(lang, promise);
  return raceWithAbort(promise, signal);
}

export async function fetchLocalizedLesson(
  lessonId: string,
  lang: "hr",
  signal?: AbortSignal
): Promise<Lesson> {
  const key = `${lang}:${lessonId}`;
  const cached = lessonCache.get(key);
  if (cached) return cached;

  const existing = lessonInFlight.get(key);
  if (existing) {
    return raceWithAbort(existing, signal);
  }

  const promise = (async () => {
    // 1. Direct DB cache read first
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const { data: row, error } = await supabase
          .from("content_localizations")
          .select("content")
          .eq("entity_type", "lesson")
          .eq("entity_id", lessonId)
          .eq("lang", lang)
          .maybeSingle();

        if (!error && row?.content) {
          const normalized = normalizeLessonContent(row.content);
          lessonCache.set(key, normalized);
          return normalized;
        }
      } catch {
        // Fall through to API fallback
      }
    }

    // 2. Genuine cache miss: trigger server localization
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "lesson", entityId: lessonId, lang }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errBody?.error || "Failed to localize lesson.");
    }
    const data = (await res.json()) as { content: Lesson };
    const normalized = normalizeLessonContent(data.content);
    lessonCache.set(key, normalized);
    return normalized;
  })().finally(() => {
    lessonInFlight.delete(key);
  });

  lessonInFlight.set(key, promise);
  return raceWithAbort(promise, signal);
}

export async function fetchLocalizedStory(
  storyId: string,
  lang: "hr",
  signal?: AbortSignal
): Promise<Story> {
  const key = `${lang}:${storyId}`;
  const cached = storyCache.get(key);
  if (cached) return cached;

  const existing = storyInFlight.get(key);
  if (existing) {
    return raceWithAbort(existing, signal);
  }

  const promise = (async () => {
    // 1. Direct DB cache read first
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const { data: row, error } = await supabase
          .from("content_localizations")
          .select("content")
          .eq("entity_type", "story")
          .eq("entity_id", storyId)
          .eq("lang", lang)
          .maybeSingle();

        if (!error && row?.content) {
          const parsed = StorySchema.safeParse(row.content);
          if (parsed.success) {
            storyCache.set(key, parsed.data);
            return parsed.data;
          }
        }
      } catch {
        // Fall through to API fallback
      }
    }

    // 2. Genuine cache miss: trigger server localization
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "story", entityId: storyId, lang }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errBody?.error || "Failed to localize story.");
    }
    const data = (await res.json()) as { content: Story };
    const parsed = StorySchema.safeParse(data.content);
    const result = parsed.success ? parsed.data : data.content;
    storyCache.set(key, result);
    return result;
  })().finally(() => {
    storyInFlight.delete(key);
  });

  storyInFlight.set(key, promise);
  return raceWithAbort(promise, signal);
}
