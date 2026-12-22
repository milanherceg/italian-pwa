import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod";
import {
  applyLocalEnglishPrepass,
  detectLeakedEnglish,
} from "../lib/lesson/english-leak-check";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const MODEL =
  process.env.GEMINI_PURGE_MODEL?.trim() ||
  process.env.GEMINI_LESSON_MODEL?.trim() ||
  "gemini-3.5-flash-lite";

const FALLBACK_MODELS = Array.from(
  new Set([MODEL, "gemini-4-hydrogen", "gemini-2.5-flash"])
);

const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 3000;
const REQUEST_DELAY_MS = 1200;

interface TextSlot {
  path: string;
  italianSource: string;
  get: () => string | undefined;
  set: (val: string) => void;
}

interface DiffRecord {
  path: string;
  oldVal: string;
  newVal: string;
  source: "local-prepass" | "gemini";
}

const GeminiFixResponseSchema = z.object({
  fixes: z.array(
    z.object({
      index: z.number().int(),
      replacementHr: z.string(),
    })
  ),
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b429\b|\b500\b|\b502\b|\b503\b|\b504\b|RESOURCE_EXHAUSTED|UNAVAILABLE|rate limit|quota|overloaded|high demand|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    msg
  );
}

function pushSlot(
  slots: TextSlot[],
  obj: Record<string, unknown> | undefined | null,
  key: string,
  slotPath: string,
  italianSource = ""
): void {
  if (!obj || typeof obj !== "object") return;
  const val = obj[key];
  if (typeof val !== "string" || !val.trim()) return;
  slots.push({
    path: slotPath,
    italianSource,
    get: () => (typeof obj[key] === "string" ? (obj[key] as string) : undefined),
    set: (next: string) => {
      obj[key] = next;
    },
  });
}

function collectLessonSlots(rawLesson: Record<string, unknown>): TextSlot[] {
  const slots: TextSlot[] = [];

  const meta = rawLesson.meta as Record<string, unknown> | undefined;
  pushSlot(slots, meta, "title", "meta.title");
  pushSlot(slots, meta, "objective", "meta.objective");
  pushSlot(slots, rawLesson, "culturalNote", "culturalNote");

  const grammar = rawLesson.grammarNote as Record<string, unknown> | undefined;
  if (grammar) {
    pushSlot(slots, grammar, "headline", "grammarNote.headline");
    pushSlot(slots, grammar, "conciseRule", "grammarNote.conciseRule");
    pushSlot(slots, grammar, "quickHook", "grammarNote.quickHook");
    pushSlot(slots, grammar, "explanationEnglish", "grammarNote.explanationEnglish");

    if (Array.isArray(grammar.commonTraps)) {
      const traps = grammar.commonTraps as unknown[];
      traps.forEach((item, i) => {
        if (typeof item === "string" && item.trim()) {
          slots.push({
            path: `grammarNote.commonTraps[${i}]`,
            italianSource: "",
            get: () => traps[i] as string | undefined,
            set: (v) => {
              traps[i] = v;
            },
          });
        }
      });
    }

    if (Array.isArray(grammar.commonTrapCards)) {
      (grammar.commonTrapCards as Array<Record<string, unknown>>).forEach((card, i) => {
        pushSlot(
          slots,
          card,
          "explanation",
          `grammarNote.commonTrapCards[${i}].explanation`,
          String(card?.right ?? "")
        );
      });
    }

    if (Array.isArray(grammar.croatianComparison)) {
      (grammar.croatianComparison as Array<Record<string, unknown>>).forEach((cmp, i) => {
        pushSlot(slots, cmp, "aspect", `grammarNote.croatianComparison[${i}].aspect`);
        pushSlot(
          slots,
          cmp,
          "croatianLogic",
          `grammarNote.croatianComparison[${i}].croatianLogic`
        );
        pushSlot(
          slots,
          cmp,
          "italianLogic",
          `grammarNote.croatianComparison[${i}].italianLogic`
        );
        pushSlot(slots, cmp, "takeaway", `grammarNote.croatianComparison[${i}].takeaway`);
      });
    }

    if (Array.isArray(grammar.examples)) {
      (grammar.examples as Array<Record<string, unknown>>).forEach((ex, i) => {
        const it = String(ex?.italian ?? "");
        pushSlot(slots, ex, "english", `grammarNote.examples[${i}].english`, it);
        pushSlot(slots, ex, "croatian", `grammarNote.examples[${i}].croatian`, it);
        pushSlot(slots, ex, "translationHr", `grammarNote.examples[${i}].translationHr`, it);
      });
    }
  }

  if (Array.isArray(rawLesson.vocabulary)) {
    (rawLesson.vocabulary as Array<Record<string, unknown>>).forEach((v, i) => {
      const it = String(v?.italian ?? "");
      const exIt = String(v?.exampleItalian ?? "");
      pushSlot(slots, v, "english", `vocabulary[${i}].english`, it);
      pushSlot(slots, v, "meaningHr", `vocabulary[${i}].meaningHr`, it);
      pushSlot(slots, v, "croatian", `vocabulary[${i}].croatian`, it);
      pushSlot(slots, v, "partOfSpeech", `vocabulary[${i}].partOfSpeech`, it);
      pushSlot(slots, v, "usageNote", `vocabulary[${i}].usageNote`, it);
      pushSlot(slots, v, "exampleEnglish", `vocabulary[${i}].exampleEnglish`, exIt);
      pushSlot(slots, v, "exampleHr", `vocabulary[${i}].exampleHr`, exIt);
    });
  }

  if (Array.isArray(rawLesson.matchingPairs)) {
    (rawLesson.matchingPairs as Array<Record<string, unknown>>).forEach((mp, i) => {
      const it = String(mp?.italian ?? "");
      pushSlot(slots, mp, "croatian", `matchingPairs[${i}].croatian`, it);
      pushSlot(slots, mp, "meaningHr", `matchingPairs[${i}].meaningHr`, it);
      pushSlot(slots, mp, "english", `matchingPairs[${i}].english`, it);
    });
  }

  const dialogue = rawLesson.dialogue as Record<string, unknown> | undefined;
  if (dialogue) {
    pushSlot(slots, dialogue, "setting", "dialogue.setting");
    if (Array.isArray(dialogue.lines)) {
      (dialogue.lines as Array<Record<string, unknown>>).forEach((line, i) => {
        const it = String(line?.italian ?? "");
        pushSlot(slots, line, "english", `dialogue.lines[${i}].english`, it);
        pushSlot(slots, line, "croatian", `dialogue.lines[${i}].croatian`, it);
        pushSlot(slots, line, "note", `dialogue.lines[${i}].note`, it);

        if (Array.isArray(line?.keyTokens)) {
          (line.keyTokens as Array<Record<string, unknown>>).forEach((tok, j) => {
            const surf = String(tok?.surface ?? "");
            pushSlot(
              slots,
              tok,
              "partOfSpeech",
              `dialogue.lines[${i}].keyTokens[${j}].partOfSpeech`,
              surf
            );
            pushSlot(
              slots,
              tok,
              "contextualMeaning",
              `dialogue.lines[${i}].keyTokens[${j}].contextualMeaning`,
              surf
            );
            pushSlot(
              slots,
              tok,
              "contextualMeaningHr",
              `dialogue.lines[${i}].keyTokens[${j}].contextualMeaningHr`,
              surf
            );
            pushSlot(
              slots,
              tok,
              "grammarNote",
              `dialogue.lines[${i}].keyTokens[${j}].grammarNote`,
              surf
            );
          });
        }
      });
    }
  }

  if (Array.isArray(rawLesson.clozeDrills)) {
    (rawLesson.clozeDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      const it = String(d?.sentenceWithBlank ?? "").replace("___", String(d?.answer ?? ""));
      pushSlot(slots, d, "englishTranslation", `clozeDrills[${i}].englishTranslation`, it);
      pushSlot(slots, d, "croatianTranslation", `clozeDrills[${i}].croatianTranslation`, it);
      pushSlot(slots, d, "explanationEnglish", `clozeDrills[${i}].explanationEnglish`, it);
      pushSlot(slots, d, "whyExplanation", `clozeDrills[${i}].whyExplanation`, it);
    });
  }

  if (Array.isArray(rawLesson.verbDrills)) {
    (rawLesson.verbDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      const it = String(d?.contextSentenceWithBlank ?? "").replace(
        "___",
        String(d?.conjugatedAnswer ?? "")
      );
      pushSlot(slots, d, "englishTranslation", `verbDrills[${i}].englishTranslation`, it);
      pushSlot(slots, d, "croatianTranslation", `verbDrills[${i}].croatianTranslation`, it);
      pushSlot(slots, d, "explanationEnglish", `verbDrills[${i}].explanationEnglish`, it);
      pushSlot(slots, d, "whyExplanation", `verbDrills[${i}].whyExplanation`, it);
    });
  }

  if (Array.isArray(rawLesson.activeRecallDrills)) {
    (rawLesson.activeRecallDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      const it = String(d?.targetItalian ?? "");
      pushSlot(slots, d, "englishCue", `activeRecallDrills[${i}].englishCue`, it);
      pushSlot(slots, d, "croatianCue", `activeRecallDrills[${i}].croatianCue`, it);
      pushSlot(slots, d, "keyGrammarPoint", `activeRecallDrills[${i}].keyGrammarPoint`, it);
    });
  }

  if (Array.isArray(rawLesson.speakingPrompts)) {
    (rawLesson.speakingPrompts as Array<Record<string, unknown>>).forEach((sp, i) => {
      const it = String(sp?.targetItalian ?? "");
      pushSlot(slots, sp, "cueCroatian", `speakingPrompts[${i}].cueCroatian`, it);
      pushSlot(slots, sp, "whyExplanation", `speakingPrompts[${i}].whyExplanation`, it);
    });
  }

  const prod = rawLesson.productionTask as Record<string, unknown> | undefined;
  if (prod) {
    const it = String(prod.modelResponseItalian ?? "");
    pushSlot(slots, prod, "prompt", "productionTask.prompt");
    pushSlot(slots, prod, "modelResponseEnglish", "productionTask.modelResponseEnglish", it);
    pushSlot(slots, prod, "modelResponseHr", "productionTask.modelResponseHr", it);
  }

  return slots;
}

function collectStorySlots(rawStory: Record<string, unknown>): TextSlot[] {
  const slots: TextSlot[] = [];
  pushSlot(slots, rawStory, "topicTag", "topicTag");
  pushSlot(slots, rawStory, "summary", "summary");

  if (Array.isArray(rawStory.sentences)) {
    (rawStory.sentences as Array<Record<string, unknown>>).forEach((s, i) => {
      const it = String(s?.italian ?? "");
      pushSlot(slots, s, "english", `sentences[${i}].english`, it);
      pushSlot(slots, s, "croatian", `sentences[${i}].croatian`, it);
      pushSlot(slots, s, "translationHr", `sentences[${i}].translationHr`, it);

      if (Array.isArray(s?.tokens)) {
        (s.tokens as Array<Record<string, unknown>>).forEach((tok, j) => {
          const surf = String(tok?.surface ?? "");
          pushSlot(
            slots,
            tok,
            "contextualMeaning",
            `sentences[${i}].tokens[${j}].contextualMeaning`,
            surf
          );
          pushSlot(
            slots,
            tok,
            "contextualMeaningHr",
            `sentences[${i}].tokens[${j}].contextualMeaningHr`,
            surf
          );
          pushSlot(
            slots,
            tok,
            "grammarNote",
            `sentences[${i}].tokens[${j}].grammarNote`,
            surf
          );
        });
      }
    });
  }

  if (Array.isArray(rawStory.comprehensionQuestions)) {
    (rawStory.comprehensionQuestions as Array<Record<string, unknown>>).forEach((q, i) => {
      pushSlot(slots, q, "question", `comprehensionQuestions[${i}].question`);
      pushSlot(
        slots,
        q,
        "explanationEnglish",
        `comprehensionQuestions[${i}].explanationEnglish`
      );
      pushSlot(slots, q, "explanationHr", `comprehensionQuestions[${i}].explanationHr`);

      if (Array.isArray(q?.options)) {
        (q.options as unknown[]).forEach((opt, j) => {
          if (typeof opt === "string" && opt.trim()) {
            slots.push({
              path: `comprehensionQuestions[${i}].options[${j}]`,
              italianSource: "",
              get: () => (q.options as unknown[])[j] as string | undefined,
              set: (v) => {
                (q.options as unknown[])[j] = v;
              },
            });
          }
        });
      }
    });
  }

  return slots;
}

async function inspectAndFixWithGemini(
  ai: GoogleGenAI,
  label: string,
  slots: TextSlot[]
): Promise<Array<{ index: number; replacementHr: string }>> {
  if (slots.length === 0) return [];

  const batchItems = slots.map((s, index) => ({
    index,
    italian: s.italianSource,
    text: s.get() ?? "",
  }));

  const prompt = `Ti si strogi lektor za hrvatski jezik u aplikaciji za učenje talijanskog jezika za odrasle Hrvate.
Pregledaj SVAKI unos u donjem JSON nizu (${label}).

Označi i ispravi unos ISKLJUČIVO AKO:
1. Sadrži engleski jezik (npr. "table", "monday", "appointment / date", "prepositional phrase", "verb (1st sg. conditional)", "the gentleman", "masculine noun").
2. Miješa engleski i hrvatski.
3. Koristi englesku slash-notaciju s engleskim riječima (npr. "bill / check", "cash register / checkout").
4. Sadrži ćirilicu ili neprilagođeni strani/engleski pravopis umjesto hrvatskog (npr. "croissant" -> "kroasan", "кроасана" -> "kroasana").

STROGO ZABRANJENO:
- NE MIJENJAJ i NE STILIZIRAJ unose koji su već na ispravnom hrvatskom jeziku!
- NE diraj kratice vrsta riječi na hrvatskom poput "imenica m. r.", "imenica ž. r.", "glagol", "prilog".
- NE mijenjaj hrvatske sinonime ili pravopisne varijante (npr. "nikad" -> "nikada", "obaveza" -> "obveza", "šank / bar").
- NE prevodi talijanske gramatičke nazive unutar hrvatskih bilješki (npr. 'passato prossimo', 'imperfetto', 'congiuntivo', 'essere', 'avere').

Vrati JSON objekt { "fixes": [ { "index": <broj>, "replacementHr": "<prirodan hrvatski prijevod>" } ] } SAMO za unose koji zaista sadrže engleski ili strani/ćirilični tekst. Ako su svi unosi već na hrvatskom, vrati { "fixes": [] }.

Unosi:
${JSON.stringify(batchItems)}`;

  let lastErr: unknown = null;
  for (const modelId of FALLBACK_MODELS) {
    for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelId,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(GeminiFixResponseSchema),
            temperature: 0.1,
          },
        });

        const rawText = response.text?.trim() ?? '{"fixes":[]}';
        const parsed = GeminiFixResponseSchema.parse(JSON.parse(rawText));
        return parsed.fixes;
      } catch (err) {
        lastErr = err;
        if (attempt <= MAX_RETRIES && isRetryableError(err)) {
          const waitMs = BASE_BACKOFF_MS * Math.pow(2, attempt - 1);
          console.warn(
            `[retry ${attempt}/${MAX_RETRIES} · ${modelId}] ${label}: waiting ${Math.round(waitMs / 1000)}s...`
          );
          await sleep(waitMs);
          continue;
        }
        if (isRetryableError(err)) {
          console.warn(`[fallback] ${label}: switching away from ${modelId}...`);
          break;
        }
        throw err;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function processSlots(
  ai: GoogleGenAI | null,
  label: string,
  slots: TextSlot[]
): Promise<DiffRecord[]> {
  const diffs: DiffRecord[] = [];

  // Stage 1: Fast local pre-pass
  for (const slot of slots) {
    const current = slot.get();
    if (!current) continue;
    let next = applyLocalEnglishPrepass(current) ?? current;
    if (/\bcroissant\b/i.test(next)) {
      next = next.replace(/\bcroissant\b/gi, "kroasan");
    }
    if (next !== current) {
      slot.set(next);
      diffs.push({
        path: slot.path,
        oldVal: current,
        newVal: next,
        source: "local-prepass",
      });
    }
  }

  // Stage 2: Full-coverage batched Gemini inspection
  if (ai && slots.length > 0) {
    try {
      const fixes = await inspectAndFixWithGemini(ai, label, slots);
      for (const fix of fixes) {
        const slot = slots[fix.index];
        if (!slot) continue;
        const current = slot.get() ?? "";
        const next = fix.replacementHr.trim();
        if (next && next !== current) {
          slot.set(next);
          diffs.push({
            path: slot.path,
            oldVal: current,
            newVal: next,
            source: "gemini",
          });
        }
      }
      await sleep(REQUEST_DELAY_MS);
    } catch (err) {
      console.error(
        `[warn] Gemini Stage 2 failed for ${label} (${err instanceof Error ? err.message : String(err)}) — continuing.`
      );
    }
  }

  // Stage 3: Targeted mandatory repair for anything still flagged by detectLeakedEnglish
  if (ai && slots.length > 0) {
    const stillFlagged = slots
      .map((slot, index) => ({ slot, index, text: slot.get() ?? "" }))
      .filter((item) => Boolean(detectLeakedEnglish(item.text)));

    if (stillFlagged.length > 0) {
      try {
        const targetedPayload = stillFlagged.map((item) => ({
          index: item.index,
          italian: item.slot.italianSource,
          text: item.text,
        }));
        const targetedPrompt = `Sljedeće stavke (${label}) još uvijek sadrže engleski jezik, engleske fraze u zagradama ili ćirilicu.
Prevedi i ispravi SVAKU stavku iz ovog popisa na 100% prirodan, standardni hrvatski jezik (latinica, bez engleskih riječi i bez ćirilice).
Zadrži citirane talijanske primjere u navodnicima (npr. 'Cornetto vuoto', 'dovrebbe').
Vrati JSON { "fixes": [ { "index": <broj>, "replacementHr": "<ispravljen hrvatski tekst>" } ] } za SVAKI index iz popisa.

Stavke:
${JSON.stringify(targetedPayload)}`;

        for (const modelId of FALLBACK_MODELS) {
          try {
            const response = await ai.models.generateContent({
              model: modelId,
              contents: [{ role: "user", parts: [{ text: targetedPrompt }] }],
              config: {
                responseMimeType: "application/json",
                responseJsonSchema: z.toJSONSchema(GeminiFixResponseSchema),
                temperature: 0.1,
              },
            });
            const rawText = response.text?.trim() ?? '{"fixes":[]}';
            const parsed = GeminiFixResponseSchema.parse(JSON.parse(rawText));
            for (const fix of parsed.fixes) {
              const slot = slots[fix.index];
              if (!slot) continue;
              const current = slot.get() ?? "";
              const next = fix.replacementHr.trim();
              if (next && next !== current) {
                slot.set(next);
                diffs.push({
                  path: slot.path,
                  oldVal: current,
                  newVal: next,
                  source: "gemini",
                });
              }
            }
            break;
          } catch (err) {
            if (!isRetryableError(err)) throw err;
          }
        }
        await sleep(REQUEST_DELAY_MS);
      } catch (err) {
        console.error(
          `[warn] Gemini Stage 3 targeted repair failed for ${label} (${err instanceof Error ? err.message : String(err)}) — continuing.`
        );
      }
    }
  }

  return diffs;
}

function printDiffs(entityType: string, id: string, diffs: DiffRecord[]): void {
  if (diffs.length === 0) return;
  console.log(`\n[${entityType}] ${id} (${diffs.length} change(s)):`);
  for (const d of diffs) {
    console.log(`  - ${d.path} [${d.source}]: "${d.oldVal}" -> "${d.newVal}"`);
  }
}

async function syncLocalJsonBackups(
  updatedLessons: Map<string, Record<string, unknown>>,
  updatedStories: Map<string, Record<string, unknown>>
): Promise<number> {
  let syncedFiles = 0;

  const lessonDirs = [
    path.resolve(process.cwd(), "data", "generated", "lessons"),
    path.resolve(process.cwd(), "data", "generated"),
  ];

  for (const dir of lessonDirs) {
    if (!existsSync(dir)) continue;
    const files = await readdir(dir);
    for (const file of files) {
      if (!file.endsWith(".json") || file === "modules.json") continue;
      const lessonId = file.replace(/\.json$/, "");
      const updated = updatedLessons.get(lessonId);
      if (updated) {
        const fullPath = path.join(dir, file);
        await writeFile(fullPath, JSON.stringify(updated, null, 2) + "\n", "utf8");
        syncedFiles += 1;
      }
    }
  }

  const storiesDir = path.resolve(process.cwd(), "data", "generated", "stories");
  if (existsSync(storiesDir)) {
    const files = await readdir(storiesDir);
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const storyId = file.replace(/\.json$/, "");
      const updated = updatedStories.get(storyId);
      if (updated) {
        const fullPath = path.join(storiesDir, file);
        await writeFile(fullPath, JSON.stringify(updated, null, 2) + "\n", "utf8");
        syncedFiles += 1;
      }
    }
  }

  return syncedFiles;
}

async function auditLocalFallback(
  ai: GoogleGenAI | null,
  applyMode: boolean
): Promise<void> {
  console.log(
    "Supabase credentials not found in .env.local — running against local data/generated/** files."
  );
  let totalFixed = 0;
  let remainingLeaks = 0;

  const lessonDirs = [
    path.resolve(process.cwd(), "data", "generated", "lessons"),
    path.resolve(process.cwd(), "data", "generated"),
  ];
  const seenFiles = new Set<string>();

  for (const dir of lessonDirs) {
    if (!existsSync(dir)) continue;
    const files = (await readdir(dir)).sort();
    for (const file of files) {
      if (!file.endsWith(".json") || file === "modules.json") continue;
      const fullPath = path.join(dir, file);
      if (seenFiles.has(fullPath)) continue;
      seenFiles.add(fullPath);

      const raw = JSON.parse(await readFile(fullPath, "utf8")) as Record<string, unknown>;
      const slots = collectLessonSlots(raw);
      const diffs = await processSlots(ai, `local-lesson:${file}`, slots);
      printDiffs("LOCAL LESSON", file, diffs);
      totalFixed += diffs.length;

      if (applyMode && diffs.length > 0) {
        await writeFile(fullPath, JSON.stringify(raw, null, 2) + "\n", "utf8");
      }

      for (const s of slots) {
        const val = s.get() ?? "";
        const hit = detectLeakedEnglish(val);
        if (hit) remainingLeaks += 1;
      }
    }
  }

  console.log(
    `\nSummary (${applyMode ? "APPLY" : "DRY-RUN"}, local): ${totalFixed} field(s) ${applyMode ? "fixed" : "flagged"}, ${remainingLeaks} remaining English leak(s) detected.`
  );
}

async function main() {
  const applyMode = process.argv.includes("--apply");
  const localOnly = process.argv.includes("--local");
  const verifyOnly = process.argv.includes("--verify-only");
  const dryRunMode = !applyMode || process.argv.includes("--dry-run");
  const effectiveApply = applyMode && !process.argv.includes("--dry-run") && !verifyOnly;

  console.log(
    `=== Parla English Purge (${verifyOnly ? "VERIFY-ONLY MODE" : effectiveApply ? "APPLY MODE" : "DRY-RUN MODE"}) ===`
  );
  console.log(`Gemini models: ${FALLBACK_MODELS.join(" -> ")}`);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!geminiKey && !verifyOnly) {
    console.warn(
      "[warn] GEMINI_API_KEY not set — Stage 2 Gemini inspection skipped; running Stage 1 local pre-pass + leak verification only."
    );
  }
  const ai =
    !localOnly && !verifyOnly && geminiKey
      ? new GoogleGenAI({ apiKey: geminiKey })
      : null;

  if (localOnly || !supabaseUrl || !serviceKey) {
    await auditLocalFallback(ai, effectiveApply);
    return;
  }

  const supabase: SupabaseClient = createClient(supabaseUrl, serviceKey);

  let totalFieldsFixed = 0;
  let lessonsUpdated = 0;
  let storiesUpdated = 0;
  let srsUpdated = 0;

  const updatedLessonMap = new Map<string, Record<string, unknown>>();
  const updatedStoryMap = new Map<string, Record<string, unknown>>();

  // 1. Scan public.lessons
  console.log("\n--- Scanning public.lessons ---");
  const { data: lessonRows, error: lessonErr } = await supabase
    .from("lessons")
    .select("id, title, objective, content")
    .order("id", { ascending: true });

  if (lessonErr) throw new Error(`Failed reading lessons: ${lessonErr.message}`);

  const postCheckLessonSlots: Array<{ id: string; slots: TextSlot[] }> = [];

  for (const row of lessonRows ?? []) {
    const lessonObj = structuredClone(row.content) as Record<string, unknown>;
    const slots = collectLessonSlots(lessonObj);
    const diffs = await processSlots(ai, `lesson:${row.id}`, slots);
    postCheckLessonSlots.push({ id: row.id, slots });

    if (diffs.length > 0) {
      printDiffs("LESSON", row.id, diffs);
      totalFieldsFixed += diffs.length;
      updatedLessonMap.set(row.id, lessonObj);

      if (effectiveApply) {
        const meta = (lessonObj.meta ?? {}) as Record<string, unknown>;
        const nextTitle =
          typeof meta.title === "string" && meta.title.trim()
            ? meta.title
            : row.title;
        const nextObjective =
          typeof meta.objective === "string" && meta.objective.trim()
            ? meta.objective
            : row.objective;

        const { error: upErr } = await supabase
          .from("lessons")
          .update({
            title: nextTitle,
            objective: nextObjective,
            content: lessonObj,
          })
          .eq("id", row.id);

        if (upErr) {
          console.error(`[error] Failed updating lesson ${row.id}: ${upErr.message}`);
        } else {
          lessonsUpdated += 1;
        }
      }
    }
  }

  // 2. Scan public.stories
  console.log("\n--- Scanning public.stories ---");
  const { data: storyRows, error: storyErr } = await supabase
    .from("stories")
    .select("id, title, topic_tag, content")
    .order("id", { ascending: true });

  if (storyErr) throw new Error(`Failed reading stories: ${storyErr.message}`);

  const postCheckStorySlots: Array<{ id: string; slots: TextSlot[] }> = [];

  for (const row of storyRows ?? []) {
    const storyObj = structuredClone(row.content) as Record<string, unknown>;
    const slots = collectStorySlots(storyObj);
    const diffs = await processSlots(ai, `story:${row.id}`, slots);
    postCheckStorySlots.push({ id: row.id, slots });

    if (diffs.length > 0) {
      printDiffs("STORY", row.id, diffs);
      totalFieldsFixed += diffs.length;
      updatedStoryMap.set(row.id, storyObj);

      if (effectiveApply) {
        const nextTitle =
          typeof storyObj.title === "string" && storyObj.title.trim()
            ? storyObj.title
            : row.title;
        const nextTopic =
          typeof storyObj.topicTag === "string" && storyObj.topicTag.trim()
            ? storyObj.topicTag
            : row.topic_tag;

        const { error: upErr } = await supabase
          .from("stories")
          .update({
            title: nextTitle,
            topic_tag: nextTopic,
            content: storyObj,
          })
          .eq("id", row.id);

        if (upErr) {
          console.error(`[error] Failed updating story ${row.id}: ${upErr.message}`);
        } else {
          storiesUpdated += 1;
        }
      }
    }
  }

  // 3. Scan public.srs_cards in batches of 40
  console.log("\n--- Scanning public.srs_cards ---");
  const { data: srsRows, error: srsErr } = await supabase
    .from("srs_cards")
    .select("id, front_italian, back_english, back_translations, context_sentence")
    .order("id", { ascending: true });

  if (srsErr) throw new Error(`Failed reading srs_cards: ${srsErr.message}`);

  const srsRecords = (srsRows ?? []).map((r) => ({
    row: structuredClone(r) as Record<string, unknown>,
    id: String(r.id),
  }));

  const SRS_BATCH_SIZE = 40;
  for (let start = 0; start < srsRecords.length; start += SRS_BATCH_SIZE) {
    const chunk = srsRecords.slice(start, start + SRS_BATCH_SIZE);
    const batchSlots: TextSlot[] = [];
    const slotToCard = new Map<string, (typeof chunk)[number]>();

    for (const item of chunk) {
      const itSource = [item.row.front_italian, item.row.context_sentence]
        .filter((x) => typeof x === "string" && x.trim())
        .join(" | ");
      const pathKey = `${item.id}.back_english`;
      pushSlot(batchSlots, item.row, "back_english", pathKey, itSource);
      slotToCard.set(pathKey, item);
    }

    const diffs = await processSlots(
      ai,
      `srs_cards:${start + 1}-${start + chunk.length}`,
      batchSlots
    );

    const diffsByCard = new Map<string, DiffRecord[]>();
    for (const d of diffs) {
      const cardId = d.path.split(".")[0]!;
      const list = diffsByCard.get(cardId) ?? [];
      list.push(d);
      diffsByCard.set(cardId, list);
    }

    for (const item of chunk) {
      const cardDiffs = diffsByCard.get(item.id);
      if (!cardDiffs || cardDiffs.length === 0) continue;

      printDiffs("SRS_CARD", item.id, cardDiffs);
      totalFieldsFixed += cardDiffs.length;

      if (effectiveApply) {
        const nextBack = String(item.row.back_english ?? "");
        const backTrans =
          item.row.back_translations &&
          typeof item.row.back_translations === "object"
            ? { ...(item.row.back_translations as Record<string, string>), hr: nextBack }
            : { hr: nextBack };

        const { error: upErr } = await supabase
          .from("srs_cards")
          .update({
            back_english: nextBack,
            back_translations: backTrans,
          })
          .eq("id", item.id);

        if (upErr) {
          console.error(`[error] Failed updating srs_card ${item.id}: ${upErr.message}`);
        } else {
          srsUpdated += 1;
        }
      }
    }
  }

  // 4. Sync local data/generated/** backups if --apply
  let localSynced = 0;
  if (effectiveApply) {
    localSynced = await syncLocalJsonBackups(updatedLessonMap, updatedStoryMap);
  }

  // 5. Final verification scan across all in-memory updated payloads
  let remainingLeaks = 0;
  const leakSamples: string[] = [];

  for (const { id, slots } of [...postCheckLessonSlots, ...postCheckStorySlots]) {
    for (const s of slots) {
      const val = s.get() ?? "";
      const hit = detectLeakedEnglish(val);
      if (hit) {
        remainingLeaks += 1;
        if (leakSamples.length < 15) {
          leakSamples.push(`${id} -> ${s.path}: "${val}" (matched: ${hit})`);
        }
      }
    }
  }

  for (const item of srsRecords) {
    const val = String(item.row.back_english ?? "");
    const hit = detectLeakedEnglish(val);
    if (hit) {
      remainingLeaks += 1;
      if (leakSamples.length < 15) {
        leakSamples.push(`srs_card:${item.id}: "${val}" (matched: ${hit})`);
      }
    }
  }

  console.log("\n=== Purge Summary ===");
  console.log(`Mode: ${dryRunMode && !effectiveApply ? "DRY-RUN (no writes)" : "APPLY"}`);
  console.log(`Lessons scanned: ${lessonRows?.length ?? 0} | updated: ${lessonsUpdated}`);
  console.log(`Stories scanned: ${storyRows?.length ?? 0} | updated: ${storiesUpdated}`);
  console.log(`SRS cards scanned: ${srsRows?.length ?? 0} | updated: ${srsUpdated}`);
  console.log(`Total fields ${effectiveApply ? "fixed" : "flagged"}: ${totalFieldsFixed}`);
  if (effectiveApply) {
    console.log(`Local data/generated JSON backups synced: ${localSynced}`);
  }
  console.log(`Verification scan — remaining English leaks: ${remainingLeaks}`);
  if (leakSamples.length > 0) {
    console.log("Sample remaining leaks:");
    for (const sample of leakSamples) {
      console.log(`  * ${sample}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
