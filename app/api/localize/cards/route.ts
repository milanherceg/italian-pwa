import { NextResponse } from "next/server";
import * as z from "zod";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import { NATIVE_LANGUAGES } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const LocalizeCardsRequestSchema = z.object({
  cardIds: z.array(z.string().uuid()).min(1).max(20),
  lang: z.enum(NATIVE_LANGUAGES),
});

const LocalizeCardsOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      translation: z.string(),
    })
  ),
});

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
    const parsed = LocalizeCardsRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid card localize request." },
        { status: 400 }
      );
    }

    const { cardIds, lang } = parsed.data;

    const { data: rows, error } = await supabase
      .from("srs_cards")
      .select("id, front_italian, back_english, back_translations")
      .eq("user_id", user.id)
      .in("id", cardIds);

    if (error) {
      throw new Error(error.message);
    }

    const missing = (rows ?? []).filter((row) => {
      const existing = row.back_translations as Record<string, string> | null;
      return !existing || !existing[lang]?.trim();
    });

    if (missing.length === 0) {
      return NextResponse.json({ translations: {} });
    }

    const targetLanguageLabel =
      lang === "hr" ? "natural, concise adult Croatian" : "natural, concise English";

    const sourceItems = missing.map((row) => {
      const existing = row.back_translations as Record<string, string> | null;
      const sourceText =
        existing?.[lang === "hr" ? "en" : "hr"] ?? row.back_english;
      return {
        id: row.id,
        frontItalian: row.front_italian,
        sourceBack: sourceText,
      };
    });

    const { data: translated } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: `You translate Italian flashcard back-side explanations into ${targetLanguageLabel}.
Rules:
- Keep any target Italian answer prefix before an em dash ('—') 100% untouched (e.g., 'sono arrivato — ...').
- Translate ONLY the meaning/grammar gloss into ${targetLanguageLabel}.
- Keep every id unchanged.`,
      prompt: `Translate these flashcard meanings:\n${JSON.stringify(sourceItems)}`,
      schema: LocalizeCardsOutputSchema,
    });

    const translations: Record<string, string> = {};
    const existingById = new Map(
      missing.map((r) => [
        r.id,
        (r.back_translations as Record<string, string> | null) ?? {},
      ])
    );

    await Promise.all(
      translated.items.map(async (item) => {
        const cleanText = item.translation.trim();
        if (!cleanText || !existingById.has(item.id)) return;
        translations[item.id] = cleanText;

        const merged = {
          ...existingById.get(item.id)!,
          [lang]: cleanText,
        };

        // Strictly update ONLY back_translations — never modify FSRS scheduling fields.
        await supabase
          .from("srs_cards")
          .update({ back_translations: merged })
          .eq("id", item.id)
          .eq("user_id", user.id);
      })
    );

    return NextResponse.json({ translations });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to translate SRS cards.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
