import { NextResponse } from "next/server";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import {
  EXAM_QUESTION_COUNT,
  ExamRequestSchema,
  ExamResponseSchema,
  type ExamQuestion,
} from "@/lib/schemas/exam";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

function buildExamSystemInstruction(
  level: string,
  nativeLanguage: "en" | "hr"
): string {
  const langLabel =
    nativeLanguage === "hr" ? "natural, idiomatic adult Croatian" : "English";

  return `You are an expert Italian CEFR examiner designing a balanced ${EXAM_QUESTION_COUNT}-question Level Mastery Exam for CEFR ${level}.

Strict rules:
1. Generate EXACTLY ${EXAM_QUESTION_COUNT} questions:
   - First 6 questions: type = "multiple_choice" (contextual grammar & vocabulary questions with 4 plausible Italian options where exactly 1 is correct).
   - Last 4 questions: type = "cloze" (short Italian fill-in-the-blank questions with options = [] and italianSentence containing literally '___' where the learner types the missing Italian word/verb/expression).
2. Strictly match CEFR ${level} grammar and vocabulary based on the curriculum modules provided. Do not test structures from higher levels.
3. Keep all 'italianSentence', 'options', 'correctAnswer', and 'acceptableAnswers' strictly in Italian.
4. Write all 'prompt', 'topic', and 'explanation' fields in ${langLabel}.
5. For 'multiple_choice', 'correctAnswer' MUST match one of the 4 'options' verbatim.
6. For 'cloze', 'italianSentence' MUST contain literally '___' (three underscores) and provide enough context that only 'correctAnswer' (or 'acceptableAnswers') fits naturally.`;
}

function normalizeExamQuestions(questions: ExamQuestion[]): ExamQuestion[] {
  return questions.slice(0, EXAM_QUESTION_COUNT).map((q, index) => {
    const cleanOptions =
      q.type === "multiple_choice"
        ? Array.from(new Set(q.options.map((o) => o.trim()).filter(Boolean))).slice(
            0,
            4
          )
        : [];
    let correct = q.correctAnswer.trim();
    if (
      q.type === "multiple_choice" &&
      cleanOptions.length > 0 &&
      !cleanOptions.includes(correct)
    ) {
      cleanOptions[0] = correct;
    }
    return {
      ...q,
      id: q.id || `q-${index + 1}`,
      options: cleanOptions,
      correctAnswer: correct,
      acceptableAnswers: q.acceptableAnswers
        .map((a) => a.trim())
        .filter(Boolean),
    };
  });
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
    const parsed = ExamRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid exam request." },
        { status: 400 }
      );
    }

    const { level, nativeLanguage } = parsed.data;

    const { data: modulesData, error: modulesError } = await supabase
      .from("modules")
      .select("id, title, grammar_focus, lexical_focus")
      .eq("cefr_level", level)
      .order("order_index", { ascending: true });

    if (modulesError) {
      return NextResponse.json(
        { error: `Failed to load ${level} modules: ${modulesError.message}` },
        { status: 500 }
      );
    }

    const moduleSummary =
      modulesData && modulesData.length > 0
        ? modulesData
            .map(
              (m) =>
                `- ${m.id} (${m.title}): Grammar: ${m.grammar_focus}; Vocabulary: ${m.lexical_focus}`
            )
            .join("\n")
        : `Standard CEFR ${level} Italian grammar and everyday adult vocabulary.`;

    const { data } = await generateStructured({
      model: GEMINI_MODELS.FAST,
      thinkingLevel: "low",
      store: false,
      systemInstruction: buildExamSystemInstruction(level, nativeLanguage),
      prompt: `Create a ${EXAM_QUESTION_COUNT}-question CEFR ${level} Level Mastery Exam covering these curriculum modules:
${moduleSummary}

Requirements:
- 6 multiple_choice questions (contextual grammar & vocabulary, 4 options each)
- 4 cloze questions (short Italian fill-in-the-blank with '___')
- Instructions, topics, and explanations in ${nativeLanguage === "hr" ? "Croatian" : "English"}.`,
      schema: ExamResponseSchema,
    });

    const questions = normalizeExamQuestions(data.questions);
    if (questions.length < 6) {
      throw new Error("Generated exam did not contain enough valid questions.");
    }

    return NextResponse.json({ level, questions });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate level exam.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
