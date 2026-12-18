import type { Lesson } from "@/lib/schemas/lesson";
import type { LocalizedModuleOverlay } from "@/lib/schemas/localize";
import type { Story } from "@/lib/schemas/story";

const moduleBatchCache = new Map<string, Record<string, LocalizedModuleOverlay>>();
const moduleBatchInFlight = new Map<
  string,
  Promise<Record<string, LocalizedModuleOverlay>>
>();

const lessonCache = new Map<string, Lesson>();
const lessonInFlight = new Map<string, Promise<Lesson>>();

const storyCache = new Map<string, Story>();
const storyInFlight = new Map<string, Promise<Story>>();

export async function fetchLocalizedModulesBatch(
  lang: "hr"
): Promise<Record<string, LocalizedModuleOverlay>> {
  const cached = moduleBatchCache.get(lang);
  if (cached) return cached;

  const existing = moduleBatchInFlight.get(lang);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "module", batch: true, lang }),
    });
    if (!res.ok) {
      throw new Error("Failed to localize modules.");
    }
    const data = (await res.json()) as {
      items?: Record<string, LocalizedModuleOverlay>;
    };
    const items = data.items ?? {};
    moduleBatchCache.set(lang, items);
    return items;
  })().finally(() => {
    moduleBatchInFlight.delete(lang);
  });

  moduleBatchInFlight.set(lang, promise);
  return promise;
}

export async function fetchLocalizedLesson(
  lessonId: string,
  lang: "hr"
): Promise<Lesson> {
  const key = `${lang}:${lessonId}`;
  const cached = lessonCache.get(key);
  if (cached) return cached;

  const existing = lessonInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "lesson", entityId: lessonId, lang }),
    });
    if (!res.ok) {
      throw new Error("Failed to localize lesson.");
    }
    const data = (await res.json()) as { content: Lesson };
    lessonCache.set(key, data.content);
    return data.content;
  })().finally(() => {
    lessonInFlight.delete(key);
  });

  lessonInFlight.set(key, promise);
  return promise;
}

export async function fetchLocalizedStory(
  storyId: string,
  lang: "hr"
): Promise<Story> {
  const key = `${lang}:${storyId}`;
  const cached = storyCache.get(key);
  if (cached) return cached;

  const existing = storyInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch("/api/localize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "story", entityId: storyId, lang }),
    });
    if (!res.ok) {
      throw new Error("Failed to localize story.");
    }
    const data = (await res.json()) as { content: Story };
    storyCache.set(key, data.content);
    return data.content;
  })().finally(() => {
    storyInFlight.delete(key);
  });

  storyInFlight.set(key, promise);
  return promise;
}
