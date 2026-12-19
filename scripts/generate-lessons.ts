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
import { CEFR_LEVELS, type CefrLevel } from "../lib/types";
import {
  CURRICULUM_MODULES,
  toModuleInsertRow,
  type CurriculumModule,
} from "./curriculum-catalog";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const DEFAULT_MODEL =
  process.env.GEMINI_LESSON_MODEL?.trim() || "gemini-3.5-flash-lite";
const LESSONS_DIR = path.resolve(process.cwd(), "data", "generated", "lessons");
const DEFAULT_DELAY_MS = 4500;
const MAX_RETRIES = 3; // Up to 3 retries (4 total attempts)
const BASE_BACKOFF_MS = 4000;
const REQUEST_TIMEOUT_MS = 90_000;

function formatApiError(err: unknown): string {
  if (!err || typeof err !== "object") return String(err);
  const rec = err as Record<string, unknown>;
  const status = rec.status ?? rec.code ?? rec.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  return status !== undefined ? `[status ${String(status)}] ${msg}` : msg;
}

type LessonTypeKey = "Gramatika" | "Rječnik" | "Vježba" | "Razgovor";

interface LessonSpec {
  lessonId: string;
  module: CurriculumModule;
  orderIndex: number;
  type: LessonTypeKey;
  titlePrefix: `${LessonTypeKey}: `;
  estimatedMinutes: number;
  pedagogicalBrief: string;
}

interface CliOptions {
  level: CefrLevel | "ALL" | null;
  moduleId: string | null;
  lessonsPerModule: number;
  force: boolean;
  delayMs: number;
  reuseCache: boolean;
  model: string;
}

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

const SYSTEM_INSTRUCTION = `You are an expert Italian curriculum designer creating rigorous, minimalist, adult-oriented Italian lessons (CEFR A1–B2) natively for adult Croatian speakers.

Strict authoring rules:
1. Return valid JSON adhering strictly to the provided JSON Schema.
2. ALL learner-facing explanations, meta.objective, grammarNote (headline, conciseRule, quickHook, patternFormula explanations, patternTable notes, croatianComparison, commonTraps, commonTrapCards, example translations), vocabulary definitions/usageNotes/translations, dialogue line translations, EVERY keyToken's contextualMeaning and grammarNote, drill explanations/whyExplanation/hints, matchingPairs, speakingPrompts, and activeRecallDrills prompts (Croatian cue -> Italian answer) MUST be written in natural, energetic, idiomatic adult Croatian.
3. Leverage helpful Croatian–Italian comparisons naturally in grammarNote.croatianComparison (e.g., grammatical gender, reflexive verbs with si/se, verb aspect such as svršeni vs. nesvršeni glagoli for passato prossimo vs. imperfetto, pro-drop subject pronouns) and include quickHook ("U čemu je fora?") + commonTrapCards (wrong vs. right + Croatian explanation).
4. ALL target Italian text—dialogue italian lines, keyTokens[].surface, keyTokens[].lemma, clozeDrills[].sentenceWithBlank, answer, distractors, verbDrills[].contextSentenceWithBlank, conjugatedAnswer, distractors, and activeRecallDrills[].targetItalian—MUST be authentic, CEFR-graded contemporary Italian with proper accents.
5. Every single item in clozeDrills MUST include the literal three-underscore blank "___" inside sentenceWithBlank, and replacing "___" with answer must yield a grammatically impeccable Italian sentence.
6. Every clozeDrill.distractors array MUST contain exactly 3 plausible Italian distractors (same part of speech/domain) and MUST NEVER include clozeDrill.answer (even with different capitalization).
7. Every verbDrill.contextSentenceWithBlank MUST contain "___" where conjugatedAnswer belongs, and verbDrill.distractors MUST contain exactly 3 plausible wrong conjugations and NEVER include conjugatedAnswer.
8. Every dialogue line's keyTokens[].surface MUST be an exact substring appearing verbatim in that line's italian text.
9. meta.title MUST begin with the exact requested Croatian prefix ("Gramatika: ", "Rječnik: ", "Vježba: ", or "Razgovor: ") followed by a concise, specific Croatian topic.`;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getArgValue(flag: string): string | null {
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length).trim() : null;
}

function printUsage(): void {
  console.log(`
Usage:
  npx tsx scripts/generate-lessons.ts --level=A1
  npx tsx scripts/generate-lessons.ts --level=ALL
  npx tsx scripts/generate-lessons.ts --module=A1.01

Options:
  --level=A1|A2|B1|B2|ALL   Generate lessons for all 10 modules in a level (or all 40 for ALL)
  --module=A1.01            Generate lessons for one specific module
  --lessons=4               Lessons per module (1..4, default: 4)
  --force                   Overwrite existing lessons in Supabase (default: skip existing)
  --delay=4500              Delay in ms between Gemini API calls (default: 4500)
  --reuse-cache             Upload valid local JSONs from data/generated/lessons/ if present
  --model=gemini-3.5-flash-lite  Override Gemini model (default: ${DEFAULT_MODEL})
`);
}

function parseCliOptions(): CliOptions {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  const rawLevel = getArgValue("--level");
  const rawModule = getArgValue("--module");
  const rawLessons = getArgValue("--lessons");
  const rawDelay = getArgValue("--delay");
  const rawModel = getArgValue("--model");

  let level: CefrLevel | "ALL" | null = null;
  if (rawLevel) {
    const upper = rawLevel.toUpperCase();
    if (upper === "ALL" || (CEFR_LEVELS as readonly string[]).includes(upper)) {
      level = upper as CefrLevel | "ALL";
    } else {
      throw new Error(
        `Invalid --level="${rawLevel}". Expected A1, A2, B1, B2, or ALL.`
      );
    }
  }

  const moduleId = rawModule ? rawModule.toUpperCase() : null;

  if (!level && !moduleId) {
    printUsage();
    throw new Error("Please specify either --level=... or --module=...");
  }

  let lessonsPerModule = 4;
  if (rawLessons !== null) {
    const parsed = Number.parseInt(rawLessons, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4) {
      throw new Error(
        `Invalid --lessons="${rawLessons}". Expected an integer between 1 and 4.`
      );
    }
    lessonsPerModule = parsed;
  }

  let delayMs = DEFAULT_DELAY_MS;
  if (rawDelay !== null) {
    const parsed = Number.parseInt(rawDelay, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new Error(
        `Invalid --delay="${rawDelay}". Expected a non-negative integer in milliseconds.`
      );
    }
    delayMs = parsed;
  }

  return {
    level,
    moduleId,
    lessonsPerModule,
    force: process.argv.includes("--force"),
    delayMs,
    reuseCache: process.argv.includes("--reuse-cache"),
    model: rawModel || DEFAULT_MODEL,
  };
}

function selectTargetModules(options: CliOptions): CurriculumModule[] {
  if (options.moduleId) {
    const found = CURRICULUM_MODULES.find((m) => m.id === options.moduleId);
    if (!found) {
      throw new Error(
        `Unknown module "${options.moduleId}". Valid IDs range from A1.01 to B2.10.`
      );
    }
    return [found];
  }

  if (options.level === "ALL") {
    return [...CURRICULUM_MODULES];
  }

  return CURRICULUM_MODULES.filter((m) => m.cefr_level === options.level);
}

function buildLessonSpecs(
  modules: CurriculumModule[],
  lessonsPerModule: number
): LessonSpec[] {
  const specs: LessonSpec[] = [];

  for (const mod of modules) {
    const allFour: LessonSpec[] = [
      {
        lessonId: `${mod.id}.L1`,
        module: mod,
        orderIndex: 1,
        type: "Gramatika",
        titlePrefix: "Gramatika: ",
        estimatedMinutes: 15,
        pedagogicalBrief: `Lesson Role: L1 — TEMELJNA GRAMATIKA
- meta.title MUST start with "Gramatika: " followed by the specific grammatical focus in Croatian (e.g. "Gramatika: Glagoli essere, avere i osobne zamjenice").
- grammarNote: Provide a thorough, crystal-clear Croatian explanation in conciseRule (using natural Croatian–Italian comparisons where helpful), a compact patternFormula, 4 to 6 structured conjugation/pattern rows in patternTable, 2 to 3 common learner traps in commonTraps (in Croatian), and 3 to 4 illustrative examples with Croatian translations.
- vocabulary: 6 to 8 core lexical items needed to practice the grammar cleanly (with Croatian translations & usageNotes).
- dialogue: Concise illustrative dialogue (6 to 8 Italian lines with Croatian translations) highlighting the target grammatical structure naturally, with 1 to 3 clickable keyTokens per line (contextualMeaning and grammarNote in Croatian).
- clozeDrills: 4 to 5 structural cloze drills targeting the module's grammar rules (explanations & whyExplanation in Croatian, Italian sentences/answers/distractors).
- verbDrills: 4 to 5 contextual verb conjugation drills targeting the module's core forms (with concrete Croatian whyExplanation on each).
- activeRecallDrills: 3 to 4 grammar-focused Croatian-to-Italian spoken recall drills (prompt in Croatian -> targetItalian in Italian, spokenPauseSeconds: 5 to 7).
- matchingPairs: 5 to 6 crisp Italian-Croatian pairs for fast tactile matching.
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cues, acceptableVariants, and Croatian whyExplanation. Do NOT generate essay productionTask rubrics.`,
      },
      {
        lessonId: `${mod.id}.L2`,
        module: mod,
        orderIndex: 2,
        type: "Rječnik",
        titlePrefix: "Rječnik: ",
        estimatedMinutes: 14,
        pedagogicalBrief: `Lesson Role: L2 — LEKSIK I KOLOKACIJE
- meta.title MUST start with "Rječnik: " followed by the specific lexical theme in Croatian (e.g. "Rječnik: Naručivanje u kafiću i restoranu").
- grammarNote: Focus on lexical usage notes in Croatian, high-frequency collocations, register tips (tu vs. Lei / formalno vs. neformalno), and false friends (lažni prijatelji) in commonTraps; use patternTable (4 to 6 rows) for collocation patterns, word families, or register contrasts.
- vocabulary: 7 to 8 high-value, adult-relevant Italian words/phrases with clear Croatian usageNotes and authentic examples.
- dialogue: Vocabulary-rich Italian dialogue (6 to 8 lines with Croatian translations) packed with 2 to 3 high-value clickable keyTokens per line (surface & lemma in Italian; contextualMeaning & grammarNote in Croatian) worth saving to SRS.
- clozeDrills: 4 to 5 contextual word-choice and collocation cloze drills (explanations & whyExplanation in Croatian).
- verbDrills: 4 contextual verb drills pairing the module's core verbs with the new vocabulary (with Croatian whyExplanation).
- activeRecallDrills: 3 to 4 lexical active recall prompts in Croatian testing high-frequency Italian phrases (spokenPauseSeconds: 5 to 7).
- matchingPairs: 6 high-frequency Italian-Croatian pairs from the lesson's lexical focus.
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cues. Omit productionTask.`,
      },
      {
        lessonId: `${mod.id}.L3`,
        module: mod,
        orderIndex: 3,
        type: "Vježba",
        titlePrefix: "Vježba: ",
        estimatedMinutes: 16,
        pedagogicalBrief: `Lesson Role: L3 — INTEGRIRANA VJEŽBA I KONTRASTIVNA PRAKSA
- meta.title MUST start with "Vježba: " followed by the integrated skill focus in Croatian.
- grammarNote: Concise Croatian cheat-sheet recap combining the module's grammar (L1) and key lexical rules (L2), highlighting contrastive edge cases (Croatian vs. Italian) and common mistakes in commonTraps.
- vocabulary: 6 reinforcement/nuance items (including connectors, particles, or contrastive pairs) with Croatian explanations.
- dialogue: Short, focused contextual warmup dialogue (6 Italian lines with Croatian translations) weaving together L1 grammar and L2 vocabulary.
- clozeDrills: 5 intensive mixed cloze drills testing grammar + vocabulary together with tricky Italian distractors and Croatian whyExplanation.
- verbDrills: 5 intensive verb drills covering irregulars, agreement, or tense/mood contrasts with Croatian whyExplanation.
- activeRecallDrills: 4 mixed Croatian-to-Italian recall drills requiring simultaneous grammar and vocabulary accuracy (spokenPauseSeconds: 5 to 7).
- matchingPairs: 5 to 6 contrastive Italian-Croatian pairs.
- speakingPrompts: 2 to 3 short spoken Italian phrases with Croatian cues. Omit productionTask.`,
      },
      {
        lessonId: `${mod.id}.L4`,
        module: mod,
        orderIndex: 4,
        type: "Razgovor",
        titlePrefix: "Razgovor: ",
        estimatedMinutes: 18,
        pedagogicalBrief: `Lesson Role: L4 — STVARNI RAZGOVOR I PRAGMATIKA
- meta.title MUST start with "Razgovor: " followed by the real-world communicative scenario in Croatian.
- grammarNote: Focus in Croatian on pragmatics, conversational fillers, turn-taking, and natural spoken-Italian phrasing (patternTable: 4 to 6 spoken discourse patterns; commonTraps: literal-translation traps from Croatian in speech).
- vocabulary: 6 to 8 conversational expressions, fillers, and pragmatic phrases used in real Italian interaction, explained in Croatian.
- dialogue: Longer, authentic multi-turn real-world Italian dialogue (8 to 10 lines with Croatian translations) ideal for listening and shadowing, with natural pacing and 1 to 3 keyTokens per line.
- clozeDrills: 4 to 5 conversational-response cloze drills (choosing the most natural Italian reply or discourse marker; explanations & whyExplanation in Croatian).
- verbDrills: 4 spoken-context verb drills drawn from realistic conversational turns (with Croatian whyExplanation).
- activeRecallDrills: 3 to 4 Croatian-cue active recall drills simulating fast conversational turns in Italian (spokenPauseSeconds: 5 to 6).
- matchingPairs: 5 to 6 conversational Italian-Croatian pairs.
- speakingPrompts: 2 to 3 realistic conversational Italian turns with Croatian cues and acceptableVariants. Omit productionTask.`,
      },
    ];

    specs.push(...allFour.slice(0, lessonsPerModule));
  }

  return specs;
}

class DailyQuotaExhaustedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DailyQuotaExhaustedError";
  }
}

function parseDailyQuotaError(err: unknown): string | null {
  const msg = err instanceof Error ? err.message : String(err);
  const is429 = /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
  if (!is429) return null;

  const isPerDay = /PerDay/i.test(msg);
  const delayMatch = msg.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i)
    ?? msg.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  const delaySeconds = delayMatch ? Number.parseFloat(delayMatch[1]) : 0;

  if (isPerDay || delaySeconds > 60) {
    const resetHint = delaySeconds > 0
      ? `Quota resets in ~${Math.ceil(delaySeconds / 60)} min (${Math.round(delaySeconds)}s).`
      : "Daily quota (PerDay) reached; resets at midnight Pacific Time.";
    return resetHint;
  }

  return null;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b429\b|\b500\b|\b502\b|\b503\b|\b504\b|RESOURCE_EXHAUSTED|UNAVAILABLE|rate limit|quota|overloaded|high demand|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    msg
  );
}

function normalizeGeneratedLesson(lesson: Lesson, spec: LessonSpec): Lesson {
  const expectedTitlePrefix = spec.titlePrefix;
  const trimmedTitle = lesson.meta.title.trim();
  const hasPrefix = trimmedTitle
    .toLowerCase()
    .startsWith(expectedTitlePrefix.toLowerCase());

  const normalizedTitle = hasPrefix
    ? `${expectedTitlePrefix}${trimmedTitle.slice(expectedTitlePrefix.length).trim()}`
    : `${expectedTitlePrefix}${trimmedTitle.replace(/^(gramatika|rječnik|vježba|razgovor|grammar|vocabulary|practice|conversation)\s*:\s*/i, "")}`;

  const normalizedTags =
    lesson.meta.grammarTags.length >= 2
      ? lesson.meta.grammarTags
      : spec.module.grammar_tags;

  return {
    ...lesson,
    meta: {
      ...lesson.meta,
      lessonId: spec.lessonId,
      moduleId: spec.module.id,
      cefrLevel: spec.module.cefr_level,
      orderIndex: spec.orderIndex,
      title: normalizedTitle,
      grammarTags: normalizedTags,
    },
  };
}

async function generateAndValidateLesson(
  ai: GoogleGenAI,
  model: string,
  spec: LessonSpec
): Promise<Lesson> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    const retryNote =
      attempt > 1 && lastError instanceof Error
        ? `\n\nPREVIOUS ATTEMPT FAILED VALIDATION: ${lastError.message}\nFix this issue strictly.`
        : "";

    const prompt = `Generate a complete Italian lesson as JSON with these exact metadata identifiers:
- meta.lessonId: "${spec.lessonId}"
- meta.moduleId: "${spec.module.id}"
- meta.cefrLevel: "${spec.module.cefr_level}"
- meta.orderIndex: ${spec.orderIndex}
- meta.estimatedMinutes: ${spec.estimatedMinutes}
- meta.title MUST start with: "${spec.titlePrefix}"
- Suggested meta.grammarTags (snake_case): ${JSON.stringify(spec.module.grammar_tags)}

Parent Module Context:
- Module Title: "${spec.module.title}"
- Grammar Focus: ${spec.module.grammar_focus}
- Lexical Focus: ${spec.module.lexical_focus}

${spec.pedagogicalBrief}${retryNote}`;

    try {
      const isGemini4 = model.startsWith("gemini-4-");
      const interaction = await Promise.race([
        ai.interactions.create({
          model,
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
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  `timeout after ${REQUEST_TIMEOUT_MS}ms waiting for ${model}`
                )
              ),
            REQUEST_TIMEOUT_MS
          )
        ),
      ]);

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error(
          `Empty output_text returned for ${spec.lessonId} on attempt ${attempt}.`
        );
      }

      const parsedJson: unknown = JSON.parse(rawText);
      const parsedLesson = LessonSchema.parse(parsedJson);
      const lesson = normalizeGeneratedLesson(parsedLesson, spec);

      assertLessonQuality(lesson, {
        lessonId: spec.lessonId,
        moduleId: spec.module.id,
        cefrLevel: spec.module.cefr_level,
        orderIndex: spec.orderIndex,
      });

      return lesson;
    } catch (err) {
      const dailyQuotaHint = parseDailyQuotaError(err);
      if (dailyQuotaHint) {
        throw new DailyQuotaExhaustedError(
          `Daily Gemini quota exhausted (${dailyQuotaHint}). Aborting batch immediately.`
        );
      }

      lastError = err;
      const hasMoreAttempts = attempt <= MAX_RETRIES;
      if (!hasMoreAttempts) break;

      const backoffMs = isRetryableError(err)
        ? BASE_BACKOFF_MS * Math.pow(2, attempt - 1)
        : 1500 * attempt;

      console.warn(
        `  [Retry ${attempt}/${MAX_RETRIES}] ${spec.lessonId} failed (${formatApiError(err)}). Waiting ${backoffMs}ms...`
      );
      await sleep(backoffMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Failed to generate valid lesson for ${spec.lessonId}.`);
}

async function loadCachedLesson(spec: LessonSpec): Promise<Lesson | null> {
  const filePath = path.join(LESSONS_DIR, `${spec.lessonId}.json`);
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = LessonSchema.parse(JSON.parse(raw));
    const lesson = normalizeGeneratedLesson(parsed, spec);
    assertLessonQuality(lesson, {
      lessonId: spec.lessonId,
      moduleId: spec.module.id,
      cefrLevel: spec.module.cefr_level,
      orderIndex: spec.orderIndex,
    });
    return lesson;
  } catch {
    return null;
  }
}

function toLessonInsertRow(
  lesson: Lesson
): Database["public"]["Tables"]["lessons"]["Insert"] {
  return {
    id: lesson.meta.lessonId,
    module_id: lesson.meta.moduleId,
    cefr_level: lesson.meta.cefrLevel,
    order_index: lesson.meta.orderIndex,
    title: lesson.meta.title,
    objective: lesson.meta.objective,
    estimated_minutes: lesson.meta.estimatedMinutes,
    grammar_tags: lesson.meta.grammarTags,
    content: lesson,
  };
}

async function main() {
  const options = parseCliOptions();
  const targetModules = selectTargetModules(options);
  const specs = buildLessonSpecs(targetModules, options.lessonsPerModule);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey && !options.reuseCache) {
    throw new Error(
      "Missing GEMINI_API_KEY in .env.local. Set GEMINI_API_KEY or pass --reuse-cache."
    );
  }

  await mkdir(LESSONS_DIR, { recursive: true });

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // Ensure target modules exist in Supabase before upserting child lessons
  const moduleRows = targetModules.map(toModuleInsertRow);
  const { error: moduleUpsertError } = await supabase
    .from("modules")
    .upsert(moduleRows, { onConflict: "id" });
  if (moduleUpsertError) {
    throw new Error(
      `Failed to ensure target modules exist: ${moduleUpsertError.message}`
    );
  }

  // Check which lesson IDs already exist in Supabase so interrupted runs resume cleanly
  const existingIds = new Set<string>();
  if (!options.force) {
    const { data: existingRows, error: fetchError } = await supabase
      .from("lessons")
      .select("id")
      .in(
        "id",
        specs.map((s) => s.lessonId)
      );

    if (fetchError) {
      throw new Error(
        `Failed to query existing lessons: ${fetchError.message}`
      );
    }
    for (const row of existingRows ?? []) {
      existingIds.add(row.id);
    }
  }

  const ai = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: { timeout: REQUEST_TIMEOUT_MS },
      })
    : null;

  console.log(
    `Model: ${options.model} | Modules: ${targetModules.length} | Lessons queued: ${specs.length} | Delay: ${options.delayMs}ms | Force: ${options.force}`
  );

  let generatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let madeApiCallPreviously = false;

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const progressLabel = `[${i + 1}/${specs.length}]`;

    if (!options.force && existingIds.has(spec.lessonId)) {
      console.log(
        `${progressLabel} ${spec.lessonId} (${spec.type}) -> SKIP (already exists)`
      );
      skippedCount++;
      continue;
    }

    let lesson: Lesson | null = null;
    let usedApiCall = false;

    if (options.reuseCache) {
      lesson = await loadCachedLesson(spec);
      if (lesson) {
        console.log(
          `${progressLabel} Loaded cached ${spec.lessonId} (${spec.type})...`
        );
      }
    }

    if (!lesson) {
      if (!ai) {
        console.error(
          `${progressLabel} ${spec.lessonId} (${spec.type}) -> FAILED (no cache & missing GEMINI_API_KEY)`
        );
        failedCount++;
        continue;
      }

      if (madeApiCallPreviously && options.delayMs > 0) {
        await sleep(options.delayMs);
      }

      process.stdout.write(
        `${progressLabel} Generating ${spec.lessonId} (${spec.type})... `
      );

      try {
        lesson = await generateAndValidateLesson(ai, options.model, spec);
        usedApiCall = true;
        madeApiCallPreviously = true;
      } catch (err) {
        if (err instanceof DailyQuotaExhaustedError) {
          console.log(`ABORTED (${err.message})`);
          throw err;
        }
        madeApiCallPreviously = true;
        failedCount++;
        console.log(`FAILED (${formatApiError(err)})`);
        continue;
      }
    }

    const backupPath = path.join(LESSONS_DIR, `${spec.lessonId}.json`);
    await writeFile(backupPath, `${JSON.stringify(lesson, null, 2)}\n`, "utf8");

    const row = toLessonInsertRow(lesson);
    const { error: upsertError } = await supabase
      .from("lessons")
      .upsert(row, { onConflict: "id" });

    if (upsertError) {
      failedCount++;
      console.log(
        `${usedApiCall ? "" : `${progressLabel} ${spec.lessonId} `}FAILED (Supabase upsert: ${upsertError.message})`
      );
      continue;
    }

    generatedCount++;
    console.log(
      usedApiCall
        ? "OK (saved)"
        : `${progressLabel} ${spec.lessonId} (${spec.type}) -> OK (saved from cache)`
    );
  }

  console.log(
    `\nSummary: ${generatedCount} saved, ${skippedCount} skipped, ${failedCount} failed (total ${specs.length}).`
  );

  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(
    "\nLesson generator error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
