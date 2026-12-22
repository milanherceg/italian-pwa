import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import * as z from "zod";
import {
  applyLocalEnglishPrepass,
  detectLeakedEnglish,
} from "../lib/lesson/english-leak-check";
import type { Database } from "../lib/supabase";
import { CEFR_LEVELS, type CefrLevel } from "../lib/types";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const MODEL =
  process.env.GEMINI_PURGE_MODEL?.trim() ||
  process.env.GEMINI_LESSON_MODEL?.trim() ||
  process.env.GEMINI_MODEL?.trim() ||
  "gemini-3.5-flash-lite";

const BATCH_SIZE = 30;
const REQUEST_TIMEOUT_MS = 60_000;

interface MutableSlot {
  lessonId: string;
  path: string;
  text: string;
  set: (val: string) => void;
}

const BatchFixSchema = z.object({
  fixes: z.array(
    z.object({
      index: z.number().int(),
      croatian: z.string(),
    })
  ),
});

function pushIfString(
  slots: MutableSlot[],
  lessonId: string,
  obj: Record<string, unknown> | undefined | null,
  key: string,
  slotPath: string
): void {
  if (!obj || typeof obj !== "object") return;
  const val = obj[key];
  if (typeof val !== "string" || !val.trim()) return;
  slots.push({
    lessonId,
    path: slotPath,
    text: val,
    set: (next: string) => {
      obj[key] = next;
    },
  });
}

function collectLessonCroatianSlots(
  lessonId: string,
  content: Record<string, unknown>
): MutableSlot[] {
  const slots: MutableSlot[] = [];

  const meta = content.meta as Record<string, unknown> | undefined;
  pushIfString(slots, lessonId, meta, "title", "meta.title");
  pushIfString(slots, lessonId, meta, "objective", "meta.objective");
  pushIfString(slots, lessonId, content, "culturalNote", "culturalNote");

  const grammar = content.grammarNote as Record<string, unknown> | undefined;
  if (grammar) {
    pushIfString(slots, lessonId, grammar, "headline", "grammarNote.headline");
    pushIfString(slots, lessonId, grammar, "conciseRule", "grammarNote.conciseRule");
    pushIfString(slots, lessonId, grammar, "quickHook", "grammarNote.quickHook");
    pushIfString(slots, lessonId, grammar, "explanationEnglish", "grammarNote.explanationEnglish");

    if (Array.isArray(grammar.commonTraps)) {
      const traps = grammar.commonTraps as unknown[];
      traps.forEach((t, i) => {
        if (typeof t === "string" && t.trim()) {
          slots.push({
            lessonId,
            path: `grammarNote.commonTraps[${i}]`,
            text: t,
            set: (v) => {
              traps[i] = v;
            },
          });
        }
      });
    }

    if (Array.isArray(grammar.commonTrapCards)) {
      (grammar.commonTrapCards as Array<Record<string, unknown>>).forEach((card, i) => {
        pushIfString(
          slots,
          lessonId,
          card,
          "explanation",
          `grammarNote.commonTrapCards[${i}].explanation`
        );
      });
    }

    if (Array.isArray(grammar.croatianComparison)) {
      (grammar.croatianComparison as Array<Record<string, unknown>>).forEach((cmp, i) => {
        pushIfString(slots, lessonId, cmp, "aspect", `grammarNote.croatianComparison[${i}].aspect`);
        pushIfString(slots, lessonId, cmp, "croatianLogic", `grammarNote.croatianComparison[${i}].croatianLogic`);
        pushIfString(slots, lessonId, cmp, "italianLogic", `grammarNote.croatianComparison[${i}].italianLogic`);
        pushIfString(slots, lessonId, cmp, "takeaway", `grammarNote.croatianComparison[${i}].takeaway`);
      });
    }

    if (Array.isArray(grammar.examples)) {
      (grammar.examples as Array<Record<string, unknown>>).forEach((ex, i) => {
        pushIfString(slots, lessonId, ex, "english", `grammarNote.examples[${i}].english`);
        pushIfString(slots, lessonId, ex, "croatian", `grammarNote.examples[${i}].croatian`);
      });
    }
  }

  if (Array.isArray(content.vocabulary)) {
    (content.vocabulary as Array<Record<string, unknown>>).forEach((v, i) => {
      pushIfString(slots, lessonId, v, "english", `vocabulary[${i}].english`);
      pushIfString(slots, lessonId, v, "meaningHr", `vocabulary[${i}].meaningHr`);
      pushIfString(slots, lessonId, v, "partOfSpeech", `vocabulary[${i}].partOfSpeech`);
      pushIfString(slots, lessonId, v, "usageNote", `vocabulary[${i}].usageNote`);
      pushIfString(slots, lessonId, v, "exampleEnglish", `vocabulary[${i}].exampleEnglish`);
      pushIfString(slots, lessonId, v, "exampleHr", `vocabulary[${i}].exampleHr`);
    });
  }

  const dialogue = content.dialogue as Record<string, unknown> | undefined;
  if (dialogue) {
    pushIfString(slots, lessonId, dialogue, "setting", "dialogue.setting");
    if (Array.isArray(dialogue.lines)) {
      (dialogue.lines as Array<Record<string, unknown>>).forEach((line, i) => {
        pushIfString(slots, lessonId, line, "english", `dialogue.lines[${i}].english`);
        pushIfString(slots, lessonId, line, "croatian", `dialogue.lines[${i}].croatian`);
        pushIfString(slots, lessonId, line, "note", `dialogue.lines[${i}].note`);
        if (Array.isArray(line.keyTokens)) {
          (line.keyTokens as Array<Record<string, unknown>>).forEach((kt, j) => {
            pushIfString(
              slots,
              lessonId,
              kt,
              "partOfSpeech",
              `dialogue.lines[${i}].keyTokens[${j}].partOfSpeech`
            );
            pushIfString(
              slots,
              lessonId,
              kt,
              "contextualMeaning",
              `dialogue.lines[${i}].keyTokens[${j}].contextualMeaning`
            );
            pushIfString(
              slots,
              lessonId,
              kt,
              "grammarNote",
              `dialogue.lines[${i}].keyTokens[${j}].grammarNote`
            );
          });
        }
      });
    }
  }

  if (Array.isArray(content.clozeDrills)) {
    (content.clozeDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      pushIfString(slots, lessonId, d, "englishTranslation", `clozeDrills[${i}].englishTranslation`);
      pushIfString(slots, lessonId, d, "explanationEnglish", `clozeDrills[${i}].explanationEnglish`);
      pushIfString(slots, lessonId, d, "whyExplanation", `clozeDrills[${i}].whyExplanation`);
    });
  }

  if (Array.isArray(content.verbDrills)) {
    (content.verbDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      pushIfString(slots, lessonId, d, "englishTranslation", `verbDrills[${i}].englishTranslation`);
      pushIfString(slots, lessonId, d, "explanationEnglish", `verbDrills[${i}].explanationEnglish`);
      pushIfString(slots, lessonId, d, "whyExplanation", `verbDrills[${i}].whyExplanation`);
    });
  }

  if (Array.isArray(content.activeRecallDrills)) {
    (content.activeRecallDrills as Array<Record<string, unknown>>).forEach((d, i) => {
      pushIfString(slots, lessonId, d, "englishCue", `activeRecallDrills[${i}].englishCue`);
      pushIfString(slots, lessonId, d, "keyGrammarPoint", `activeRecallDrills[${i}].keyGrammarPoint`);
    });
  }

  if (Array.isArray(content.matchingPairs)) {
    (content.matchingPairs as Array<Record<string, unknown>>).forEach((mp, i) => {
      pushIfString(slots, lessonId, mp, "croatian", `matchingPairs[${i}].croatian`);
    });
  }

  if (Array.isArray(content.speakingPrompts)) {
    (content.speakingPrompts as Array<Record<string, unknown>>).forEach((sp, i) => {
      pushIfString(slots, lessonId, sp, "cueCroatian", `speakingPrompts[${i}].cueCroatian`);
      pushIfString(slots, lessonId, sp, "whyExplanation", `speakingPrompts[${i}].whyExplanation`);
    });
  }

  const prod = content.productionTask as Record<string, unknown> | undefined;
  if (prod) {
    pushIfString(slots, lessonId, prod, "prompt", "productionTask.prompt");
    pushIfString(slots, lessonId, prod, "modelResponseEnglish", "productionTask.modelResponseEnglish");
  }

  return slots;
}

async function translateBatchToCroatian(
  ai: GoogleGenAI,
  batch: MutableSlot[]
): Promise<Map<number, string>> {
  const payload = batch.map((item, index) => ({
    index,
    text: item.text,
  }));

  const res = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Prevedi ili ispravi sljedeće tekstove na prirodan, standardni hrvatski jezik (hrvatski). Zadrži citirane talijanske riječi ili primjere unutar objašnjenja ako postoje. Vrati ISKLJUČIVO JSON objekt { "fixes": [ { "index": <broj>, "croatian": "<hrvatski tekst>" } ] }.\n\n${JSON.stringify(payload)}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(BatchFixSchema),
      temperature: 0.1,
    },
  });

  const raw = res.text?.trim() ?? '{"fixes":[]}';
  const parsed = BatchFixSchema.parse(JSON.parse(raw));
  const out = new Map<number, string>();
  for (const fix of parsed.fixes) {
    if (fix.croatian.trim()) {
      out.set(fix.index, fix.croatian.trim());
    }
  }
  return out;
}

async function main() {
  const startedAt = Date.now();
  const dryRun = process.argv.includes("--dry-run");
  const levelArg = process.argv
    .find((a) => a.startsWith("--level="))
    ?.slice("--level=".length)
    .trim()
    .toUpperCase();

  let levelFilter: CefrLevel | null = null;
  if (levelArg) {
    if (!(CEFR_LEVELS as readonly string[]).includes(levelArg)) {
      throw new Error(`Invalid --level="${levelArg}". Expected A1–C1.`);
    }
    levelFilter = levelArg as CefrLevel;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey && !dryRun) {
    throw new Error("Missing GEMINI_API_KEY in .env.local.");
  }

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let query = supabase
    .from("lessons")
    .select("id, cefr_level, title, objective, content")
    .order("id", { ascending: true });

  if (levelFilter) {
    query = query.eq("cefr_level", levelFilter);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch lessons from Supabase: ${error.message}`);
  }

  const lessons = rows ?? [];
  console.log(
    `Scanned ${lessons.length} lessons${levelFilter ? ` (${levelFilter})` : " (A1–C1)"} | DryRun: ${dryRun} | Model: ${MODEL}`
  );

  const dirtyLessonIds = new Set<string>();
  const lessonContentMap = new Map<string, Record<string, unknown>>();
  const flaggedSlots: MutableSlot[] = [];
  let localPrepassCount = 0;

  for (const row of lessons) {
    if (!row.content || typeof row.content !== "object") continue;
    const content = structuredClone(row.content) as Record<string, unknown>;
    lessonContentMap.set(row.id, content);

    const slots = collectLessonCroatianSlots(row.id, content);
    for (const slot of slots) {
      const prepass = applyLocalEnglishPrepass(slot.text);
      if (prepass) {
        slot.set(prepass);
        slot.text = prepass;
        dirtyLessonIds.add(row.id);
        localPrepassCount++;
      }

      if (detectLeakedEnglish(slot.text)) {
        flaggedSlots.push(slot);
      }
    }
  }

  console.log(
    `Found ${localPrepassCount} local prepass fixes and ${flaggedSlots.length} leaked English strings needing Gemini translation.`
  );

  let geminiFixedCount = 0;

  if (flaggedSlots.length > 0 && !dryRun && geminiApiKey) {
    const ai = new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { timeout: REQUEST_TIMEOUT_MS },
    });

    const totalBatches = Math.ceil(flaggedSlots.length / BATCH_SIZE);
    for (let i = 0; i < flaggedSlots.length; i += BATCH_SIZE) {
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const batch = flaggedSlots.slice(i, i + BATCH_SIZE);
      const translations = await translateBatchToCroatian(ai, batch);

      for (const [idx, translated] of translations.entries()) {
        const slot = batch[idx];
        if (slot && translated !== slot.text) {
          slot.set(translated);
          dirtyLessonIds.add(slot.lessonId);
          geminiFixedCount++;
        }
      }

      console.log(
        `  Batch ${batchNum}/${totalBatches}: translated ${translations.size}/${batch.length} strings`
      );
    }
  } else if (dryRun && flaggedSlots.length > 0) {
    for (const sample of flaggedSlots.slice(0, 15)) {
      console.log(
        `  [DRY-RUN] ${sample.lessonId} ${sample.path}: "${sample.text.slice(0, 80)}"`
      );
    }
    if (flaggedSlots.length > 15) {
      console.log(`  ... and ${flaggedSlots.length - 15} more flagged strings.`);
    }
  }

  let updatedRows = 0;
  if (!dryRun && dirtyLessonIds.size > 0) {
    const dirtyList = Array.from(dirtyLessonIds);
    const UPDATE_CONCURRENCY = 8;
    let cursor = 0;

    async function patchWorker() {
      while (true) {
        const idx = cursor++;
        if (idx >= dirtyList.length) break;
        const id = dirtyList[idx]!;
        const content = lessonContentMap.get(id);
        if (!content) continue;

        const meta = content.meta as Record<string, unknown> | undefined;
        const updatePayload: Database["public"]["Tables"]["lessons"]["Update"] = {
          content: content as Database["public"]["Tables"]["lessons"]["Update"]["content"],
        };
        if (typeof meta?.title === "string" && meta.title.trim()) {
          updatePayload.title = meta.title;
        }
        if (typeof meta?.objective === "string" && meta.objective.trim()) {
          updatePayload.objective = meta.objective;
        }

        const { error: updateError } = await supabase
          .from("lessons")
          .update(updatePayload)
          .eq("id", id);

        if (updateError) {
          console.error(`  Failed to update ${id}: ${updateError.message}`);
        } else {
          updatedRows++;
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(UPDATE_CONCURRENCY, dirtyList.length) }, () =>
        patchWorker()
      )
    );
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\nDone in ${elapsedSec}s: ${localPrepassCount} local fixes, ${geminiFixedCount} Gemini fixes, ${updatedRows}/${dirtyLessonIds.size} Supabase rows updated.`
  );
}

main().catch((err) => {
  console.error(
    "\nfix-english-fast error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
