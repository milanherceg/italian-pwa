import { NextResponse } from "next/server";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import {
  VerbDrillRequestSchema,
  VerbDrillResponseSchema,
} from "@/lib/schemas/verb-drill";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

function buildVerbDrillSystemInstruction(nativeLanguage: "en" | "hr"): string {
  const explanationLang =
    nativeLanguage === "hr" ? "natural, concise adult Croatian" : "English";
  return `You are an expert Italian verb morphology coach designing contextual fill-in-the-blank verb conjugation drills for adult learners.

Strict rules:
1. Generate the exact requested number of distinct drills matching the requested CEFR level and selected tense/focus areas.
2. Every 'sentenceWithBlank' MUST contain literally '___' (three underscores) where the conjugated verb form goes, and must provide enough context (time markers, subject, mood trigger) that only the target answer fits naturally. Keep Italian sentences strictly in Italian.
3. 'answer' must be the exact Italian verb form (e.g. "sono andato", "andavo", "faccia", "vorrei").
4. Write 'englishTranslation' (the translation of the completed sentence) and 'shortRule' (1 crisp sentence explaining the ending, auxiliary, or mood trigger) in ${explanationLang}.`;
}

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
    const parsed = VerbDrillRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid verb drill request." },
        { status: 400 }
      );
    }

    const { tenses, cefrLevel, count, nativeLanguage } = parsed.data;

    const { data } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: buildVerbDrillSystemInstruction(nativeLanguage),
      prompt: `Generate exactly ${count} Italian verb conjugation drills at CEFR ${cefrLevel}.
Distribute them across these requested focus areas: ${tenses.join(", ")}.
Ensure varied subjects (io, tu, lui/lei, noi, voi, loro) and natural adult-oriented sentences.
Write translations and rules in ${nativeLanguage === "hr" ? "Croatian" : "English"}.`,
      schema: VerbDrillResponseSchema,
    });

    const validDrills = data.drills
      .filter((d) => d.sentenceWithBlank.includes("___") && d.answer.trim().length > 0)
      .slice(0, count);

    if (validDrills.length === 0) {
      throw new Error("Generated drills did not contain valid blanks.");
    }

    return NextResponse.json({ drills: validDrills });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate verb drills.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
