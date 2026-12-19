import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import * as z from "zod";
import type { Lesson } from "../lib/schemas/lesson";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const MODEL =
  process.env.GEMINI_LESSON_MODEL?.trim() || "gemini-3.5-flash-lite";

const EXACT_GLOSS_MAP: Record<string, string> = {
  "also, too": "također, i",
  "but": "ali",
  "very, a lot": "jako, puno",
  "mister, gentleman": "gospodin",
  "madam, mrs.": "gospođa",
  "you're welcome, please": "molim, izvolite",
  "always": "uvijek",
  "mirror": "ogledalo",
  "free time": "slobodno vrijeme",
  "hobby, pastime": "hobi, razonoda",
  "espresso coffee": "espresso kava",
  "bar counter": "šank u kafiću",
  "fitting room": "kabina za presvlačenje",
  "to try (on)": "isprobati",
  "to clean (the house)": "čistiti (kuću)",
  "to take a walk / go for a spin": "prošetati se",
  "maybe / if only / i wish": "možda / kad bi barem",
  "maybe, i'd love to (interjection)": "možda, rado bih (uzvik)",
  "adverb": "prilog",
  "conjunction": "veznik",
  "masculine noun": "imenica m. r.",
  "feminine noun": "imenica ž. r.",
  "interjection": "uzvik",
  "verb": "glagol",
  "noun": "imenica",
  "adjective": "pridjev",
  "preposition": "prijedlog",
  "pronoun": "zamjenica",
};

const ENGLISH_DETECTOR =
  /\b(the|is|are|was|were|am|you|your|my|his|her|our|they|their|and|but|with|for|from|this|that|these|those|what|where|when|how|who|which|have|has|had|would|could|should|will|can|not|don't|doesn't|i'm|it's|we're|also|too|very|a lot|mister|gentleman|madam|mrs|hello|good morning|thank you|please|you're welcome|always|mirror|free time|fitting room|espresso coffee|bar counter|to try|to clean|to take|adverb|conjunction|masculine noun|feminine noun|interjection)\b/i;

function looksEnglish(text: string | undefined | null): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (EXACT_GLOSS_MAP[trimmed.toLowerCase()]) return true;
  return ENGLISH_DETECTOR.test(trimmed);
}

interface TextSlot {
  get: () => string;
  set: (val: string) => void;
  context?: string;
}

function collectEnglishSlots(lesson: Lesson): TextSlot[] {
  const slots: TextSlot[] = [];

  const pushIfEnglish = (
    get: () => string | undefined,
    set: (val: string) => void,
    context?: string
  ) => {
    const val = get();
    if (!val || !looksEnglish(val)) return;
    const exact = EXACT_GLOSS_MAP[val.trim().toLowerCase()];
    if (exact) {
      set(exact);
      return;
    }
    slots.push({
      get: () => val,
      set,
      context,
    });
  };

  for (const v of lesson.vocabulary ?? []) {
    pushIfEnglish(
      () => v.english,
      (val) => {
        v.english = val;
      },
      `Italian: ${v.italian}`
    );
    pushIfEnglish(
      () => v.partOfSpeech,
      (val) => {
        v.partOfSpeech = val;
      }
    );
    pushIfEnglish(
      () => v.usageNote,
      (val) => {
        v.usageNote = val;
      }
    );
    pushIfEnglish(
      () => v.exampleEnglish,
      (val) => {
        v.exampleEnglish = val;
      },
      `Italian: ${v.exampleItalian}`
    );
  }

  const raw = lesson as unknown as {
    matchingPairs?: Array<{ italian: string; croatian: string }>;
  };
  for (const mp of raw.matchingPairs ?? []) {
    pushIfEnglish(
      () => mp.croatian,
      (val) => {
        mp.croatian = val;
      },
      `Italian: ${mp.italian}`
    );
  }

  if (lesson.dialogue) {
    pushIfEnglish(
      () => lesson.dialogue.setting,
      (val) => {
        lesson.dialogue.setting = val;
      }
    );
    for (const line of lesson.dialogue.lines ?? []) {
      pushIfEnglish(
        () => line.english,
        (val) => {
          line.english = val;
        },
        `Italian: ${line.italian}`
      );
      pushIfEnglish(
        () => line.note,
        (val) => {
          line.note = val;
        }
      );
      for (const tok of line.keyTokens ?? []) {
        pushIfEnglish(
          () => tok.partOfSpeech,
          (val) => {
            tok.partOfSpeech = val;
          }
        );
        pushIfEnglish(
          () => tok.contextualMeaning,
          (val) => {
            tok.contextualMeaning = val;
          },
          `Italian token: ${tok.surface}`
        );
        pushIfEnglish(
          () => tok.grammarNote,
          (val) => {
            tok.grammarNote = val;
          }
        );
      }
    }
  }

  for (const ex of lesson.grammarNote?.examples ?? []) {
    pushIfEnglish(
      () => ex.english,
      (val) => {
        ex.english = val;
      },
      `Italian: ${ex.italian}`
    );
  }

  for (const cd of lesson.clozeDrills ?? []) {
    pushIfEnglish(
      () => cd.englishTranslation,
      (val) => {
        cd.englishTranslation = val;
      },
      `Italian: ${cd.sentenceWithBlank.replace("___", cd.answer)}`
    );
    pushIfEnglish(
      () => cd.explanationEnglish,
      (val) => {
        cd.explanationEnglish = val;
      }
    );
    pushIfEnglish(
      () => cd.whyExplanation,
      (val) => {
        cd.whyExplanation = val;
      }
    );
  }

  for (const vd of lesson.verbDrills ?? []) {
    pushIfEnglish(
      () => vd.englishTranslation,
      (val) => {
        vd.englishTranslation = val;
      },
      `Italian: ${vd.contextSentenceWithBlank.replace("___", vd.conjugatedAnswer)}`
    );
    pushIfEnglish(
      () => vd.explanationEnglish,
      (val) => {
        vd.explanationEnglish = val;
      }
    );
    pushIfEnglish(
      () => vd.whyExplanation,
      (val) => {
        vd.whyExplanation = val;
      }
    );
  }

  for (const rc of lesson.activeRecallDrills ?? []) {
    pushIfEnglish(
      () => rc.englishCue,
      (val) => {
        rc.englishCue = val;
      },
      `Italian: ${rc.targetItalian}`
    );
    pushIfEnglish(
      () => rc.keyGrammarPoint,
      (val) => {
        rc.keyGrammarPoint = val;
      }
    );
  }

  if (lesson.productionTask) {
    pushIfEnglish(
      () => lesson.productionTask?.prompt,
      (val) => {
        if (lesson.productionTask) lesson.productionTask.prompt = val;
      }
    );
    pushIfEnglish(
      () => lesson.productionTask?.modelResponseEnglish,
      (val) => {
        if (lesson.productionTask) {
          lesson.productionTask.modelResponseEnglish = val;
        }
      },
      `Italian: ${lesson.productionTask.modelResponseItalian}`
    );
  }

  return slots;
}

const TranslationArraySchema = z.object({
  translations: z.array(z.string()),
});

async function translateBatchWithGemini(
  ai: GoogleGenAI,
  slots: TextSlot[]
): Promise<string[]> {
  const payload = slots.map((s, idx) => ({
    index: idx,
    englishText: s.get(),
    context: s.context ?? "",
  }));

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Translate each English item below into natural, idiomatic adult Croatian (hrvatski). Keep Italian words/examples intact if quoted inside a note. Return JSON { "translations": [...] } with the exact same length (${payload.length}) and order.\n\n${JSON.stringify(payload, null, 2)}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(TranslationArraySchema),
      temperature: 0.2,
    },
  });

  const text = response.text?.trim() ?? "";
  const parsed = TranslationArraySchema.parse(JSON.parse(text));
  if (parsed.translations.length !== slots.length) {
    throw new Error(
      `Expected ${slots.length} translations, got ${parsed.translations.length}`
    );
  }
  return parsed.translations;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const supabase = createClient(url, serviceKey);
  const ai = geminiKey ? new GoogleGenAI({ apiKey: geminiKey }) : null;

  const { data: rows, error } = await supabase
    .from("lessons")
    .select("id, content")
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);

  let updatedCount = 0;

  for (const row of rows ?? []) {
    const lesson = structuredClone(row.content) as Lesson;
    const beforeSnapshot = JSON.stringify(lesson);
    const slots = collectEnglishSlots(lesson);

    if (slots.length > 0) {
      if (!ai) {
        console.warn(
          `[skip gemini] ${row.id} still has ${slots.length} English slots (no GEMINI_API_KEY)`
        );
      } else {
        console.log(`[translating] ${row.id}: ${slots.length} slots...`);
        let translated: string[] = [];
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          try {
            translated = await translateBatchWithGemini(ai, slots);
            break;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if ((msg.includes("429") || msg.includes("503")) && attempt < 3) {
              console.warn(`[rate-limit/503] Waiting 10s before retry ${attempt + 1}...`);
              await new Promise((r) => setTimeout(r, 10_000));
            } else {
              throw err;
            }
          }
        }
        await new Promise((r) => setTimeout(r, 4500));
        slots.forEach((slot, i) => {
          const val = translated[i]?.trim();
          if (val) slot.set(val);
        });
      }
    }

    const afterSnapshot = JSON.stringify(lesson);
    if (beforeSnapshot !== afterSnapshot) {
      const { error: updateErr } = await supabase
        .from("lessons")
        .update({ content: lesson })
        .eq("id", row.id);

      if (updateErr) {
        console.error(`[error] Failed updating ${row.id}:`, updateErr.message);
      } else {
        updatedCount += 1;
        console.log(`[updated] ${row.id}`);
      }
    }
  }

  console.log(`Done. Updated ${updatedCount} lesson(s) in Supabase.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
