import { NextResponse } from "next/server";
import * as z from "zod";
import { translateFlatStringMap } from "@/lib/localization/translate-content";
import { NATIVE_LANGUAGES } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const LocalizeCardsRequestSchema = z.object({
  cardIds: z.array(z.string().uuid()).min(1).max(20),
  lang: z.enum(NATIVE_LANGUAGES),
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
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid card localize request.",
        },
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

    // Skip calling Gemini if all due cards already have back_translations[lang]
    if (missing.length === 0) {
      return NextResponse.json({ translations: {} });
    }

    const sourceMap: Record<string, string> = {};
    const indexToCard = new Map<
      string,
      { id: string; existing: Record<string, string> }
    >();

    missing.forEach((row, idx) => {
      const existing =
        (row.back_translations as Record<string, string> | null) ?? {};
      const sourceText =
        existing[lang === "hr" ? "en" : "hr"] ?? row.back_english;
      const key = String(idx);
      sourceMap[key] = sourceText;
      indexToCard.set(key, { id: row.id, existing });
    });

    const translatedMap = await translateFlatStringMap(sourceMap, {
      targetLang: lang,
      extraInstruction:
        "These are Italian flashcard back-side explanations. Keep any target Italian answer prefix before an em dash ('—') 100% untouched (e.g., 'sono arrivato — ...'). Translate ONLY the meaning/grammar gloss.",
    });

    const translations: Record<string, string> = {};

    await Promise.all(
      Array.from(indexToCard.entries()).map(async ([key, meta]) => {
        const cleanText = translatedMap[key]?.trim();
        if (!cleanText) return;
        translations[meta.id] = cleanText;

        const merged = {
          ...meta.existing,
          [lang]: cleanText,
        };

        // Strictly update ONLY back_translations — never modify FSRS scheduling fields.
        const { error: updateError } = await supabase
          .from("srs_cards")
          .update({ back_translations: merged })
          .eq("id", meta.id)
          .eq("user_id", user.id);

        if (updateError) {
          console.error(
            `[api/localize/cards] Failed to update card ${meta.id}:`,
            updateError.message
          );
        }
      })
    );

    return NextResponse.json({ translations });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to translate SRS cards.";
    console.error("[api/localize/cards] Error:", message, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
