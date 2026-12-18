import { NextResponse } from "next/server";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import {
  EvaluateRequestSchema,
  EvaluationResponseSchema,
} from "@/lib/schemas/evaluate";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

function buildEvaluatorSystemInstruction(nativeLanguage: "en" | "hr"): string {
  const explanationLang =
    nativeLanguage === "hr" ? "natural, concise adult Croatian" : "English";
  return `You are a precise, encouraging Italian language coach evaluating an adult learner's written Italian production task.

Evaluation rules:
1. Evaluate fairly against the stated CEFR level (A1–B2), prompt, and targetStructures.
2. Layer 1 ('grammaticallyCorrected'): Keep the learner's sentence structure and word choices as closely as possible, fixing only genuine grammar, agreement, preposition, article, or accent mistakes. ALWAYS strictly in Italian.
3. Layer 2 ('naturalItalian'): Offer an idiomatic, natural native phrasing appropriate to the target register and CEFR level. ALWAYS strictly in Italian.
4. Write 'shortFeedback', every 'mistakes[].category', and every 'mistakes[].explanation' in ${explanationLang}.
5. Keep 'mistakes[].originalSpan' and 'mistakes[].correction' strictly in Italian. Populate 'mistakes' only for genuine grammatical, lexical, or orthographic/accent errors (return [] if grammatically sound).
6. Always generate 1 to 3 high-utility 'repairClozeCards' where 'frontItalian' contains literally '___' and the Italian cloze sentence is strictly in Italian (any parenthetical disambiguation hint must be in ${explanationLang}). Write the explanatory gloss in 'backEnglish' in ${explanationLang} after the Italian answer (e.g. 'sono arrivato — ...').`;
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
    const parsedRequest = EvaluateRequestSchema.safeParse(rawBody);

    if (!parsedRequest.success) {
      return NextResponse.json(
        {
          error:
            parsedRequest.error.issues[0]?.message ??
            "Invalid evaluation request payload.",
        },
        { status: 400 }
      );
    }

    const {
      lessonId,
      cefrLevel,
      prompt,
      targetStructures,
      userResponse,
      nativeLanguage,
    } = parsedRequest.data;

    const evaluationPrompt = `Lesson ID: ${lessonId}
Target CEFR Level: ${cefrLevel}
Learner Base Language: ${nativeLanguage === "hr" ? "Croatian (hr)" : "English (en)"}
Task Prompt: ${prompt}
Target Structures to Look For:
${targetStructures.map((item, idx) => `${idx + 1}. ${item}`).join("\n")}

Learner's Italian Response:
"""
${userResponse}
"""

Evaluate this response and return structured JSON.`;

    // Note: Uses gemini-4-hydrogen (current @google/genai replacement for deprecated gemini-3.5-flash-lite)
    // with thinkingLevel: "low" for fast, low-variance interactive feedback.
    const { data } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: buildEvaluatorSystemInstruction(nativeLanguage),
      prompt: evaluationPrompt,
      schema: EvaluationResponseSchema,
    });

    const clampedScore = Math.max(0, Math.min(100, data.overallScore));

    return NextResponse.json({
      ...data,
      overallScore: clampedScore,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to evaluate Italian response.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
