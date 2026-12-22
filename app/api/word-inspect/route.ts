import { NextResponse } from "next/server";
import * as z from "zod";
import {
  GEMINI_MODELS,
  generateStructured,
  isGeminiConfigured,
} from "@/lib/gemini";
import {
  WORD_GENDERS,
  WORD_NUMBERS,
  WORD_PARTS_OF_SPEECH,
  WORD_PERSONS,
} from "@/lib/italian/word-morph-lookup";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 20;

const AI_TIMEOUT_MS = 12_000;

const WordInspectRequestSchema = z.object({
  word: z.string().trim().min(1).max(80),
  sentence: z.string().trim().min(1).max(1200),
});

const WordInspectAiSchema = z.object({
  lemma: z
    .string()
    .describe(
      "Osnovni rječnički oblik talijanske riječi (infinitiv za glagol, jednina muškog roda za pridjev, osnovni oblik za imenicu bez člana)."
    ),
  translationHr: z
    .string()
    .describe(
      "Prirodan kontekstualni hrvatski prijevod ove točne riječi u zadanoj rečenici."
    ),
  otherMeaningsHr: z
    .array(z.string())
    .max(2)
    .nullable()
    .describe(
      "Opcionalno 1–2 kratka opća značenja na hrvatskom ako se kontekstualno značenje razlikuje, inače null."
    ),
  partOfSpeech: z
    .enum(WORD_PARTS_OF_SPEECH)
    .describe("Točna vrsta riječi na hrvatskom jeziku."),
  gender: z
    .enum(WORD_GENDERS)
    .nullable()
    .describe(
      "Rod ('Muški rod', 'Ženski rod' ili 'Oba roda') ako je primjenjivo (imenica, pridjev, član, zamjenica), inače null."
    ),
  number: z
    .enum(WORD_NUMBERS)
    .nullable()
    .describe(
      "Broj ('Jednina', 'Množina' ili 'Nepromjenjivo') ako je primjenjivo, inače null."
    ),
  person: z
    .enum(WORD_PERSONS)
    .nullable()
    .describe(
      "Lice ('1. lice jd.', '2. lice jd.', '3. lice jd.', '1. lice mn.', '2. lice mn.', '3. lice mn.') isključivo za glagole u ličnom obliku i osobne/povratne zamjenice, inače null."
    ),
  tenseOrMood: z
    .string()
    .nullable()
    .describe(
      "Glagolsko vrijeme ili način (npr. 'Prezent', 'Passato prossimo', 'Imperfetto', 'Futuro', 'Condizionale', 'Congiuntivo', 'Passato remoto', 'Imperativ', 'Infinitiv') isključivo za glagole, inače null."
    ),
  grammarNoteHr: z
    .string()
    .nullable()
    .describe(
      "Sažeta 1-rečenična gramatička bilješka na hrvatskom (npr. elizija, nepravilna množina, povratni glagol, ili null ako nije potrebno)."
    ),
});

const WORD_INSPECT_SYSTEM_INSTRUCTION = `Ti si precizan talijansko-hrvatski morfološki analizator za odrasle učenike talijanskog jezika.
Analiziraj TOČNO kliknutu talijansku riječ onako kako se koristi unutar zadane talijanske rečenice.

Pravila:
1. Sva značenja, vrste riječi i gramatičke napomene piši isključivo na prirodnom hrvatskom jeziku.
2. Kontekst je presudan:
   - Elizije: ako je rečenica "l'acqua" i riječ "acqua", lemma je "acqua", rod "Ženski rod", broj "Jednina". Ako je "un'amica" -> "amica", "Ženski rod", "Jednina".
   - Homografi: razlikuj "la fine" (kraj, ž. r.) od "il fine" (cilj, m. r.); razlikuj "sono" = 1. lice jd. od 3. lice mn. prema kontekstu rečenice!
   - Složeni glagolski oblici: ako je riječ particip prošli (npr. "mangiato" u "abbiamo mangiato"), lemma je infinitiv ("mangiare"), partOfSpeech "Glagol", tenseOrMood "Passato prossimo (particip)", person null.
3. Strogo postavi neprimjenjiva polja na null:
   - Nikada ne izmišljaj rod (gender) za priloge, veznike, prijedloge ili glagole u ličnom obliku.
   - Nikada ne izmišljaj lice (person) ili vrijeme (tenseOrMood) za imenice, pridjeve, članke, priloge ili veznike.
   - Nikada ne izmišljaj gramatičku bilješku ako nije korisna.`;

class TimeoutError extends Error {
  constructor() {
    super("WORD_INSPECT_TIMEOUT");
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

export async function POST(request: Request) {
  try {
    if (isSupabaseConfigured()) {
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
    }

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = WordInspectRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Neispravan upit za analizu riječi." },
        { status: 400 }
      );
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI analiza trenutno nije konfigurirana." },
        { status: 503 }
      );
    }

    const { word, sentence } = parsed.data;
    const prompt = `Kliknuta talijanska riječ: "${word}"
Kontekstna rečenica: "${sentence}"

Analiziraj riječ u ovom kontekstu i vrati strukturirani JSON.`;

    const result = await withTimeout(
      generateStructured({
        prompt,
        schema: WordInspectAiSchema,
        systemInstruction: WORD_INSPECT_SYSTEM_INSTRUCTION,
        model: GEMINI_MODELS.FAST,
        thinkingLevel: "low",
        store: false,
      }),
      AI_TIMEOUT_MS
    );

    return NextResponse.json({
      word,
      ...result.data,
      source: "ai" as const,
    });
  } catch (err) {
    if (err instanceof TimeoutError) {
      return NextResponse.json(
        { error: "Analiza je trajala predugo. Pokušaj ponovno." },
        { status: 504 }
      );
    }

    const msg = err instanceof Error ? err.message : String(err);
    if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) {
      return NextResponse.json(
        {
          error:
            "Dosegnuto je ograničenje AI upita. Pričekaj trenutak i pokušaj ponovno.",
        },
        { status: 429 }
      );
    }
    if (/\b503\b|\b502\b|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
      return NextResponse.json(
        {
          error:
            "AI model je trenutno privremeno zauzet. Pokušaj ponovno za nekoliko sekundi.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: "Analiza riječi trenutno nije uspjela. Pokušaj ponovno." },
      { status: 500 }
    );
  }
}
