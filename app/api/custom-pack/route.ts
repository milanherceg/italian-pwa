import { NextResponse } from "next/server";
import * as z from "zod";
import {
  GEMINI_MODELS,
  generateStructured,
  isGeminiConfigured,
} from "@/lib/gemini";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS } from "@/lib/types";

export const maxDuration = 30;
const CUSTOM_PACK_TIMEOUT_MS = 25_000;

const CustomPackRequestSchema = z.object({
  scenario: z
    .string()
    .trim()
    .min(3, "Opiši situaciju s barem 3 znaka.")
    .max(160, "Opis situacije može imati najviše 160 znakova."),
  level: z.enum(CEFR_LEVELS),
});

const CustomPackOutputSchema = z.object({
  title: z
    .string()
    .describe("Concise, natural Croatian title for the mini-pack."),
  scenarioTag: z
    .string()
    .describe("Short 1–3 word Croatian category tag (e.g. 'Putovanje', 'Poslovni ručak')."),
  phrases: z
    .array(
      z.object({
        italian: z
          .string()
          .describe("Natural, idiomatic Italian phrase or expression matched to the CEFR level."),
        croatian: z
          .string()
          .describe("Natural Croatian translation."),
        usageNote: z
          .string()
          .describe("Short, practical 1-sentence usage note in Croatian."),
        variant: z
          .string()
          .optional()
          .describe(
            "Optional formal or informal Italian alternative (e.g. 'Neformalno: ...' or 'Formalno: ...')."
          ),
      })
    )
    .min(10)
    .max(12),
  drills: z
    .array(
      z.object({
        sentenceWithBlank: z
          .string()
          .describe(
            "Italian sentence derived from one of the phrases above with exactly one '___' placeholder."
          ),
        answer: z
          .string()
          .describe("The exact Italian word or short phrase that fills '___'."),
        options: z
          .array(z.string())
          .min(3)
          .max(4)
          .describe("3 or 4 plausible Italian options, including the exact 'answer'."),
        croatianCue: z
          .string()
          .describe("Croatian translation/cue for the complete sentence."),
        explanationCroatian: z
          .string()
          .describe("Short 1-sentence explanation in Croatian why 'answer' is right."),
      })
    )
    .min(4)
    .max(4),
});

const CUSTOM_PACK_SYSTEM_INSTRUCTION = `Ti si iskusni profesor talijanskog jezika za odrasle govornike hrvatskog jezika.
Tvoj zadatak je izraditi jedan praktičan, kohezivan mini-paket ("Spremi me za…") za stvarnu životnu situaciju u Italiji.

Stroga pravila:
1. Sva objašnjenja, naslovi, oznake i upute (title, scenarioTag, croatian, usageNote, croatianCue, explanationCroatian) MORAJU biti na prirodnom, jasnom hrvatskom jeziku.
2. Generiraj točno 12 praktičnih talijanskih fraza/izraza prilagođenih traženoj CEFR razini (A1–B2), bez nepotrebnog ponavljanja.
3. Generiraj točno 4 brze vježbe dopunjavanja ('drills') koje izravno provjeravaju fraze iz tog paketa. Svaka vježba mora imati točno jedan '___' u 'sentenceWithBlank', a polje 'options' mora sadržavati točan 'answer' i 2–3 uvjerljive talijanske alternative.`;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("CUSTOM_PACK_TIMEOUT"));
    }, ms);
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

function classifyGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);

  if (msg === "CUSTOM_PACK_TIMEOUT") {
    return {
      status: 504,
      message:
        "Generiranje paketa trajalo je predugo (više od 25 s). Pokušaj ponovno s kraćim opisom situacije.",
    };
  }
  if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
    return {
      status: 429,
      message:
        "Trenutno je previše zahtjeva prema AI servisu. Pričekaj minutu i pokušaj ponovno.",
    };
  }
  if (/\b503\b|\b502\b|\b504\b|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
    return {
      status: 503,
      message:
        "AI servis je trenutno preopterećen. Pokušaj ponovno za nekoliko sekundi.",
    };
  }

  return {
    status: 500,
    message:
      "Generiranje paketa nije uspjelo. Provjeri internetsku vezu i pokušaj ponovno.",
  };
}

export async function POST(request: Request) {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Niste prijavljeni." }, { status: 401 });
      }
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI servis nije konfiguriran (nedostaje GEMINI_API_KEY)." },
        { status: 503 }
      );
    }

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = CustomPackRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Unesi valjan opis situacije i CEFR razinu.",
        },
        { status: 400 }
      );
    }

    const { scenario, level } = parsed.data;

    const prompt = `Situacija korisnika: "${scenario}"
Ciljana CEFR razina: ${level}

Izradi mini-paket s 12 najkorisnijih talijanskih fraza za ovu situaciju i 4 vježbe dopunjavanja (drills) izvedene iz tih fraza.`;

    const { data } = await withTimeout(
      generateStructured({
        model: GEMINI_MODELS.FAST,
        thinkingLevel: "low",
        store: false,
        systemInstruction: CUSTOM_PACK_SYSTEM_INSTRUCTION,
        prompt,
        schema: CustomPackOutputSchema,
      }),
      CUSTOM_PACK_TIMEOUT_MS
    );

    const normalizedDrills = data.drills.map((d) => {
      const hasAnswer = d.options.some(
        (opt) => opt.trim().toLowerCase() === d.answer.trim().toLowerCase()
      );
      const options = hasAnswer
        ? d.options
        : [d.answer, ...d.options.slice(0, 3)];
      return {
        ...d,
        options,
      };
    });

    return NextResponse.json({
      title: data.title,
      scenarioTag: data.scenarioTag,
      level,
      phrases: data.phrases.slice(0, 12),
      drills: normalizedDrills.slice(0, 4),
    });
  } catch (error) {
    const { status, message } = classifyGeminiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
