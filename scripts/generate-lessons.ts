import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import * as z from "zod";
import {
  assertLessonQuality,
  LessonSchema,
  type Lesson,
} from "../lib/schemas/lesson";
import type { Database } from "../lib/supabase";
import type { CefrLevel } from "../lib/types";

// 1. Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

/**
 * NOTE ON MODEL SUBSTITUTION:
 * `gemini-2.5-pro` and `gemini-2.5-flash` are legacy/deprecated models.
 * We use `gemini-4-hydrogen` via the current `@google/genai` v3 Interactions API
 * (`response_format` with `mime_type: "application/json"`), which does not take
 * legacy `temperature` and instead uses `thinking_level: "medium"` for crisp,
 * low-variance structured lesson generation.
 */
const DEFAULT_MODEL = process.env.GEMINI_LESSON_MODEL?.trim() || "gemini-4-hydrogen";
const GENERATED_DIR = path.resolve(process.cwd(), "data", "generated");
const MAX_GENERATION_ATTEMPTS = 2;

type ModuleSeed = Database["public"]["Tables"]["modules"]["Insert"];

interface LessonBlueprint {
  lessonId: string;
  moduleId: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  titleHint: string;
  pedagogicalBrief: string;
}

const SEED_MODULES: readonly ModuleSeed[] = [
  {
    id: "A1.01",
    cefr_level: "A1",
    order_index: 1,
    title: "Introductions, Presence & Bar Etiquette",
    grammar_focus:
      "Present indicative of essere and avere; singular articles (il, lo, la, l’, un, una); tu vs. Lei register",
    lexical_focus:
      "Greetings, professions, nationalities, ordering espresso and pastries al banco",
  },
  {
    id: "A2.03",
    cefr_level: "A2",
    order_index: 3,
    title: "Narrating the Past: Passato Prossimo vs. Imperfetto",
    grammar_focus:
      "Contrast between ongoing/background past (imperfetto) and completed events (passato prossimo); avere vs. essere auxiliaries",
    lexical_focus:
      "Regional train travel, commuting delays, temporal connectors (mentre, quando, all’improvviso, di solito)",
  },
];

const LESSON_BLUEPRINTS: readonly LessonBlueprint[] = [
  {
    lessonId: "A1.01.L1",
    moduleId: "A1.01",
    cefrLevel: "A1",
    orderIndex: 1,
    titleHint: "First Introductions & Ordering at the Counter",
    pedagogicalBrief: `
Target learner: English-speaking adult beginner (CEFR A1).
Core grammar:
- Present indicative of 'essere' (sono, sei, è, siamo, siete, sono) for identity, origin, and location.
- Polite vs. informal address ('Lei è...' vs. 'tu sei...') and polite bar requests ('Vorrei un caffè, per favore' / 'Prendo un cornetto').
- Definite & indefinite singular articles with common bar and introduction nouns.
Setting for dialogue: Morning at a neighborhood espresso bar in Bologna where two professionals briefly introduce themselves while ordering al banco.
Ensure all Italian orthography (accents like è, caffè, perché) is accurate and natural.`,
  },
  {
    lessonId: "A2.03.L1",
    moduleId: "A2.03",
    cefrLevel: "A2",
    orderIndex: 1,
    titleHint: "A Delayed Morning Train: Background vs. Event",
    pedagogicalBrief: `
Target learner: English-speaking adult learner advancing through CEFR A2.
Core grammar:
- Choosing between 'imperfetto' (background weather, ongoing actions with 'mentre', habitual states) and 'passato prossimo' (specific completed events that interrupt or advance the story).
- Auxiliary choice in passato prossimo ('ho aspettato / ho preso' with avere vs. 'sono arrivato/a / è partito' with essere + past participle agreement).
Setting for dialogue: Two colleagues arriving at a Milan office discussing an unexpected regional train delay earlier that morning.
Ensure every cloze and verb drill highlights a clear, unambiguous distinction between background state (imperfetto) and completed action (passato prossimo).`,
  },
];

type JsonSchemaObject = Record<string, unknown>;

function sanitizeJsonSchema(schema: JsonSchemaObject): JsonSchemaObject {
  const clean: JsonSchemaObject = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "$schema") continue;
    if (Array.isArray(value)) {
      clean[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? sanitizeJsonSchema(item as JsonSchemaObject)
          : item
      );
    } else if (value && typeof value === "object") {
      clean[key] = sanitizeJsonSchema(value as JsonSchemaObject);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

const LESSON_JSON_SCHEMA = sanitizeJsonSchema(
  z.toJSONSchema(LessonSchema) as JsonSchemaObject
);

const SYSTEM_INSTRUCTION = `You are an expert Italian curriculum designer creating rigorous, minimalist, adult-oriented Italian lessons (CEFR A1–B2) with an English interface.

Strict authoring rules:
1. Return valid JSON adhering strictly to the provided JSON Schema.
2. All learner explanations, grammar notes, prompts, and instructions must be written in clear, concise English; all Italian examples, dialogues, and drill sentences must use authentic, idiomatic contemporary Italian with proper accents.
3. Every single item in clozeDrills MUST include the literal three-underscore blank "___" inside sentenceWithBlank, and replacing "___" with answer must yield a grammatically impeccable Italian sentence.
4. Every clozeDrill.distractors array MUST contain 3 plausible Italian distractors (same part of speech/domain) and MUST NEVER include clozeDrill.answer (even with different capitalization).
5. Every verbDrill.contextSentenceWithBlank MUST contain "___" where conjugatedAnswer belongs.`;

async function generateAndValidateLesson(
  ai: GoogleGenAI,
  blueprint: LessonBlueprint
): Promise<Lesson> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt++) {
    const retryNote =
      attempt > 1 && lastError instanceof Error
        ? `\n\nPREVIOUS ATTEMPT FAILED VALIDATION: ${lastError.message}\nFix this issue strictly.`
        : "";

    const prompt = `Generate a complete Italian lesson as JSON with these exact metadata identifiers:
- meta.lessonId: "${blueprint.lessonId}"
- meta.moduleId: "${blueprint.moduleId}"
- meta.cefrLevel: "${blueprint.cefrLevel}"
- meta.orderIndex: ${blueprint.orderIndex}
- Suggested title theme: "${blueprint.titleHint}"

Pedagogical specification:
${blueprint.pedagogicalBrief.trim()}

Required section counts:
- grammarNote.patternTable: 4 to 6 rows
- grammarNote.commonTraps: 2 to 3 items
- grammarNote.examples: 3 to 4 items
- vocabulary: 6 to 8 items
- dialogue.lines: 6 to 8 lines (each line with 1 to 3 keyTokens matching exact substrings in line.italian)
- clozeDrills: 4 to 5 items (each sentenceWithBlank MUST contain "___"; answer MUST NOT appear in distractors)
- verbDrills: 4 to 5 items (each contextSentenceWithBlank MUST contain "___"; conjugatedAnswer MUST NOT appear in distractors)
- activeRecallDrills: 3 to 4 items (each with englishCue and spokenPauseSeconds between 5 and 7)
- productionTask.targetStructures: 3 to 4 items${retryNote}`;

    const isGemini4 = DEFAULT_MODEL.startsWith("gemini-4-");

    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      system_instruction: SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: isGemini4
        ? { thinking_level: "medium" }
        : { temperature: 0.25 },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: LESSON_JSON_SCHEMA,
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      lastError = new Error(
        `Empty output_text returned for ${blueprint.lessonId} on attempt ${attempt}.`
      );
      continue;
    }

    try {
      const parsedJson: unknown = JSON.parse(rawText);
      const lesson = LessonSchema.parse(parsedJson);
      assertLessonQuality(lesson, {
        lessonId: blueprint.lessonId,
        moduleId: blueprint.moduleId,
        cefrLevel: blueprint.cefrLevel,
        orderIndex: blueprint.orderIndex,
      });
      return lesson;
    } catch (err) {
      lastError = err;
      console.warn(
        `[Attempt ${attempt}/${MAX_GENERATION_ATTEMPTS}] Validation failed for ${blueprint.lessonId}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Failed to generate valid lesson for ${blueprint.lessonId}.`);
}

async function loadCachedLesson(lessonId: string): Promise<Lesson | null> {
  const filePath = path.join(GENERATED_DIR, `${lessonId}.json`);
  try {
    const raw = await readFile(filePath, "utf8");
    const lesson = LessonSchema.parse(JSON.parse(raw));
    assertLessonQuality(lesson);
    return lesson;
  } catch {
    return null;
  }
}

async function main() {
  const reuseCache = process.argv.includes("--reuse-cache");
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (!geminiApiKey && !reuseCache) {
    throw new Error(
      "Missing GEMINI_API_KEY in .env.local. Please set GEMINI_API_KEY before running scripts/generate-lessons.ts."
    );
  }

  await mkdir(GENERATED_DIR, { recursive: true });

  const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;
  const generatedLessons: Lesson[] = [];

  console.log(`Using Gemini model: ${DEFAULT_MODEL}`);

  for (const blueprint of LESSON_BLUEPRINTS) {
    let lesson: Lesson | null = null;

    if (reuseCache) {
      lesson = await loadCachedLesson(blueprint.lessonId);
      if (lesson) {
        console.log(
          `✓ Loaded cached & quality-verified lesson ${blueprint.lessonId} from data/generated/${blueprint.lessonId}.json`
        );
      }
    }

    if (!lesson) {
      if (!ai) {
        throw new Error(
          `Cannot generate ${blueprint.lessonId} without GEMINI_API_KEY.`
        );
      }
      console.log(`Generating lesson ${blueprint.lessonId} (${blueprint.cefrLevel})...`);
      lesson = await generateAndValidateLesson(ai, blueprint);

      const backupPath = path.join(GENERATED_DIR, `${blueprint.lessonId}.json`);
      await writeFile(backupPath, `${JSON.stringify(lesson, null, 2)}\n`, "utf8");
      console.log(
        `✓ Passed quality checks & saved backup -> ${path.relative(process.cwd(), backupPath)}`
      );
    }

    generatedLessons.push(lesson);
  }

  // Save module seed backup for inspection alongside lessons
  const modulesBackupPath = path.join(GENERATED_DIR, "modules.json");
  await writeFile(
    modulesBackupPath,
    `${JSON.stringify(SEED_MODULES, null, 2)}\n`,
    "utf8"
  );

  // 4. Upsert modules and lessons into Supabase using SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local. Local JSON backups have been saved in data/generated/. Add SUPABASE_SERVICE_ROLE_KEY to .env.local and re-run `npx tsx scripts/generate-lessons.ts --reuse-cache` (or without --reuse-cache) to upsert directly via the service role client."
    );
  }

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  console.log("Upserting modules (A1.01, A2.03) into Supabase...");
  const { error: modulesError } = await supabase
    .from("modules")
    .upsert([...SEED_MODULES], { onConflict: "id" });

  if (modulesError) {
    throw new Error(`Failed to upsert modules: ${modulesError.message}`);
  }
  console.log("✓ Upserted 2 modules into public.modules");

  const lessonRows: Database["public"]["Tables"]["lessons"]["Insert"][] =
    generatedLessons.map((lesson) => ({
      id: lesson.meta.lessonId,
      module_id: lesson.meta.moduleId,
      cefr_level: lesson.meta.cefrLevel,
      order_index: lesson.meta.orderIndex,
      title: lesson.meta.title,
      objective: lesson.meta.objective,
      estimated_minutes: lesson.meta.estimatedMinutes,
      grammar_tags: lesson.meta.grammarTags,
      content: lesson,
    }));

  console.log("Upserting lessons (A1.01.L1, A2.03.L1) into Supabase...");
  const { error: lessonsError } = await supabase
    .from("lessons")
    .upsert(lessonRows, { onConflict: "id" });

  if (lessonsError) {
    throw new Error(`Failed to upsert lessons: ${lessonsError.message}`);
  }
  console.log("✓ Upserted 2 lessons into public.lessons");

  const { data: verifyLessons, error: verifyError } = await supabase
    .from("lessons")
    .select("id, module_id, cefr_level, title, estimated_minutes, grammar_tags")
    .in(
      "id",
      lessonRows.map((row) => row.id)
    )
    .order("id");

  if (verifyError) {
    throw new Error(`Failed to verify lessons in Supabase: ${verifyError.message}`);
  }

  console.log("\nVerified seeded lessons in Supabase:");
  console.table(verifyLessons);
}

main().catch((err) => {
  console.error("\nSeed script error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
