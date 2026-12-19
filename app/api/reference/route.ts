import { NextResponse } from "next/server";
import { GEMINI_MODELS, generateStructured } from "@/lib/gemini";
import {
  ReferenceEntrySchema,
  ReferenceRequestSchema,
} from "@/lib/schemas/reference";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const REFERENCE_SYSTEM_INSTRUCTION = `You are a crisp, authoritative Italian reference dictionary & grammar guide for adult Croatian-speaking learners.
Write ALL meanings, irregular notes, grammar titles, explanations, comparison table labels/notes, common traps, and sentence translations (the 'english' field) in natural, concise adult Croatian.
Keep ALL Italian verbs, conjugations, example Italian sentences, and Italian comparison phrases strictly in Italian.

Determine whether the user's query is:
1. A specific Italian verb (or Croatian/English verb infinitive like "ići" / "to go" -> "andare", or an inflected form like "sarei" -> "essere"):
   - Set entryType: "verb", populate 'verb' (and set 'grammar' to null).
   - Provide infinitive, englishMeaning (in natural, concise adult Croatian), auxiliary ("essere", "avere", or "essere / avere"), concise irregularNote in Croatian (or null if regular), ALL 6 conjugation tables ("Presente", "Passato Prossimo", "Imperfetto", "Futuro Semplice", "Condizionale Presente", "Congiuntivo Presente") with io/tu/luiLei/noi/voi/loro forms, and 2 authentic Italian example sentences translated into Croatian.
2. A grammar topic, preposition, pronoun, or construction (e.g. "ci vs ne", "congiuntivo", "da vs per", "passato prossimo vs imperfetto"):
   - Set entryType: "grammar", populate 'grammar' (and set 'verb' to null).
   - Provide title, concise explanation (max 120 words) in Croatian, a compact comparisonTable (2–5 rows), commonTrap in Croatian, and 3 authentic Italian example sentences translated into Croatian.`;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Niste prijavljeni." }, { status: 401 });
    }

    const rawBody: unknown = await request.json();
    const parsed = ReferenceRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Neispravan upit za pretragu." },
        { status: 400 }
      );
    }

    const queryKey = parsed.data.query.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      const { data: cached } = await supabase
        .from("reference_cache")
        .select("entry_type, payload")
        .eq("query_key", queryKey)
        .maybeSingle();

      if (cached?.payload) {
        const validated = ReferenceEntrySchema.safeParse(cached.payload);
        if (validated.success) {
          return NextResponse.json({
            ...validated.data,
            cached: true,
          });
        }
      }
    }

    const { data } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: REFERENCE_SYSTEM_INSTRUCTION,
      prompt: `Look up this Italian verb or grammar query (respond in Croatian): "${parsed.data.query}"`,
      schema: ReferenceEntrySchema,
    });

    if (isSupabaseConfigured()) {
      await supabase.from("reference_cache").upsert(
        {
          query_key: queryKey,
          entry_type: data.entryType,
          payload: data as unknown as Record<string, unknown>,
        },
        { onConflict: "query_key" }
      );
    }

    return NextResponse.json({
      ...data,
      cached: false,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Pretraga priručnika nije uspjela.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
