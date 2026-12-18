import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import {
  translateFlatStringMap,
  translateLessonContent,
  translateModulesBatch,
  translateStoryContent,
  type ModuleLocalizationInput,
} from "../lib/localization/translate-content";
import { normalizeLessonContent, type Lesson } from "../lib/schemas/lesson";
import { LocalizedModuleOverlaySchema } from "../lib/schemas/localize";
import { StorySchema, type Story } from "../lib/schemas/story";
import type { Database } from "../lib/supabase";
import { CEFR_LEVELS, type CefrLevel } from "../lib/types";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const TARGET_LANG = "hr" as const;
const DEFAULT_DELAY_MS = 3000;

interface CliOptions {
  modules: boolean;
  lessons: boolean;
  stories: boolean;
  cards: boolean;
  level: CefrLevel | null;
  moduleId: string | null;
  force: boolean;
  repair: boolean;
  delayMs: number;
}

function getArgValue(prefix: string): string | null {
  const arg = process.argv.find((a) => a.startsWith(`${prefix}=`));
  return arg ? arg.slice(prefix.length + 1).trim() : null;
}

function printUsage(): void {
  console.log(`
Usage:
  npx tsx scripts/localize-content.ts --modules
  npx tsx scripts/localize-content.ts --lessons [--level=A1] [--module=A1.01]
  npx tsx scripts/localize-content.ts --stories
  npx tsx scripts/localize-content.ts --cards
  npx tsx scripts/localize-content.ts --all

Options:
  --modules         Batch-translate all modules into content_localizations
  --lessons         Translate lessons in public.lessons
  --level=A1|A2|B1|B2  Filter --lessons by CEFR level
  --module=A1.01    Filter --lessons by module ID
  --stories         Translate shared classic stories (user_id IS NULL)
  --cards           Batch-translate srs_cards missing back_translations.hr
  --all             Run --modules, --lessons, --stories, and --cards in sequence
  --force           Overwrite existing 'hr' entries (default: skip cached)
  --repair          Overwrite broken or untranslated 'hr' entries
  --delay=3000      Delay in ms between Gemini calls (default: ${DEFAULT_DELAY_MS})
`);
}

function parseCliOptions(): CliOptions {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  const runAll = process.argv.includes("--all");
  const modules = runAll || process.argv.includes("--modules");
  const lessons = runAll || process.argv.includes("--lessons");
  const stories = runAll || process.argv.includes("--stories");
  const cards = runAll || process.argv.includes("--cards");
  const force = process.argv.includes("--force");
  const repair = process.argv.includes("--repair");

  const rawLevel = getArgValue("--level");
  let level: CefrLevel | null = null;
  if (rawLevel) {
    const upper = rawLevel.toUpperCase();
    if ((CEFR_LEVELS as readonly string[]).includes(upper)) {
      level = upper as CefrLevel;
    } else {
      throw new Error(
        `Invalid --level="${rawLevel}". Expected A1, A2, B1, or B2.`
      );
    }
  }

  const rawModule = getArgValue("--module");
  const moduleId = rawModule ? rawModule.toUpperCase() : null;

  const rawDelay = getArgValue("--delay");
  let delayMs = DEFAULT_DELAY_MS;
  if (rawDelay !== null) {
    const parsed = Number.parseInt(rawDelay, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new Error(`Invalid --delay="${rawDelay}". Expected >= 0.`);
    }
    delayMs = parsed;
  }

  if (!modules && !lessons && !stories && !cards) {
    printUsage();
    throw new Error(
      "Specify at least one target flag: --modules, --lessons, --stories, --cards, or --all."
    );
  }

  return {
    modules,
    lessons,
    stories,
    cards,
    level,
    moduleId,
    force,
    repair,
    delayMs,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function isModuleBrokenOrUntranslated(
  cached: unknown,
  base: ModuleLocalizationInput
): boolean {
  const parsed = LocalizedModuleOverlaySchema.safeParse(cached);
  if (!parsed.success) return true;
  if (
    base.grammarFocus.length >= 18 &&
    parsed.data.grammarFocus.trim().toLowerCase() ===
      base.grammarFocus.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function isLessonBrokenOrUntranslated(
  cached: unknown,
  base: Lesson
): boolean {
  if (!cached || typeof cached !== "object") return true;
  try {
    const norm = normalizeLessonContent(cached);
    if (
      base.grammarNote.conciseRule.length >= 18 &&
      norm.grammarNote.conciseRule.trim().toLowerCase() ===
        base.grammarNote.conciseRule.trim().toLowerCase()
    ) {
      return true;
    }
    const baseLine = base.dialogue.lines[0]?.english ?? "";
    const normLine = norm.dialogue.lines[0]?.english ?? "";
    if (
      baseLine.length >= 18 &&
      normLine.trim().toLowerCase() === baseLine.trim().toLowerCase()
    ) {
      return true;
    }

    const baseVocab = base.vocabulary.filter((v) => v.english.trim().length >= 4);
    if (baseVocab.length >= 3) {
      const identicalVocab = baseVocab.filter((v, idx) => {
        const tr = norm.vocabulary[idx]?.english ?? "";
        return tr.trim().toLowerCase() === v.english.trim().toLowerCase();
      }).length;
      if (identicalVocab / baseVocab.length > 0.6) {
        return true;
      }
    }

    const baseTokens = base.dialogue.lines.flatMap((l) =>
      l.keyTokens.map((t) => t.contextualMeaning)
    );
    const normTokens = norm.dialogue.lines.flatMap((l) =>
      l.keyTokens.map((t) => t.contextualMeaning)
    );
    const longToks = baseTokens
      .map((m, idx) => ({ base: m.trim(), tr: (normTokens[idx] ?? "").trim() }))
      .filter((pair) => pair.base.length >= 4);
    if (longToks.length >= 4) {
      const identicalToks = longToks.filter(
        (p) => p.base.toLowerCase() === p.tr.toLowerCase()
      ).length;
      if (identicalToks / longToks.length > 0.6) {
        return true;
      }
    }

    return false;
  } catch {
    return true;
  }
}

function isStoryBrokenOrUntranslated(cached: unknown, base: Story): boolean {
  const parsed = StorySchema.safeParse(cached);
  if (!parsed.success) return true;
  const baseSent = base.sentences[0]?.english ?? "";
  const trSent = parsed.data.sentences[0]?.english ?? "";
  if (
    baseSent.length >= 18 &&
    trSent.trim().toLowerCase() === baseSent.trim().toLowerCase()
  ) {
    return true;
  }

  const baseTokens = base.sentences.flatMap((s) =>
    s.tokens.map((t) => t.contextualMeaning)
  );
  const trTokens = parsed.data.sentences.flatMap((s) =>
    s.tokens.map((t) => t.contextualMeaning)
  );
  const longToks = baseTokens
    .map((m, idx) => ({ base: m.trim(), tr: (trTokens[idx] ?? "").trim() }))
    .filter((pair) => pair.base.length >= 4);
  if (longToks.length >= 5) {
    const identicalToks = longToks.filter(
      (p) => p.base.toLowerCase() === p.tr.toLowerCase()
    ).length;
    if (identicalToks / longToks.length > 0.6) {
      return true;
    }
  }

  return false;
}

async function localizeModules(
  supabase: ReturnType<typeof createClient<Database>>,
  options: CliOptions
): Promise<void> {
  console.log("\n=== Localizing Modules (hr) ===");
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
      .eq("lang", TARGET_LANG),
  ]);

  if (modulesRes.error) throw new Error(modulesRes.error.message);
  if (lessonsRes.error) throw new Error(lessonsRes.error.message);
  if (cachedRes.error) throw new Error(cachedRes.error.message);

  const lessonsByModule = new Map<
    string,
    Array<{ id: string; title: string; objective: string }>
  >();
  for (const l of lessonsRes.data ?? []) {
    const list = lessonsByModule.get(l.module_id) ?? [];
    list.push({ id: l.id, title: l.title, objective: l.objective });
    lessonsByModule.set(l.module_id, list);
  }

  const cachedMap = new Map<string, unknown>();
  for (const row of cachedRes.data ?? []) {
    cachedMap.set(row.entity_id, row.content);
  }

  const allModules: ModuleLocalizationInput[] = (modulesRes.data ?? []).map(
    (m) => ({
      id: m.id,
      title: m.title,
      grammarFocus: m.grammar_focus,
      lexicalFocus: m.lexical_focus,
      lessons: lessonsByModule.get(m.id) ?? [],
    })
  );

  const toTranslate = allModules.filter((mod) => {
    if (options.force) return true;
    const cached = cachedMap.get(mod.id);
    if (!cached) return true;
    if (options.repair && isModuleBrokenOrUntranslated(cached, mod)) {
      return true;
    }
    return false;
  });

  if (toTranslate.length === 0) {
    console.log(
      `All ${allModules.length} modules are already cached in content_localizations. Skipping.`
    );
    return;
  }

  console.log(
    `Translating ${toTranslate.length}/${allModules.length} modules in chunked batch...`
  );
  const startedAt = Date.now();
  const translated = await translateModulesBatch(toTranslate, {
    targetLang: TARGET_LANG,
    chunkSize: 60,
    delayMs: options.delayMs,
  });

  const upserts = translated.map((mod) => ({
    entity_type: "module" as const,
    entity_id: mod.id,
    lang: TARGET_LANG,
    content: mod as unknown as Record<string, unknown>,
  }));

  const { error: upsertError } = await supabase
    .from("content_localizations")
    .upsert(upserts, { onConflict: "entity_type,entity_id,lang" });

  if (upsertError) {
    throw new Error(`Failed to upsert modules: ${upsertError.message}`);
  }

  console.log(
    `[modules] Localized ${translated.length} modules -> hr... OK (${formatDuration(Date.now() - startedAt)})`
  );
}

async function localizeLessons(
  supabase: ReturnType<typeof createClient<Database>>,
  options: CliOptions
): Promise<void> {
  console.log("\n=== Localizing Lessons (hr) ===");
  let query = supabase
    .from("lessons")
    .select("id, cefr_level, module_id, content")
    .order("id", { ascending: true });

  if (options.level) {
    query = query.eq("cefr_level", options.level);
  }
  if (options.moduleId) {
    query = query.eq("module_id", options.moduleId);
  }

  const [lessonsRes, cachedRes] = await Promise.all([
    query,
    supabase
      .from("content_localizations")
      .select("entity_id, content")
      .eq("entity_type", "lesson")
      .eq("lang", TARGET_LANG),
  ]);

  if (lessonsRes.error) throw new Error(lessonsRes.error.message);
  if (cachedRes.error) throw new Error(cachedRes.error.message);

  const cachedMap = new Map<string, unknown>();
  for (const row of cachedRes.data ?? []) {
    cachedMap.set(row.entity_id, row.content);
  }

  const rows = lessonsRes.data ?? [];
  const total = rows.length;
  let translatedCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const baseLesson = normalizeLessonContent(row.content);
    const cached = cachedMap.get(row.id);

    const shouldTranslate =
      options.force ||
      !cached ||
      (options.repair && isLessonBrokenOrUntranslated(cached, baseLesson));

    if (!shouldTranslate) {
      console.log(
        `[${i + 1}/${total}] Lesson ${row.id} -> hr... SKIP (cached)`
      );
      continue;
    }

    if (translatedCount > 0 && options.delayMs > 0) {
      await sleep(options.delayMs);
    }

    const startedAt = Date.now();
    process.stdout.write(
      `[${i + 1}/${total}] Localizing lesson ${row.id} -> hr... `
    );

    try {
      const translated = await translateLessonContent(baseLesson, {
        targetLang: TARGET_LANG,
        chunkSize: 50,
        delayMs: Math.min(options.delayMs, 1500),
      });

      const { error: upsertError } = await supabase
        .from("content_localizations")
        .upsert(
          {
            entity_type: "lesson",
            entity_id: row.id,
            lang: TARGET_LANG,
            content: translated as unknown as Record<string, unknown>,
          },
          { onConflict: "entity_type,entity_id,lang" }
        );

      if (upsertError) {
        throw new Error(upsertError.message);
      }

      translatedCount += 1;
      console.log(`OK (${formatDuration(Date.now() - startedAt)})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`FAIL (${msg})`);
    }
  }
}

async function localizeStories(
  supabase: ReturnType<typeof createClient<Database>>,
  options: CliOptions
): Promise<void> {
  console.log("\n=== Localizing Classic Stories (hr) ===");
  const [storiesRes, cachedRes] = await Promise.all([
    supabase
      .from("stories")
      .select("id, content")
      .is("user_id", null)
      .order("id", { ascending: true }),
    supabase
      .from("content_localizations")
      .select("entity_id, content")
      .eq("entity_type", "story")
      .eq("lang", TARGET_LANG),
  ]);

  if (storiesRes.error) throw new Error(storiesRes.error.message);
  if (cachedRes.error) throw new Error(cachedRes.error.message);

  const cachedMap = new Map<string, unknown>();
  for (const row of cachedRes.data ?? []) {
    cachedMap.set(row.entity_id, row.content);
  }

  const rows = storiesRes.data ?? [];
  const total = rows.length;
  let translatedCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const parsedStory = StorySchema.safeParse(row.content);
    if (!parsedStory.success) {
      console.log(
        `[${i + 1}/${total}] Story ${row.id} -> hr... SKIP (invalid story schema)`
      );
      continue;
    }

    const baseStory = parsedStory.data;
    const cached = cachedMap.get(row.id);

    const shouldTranslate =
      options.force ||
      !cached ||
      (options.repair && isStoryBrokenOrUntranslated(cached, baseStory));

    if (!shouldTranslate) {
      console.log(
        `[${i + 1}/${total}] Story ${row.id} -> hr... SKIP (cached)`
      );
      continue;
    }

    if (translatedCount > 0 && options.delayMs > 0) {
      await sleep(options.delayMs);
    }

    const startedAt = Date.now();
    process.stdout.write(
      `[${i + 1}/${total}] Localizing story ${row.id} -> hr... `
    );

    try {
      const translated = await translateStoryContent(baseStory, {
        targetLang: TARGET_LANG,
        chunkSize: 50,
        delayMs: Math.min(options.delayMs, 1500),
      });

      const { error: upsertError } = await supabase
        .from("content_localizations")
        .upsert(
          {
            entity_type: "story",
            entity_id: row.id,
            lang: TARGET_LANG,
            content: translated as unknown as Record<string, unknown>,
          },
          { onConflict: "entity_type,entity_id,lang" }
        );

      if (upsertError) {
        throw new Error(upsertError.message);
      }

      translatedCount += 1;
      console.log(`OK (${formatDuration(Date.now() - startedAt)})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`FAIL (${msg})`);
    }
  }
}

async function localizeCards(
  supabase: ReturnType<typeof createClient<Database>>,
  options: CliOptions
): Promise<void> {
  console.log("\n=== Localizing SRS Cards (hr) ===");
  const { data: rows, error } = await supabase
    .from("srs_cards")
    .select("id, back_english, back_translations")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const candidates = (rows ?? []).filter((row) => {
    const backEn = row.back_english?.trim() ?? "";
    if (!backEn) return false;
    if (options.force) return true;
    const existing = row.back_translations as Record<string, string> | null;
    const hrVal = existing?.[TARGET_LANG]?.trim() ?? "";
    if (!hrVal) return true;
    if (
      options.repair &&
      backEn.length >= 4 &&
      hrVal.toLowerCase() === backEn.toLowerCase()
    ) {
      return true;
    }
    return false;
  });

  if (candidates.length === 0) {
    console.log(
      `All ${rows?.length ?? 0} SRS cards already have back_translations.hr. Skipping.`
    );
    return;
  }

  console.log(
    `Translating ${candidates.length}/${rows?.length ?? 0} SRS cards -> hr...`
  );

  const startedAt = Date.now();
  const sourceMap: Record<string, string> = {};
  candidates.forEach((row, idx) => {
    const existing =
      (row.back_translations as Record<string, string> | null) ?? {};
    sourceMap[String(idx)] = existing.en?.trim() || row.back_english;
  });

  const translatedMap = await translateFlatStringMap(sourceMap, {
    targetLang: TARGET_LANG,
    chunkSize: 50,
    delayMs: Math.min(options.delayMs, 1500),
    extraInstruction:
      "These are Italian flashcard back-side explanations. Keep any target Italian answer prefix before an em dash ('—') 100% untouched (e.g., 'sono arrivato — ...'). Translate ONLY the meaning/grammar gloss.",
  });

  let updatedCount = 0;
  for (let idx = 0; idx < candidates.length; idx += 1) {
    const row = candidates[idx];
    const cleanText = translatedMap[String(idx)]?.trim();
    if (!cleanText) continue;

    const existing =
      (row.back_translations as Record<string, string> | null) ?? {};
    const merged = {
      ...existing,
      [TARGET_LANG]: cleanText,
    };

    // Strictly update ONLY back_translations — never modify FSRS scheduling fields.
    const { error: updateError } = await supabase
      .from("srs_cards")
      .update({ back_translations: merged })
      .eq("id", row.id);

    if (updateError) {
      console.error(
        `[cards] Failed to update card ${row.id}:`,
        updateError.message
      );
    } else {
      updatedCount += 1;
    }
  }

  console.log(
    `[cards] Localized ${updatedCount}/${candidates.length} SRS cards -> hr... OK (${formatDuration(Date.now() - startedAt)})`
  );
}

async function main(): Promise<void> {
  const options = parseCliOptions();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }
  if (!geminiKey) {
    throw new Error("Missing GEMINI_API_KEY in .env.local.");
  }

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  if (options.modules) {
    await localizeModules(supabase, options);
  }
  if (options.lessons) {
    await localizeLessons(supabase, options);
  }
  if (options.stories) {
    await localizeStories(supabase, options);
  }
  if (options.cards) {
    await localizeCards(supabase, options);
  }

  console.log("\n✓ Localization batch finished.");
}

main().catch((err) => {
  console.error(
    "\nLocalization CLI error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
