import { NextResponse } from "next/server";
import * as z from "zod";
import { getVoiceMissionById } from "@/lib/curriculum/voice-missions";
import {
  GEMINI_MODELS,
  generateStructured,
  isGeminiConfigured,
} from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const ROLEPLAY_TIMEOUT_MS = 18_000;

const HistoryItemSchema = z.object({
  role: z.enum(["character", "user"]),
  text: z.string().min(1).max(1000),
});

const RoleplayRequestSchema = z.object({
  missionId: z.string().min(1),
  history: z.array(HistoryItemSchema).max(30).default([]),
  completedGoalIds: z.array(z.string()).max(3).default([]),
  userMessage: z.string().trim().min(1).max(800),
});

const RoleplayResponseSchema = z.object({
  replyIt: z
    .string()
    .describe(
      "Short, natural, in-character Italian reply (1 to 2 sentences max, matched to the mission's CEFR level)."
    ),
  replyHr: z
    .string()
    .describe("Natural Croatian translation of replyIt."),
  newlyCompletedGoalIds: z
    .array(z.string())
    .describe(
      "Goal IDs (from the remaining uncompleted goals) clearly fulfilled by the user's message. Be generous with meaning."
    ),
  microFeedbackHr: z
    .string()
    .nullable()
    .describe(
      "Optional brief 1-sentence encouraging Croatian coaching tip ONLY if there was a clear grammatical/vocabulary error; null if the user's Italian was already solid."
    ),
  suggestedNextReplyIt: z
    .string()
    .describe(
      "One short realistic Italian hint for the next remaining goal (or a polite closing phrase if all goals are now done)."
    ),
  suggestedNextReplyHr: z
    .string()
    .describe("Natural Croatian translation of suggestedNextReplyIt."),
});

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Roleplay request timed out after ${ms}ms`));
    }, ms);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Niste prijavljeni." },
        { status: 401 }
      );
    }

    const rawBody: unknown = await request.json();
    const parsed = RoleplayRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Neispravan zahtjev za glasovnu misiju.",
        },
        { status: 400 }
      );
    }

    const { missionId, history, completedGoalIds, userMessage } = parsed.data;
    const mission = getVoiceMissionById(missionId);
    if (!mission) {
      return NextResponse.json(
        { error: "Misija nije pronađena." },
        { status: 404 }
      );
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI sugovornik nije konfiguriran." },
        { status: 503 }
      );
    }

    const remainingGoals = mission.goals.filter(
      (g) => !completedGoalIds.includes(g.id)
    );
    const validRemainingIds = new Set(remainingGoals.map((g) => g.id));

    const systemInstruction = `You are ${mission.characterName} (${mission.characterRole}) at "${mission.location}", roleplaying an authentic Italian conversation with an adult Croatian-speaking learner at CEFR level ${mission.level}.

Strict rules:
1. replyIt: Stay 100% in character. Reply in natural, spoken Italian matched to CEFR ${mission.level}. Maximum 1–2 short sentences (never walls of text!). If all 3 goals will now be complete, give a warm, natural closing remark.
2. replyHr: Accurate, natural Croatian translation of replyIt.
3. newlyCompletedGoalIds: Check ONLY the remaining uncompleted goals below. Be generous with meaning — if the learner communicated the intent understandably in Italian (even with minor grammar slips), mark that goal ID as completed! Return only IDs from the remaining list.
4. microFeedbackHr: Return null if the learner's Italian was understandable and solid for ${mission.level}. ONLY if there was a clear grammatical or vocabulary error, give 1 brief, encouraging Croatian coaching tip showing a smoother way in Italian (e.g., "Super razumljivo! Prirodnije bi bilo: Vorrei un tavolo fuori.").
5. suggestedNextReplyIt & suggestedNextReplyHr: Give one short, realistic Italian phrase (and Croatian translation) for the NEXT remaining goal so the learner can use it if they tap "Treba mi pomoć". If all goals are now done, suggest a polite Italian goodbye.`;

    const formattedHistory =
      history.length > 0
        ? history
            .slice(-10)
            .map((m) =>
              m.role === "character"
                ? `${mission.characterName}: ${m.text}`
                : `Learner: ${m.text}`
            )
            .join("\n")
        : "(Conversation just started)";

    const prompt = `Mission: ${mission.title} (CEFR ${mission.level})
Remaining uncompleted goals:
${
  remainingGoals.length > 0
    ? remainingGoals.map((g) => `- ${g.id}: ${g.label}`).join("\n")
    : "(All goals already completed)"
}

Recent conversation:
${formattedHistory}

Learner's latest message:
"""
${userMessage}
"""

Respond with structured JSON.`;

    const { data } = await withTimeout(
      generateStructured({
        model: GEMINI_MODELS.FAST,
        store: false,
        systemInstruction,
        prompt,
        schema: RoleplayResponseSchema,
      }),
      ROLEPLAY_TIMEOUT_MS
    );

    const sanitizedGoalIds = data.newlyCompletedGoalIds.filter((id) =>
      validRemainingIds.has(id)
    );

    return NextResponse.json({
      replyIt: data.replyIt.trim(),
      replyHr: data.replyHr.trim(),
      newlyCompletedGoalIds: sanitizedGoalIds,
      microFeedbackHr: data.microFeedbackHr?.trim() || null,
      suggestedNextReplyIt: data.suggestedNextReplyIt.trim(),
      suggestedNextReplyHr: data.suggestedNextReplyHr.trim(),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "AI sugovornik trenutno nije dostupan.";
    const status = /timed out|429|503|UNAVAILABLE/i.test(message) ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
