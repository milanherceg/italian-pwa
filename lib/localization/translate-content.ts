import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODELS } from "@/lib/gemini";
import type { Lesson } from "@/lib/schemas/lesson";
import type { LocalizedModuleOverlay } from "@/lib/schemas/localize";
import type { Story } from "@/lib/schemas/story";
import type { NativeLanguage } from "@/lib/settings";

const DEFAULT_CHUNK_SIZE = 50;
const DEFAULT_TEMPERATURE = 0.15;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_BACKOFF_MS = 2500;

export interface ModuleLocalizationInput {
  id: string;
  title: string;
  grammarFocus: string;
  lexicalFocus: string;
  lessons: Array<{
    id: string;
    title: string;
    objective: string;
  }>;
}

export interface TranslateFlatMapOptions {
  targetLang?: NativeLanguage;
  extraInstruction?: string;
  chunkSize?: number;
  delayMs?: number;
  maxRetries?: number;
  apiKey?: string;
}

interface StringSlot {
  key: string;
  text: string;
  apply: (translated: string) => void;
}

class SlotCollector {
  private slots: StringSlot[] = [];

  add(text: string | undefined | null, apply: (translated: string) => void): void {
    if (typeof text !== "string" || text.trim().length === 0) return;
    const key = String(this.slots.length);
    this.slots.push({ key, text, apply });
  }

  toMap(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const slot of this.slots) {
      map[slot.key] = slot.text;
    }
    return map;
  }

  applyTranslations(translatedMap: Record<string, string>): void {
    for (const slot of this.slots) {
      const value = translatedMap[slot.key];
      if (typeof value === "string" && value.trim().length > 0) {
        slot.apply(value.trim());
      }
    }
  }

  get size(): number {
    return this.slots.length;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /\b(429|502|503|504)\b|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|high demand|rate limit/i.test(
    msg
  );
}

function parseJsonObjectResponse(rawText: string): Record<string, string> {
  let cleaned = rawText.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  const parsed: unknown = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Gemini returned a non-object JSON response.");
  }

  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === "string") {
      out[k] = v;
    } else if (v !== null && v !== undefined) {
      out[k] = String(v);
    }
  }
  return out;
}

function getGeminiAi(apiKey?: string): GoogleGenAI {
  const key = (apiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!key) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }
  return new GoogleGenAI({ apiKey: key });
}

async function callGeminiTranslateChunk(
  ai: GoogleGenAI,
  chunk: Record<string, string>,
  targetLang: NativeLanguage,
  extraInstruction: string | undefined,
  maxRetries: number
): Promise<Record<string, string>> {
  const targetLabel =
    targetLang === "hr"
      ? "natural, concise adult Croatian"
      : "natural, concise adult English";

  const systemInstruction = `You are a precise, native ${targetLang === "hr" ? "Croatian" : "English"} translator and Italian pedagogy editor.
Translate EVERY string value of the provided JSON object into ${targetLabel}, including single-word vocabulary glosses (e.g. "summer" -> "ljeto", "ant" -> "mrav"), short phrases, topic tags, and grammatical labels/notes (e.g. "feminine noun" -> "imenica ženskog roda", "present indicative, 3rd sg." -> "prezent indikativa, 3. l. jd.").
CRITICAL RULES:
- Return ONLY a JSON object with the EXACT SAME numeric string keys as the input.
- Do NOT leave English words or grammar labels untranslated when translating to Croatian.
- Preserve markdown formatting (bold, italics, backticks) if present.
- NEVER translate Italian words, phrases, or examples inside quotes or italics, and NEVER alter blanks ('___').
- Use idiomatic adult phrasing (no literal or robotic wording).${extraInstruction ? `\n- ${extraInstruction}` : ""}`;

  const prompt = `Translate every value in this JSON map:\n${JSON.stringify(chunk)}`;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: DEFAULT_TEMPERATURE,
          responseMimeType: "application/json",
        },
      });

      const rawText = response.text;
      if (!rawText || !rawText.trim()) {
        throw new Error("Gemini returned empty text for translation chunk.");
      }

      return parseJsonObjectResponse(rawText);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        const backoff = DEFAULT_BASE_BACKOFF_MS * Math.pow(2, attempt);
        await sleep(backoff);
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Translation chunk failed.");
}

function assertNotUntranslated(
  source: Record<string, string>,
  translated: Record<string, string>,
  targetLang: NativeLanguage
): void {
  if (targetLang !== "hr") return;
  const entries = Object.entries(source);
  const longEntries = entries.filter(([, val]) => val.trim().length >= 18);
  if (longEntries.length >= 5) {
    let identicalCount = 0;
    for (const [key, srcVal] of longEntries) {
      const trVal = translated[key] ?? "";
      if (trVal.trim().toLowerCase() === srcVal.trim().toLowerCase()) {
        identicalCount += 1;
      }
    }

    if (identicalCount / longEntries.length > 0.8) {
      throw new Error(
        `Translation verification failed: ${identicalCount}/${longEntries.length} long strings remained identical to English.`
      );
    }
  }

  const wordEntries = entries.filter(([, val]) => {
    const trimmed = val.trim();
    return trimmed.length >= 4 && /[a-z]/i.test(trimmed);
  });
  if (wordEntries.length >= 10) {
    let identicalWords = 0;
    for (const [key, srcVal] of wordEntries) {
      const trVal = translated[key] ?? "";
      if (trVal.trim().toLowerCase() === srcVal.trim().toLowerCase()) {
        identicalWords += 1;
      }
    }

    if (identicalWords / wordEntries.length > 0.75) {
      throw new Error(
        `Translation verification failed: ${identicalWords}/${wordEntries.length} strings remained identical to English.`
      );
    }
  }
}

/**
 * Translates a flat indexed string map (`{ "0": "...", "1": "..." }`) in clean
 * chunks of ~50 strings using `gemini-3.5-flash-lite`, retrying any missing
 * keys once before failing.
 */
export async function translateFlatStringMap(
  sourceMap: Record<string, string>,
  options: TranslateFlatMapOptions = {}
): Promise<Record<string, string>> {
  const entries = Object.entries(sourceMap);
  if (entries.length === 0) return {};

  const targetLang = options.targetLang ?? "hr";
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const delayMs = options.delayMs ?? 0;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const ai = getGeminiAi(options.apiKey);

  const result: Record<string, string> = {};

  for (let i = 0; i < entries.length; i += chunkSize) {
    if (i > 0 && delayMs > 0) {
      await sleep(delayMs);
    }

    const slice = entries.slice(i, i + chunkSize);
    const chunkObj: Record<string, string> = Object.fromEntries(slice);

    const translatedChunk = await callGeminiTranslateChunk(
      ai,
      chunkObj,
      targetLang,
      options.extraInstruction,
      maxRetries
    );

    const missingEntries: Array<[string, string]> = [];
    for (const [key, originalVal] of slice) {
      const tr = translatedChunk[key];
      if (typeof tr === "string" && tr.trim().length > 0) {
        result[key] = tr.trim();
      } else {
        missingEntries.push([key, originalVal]);
      }
    }

    if (missingEntries.length > 0) {
      if (delayMs > 0) {
        await sleep(Math.min(delayMs, 1500));
      }
      const retryObj: Record<string, string> =
        Object.fromEntries(missingEntries);
      const retried = await callGeminiTranslateChunk(
        ai,
        retryObj,
        targetLang,
        options.extraInstruction,
        maxRetries
      );

      const stillMissing: string[] = [];
      for (const [key] of missingEntries) {
        const tr = retried[key];
        if (typeof tr === "string" && tr.trim().length > 0) {
          result[key] = tr.trim();
        } else {
          stillMissing.push(key);
        }
      }

      if (stillMissing.length > 0) {
        throw new Error(
          `Translation failed: missing keys after retry (${stillMissing.join(", ")}).`
        );
      }
    }
  }

  assertNotUntranslated(sourceMap, result, targetLang);
  return result;
}

/**
 * Translates one or more curriculum modules (plus their lesson titles and
 * objectives) using flat-map extraction and deterministic injection.
 */
export async function translateModulesBatch(
  modules: ModuleLocalizationInput[],
  options: TranslateFlatMapOptions = {}
): Promise<LocalizedModuleOverlay[]> {
  if (modules.length === 0) return [];

  const cloned: LocalizedModuleOverlay[] = structuredClone(modules);
  const collector = new SlotCollector();

  for (const mod of cloned) {
    collector.add(mod.title, (v) => {
      mod.title = v;
    });
    collector.add(mod.grammarFocus, (v) => {
      mod.grammarFocus = v;
    });
    collector.add(mod.lexicalFocus, (v) => {
      mod.lexicalFocus = v;
    });
    for (const lesson of mod.lessons) {
      collector.add(lesson.title, (v) => {
        lesson.title = v;
      });
      collector.add(lesson.objective, (v) => {
        lesson.objective = v;
      });
    }
  }

  const translatedMap = await translateFlatStringMap(collector.toMap(), options);
  collector.applyTranslations(translatedMap);
  return cloned;
}

/**
 * Translates ONLY English instructional and translation fields of a Lesson into
 * Croatian (or targetLang) while keeping every Italian field, lemma, surface,
 * blank ('___'), answer, distractor, and ID 100% untouched.
 */
export async function translateLessonContent(
  baseLesson: Lesson,
  options: TranslateFlatMapOptions = {}
): Promise<Lesson> {
  const cloned: Lesson = structuredClone(baseLesson);
  const collector = new SlotCollector();

  // Meta
  collector.add(cloned.meta.title, (v) => {
    cloned.meta.title = v;
  });
  collector.add(cloned.meta.objective, (v) => {
    cloned.meta.objective = v;
  });

  // Grammar Note
  collector.add(cloned.grammarNote.headline, (v) => {
    cloned.grammarNote.headline = v;
  });
  collector.add(cloned.grammarNote.conciseRule, (v) => {
    cloned.grammarNote.conciseRule = v;
  });
  collector.add(cloned.grammarNote.patternFormula, (v) => {
    cloned.grammarNote.patternFormula = v;
  });
  for (const row of cloned.grammarNote.patternTable) {
    collector.add(row.cue, (v) => {
      row.cue = v;
    });
  }
  cloned.grammarNote.commonTraps.forEach((trap, idx) => {
    collector.add(trap, (v) => {
      cloned.grammarNote.commonTraps[idx] = v;
    });
  });
  for (const ex of cloned.grammarNote.examples) {
    collector.add(ex.english, (v) => {
      ex.english = v;
    });
  }

  // Vocabulary
  for (const item of cloned.vocabulary) {
    collector.add(item.english, (v) => {
      item.english = v;
    });
    collector.add(item.partOfSpeech, (v) => {
      item.partOfSpeech = v;
    });
    collector.add(item.usageNote, (v) => {
      item.usageNote = v;
    });
    collector.add(item.exampleEnglish, (v) => {
      item.exampleEnglish = v;
    });
  }

  // Dialogue
  collector.add(cloned.dialogue.setting, (v) => {
    cloned.dialogue.setting = v;
  });
  for (const line of cloned.dialogue.lines) {
    collector.add(line.english, (v) => {
      line.english = v;
    });
    collector.add(line.note, (v) => {
      line.note = v;
    });
    for (const tok of line.keyTokens) {
      collector.add(tok.partOfSpeech, (v) => {
        tok.partOfSpeech = v;
      });
      collector.add(tok.contextualMeaning, (v) => {
        tok.contextualMeaning = v;
      });
      collector.add(tok.grammarNote, (v) => {
        tok.grammarNote = v;
      });
    }
  }

  // Cloze & Verb Drills
  for (const drill of cloned.clozeDrills) {
    collector.add(drill.englishTranslation, (v) => {
      drill.englishTranslation = v;
    });
    collector.add(drill.explanationEnglish, (v) => {
      drill.explanationEnglish = v;
    });
  }
  for (const drill of cloned.verbDrills) {
    collector.add(drill.englishTranslation, (v) => {
      drill.englishTranslation = v;
    });
    collector.add(drill.explanationEnglish, (v) => {
      drill.explanationEnglish = v;
    });
  }

  // Active Recall Drills
  for (const drill of cloned.activeRecallDrills) {
    collector.add(drill.englishCue, (v) => {
      drill.englishCue = v;
    });
    collector.add(drill.keyGrammarPoint, (v) => {
      drill.keyGrammarPoint = v;
    });
  }

  // Production Task
  collector.add(cloned.productionTask.prompt, (v) => {
    cloned.productionTask.prompt = v;
  });
  cloned.productionTask.targetStructures.forEach((struct, idx) => {
    collector.add(struct, (v) => {
      cloned.productionTask.targetStructures[idx] = v;
    });
  });
  collector.add(cloned.productionTask.modelResponseEnglish, (v) => {
    cloned.productionTask.modelResponseEnglish = v;
  });

  const translatedMap = await translateFlatStringMap(collector.toMap(), options);
  collector.applyTranslations(translatedMap);
  return cloned;
}

/**
 * Translates ONLY English fields of a Story (`topicTag`, `sentences[].english`,
 * `tokens[].contextualMeaning`, `tokens[].grammarNote`, and
 * `comprehensionQuestions[]`) while keeping every Italian title, sentence,
 * token surface/lemma, and `correctIndex` 100% untouched.
 */
export async function translateStoryContent(
  baseStory: Story,
  options: TranslateFlatMapOptions = {}
): Promise<Story> {
  const cloned: Story = structuredClone(baseStory);
  const collector = new SlotCollector();

  collector.add(cloned.topicTag, (v) => {
    cloned.topicTag = v;
  });

  for (const sent of cloned.sentences) {
    collector.add(sent.english, (v) => {
      sent.english = v;
    });
    for (const tok of sent.tokens) {
      collector.add(tok.contextualMeaning, (v) => {
        tok.contextualMeaning = v;
      });
      collector.add(tok.grammarNote, (v) => {
        tok.grammarNote = v;
      });
    }
  }

  for (const q of cloned.comprehensionQuestions) {
    collector.add(q.question, (v) => {
      q.question = v;
    });
    q.options.forEach((opt, idx) => {
      collector.add(opt, (v) => {
        q.options[idx] = v;
      });
    });
    collector.add(q.explanationEnglish, (v) => {
      q.explanationEnglish = v;
    });
  }

  const translatedMap = await translateFlatStringMap(collector.toMap(), options);
  collector.applyTranslations(translatedMap);
  return cloned;
}
