import { NextResponse } from "next/server";
import {
  GEMINI_MODELS,
  generateStructured,
  isGeminiConfigured,
} from "@/lib/gemini";
import {
  ReferenceEntrySchema,
  ReferenceRequestSchema,
} from "@/lib/schemas/reference";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const AI_TIMEOUT_MS = 18_000;

const REFERENCE_SYSTEM_INSTRUCTION = `Ti si precizan, sažet talijansko-hrvatski i hrvatsko-talijanski rječnik i gramatički priručnik za odrasle govornike hrvatskog jezika.
Sva značenja, gramatičke kategorije, savjete, bilješke, naslove i prijevode primjera piši isključivo na prirodnom hrvatskom jeziku.
Sve talijanske riječi, oblike, konjugacije i talijanske primjere piši isključivo na talijanskom jeziku.
Podržavaš oba smjera pretrage: hrvatski -> talijanski (npr. "žlica" -> "il cucchiaio") i talijanski -> hrvatski (npr. "cucchiaio" -> "žlica").

Odredi vrstu unosa za korisnikov upit:
1. Opća riječ, imenica, pridjev, prilog, prijedlog ili svakodnevni izraz (hrvatski ili talijanski, npr. "žlica", "cucchiaio", "più o meno", "stanco"):
   - Postavi entryType: "dictionary", popuni 'dictionary' (a 'verb' i 'grammar' postavi na null).
   - Popuni:
     - italian: talijanska riječ ili izraz (za imenice uključi određeni član, npr. "il cucchiaio")
     - lemma: osnovni oblik bez člana za SRS karticu (npr. "cucchiaio")
     - partOfSpeechTag: vrsta riječi i izgovor/rod na hrvatskom (npr. "imenica (m.) · [kukˈkjajo]", "pridjev", "izraz")
     - croatianMeaning: jasno hrvatsko značenje (ili 2-3 glavna značenja odvojena zarezom)
     - grammarTip: kratki gramatički savjet na hrvatskom (rod, množina, prijedlog, ili nepravilnost)
     - conjugationHint: kratka napomena o promjeni/konjugaciji na hrvatskom ako je relevantno, inače null
     - examples: 1–2 kratke, životne talijanske rečenice s hrvatskim prijevodom.
2. Talijanski ili hrvatski glagol (ili konjugirani oblik glagola, npr. "andare", "ići", "vado", "sarei"):
   - Postavi entryType: "verb", popuni 'verb' (a 'dictionary' i 'grammar' postavi na null).
   - Popuni infinitive, englishMeaning (na prirodnom hrvatskom jeziku!), auxiliary ("essere", "avere" ili "essere / avere"), sažet irregularNote na hrvatskom (ili null ako je pravilan), svih 6 tablica konjugacije ("Presente", "Passato Prossimo", "Imperfetto", "Futuro Semplice", "Condizionale Presente", "Congiuntivo Presente") s io/tu/luiLei/noi/voi/loro oblicima, i 2 autentična talijanska primjera s hrvatskim prijevodom u polju 'english'.
3. Gramatička tema, usporedba ili konstrukcija (npr. "ci vs ne", "congiuntivo", "da vs per", "passato prossimo vs imperfetto"):
   - Postavi entryType: "grammar", popuni 'grammar' (a 'dictionary' i 'verb' postavi na null).
   - Popuni title, sažeto objašnjenje na hrvatskom (do 120 riječi), comparisonTable (2–5 redaka), commonTrap na hrvatskom, i 3 autentična talijanska primjera s hrvatskim prijevodom u polju 'english'.`;

class TimeoutError extends Error {
  constructor() {
    super("AI_TIMEOUT");
    this.name = "TimeoutError";
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError()), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function classifyGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof TimeoutError) {
    return {
      status: 504,
      message: "AI rječnik nije odgovorio na vrijeme (isteklo je 18 s). Pokušaj ponovno.",
    };
  }

  const raw = err instanceof Error ? err.message : String(err);

  if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(raw)) {
    return {
      status: 429,
      message:
        "Dosegnuto je dnevno ili minutno ograničenje AI upita (429). Pričekaj minutu i pokušaj ponovno.",
    };
  }

  if (/\b503\b|\b502\b|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return {
      status: 503,
      message:
        "AI model je trenutno privremeno zauzet (503). Pokušaj ponovno za nekoliko trenutaka.",
    };
  }

  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|network/i.test(raw)) {
    return {
      status: 502,
      message:
        "Mrežna greška pri povezivanju s AI rječnikom. Provjeri internetsku vezu.",
    };
  }

  return {
    status: 500,
    message: "Pretraga AI rječnika trenutno nije uspjela. Pokušaj ponovno.",
  };
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Niste prijavljeni." }, { status: 401 });
    }

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = ReferenceRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Neispravan upit za pretragu." },
        { status: 400 }
      );
    }

    const queryKey = `v2:${parsed.data.query.trim().toLowerCase()}`;
    const legacyKey = parsed.data.query.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      try {
        const { data: cached } = await supabase
          .from("reference_cache")
          .select("entry_type, payload")
          .in("query_key", [queryKey, legacyKey])
          .limit(1)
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
      } catch {
        // Cache read failure is non-fatal
      }
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        {
          error:
            "AI rječnik nije konfiguriran na poslužitelju (nedostaje GEMINI_API_KEY).",
        },
        { status: 503 }
      );
    }

    const { data } = await withTimeout(
      generateStructured({
        model: GEMINI_MODELS.FAST,
        thinkingLevel: "low",
        store: false,
        systemInstruction: REFERENCE_SYSTEM_INSTRUCTION,
        prompt: `Pretraži u hrvatsko-talijanskom rječniku i priručniku (odgovori na hrvatskom): "${parsed.data.query}"`,
        schema: ReferenceEntrySchema,
      }),
      AI_TIMEOUT_MS
    );

    if (isSupabaseConfigured()) {
      try {
        await supabase.from("reference_cache").upsert(
          {
            query_key: queryKey,
            entry_type: data.entryType === "dictionary" ? "grammar" : data.entryType,
            payload: data as unknown as Record<string, unknown>,
          },
          { onConflict: "query_key" }
        );
      } catch {
        // Non-fatal if cache table has a legacy check constraint on entry_type
      }
    }

    return NextResponse.json({
      ...data,
      cached: false,
    });
  } catch (err) {
    const classified = classifyGeminiError(err);
    return NextResponse.json(
      { error: classified.message },
      { status: classified.status }
    );
  }
}
