import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import * as z from "zod";
import {
  computeStoryWordCount,
  normalizeAndValidateStory,
  StorySchema,
  type Story,
  type StoryRegister,
} from "../lib/schemas/story";
import type { Database } from "../lib/supabase";
import type { CefrLevel } from "../lib/types";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const DEFAULT_MODEL =
  process.env.GEMINI_STORY_MODEL?.trim() || "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.5-flash";
const TERTIARY_MODEL = "gemini-3.5-flash-lite";
const STORIES_DIR = path.resolve(process.cwd(), "data", "generated", "stories");
const MAX_ATTEMPTS = 4;
const REQUEST_TIMEOUT_MS = 90_000;

function formatApiError(err: unknown): string {
  if (!err || typeof err !== "object") return String(err);
  const rec = err as Record<string, unknown>;
  const status = rec.status ?? rec.code ?? rec.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  return status !== undefined ? `[status ${String(status)}] ${msg}` : msg;
}

interface StoryBlueprint {
  storyId: string;
  cefrLevel: CefrLevel;
  title: string;
  targetWordRange: [number, number];
  targetSentenceRange: [number, number];
  validationWordBounds: [number, number];
  topicTag: string;
  register: StoryRegister;
  brief: string;
}

const STORY_BLUEPRINTS: readonly StoryBlueprint[] = [
  {
    storyId: "A1.S1",
    cefrLevel: "A1",
    title: "La volpe e l'uva",
    targetWordRange: [95, 130],
    targetSentenceRange: [9, 12],
    validationWordBounds: [90, 140],
    topicTag: "Basna",
    register: "neutral",
    brief: `
Adaptation of Aesop's classic fable ("La volpe e l'uva").
Grammar constraints: Present tense ONLY (presente indicativo) with basic high-frequency A1 vocabulary and clear sentences (~9–12 words each). No archaic forms.
Plot: A hungry fox walks through a sunny vineyard on a warm afternoon and spots a cluster of dark, ripe grapes hanging high on a pergola. She jumps once, twice, and three times, stretching with all her strength, yet cannot reach them. Tired and disappointed, she walks away calmly and tells herself the grapes are sour anyway.`,
  },
  {
    storyId: "A1.S2",
    cefrLevel: "A1",
    title: "La cicala e la formica",
    targetWordRange: [95, 130],
    targetSentenceRange: [9, 12],
    validationWordBounds: [90, 140],
    topicTag: "Basna",
    register: "neutral",
    brief: `
Adaptation of Aesop's classic fable ("La cicala e la formica").
Grammar constraints: Present tense ONLY (presente indicativo) with basic high-frequency A1 vocabulary and clear sentences (~9–12 words each). No archaic forms.
Plot: All summer long, the cicada sings happily in the warm sun while the small ant carries heavy grains of wheat to her house every day. When winter arrives with cold wind and snow, the cicada has no food and knocks on the ant's door. The ant asks what she did all summer and reminds her that work comes before song.`,
  },
  {
    storyId: "A2.S1",
    cefrLevel: "A2",
    title: "Pinocchio: Il pezzo di legno che ride",
    targetWordRange: [170, 215],
    targetSentenceRange: [13, 16],
    validationWordBounds: [160, 230],
    topicTag: "Talijanski klasik",
    register: "neutral",
    brief: `
Faithful A2 adaptation of Chapter 1 of Carlo Collodi's "Le avventure di Pinocchio".
Grammar constraints: Contemporary A2 Italian using 'passato prossimo' (events) and 'imperfetto' (descriptions, ongoing states). No archaic Tuscan forms.
Plot: Once upon a time, the old carpenter Mastro Antonio (called Mastro Ciliegia because of his shiny red nose) found a simple piece of firewood in his workshop. Just as he picked up his axe to shape a table leg, a tiny voice begged him not to hit too hard. Astonished, Mastro Ciliegia looked around the empty room, wondered where the voice came from, and then heard the piece of wood laugh when he tried to plane it.`,
  },
  {
    storyId: "A2.S2",
    cefrLevel: "A2",
    title: "Giovannino senza paura",
    targetWordRange: [170, 215],
    targetSentenceRange: [13, 16],
    validationWordBounds: [160, 230],
    topicTag: "Talijanska bajka",
    register: "neutral",
    brief: `
Faithful A2 adaptation of the traditional Italian folktale "Giovannino senza paura" (collected by Italo Calvino).
Grammar constraints: Contemporary A2 Italian using 'passato prossimo' and 'imperfetto', with clear dialogue and natural connectors.
Plot: A fearless boy named Giovannino traveled the world seeking to discover what fear felt like. One evening, he arrived at an inn where everyone warned him about a haunted palace nearby. Giovannino spent the night alone in the palace cooking dinner by the fire. At midnight, a voice called down the chimney and pieces of a giant fell onto the floor, yet Giovannino stayed calm, invited the giant to eat, and won the palace's treasure.`,
  },
  {
    storyId: "B1.S1",
    cefrLevel: "B1",
    title: "Pinocchio, il Gatto e la Volpe",
    targetWordRange: [265, 320],
    targetSentenceRange: [16, 20],
    validationWordBounds: [250, 340],
    topicTag: "Talijanski klasik",
    register: "neutral",
    brief: `
Faithful B1 adaptation of the iconic encounter between Pinocchio, the Fox, and the Cat from Carlo Collodi's "Le avventure di Pinocchio".
Grammar constraints: Varied indicative tenses, direct/indirect object pronouns ('glieli', 'lo', 'gli'), and at least 3 natural introductory 'congiuntivo presente' clauses (e.g. 'credo che sia...', 'sembra che abbiano...', 'prima che faccia notte').
Plot: Proudly carrying four gold coins given to him by Mangiafoco to bring home to Geppetto, Pinocchio met a lame Fox and a blind Cat along the road. Pretending to be honest friends, the pair convinced the naive puppet not to go straight home, promising that if he buried his coins in the Field of Miracles ('il Campo dei Miracoli'), a money tree would grow overnight. Ignoring the Talking Cricket's warning, Pinocchio followed them toward the Osteria del Gambero Rosso.`,
  },
  {
    storyId: "B1.S2",
    cefrLevel: "B1",
    title: "La giara",
    targetWordRange: [265, 320],
    targetSentenceRange: [16, 20],
    validationWordBounds: [250, 340],
    topicTag: "Talijanska novela",
    register: "neutral",
    brief: `
Faithful B1 adaptation of Luigi Pirandello's famous Sicilian short story "La giara".
Grammar constraints: Contemporary B1 Italian with varied past tenses, direct/indirect pronouns, and introductory 'congiuntivo' clauses. Authentic Sicilian rural flavor.
Plot: Don Lollò Zirafa, a litigious Sicilian landowner obsessed with his olive harvest, bought a huge terracotta jar ('giara') that mysteriously cracked in half. He summoned Zi' Dima Licasi, a clever old tinker who claimed his special glue could mend anything. Zi' Dima climbed inside the jar to seal it from within—only to realize, once the glue hardened, that the neck was too narrow for him to get out. Refusing to break his precious jar, Don Lollò had to watch Zi' Dima calmly smoke his pipe inside it.`,
  },
  {
    storyId: "B2.S1",
    cefrLevel: "B2",
    title: "Andreuccio da Perugia",
    targetWordRange: [340, 395],
    targetSentenceRange: [17, 21],
    validationWordBounds: [320, 420],
    topicTag: "Talijanski klasik",
    register: "neutral",
    brief: `
Faithful B2 adaptation of Giovanni Boccaccio's Decameron tale "Andreuccio da Perugia" (Day II, Story 5).
Grammar constraints: Rich natural literary contemporary Italian with 'congiuntivo imperfetto/presente', at least one 'periodo ipotetico', and idiomatic phrasing.
Plot: A naive young horse dealer named Andreuccio traveled from Perugia to Naples with five hundred gold florins, flashing his purse carelessly in the market. A cunning Sicilian woman noticed his wealth, lured him to her house by pretending to be his long-lost half-sister, and invited him to stay the night. After falling through a loose trapdoor into a dark alley and losing his money, Andreuccio was dragged into a midnight cathedral robbery by two thieves—yet through sheer luck and quick thinking inside the tomb, he escaped with a priceless ruby ring.`,
  },
  {
    storyId: "B2.S2",
    cefrLevel: "B2",
    title: "I promessi sposi: Don Abbondio e i bravi",
    targetWordRange: [345, 400],
    targetSentenceRange: [19, 23],
    validationWordBounds: [320, 420],
    topicTag: "Talijanska književnost",
    register: "formal",
    brief: `
Faithful B2 adaptation of the opening scene of Alessandro Manzoni's "I promessi sposi" (Chapter 1: Don Abbondio's walk and encounter with the bravi).
Grammar constraints: Refined natural literary Italian with 'congiuntivo', 'periodo ipotetico', nuanced psychological vocabulary, and atmospheric description of Lake Como ('quel ramo del lago di Como').
Plot: On the evening of November 7, 1628, the timid parish priest Don Abbondio was strolling quietly along a narrow stone path above Lake Como, reciting his breviary, when he spotted two armed ruffians ('i bravi') waiting for him at a bend in the road. Realizing too late that he could not turn back without arousing suspicion, he braced himself as they stepped forward and delivered a chilling order in the name of Don Rodrigo: tomorrow's wedding between Renzo Tramaglino and Lucia Mondella must never take place.`,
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

const STORY_JSON_SCHEMA = sanitizeJsonSchema(
  z.toJSONSchema(StorySchema) as JsonSchemaObject
);

const SYSTEM_INSTRUCTION = `You are an acclaimed Italian graded-reader author writing faithful, engaging CEFR-graded adaptations (A1–B2) of classic literature, folktales, and fables with native Croatian glosses and translations.

Strict authoring rules:
1. Return valid JSON matching the provided JSON Schema.
2. Use the EXACT storyId, cefrLevel, title, topicTag, and register requested.
3. Hit the requested Italian word-count target closely across sentences[].italian.
4. Write ALL non-Italian fields—sentences[].englishTranslation (natural Croatian sentence translation), EVERY token.contextualMeaning (Croatian meaning, e.g. "ljeto", "mrav"), token.grammarNote (concise Croatian grammar note), and ALL comprehensionQuestions[] (question, 4 options, and explanationEnglish)—directly in natural, idiomatic adult Croatian.
5. For EVERY sentence in sentences[], populate tokens[] generously (5 to 9 tokens per sentence) covering almost all content words (verbs, nouns, adjectives, key adverbs/connectors). Each token.surface MUST appear verbatim as a substring inside sentence.italian, and token.lemma MUST be the lowercase Italian dictionary base form without leading articles (e.g., 'camminare', 'volpe', 'uva').
6. Provide 3 to 4 thoughtful comprehensionQuestions in Croatian, each with 4 Croatian options, an accurate 0-based correctIndex (0..3), and a concise Croatian explanation in explanationEnglish.`;

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b503\b|\b502\b|\b504\b|\b429\b|UNAVAILABLE|high demand|overloaded|timeout|aborted|fetch failed/i.test(
    msg
  );
}

let preferFallbackModel = false;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelayMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/retry in (\d+(?:\.\d+)?)s/i);
  if (match) {
    return Math.ceil(Number(match[1]) * 1000) + 1500;
  }
  return 15_000;
}

async function generateSingleStory(
  ai: GoogleGenAI,
  blueprint: StoryBlueprint
): Promise<{ story: Story; wordCount: number }> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const retryNote =
      attempt > 1 && lastError instanceof Error
        ? `\n\nCRITICAL — PREVIOUS ATTEMPT FAILED VALIDATION: ${lastError.message}\nAdjust sentence count/length so the total Italian word count falls strictly within ${blueprint.validationWordBounds[0]}–${blueprint.validationWordBounds[1]} words (target ${blueprint.targetWordRange[0]}–${blueprint.targetWordRange[1]} words).`
        : "";

    const prompt = `Generate a complete Italian graded-reader adaptation as JSON with these exact fields:
- storyId: "${blueprint.storyId}"
- cefrLevel: "${blueprint.cefrLevel}"
- title: "${blueprint.title}"
- topicTag: "${blueprint.topicTag}"
- register: "${blueprint.register}"
- REQUIRED SENTENCE COUNT: ${blueprint.targetSentenceRange[0]} to ${blueprint.targetSentenceRange[1]} full Italian sentences in sentences[].
- REQUIRED TOTAL ITALIAN WORD COUNT across sentences[].italian: ${blueprint.targetWordRange[0]}–${blueprint.targetWordRange[1]} words (MUST be strictly between ${blueprint.validationWordBounds[0]} and ${blueprint.validationWordBounds[1]} words).

Story brief:
${blueprint.brief.trim()}

Ensure every sentence has 5–9 rich tokens[] matching exact substrings in sentence.italian with Croatian contextualMeaning & grammarNote, Croatian sentence translations in englishTranslation, and 4 comprehensionQuestions in Croatian.${retryNote}`;

    const callModel = async (modelId: string) => {
      const isGemini4 = modelId.startsWith("gemini-4-");
      return ai.interactions.create({
        model: modelId,
        system_instruction: SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        generation_config: isGemini4
          ? { thinking_level: "medium", temperature: 0.55 }
          : { temperature: 0.55 },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: STORY_JSON_SCHEMA,
        },
      });
    };

    try {
      let interaction;
      const activePrimary = preferFallbackModel ? FALLBACK_MODEL : DEFAULT_MODEL;
      try {
        interaction = await Promise.race([
          callModel(activePrimary),
          new Promise<never>((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new Error(
                    `timeout after ${REQUEST_TIMEOUT_MS}ms waiting for ${activePrimary}`
                  )
                ),
              REQUEST_TIMEOUT_MS
            )
          ),
        ]);
      } catch (err) {
        if (activePrimary !== FALLBACK_MODEL && isTransientCapacityError(err)) {
          preferFallbackModel = true;
          console.warn(
            `  [${blueprint.storyId}] ${activePrimary} failed (${formatApiError(err)}); switching to ${FALLBACK_MODEL}...`
          );
          try {
            interaction = await Promise.race([
              callModel(FALLBACK_MODEL),
              new Promise<never>((_, reject) =>
                setTimeout(
                  () =>
                    reject(
                      new Error(
                        `timeout after ${REQUEST_TIMEOUT_MS}ms waiting for ${FALLBACK_MODEL}`
                      )
                    ),
                  REQUEST_TIMEOUT_MS
                )
              ),
            ]);
          } catch (fbErr) {
            if (isTransientCapacityError(fbErr)) {
              console.warn(
                `  [${blueprint.storyId}] ${FALLBACK_MODEL} failed (${formatApiError(fbErr)}); switching to ${TERTIARY_MODEL}...`
              );
              interaction = await Promise.race([
                callModel(TERTIARY_MODEL),
                new Promise<never>((_, reject) =>
                  setTimeout(
                    () =>
                      reject(
                        new Error(
                          `timeout after ${REQUEST_TIMEOUT_MS}ms waiting for ${TERTIARY_MODEL}`
                        )
                      ),
                    REQUEST_TIMEOUT_MS
                  )
                ),
              ]);
            } else {
              throw fbErr;
            }
          }
        } else {
          throw err;
        }
      }

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error("Empty output_text returned from Gemini.");
      }

      const parsed = StorySchema.parse(JSON.parse(rawText));
      // Enforce exact curated title & topicTag if model subtly altered punctuation
      parsed.title = blueprint.title;
      parsed.topicTag = blueprint.topicTag;

      return normalizeAndValidateStory(parsed, {
        storyId: blueprint.storyId,
        cefrLevel: blueprint.cefrLevel,
        minWords: blueprint.validationWordBounds[0],
        maxWords: blueprint.validationWordBounds[1],
      });
    } catch (err) {
      lastError = err;
      const msg = formatApiError(err);
      console.warn(
        `  [Attempt ${attempt}/${MAX_ATTEMPTS}] ${blueprint.storyId} error:`,
        msg
      );
      if (/429|rate limit/i.test(msg) && attempt < MAX_ATTEMPTS) {
        const waitMs = getRetryDelayMs(err);
        console.log(
          `  [${blueprint.storyId}] Waiting ${Math.round(waitMs / 1000)}s for rate limit...`
        );
        await sleep(waitMs);
      } else if (isTransientCapacityError(err) && attempt < MAX_ATTEMPTS) {
        console.log(`  [${blueprint.storyId}] Transient capacity issue; retrying in 6s...`);
        await sleep(6000);
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Failed to generate ${blueprint.storyId}.`);
}

async function loadCachedStory(
  blueprint: StoryBlueprint
): Promise<{ story: Story; wordCount: number } | null> {
  const filePath = path.join(STORIES_DIR, `${blueprint.storyId}.json`);
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = StorySchema.parse(JSON.parse(raw));
    if (parsed.title !== blueprint.title) {
      return null;
    }
    return normalizeAndValidateStory(parsed, {
      storyId: blueprint.storyId,
      cefrLevel: blueprint.cefrLevel,
      minWords: blueprint.validationWordBounds[0],
      maxWords: blueprint.validationWordBounds[1],
    });
  } catch {
    return null;
  }
}

async function loadAllLocalStories(): Promise<
  Array<{ story: Story; wordCount: number }>
> {
  const entries = await readdir(STORIES_DIR, { withFileTypes: true });
  const jsonFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => e.name)
    .sort();

  if (jsonFiles.length === 0) {
    throw new Error(`No *.json story files found in ${STORIES_DIR}.`);
  }

  const results: Array<{ story: Story; wordCount: number }> = [];
  for (const fileName of jsonFiles) {
    const filePath = path.join(STORIES_DIR, fileName);
    const raw = await readFile(filePath, "utf8");
    const parsed = StorySchema.parse(JSON.parse(raw));
    const blueprint = STORY_BLUEPRINTS.find((b) => b.storyId === parsed.storyId);
    const validated = normalizeAndValidateStory(parsed, {
      storyId: parsed.storyId,
      cefrLevel: parsed.cefrLevel,
      minWords: blueprint?.validationWordBounds[0],
      maxWords: blueprint?.validationWordBounds[1],
    });
    results.push(validated);
  }
  return results;
}

async function main() {
  const seedOnly = process.argv.includes("--seed-only");
  const reuseCache = process.argv.includes("--reuse-cache");
  const force = process.argv.includes("--force");
  const shouldReset = process.argv.includes("--reset");
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (!seedOnly && !geminiApiKey && !reuseCache) {
    throw new Error("Missing GEMINI_API_KEY in .env.local.");
  }

  await mkdir(STORIES_DIR, { recursive: true });

  const generated: Array<{ story: Story; wordCount: number }> = [];

  if (seedOnly) {
    console.log(
      `Seeding stories directly from ${path.relative(process.cwd(), STORIES_DIR)}/*.json (--seed-only, no Gemini API calls)...`
    );
    const localStories = await loadAllLocalStories();
    for (const item of localStories) {
      console.log(
        `✓ Loaded ${item.story.storyId} (${item.wordCount} words, ${item.story.sentences.length} sentences) — "${item.story.title}"`
      );
      generated.push(item);
    }
  } else {
    const ai = geminiApiKey
      ? new GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { timeout: REQUEST_TIMEOUT_MS },
        })
      : null;

    console.log(
      `Preparing ${STORY_BLUEPRINTS.length} curated classic Italian stories (primary model: ${DEFAULT_MODEL}, timeout: ${REQUEST_TIMEOUT_MS}ms)...`
    );

    for (const blueprint of STORY_BLUEPRINTS) {
      if (!force) {
        const existing = await loadCachedStory(blueprint);
        if (existing) {
          console.log(
            `✓ Skipping ${blueprint.storyId} (already on disk: ${existing.wordCount} words) — "${existing.story.title}"`
          );
          generated.push(existing);
          continue;
        }
      }

      if (reuseCache) {
        const cached = await loadCachedStory(blueprint);
        if (cached) {
          console.log(
            `✓ Loaded cached ${blueprint.storyId} (${cached.wordCount} words) — "${cached.story.title}"`
          );
          generated.push(cached);
          continue;
        }
      }

      if (!ai) {
        throw new Error(
          `Cannot generate ${blueprint.storyId} without GEMINI_API_KEY.`
        );
      }

      console.log(
        `→ Generating ${blueprint.storyId} (${blueprint.cefrLevel}, "${blueprint.title}", target ${blueprint.targetWordRange[0]}–${blueprint.targetWordRange[1]} words)...`
      );
      const result = await generateSingleStory(ai, blueprint);

      const outPath = path.join(STORIES_DIR, `${blueprint.storyId}.json`);
      await writeFile(
        outPath,
        `${JSON.stringify(result.story, null, 2)}\n`,
        "utf8"
      );
      console.log(
        `✓ Saved ${blueprint.storyId} (${result.wordCount} words, ${result.story.sentences.length} sentences) -> ${path.relative(process.cwd(), outPath)}`
      );
      generated.push(result);
      await sleep(2500);
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      `Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local. All ${STORY_BLUEPRINTS.length} story JSON backups have been saved to data/generated/stories/. Add SUPABASE_SERVICE_ROLE_KEY to .env.local and run \`npx tsx scripts/generate-stories.ts --reuse-cache --reset\` to replace old stories in Supabase.`
    );
  }

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (shouldReset) {
    console.log(
      "Clearing old shared classic stories (user_id IS NULL, preserving user-imported stories, known_words, and srs_cards)..."
    );
    const { error: delStoriesError } = await supabase
      .from("stories")
      .delete()
      .is("user_id", null);
    if (delStoriesError) {
      throw new Error(
        `Failed to clear old shared stories: ${delStoriesError.message}`
      );
    }
  }

  const storyRows: Database["public"]["Tables"]["stories"]["Insert"][] =
    generated.map(({ story, wordCount }) => ({
      id: story.storyId,
      user_id: null,
      cefr_level: story.cefrLevel,
      title: story.title,
      topic_tag: story.topicTag,
      register: story.register,
      word_count: computeStoryWordCount(story) || wordCount,
      source_type: "classic",
      cover_image: `/images/stories/${story.storyId}.svg`,
      content: story,
    }));

  console.log(`Upserting ${storyRows.length} classic stories into public.stories...`);
  const { error: upsertError } = await supabase
    .from("stories")
    .upsert(storyRows, { onConflict: "id" });

  if (upsertError) {
    throw new Error(`Failed to upsert stories: ${upsertError.message}`);
  }

  const { data: verified, error: verifyError } = await supabase
    .from("stories")
    .select("id, cefr_level, title, topic_tag, register, word_count")
    .order("id");

  if (verifyError) {
    throw new Error(`Failed to verify stories: ${verifyError.message}`);
  }

  console.log("\n✓ Verified seeded classic stories in Supabase:");
  console.table(verified);
}

main().catch((err) => {
  console.error("\nStory seed script note:", err instanceof Error ? err.message : err);
  process.exit(1);
});
