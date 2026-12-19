import { NextResponse } from "next/server";
import * as z from "zod";
import {
  GEMINI_MODELS,
  generateStructured,
  isGeminiConfigured,
  type GeminiMultimodalInputPart,
} from "@/lib/gemini";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;
const SCAN_TIMEOUT_MS = 25_000;

const ScanModeSchema = z.enum(["menu", "sign"]);

const MenuScanOutputSchema = z.object({
  readable: z
    .boolean()
    .describe("True if Italian menu text is readable in the image, false otherwise."),
  venueOrTitle: z
    .string()
    .describe("Short Croatian title describing the menu or section (e.g. 'Jelovnik · Tjestenine')."),
  items: z
    .array(
      z.object({
        italianName: z
          .string()
          .describe("Exact dish or drink name in Italian as shown on the menu."),
        croatianTranslation: z
          .string()
          .describe("Concise natural Croatian name/translation."),
        whatItActuallyIs: z
          .string()
          .describe(
            "Crisp 1-2 sentence culinary explanation in Croatian of ingredients and preparation (not just a literal translation)."
          ),
        dietaryTags: z
          .array(z.string())
          .describe(
            "Optional Croatian dietary/allergen tags such as 'Vegetarijansko', 'Ljuto', 'Morski plodovi', 'Sadrži svinjetinu', 'Bez glutena', 'Mliječni proizvodi'. Empty array if none apply."
          ),
        orderPhrase: z
          .string()
          .describe(
            "Ready-to-say polite Italian ordering phrase starting with 'Vorrei...' or 'Prendo...'."
          ),
        price: z
          .string()
          .optional()
          .describe("Price string if visible on the menu (e.g. '€12'), otherwise omit."),
      })
    )
    .max(24),
});

const SignScanOutputSchema = z.object({
  readable: z
    .boolean()
    .describe("True if Italian sign/notice/ticket text is readable in the image, false otherwise."),
  title: z
    .string()
    .describe("Short Croatian title summarizing the sign, notice, or receipt."),
  items: z
    .array(
      z.object({
        italianText: z
          .string()
          .describe("Extracted Italian text from the sign, notice, or ticket."),
        croatianTranslation: z
          .string()
          .describe("Clear, accurate Croatian translation."),
        whatToDo: z
          .string()
          .describe(
            "1-sentence practical Croatian action summary explaining 'Što trebaš napraviti' (e.g. ZTL hours, parking rules, platform notice)."
          ),
        urgency: z
          .enum(["info", "warning", "important"])
          .describe("'warning' for fines/ZTL/restrictions, 'important' for required actions, 'info' for general info."),
      })
    )
    .max(12),
});

const MENU_SYSTEM_INSTRUCTION = `Ti si stručni talijanski gastronomski vodič i prevoditelj za odrasle govornike hrvatskog jezika.
Tvoj zadatak je analizirati fotografiju talijanskog jelovnika (ili vinske karte / natpisa s hranom) i vratiti strukturirani JSON.

Stroga pravila:
1. Sva objašnjenja, prijevodi i oznake (croatianTranslation, whatItActuallyIs, dietaryTags, venueOrTitle) MORAJU biti isključivo na prirodnom hrvatskom jeziku.
2. 'italianName' i 'orderPhrase' moraju biti na talijanskom jeziku ('orderPhrase' npr. "Vorrei questo piatto, per favore." ili "Vorrei i bucatini all'amatriciana, per favore.").
3. 'whatItActuallyIs' NE smije biti samo doslovan prijevod! U 1–2 kratke, jasne rečenice objasni od kojih je sastojaka jelo i kako se priprema (npr. za 'supplì', 'cacio e pepe', 'saltimbocca', 'trippa', 'vitello tonnato').
4. Ako fotografija nije čitljiva, mutna je ili nema teksta jelovnika, postavi readable: false i items: [].`;

const SIGN_SYSTEM_INSTRUCTION = `Ti si praktični talijanski turistički i jezični pomoćnik za odrasle govornike hrvatskog jezika.
Tvoj zadatak je pročitati talijanski znak, obavijest, voznu kartu, parking automat ili račun s fotografije i vratiti strukturirani JSON.

Stroga pravila:
1. 'title', 'croatianTranslation' i 'whatToDo' MORAJU biti isključivo na prirodnom, jasnom hrvatskom jeziku.
2. 'italianText' sadrži vjerno prepisan ključni talijanski tekst sa slike.
3. 'whatToDo' je jedna konkretna rečenica u rubrici "Što trebaš napraviti" (npr. radno vrijeme ZTL zone, smije li se parkirati, treba li poništiti kartu, s kojeg perona ide vlak).
4. Ako fotografija nije čitljiva ili nema teksta, postavi readable: false i items: [].`;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("SCAN_TIMEOUT"));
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

  if (msg === "SCAN_TIMEOUT") {
    return {
      status: 504,
      message:
        "Obrada fotografije trajala je predugo (više od 25 s). Pokušaj s jasnijom ili bližom fotografijom.",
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
      "Skeniranje nije uspjelo. Provjeri internetsku vezu i pokušaj ponovno.",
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

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Neispravan format zahtjeva. Pošalji fotografiju putem obrasca." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const rawMode = String(formData.get("mode") ?? "menu");
    const parsedMode = ScanModeSchema.safeParse(rawMode);
    if (!parsedMode.success) {
      return NextResponse.json(
        { error: "Neispravan način skeniranja." },
        { status: 400 }
      );
    }
    const mode = parsedMode.data;

    const imageFile = formData.get("image");
    if (!(imageFile instanceof File) || imageFile.size === 0) {
      return NextResponse.json(
        { error: "Odaberi ili snimi fotografiju prije skeniranja." },
        { status: 400 }
      );
    }

    if (imageFile.size > 4 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Slika je prevelika čak i nakon sažimanja (maks. 4 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await imageFile.arrayBuffer();
    const imageBase64 = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = imageFile.type || "image/jpeg";

    const parts: GeminiMultimodalInputPart[] = [
      {
        type: "text",
        text:
          mode === "menu"
            ? "Analiziraj ovaj talijanski jelovnik i izdvoji sva čitljiva jela i pića s kulinarskim objašnjenjima na hrvatskom jeziku."
            : "Pročitaj ovaj talijanski znak, obavijest, kartu ili račun i objasni na hrvatskom što piše i što treba napraviti.",
      },
      {
        type: "image",
        data: imageBase64,
        mime_type: mimeType,
      },
    ];

    if (mode === "menu") {
      const { data } = await withTimeout(
        generateStructured({
          model: GEMINI_MODELS.FAST,
          thinkingLevel: "low",
          store: false,
          systemInstruction: MENU_SYSTEM_INSTRUCTION,
          prompt: parts,
          schema: MenuScanOutputSchema,
        }),
        SCAN_TIMEOUT_MS
      );

      if (!data.readable || data.items.length === 0) {
        return NextResponse.json(
          {
            error:
              "Nismo uspjeli pročitati jelovnik s ove fotografije. Pokušaj fotografirati bliže, uz bolje svjetlo i bez odsjaja.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        mode: "menu" as const,
        title: data.venueOrTitle,
        items: data.items,
      });
    } else {
      const { data } = await withTimeout(
        generateStructured({
          model: GEMINI_MODELS.FAST,
          thinkingLevel: "low",
          store: false,
          systemInstruction: SIGN_SYSTEM_INSTRUCTION,
          prompt: parts,
          schema: SignScanOutputSchema,
        }),
        SCAN_TIMEOUT_MS
      );

      if (!data.readable || data.items.length === 0) {
        return NextResponse.json(
          {
            error:
              "Nismo uspjeli pročitati tekst s ove fotografije. Pokušaj fotografirati bliže i fokusirano na natpis.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        mode: "sign" as const,
        title: data.title,
        items: data.items,
      });
    }
  } catch (error) {
    const { status, message } = classifyGeminiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
