import { GoogleGenAI } from "@google/genai";
import * as z from "zod";
import { CEFR_LEVELS } from "@/lib/types";

/**
 * Current Gemini API model identifiers (Interactions API v1).
 */
export const GEMINI_MODELS = {
  /** Balanced multimodal & structured Italian instruction (1M context) */
  DEFAULT: "gemini-4-hydrogen",
  /** High-frequency, low-latency lexical glosses and morphology tags */
  FAST: "gemini-3.5-flash-lite",
  /** Deeper grammatical nuance and B1–B2 register coaching */
  REASONING: "gemini-4-neon",
} as const;

export type GeminiModelId =
  | (typeof GEMINI_MODELS)[keyof typeof GEMINI_MODELS]
  | (string & {});

export type JsonSchemaObject = Record<string, unknown>;

let cachedClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/**
 * Returns a singleton server-side GoogleGenAI client.
 * Never import this module in Client Components (`server-only` enforces this).
 */
export function getGeminiClient(): GoogleGenAI {
  if (typeof window !== "undefined") {
    throw new Error("lib/gemini.ts must only be called on the server.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY environment variable. Copy .env.local.example to .env.local and add your Gemini API key."
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }

  return cachedClient;
}

/**
 * Recursively strips JSON Schema meta keys (such as `$schema`) that are not
 * needed by the Gemini Structured Outputs schema validator.
 */
export function sanitizeJsonSchemaForGemini(
  schema: JsonSchemaObject
): JsonSchemaObject {
  const clean: JsonSchemaObject = {};

  for (const [key, value] of Object.entries(schema)) {
    if (key === "$schema") {
      continue;
    }

    if (Array.isArray(value)) {
      clean[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? sanitizeJsonSchemaForGemini(item as JsonSchemaObject)
          : item
      );
    } else if (value && typeof value === "object") {
      clean[key] = sanitizeJsonSchemaForGemini(value as JsonSchemaObject);
    } else {
      clean[key] = value;
    }
  }

  return clean;
}

/**
 * Converts a Zod v4 schema into a Gemini-compatible JSON Schema object.
 */
export function zodToGeminiJsonSchema(schema: z.ZodType): JsonSchemaObject {
  const rawJsonSchema = z.toJSONSchema(schema) as JsonSchemaObject;
  return sanitizeJsonSchemaForGemini(rawJsonSchema);
}

export type GeminiThinkingLevel = "low" | "medium" | "high";

export type GeminiMultimodalInputPart =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: string };

export interface StructuredJsonSchemaRequest<T> {
  prompt: string | GeminiMultimodalInputPart[];
  jsonSchema: JsonSchemaObject;
  parse?: (value: unknown) => T;
  systemInstruction?: string;
  model?: GeminiModelId;
  thinkingLevel?: GeminiThinkingLevel;
  previousInteractionId?: string;
  store?: boolean;
}

export interface StructuredOutputResult<T> {
  data: T;
  interactionId: string;
  rawText: string;
}

function isTransientCapacityError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /\b503\b|\b502\b|\b504\b|UNAVAILABLE|high demand|overloaded/i.test(
    msg
  );
}

/**
 * Generates guaranteed JSON matching a raw JSON Schema via the Interactions API
 * (`response_format: { type: "text", mime_type: "application/json", schema }`),
 * with automatic fallback to `gemini-3.5-flash-lite` if `gemini-4-hydrogen`
 * experiences a temporary 503 capacity spike.
 */
export async function generateStructuredWithJsonSchema<T = unknown>({
  prompt,
  jsonSchema,
  parse,
  systemInstruction,
  model = GEMINI_MODELS.DEFAULT,
  thinkingLevel,
  previousInteractionId,
  store = true,
}: StructuredJsonSchemaRequest<T>): Promise<StructuredOutputResult<T>> {
  const client = getGeminiClient();
  const sanitizedSchema = sanitizeJsonSchemaForGemini(jsonSchema);

  const runInteraction = async (targetModel: GeminiModelId) =>
    client.interactions.create({
      model: targetModel,
      input: prompt,
      ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
      ...(thinkingLevel
        ? { generation_config: { thinking_level: thinkingLevel } }
        : {}),
      ...(previousInteractionId
        ? { previous_interaction_id: previousInteractionId }
        : {}),
      store,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: sanitizedSchema,
      },
    });

  let interaction;
  try {
    interaction = await runInteraction(model);
  } catch (err) {
    if (
      model !== GEMINI_MODELS.FAST &&
      !previousInteractionId &&
      isTransientCapacityError(err)
    ) {
      interaction = await runInteraction(GEMINI_MODELS.FAST);
    } else {
      throw err;
    }
  }

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error(
      `Gemini interaction ${interaction.id ?? "(unknown)"} returned empty output_text.`
    );
  }

  const parsedJson: unknown = JSON.parse(rawText);
  const data = parse ? parse(parsedJson) : (parsedJson as T);

  return {
    data,
    interactionId: interaction.id ?? "",
    rawText,
  };
}

export interface StructuredZodRequest<TSchema extends z.ZodType> {
  prompt: string | GeminiMultimodalInputPart[];
  schema: TSchema;
  systemInstruction?: string;
  model?: GeminiModelId;
  thinkingLevel?: GeminiThinkingLevel;
  previousInteractionId?: string;
  store?: boolean;
}

/**
 * Generates Structured Output constrained by a Zod schema and validates the
 * parsed JSON response at runtime.
 */
export async function generateStructured<TSchema extends z.ZodType>({
  prompt,
  schema,
  systemInstruction,
  model = GEMINI_MODELS.DEFAULT,
  thinkingLevel,
  previousInteractionId,
  store = true,
}: StructuredZodRequest<TSchema>): Promise<
  StructuredOutputResult<z.infer<TSchema>>
> {
  const jsonSchema = zodToGeminiJsonSchema(schema);

  return generateStructuredWithJsonSchema<z.infer<TSchema>>({
    prompt,
    jsonSchema,
    parse: (raw) => schema.parse(raw),
    systemInstruction,
    model,
    thinkingLevel,
    previousInteractionId,
    store,
  });
}

/**
 * Example reusable Structured Output schema for Italian reader/lesson glossing.
 */
export const ItalianGlossSchema = z.object({
  italian: z.string().describe("Original Italian word or phrase."),
  lemma: z.string().describe("Dictionary base form (infinitive or singular)."),
  english: z.string().describe("Concise English translation in context."),
  partOfSpeech: z
    .string()
    .describe("Grammatical category in English, e.g. verb, feminine noun."),
  cefrLevel: z
    .enum(CEFR_LEVELS)
    .describe("Estimated CEFR proficiency level from A1 to B2."),
  usageNote: z
    .string()
    .describe("Brief, adult-oriented grammar or register note in English."),
});

export type ItalianGloss = z.infer<typeof ItalianGlossSchema>;
