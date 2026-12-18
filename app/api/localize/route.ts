import { NextResponse } from "next/server";
import {
  translateLessonContent,
  translateModulesBatch,
  translateStoryContent,
} from "@/lib/localization/translate-content";
import { normalizeLessonContent } from "@/lib/schemas/lesson";
import {
  LocalizeRequestSchema,
  LocalizedModuleOverlaySchema,
  type LocalizedModuleOverlay,
} from "@/lib/schemas/localize";
import { StorySchema } from "@/lib/schemas/story";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody: unknown = await request.json();
    const parsed = LocalizeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid localize request." },
        { status: 400 }
      );
    }

    const { entityType, entityId, batch, lang } = parsed.data;

    // 1. Batch modules localization (reads DB cache first; only translates misses)
    if (entityType === "module" && batch) {
      const [modulesRes, lessonsRes, cachedRes] = await Promise.all([
        supabase
          .from("modules")
          .select("id, title, grammar_focus, lexical_focus")
          .order("order_index", { ascending: true }),
        supabase
          .from("lessons")
          .select("id, module_id, title, objective")
          .order("order_index", { ascending: true }),
        supabase
          .from("content_localizations")
          .select("entity_id, content")
          .eq("entity_type", "module")
          .eq("lang", lang),
      ]);

      if (modulesRes.error) throw new Error(modulesRes.error.message);
      if (lessonsRes.error) throw new Error(lessonsRes.error.message);
      if (cachedRes.error) throw new Error(cachedRes.error.message);

      const items: Record<string, LocalizedModuleOverlay> = {};
      for (const row of cachedRes.data ?? []) {
        const valid = LocalizedModuleOverlaySchema.safeParse(row.content);
        if (valid.success) {
          items[row.entity_id] = valid.data;
        }
      }

      const lessonsByModule = new Map<
        string,
        Array<{ id: string; title: string; objective: string }>
      >();
      for (const lesson of lessonsRes.data ?? []) {
        const list = lessonsByModule.get(lesson.module_id) ?? [];
        list.push({
          id: lesson.id,
          title: lesson.title,
          objective: lesson.objective,
        });
        lessonsByModule.set(lesson.module_id, list);
      }

      const uncachedModules = (modulesRes.data ?? []).filter(
        (mod) => !items[mod.id]
      );

      if (uncachedModules.length > 0) {
        const sourcePayload = uncachedModules.map((mod) => ({
          id: mod.id,
          title: mod.title,
          grammarFocus: mod.grammar_focus,
          lexicalFocus: mod.lexical_focus,
          lessons: lessonsByModule.get(mod.id) ?? [],
        }));

        const translatedModules = await translateModulesBatch(sourcePayload, {
          targetLang: lang,
        });

        const upserts = translatedModules.map((mod) => {
          items[mod.id] = mod;
          return {
            entity_type: "module" as const,
            entity_id: mod.id,
            lang,
            content: mod as unknown as Record<string, unknown>,
          };
        });

        if (upserts.length > 0) {
          const { error: upsertError } = await supabase
            .from("content_localizations")
            .upsert(upserts, { onConflict: "entity_type,entity_id,lang" });
          if (upsertError) {
            console.error(
              "[api/localize] Failed to cache module batch:",
              upsertError.message
            );
          }
        }
      }

      return NextResponse.json({ items });
    }

    if (!entityId) {
      return NextResponse.json(
        { error: "entityId is required." },
        { status: 400 }
      );
    }

    // Check cache for single entity
    const { data: cached, error: cacheError } = await supabase
      .from("content_localizations")
      .select("content")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .eq("lang", lang)
      .maybeSingle();

    if (cacheError) {
      console.warn(
        `[api/localize] Cache lookup error for ${entityType}:${entityId}:`,
        cacheError.message
      );
    }

    if (cached?.content) {
      return NextResponse.json({ content: cached.content, cached: true });
    }

    // 2. Single module
    if (entityType === "module") {
      const [modRes, lessonsRes] = await Promise.all([
        supabase
          .from("modules")
          .select("id, title, grammar_focus, lexical_focus")
          .eq("id", entityId)
          .maybeSingle(),
        supabase
          .from("lessons")
          .select("id, title, objective")
          .eq("module_id", entityId)
          .order("order_index", { ascending: true }),
      ]);

      if (modRes.error || !modRes.data) {
        return NextResponse.json({ error: "Module not found." }, { status: 404 });
      }

      const [translated] = await translateModulesBatch(
        [
          {
            id: modRes.data.id,
            title: modRes.data.title,
            grammarFocus: modRes.data.grammar_focus,
            lexicalFocus: modRes.data.lexical_focus,
            lessons: lessonsRes.data ?? [],
          },
        ],
        { targetLang: lang }
      );

      const { error: upsertError } = await supabase
        .from("content_localizations")
        .upsert(
          {
            entity_type: "module",
            entity_id: entityId,
            lang,
            content: translated as unknown as Record<string, unknown>,
          },
          { onConflict: "entity_type,entity_id,lang" }
        );
      if (upsertError) {
        console.error(
          `[api/localize] Failed to cache module ${entityId}:`,
          upsertError.message
        );
      }

      return NextResponse.json({ content: translated, cached: false });
    }

    // 3. Single lesson
    if (entityType === "lesson") {
      const { data: lessonRow, error } = await supabase
        .from("lessons")
        .select("id, content")
        .eq("id", entityId)
        .maybeSingle();

      if (error || !lessonRow) {
        return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
      }

      const baseLesson = normalizeLessonContent(lessonRow.content);
      const merged = await translateLessonContent(baseLesson, {
        targetLang: lang,
      });

      const { error: upsertError } = await supabase
        .from("content_localizations")
        .upsert(
          {
            entity_type: "lesson",
            entity_id: entityId,
            lang,
            content: merged as unknown as Record<string, unknown>,
          },
          { onConflict: "entity_type,entity_id,lang" }
        );
      if (upsertError) {
        console.error(
          `[api/localize] Failed to cache lesson ${entityId}:`,
          upsertError.message
        );
      }

      return NextResponse.json({ content: merged, cached: false });
    }

    // 4. Single story
    const { data: storyRow, error } = await supabase
      .from("stories")
      .select("id, content")
      .eq("id", entityId)
      .maybeSingle();

    if (error || !storyRow) {
      return NextResponse.json({ error: "Story not found." }, { status: 404 });
    }

    const parsedStory = StorySchema.safeParse(storyRow.content);
    if (!parsedStory.success) {
      return NextResponse.json(
        { error: "Invalid story data." },
        { status: 500 }
      );
    }

    const merged = await translateStoryContent(parsedStory.data, {
      targetLang: lang,
    });

    const { error: upsertError } = await supabase
      .from("content_localizations")
      .upsert(
        {
          entity_type: "story",
          entity_id: entityId,
          lang,
          content: merged as unknown as Record<string, unknown>,
        },
        { onConflict: "entity_type,entity_id,lang" }
      );
    if (upsertError) {
      console.error(
        `[api/localize] Failed to cache story ${entityId}:`,
        upsertError.message
      );
    }

    return NextResponse.json({ content: merged, cached: false });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to localize content.";
    console.error("[api/localize] Localization error:", message, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
