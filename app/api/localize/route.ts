import { NextResponse } from "next/server";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import {
  LocalizeRequestSchema,
  LocalizedLessonOverlaySchema,
  LocalizedModuleOverlaySchema,
  LocalizedModulesBatchOutputSchema,
  LocalizedStoryOverlaySchema,
  mergeLessonLocalization,
  mergeStoryLocalization,
  type LocalizedModuleOverlay,
} from "@/lib/schemas/localize";
import { normalizeLessonContent } from "@/lib/schemas/lesson";
import { StorySchema } from "@/lib/schemas/story";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const LOCALIZE_SYSTEM_INSTRUCTION = `You are a precise, native Croatian translator and Italian pedagogy editor.
Translate ONLY the requested English instructional text, grammar explanations, cues, quiz questions/options, and English translations into natural, concise adult Croatian.
CRITICAL RULES:
- Use idiomatic adult Croatian (no literal/robotic phrasing).
- Keep ALL Italian words, phrases, verb forms, grammar terms where standard, blanks ('___'), IDs, and array order/lengths 100% preserved.
- Preserve every array's exact length and item order.`;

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

    // 1. Batch modules localization (1 fast call for /path and /today)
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

        const { data: translated } = await generateStructured({
          model: GEMINI_MODELS.DEFAULT,
          thinkingLevel: "low",
          store: false,
          systemInstruction: LOCALIZE_SYSTEM_INSTRUCTION,
          prompt: `Translate these Italian curriculum modules and their lesson titles/objectives from English into natural adult Croatian. Keep every id unchanged.\n\n${JSON.stringify(sourcePayload)}`,
          schema: LocalizedModulesBatchOutputSchema,
        });

        const upserts = translated.modules.map((mod) => {
          items[mod.id] = mod;
          return {
            entity_type: "module" as const,
            entity_id: mod.id,
            lang,
            content: mod as unknown as Record<string, unknown>,
          };
        });

        if (upserts.length > 0) {
          await supabase
            .from("content_localizations")
            .upsert(upserts, { onConflict: "entity_type,entity_id,lang" });
        }
      }

      return NextResponse.json({ items });
    }

    if (!entityId) {
      return NextResponse.json({ error: "entityId is required." }, { status: 400 });
    }

    // Check cache for single entity
    const { data: cached } = await supabase
      .from("content_localizations")
      .select("content")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .eq("lang", lang)
      .maybeSingle();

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

      const sourcePayload = {
        id: modRes.data.id,
        title: modRes.data.title,
        grammarFocus: modRes.data.grammar_focus,
        lexicalFocus: modRes.data.lexical_focus,
        lessons: lessonsRes.data ?? [],
      };

      const { data: translated } = await generateStructured({
        model: GEMINI_MODELS.DEFAULT,
        thinkingLevel: "low",
        store: false,
        systemInstruction: LOCALIZE_SYSTEM_INSTRUCTION,
        prompt: `Translate this Italian curriculum module and its lesson titles/objectives from English into natural adult Croatian. Keep every id unchanged.\n\n${JSON.stringify(sourcePayload)}`,
        schema: LocalizedModuleOverlaySchema,
      });

      await supabase.from("content_localizations").upsert(
        {
          entity_type: "module",
          entity_id: entityId,
          lang,
          content: translated as unknown as Record<string, unknown>,
        },
        { onConflict: "entity_type,entity_id,lang" }
      );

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
      const sourceFields = {
        meta: {
          title: baseLesson.meta.title,
          objective: baseLesson.meta.objective,
        },
        grammarNote: {
          headline: baseLesson.grammarNote.headline,
          conciseRule: baseLesson.grammarNote.conciseRule,
          patternFormula: baseLesson.grammarNote.patternFormula,
          patternTableCues: baseLesson.grammarNote.patternTable.map((r) => r.cue),
          commonTraps: baseLesson.grammarNote.commonTraps,
          exampleTranslations: baseLesson.grammarNote.examples.map((e) => e.english),
        },
        vocabulary: baseLesson.vocabulary.map((v) => ({
          english: v.english,
          partOfSpeech: v.partOfSpeech,
          usageNote: v.usageNote,
          exampleEnglish: v.exampleEnglish,
        })),
        dialogue: {
          setting: baseLesson.dialogue.setting,
          lines: baseLesson.dialogue.lines.map((l) => ({
            english: l.english,
            note: l.note,
            keyTokens: l.keyTokens.map((t) => ({
              partOfSpeech: t.partOfSpeech,
              contextualMeaning: t.contextualMeaning,
              grammarNote: t.grammarNote,
            })),
          })),
        },
        clozeDrills: baseLesson.clozeDrills.map((d) => ({
          id: d.id,
          englishTranslation: d.englishTranslation,
          explanationEnglish: d.explanationEnglish,
        })),
        verbDrills: baseLesson.verbDrills.map((d) => ({
          id: d.id,
          englishTranslation: d.englishTranslation,
          explanationEnglish: d.explanationEnglish,
        })),
        activeRecallDrills: baseLesson.activeRecallDrills.map((d) => ({
          id: d.id,
          englishCue: d.englishCue,
          keyGrammarPoint: d.keyGrammarPoint,
        })),
        productionTask: {
          prompt: baseLesson.productionTask.prompt,
          targetStructures: baseLesson.productionTask.targetStructures,
          modelResponseEnglish: baseLesson.productionTask.modelResponseEnglish,
        },
      };

      const { data: overlay } = await generateStructured({
        model: GEMINI_MODELS.DEFAULT,
        thinkingLevel: "low",
        store: false,
        systemInstruction: LOCALIZE_SYSTEM_INSTRUCTION,
        prompt: `Translate all English fields in this Italian lesson overlay into natural, accurate adult Croatian. Keep every id, array order, array length, and any quoted Italian words unchanged.\n\n${JSON.stringify(sourceFields)}`,
        schema: LocalizedLessonOverlaySchema,
      });

      const merged = mergeLessonLocalization(baseLesson, overlay);

      await supabase.from("content_localizations").upsert(
        {
          entity_type: "lesson",
          entity_id: entityId,
          lang,
          content: merged as unknown as Record<string, unknown>,
        },
        { onConflict: "entity_type,entity_id,lang" }
      );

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
      return NextResponse.json({ error: "Invalid story data." }, { status: 500 });
    }

    const baseStory = parsedStory.data;
    const sourceFields = {
      topicTag: baseStory.topicTag,
      sentences: baseStory.sentences.map((s) => ({
        index: s.index,
        english: s.english,
        tokens: s.tokens.map((t) => ({
          contextualMeaning: t.contextualMeaning,
          grammarNote: t.grammarNote,
        })),
      })),
      comprehensionQuestions: baseStory.comprehensionQuestions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        explanationEnglish: q.explanationEnglish,
      })),
    };

    const { data: overlay } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: LOCALIZE_SYSTEM_INSTRUCTION,
      prompt: `Translate all English fields in this Italian graded-reader story overlay into natural, accurate adult Croatian. Keep every index, id, array length, and array order identical.\n\n${JSON.stringify(sourceFields)}`,
      schema: LocalizedStoryOverlaySchema,
    });

    const merged = mergeStoryLocalization(baseStory, overlay);

    await supabase.from("content_localizations").upsert(
      {
        entity_type: "story",
        entity_id: entityId,
        lang,
        content: merged as unknown as Record<string, unknown>,
      },
      { onConflict: "entity_type,entity_id,lang" }
    );

    return NextResponse.json({ content: merged, cached: false });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to localize content.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
