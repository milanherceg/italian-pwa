import { createHash } from "node:crypto";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import * as z from "zod";
import { isSupabaseConfigured, readSupabaseEnv } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

const TTS_BUCKET = "tts-audio";
const TTS_TIMEOUT_MS = 15_000;

type TtsProvider = "none" | "openai" | "elevenlabs" | "google";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(320),
  speedTier: z.enum(["slow", "normal"]).optional(),
  speed: z.union([z.literal(0.75), z.literal(1.0)]).optional(),
});

function readTtsConfig(): {
  provider: TtsProvider;
  apiKey: string;
  voiceId: string;
  model: string;
  serviceRoleKey: string;
  configured: boolean;
} {
  const rawProvider = (process.env.TTS_PROVIDER?.trim().toLowerCase() ?? "none") as string;
  const provider: TtsProvider =
    rawProvider === "openai" ||
    rawProvider === "elevenlabs" ||
    rawProvider === "google"
      ? rawProvider
      : "none";

  const apiKey =
    provider === "openai"
      ? (process.env.OPENAI_API_KEY?.trim() ?? "")
      : provider === "elevenlabs"
        ? (process.env.ELEVENLABS_API_KEY?.trim() ?? "")
        : provider === "google"
          ? (process.env.GOOGLE_TTS_API_KEY?.trim() ?? "")
          : "";

  const voiceId =
    process.env.TTS_VOICE_ID?.trim() ||
    (provider === "google"
      ? "it-IT-Neural2-A"
      : provider === "openai"
        ? "nova"
        : "");

  const model = process.env.TTS_MODEL?.trim() ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  const configured = Boolean(
    provider !== "none" &&
      apiKey &&
      isSupabaseConfigured() &&
      serviceRoleKey &&
      (provider !== "elevenlabs" || voiceId)
  );

  return { provider, apiKey, voiceId, model, serviceRoleKey, configured };
}

async function synthesizeWithProvider(params: {
  provider: Exclude<TtsProvider, "none">;
  apiKey: string;
  voiceId: string;
  model: string;
  text: string;
  speedTier: "slow" | "normal";
}): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(TTS_TIMEOUT_MS);

  if (params.provider === "google") {
    const res = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(params.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          input: { text: params.text },
          voice: {
            languageCode: "it-IT",
            name: params.voiceId || "it-IT-Neural2-A",
          },
          audioConfig: {
            audioEncoding: "MP3",
            speakingRate: params.speedTier === "slow" ? 0.78 : 1.0,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { audioContent?: string };
    return json.audioContent ? Buffer.from(json.audioContent, "base64") : null;
  }

  if (params.provider === "openai") {
    const body: Record<string, unknown> = {
      input: params.text,
      voice: params.voiceId || "nova",
      response_format: "mp3",
      speed: params.speedTier === "slow" ? 0.8 : 1.0,
    };
    if (params.model) {
      body.model = params.model;
    } else {
      body.model = "tts-1";
    }

    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      signal,
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  }

  if (params.provider === "elevenlabs") {
    if (!params.voiceId) return null;
    const body: Record<string, unknown> = {
      text: params.text,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.75,
        speed: params.speedTier === "slow" ? 0.82 : 1.0,
      },
    };
    if (params.model) {
      body.model_id = params.model;
    }

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(params.voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": params.apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        signal,
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  }

  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("status") === "1") {
    const config = readTtsConfig();
    return NextResponse.json({
      configured: config.configured,
      provider: config.configured ? config.provider : "none",
    });
  }
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function POST(request: Request) {
  try {
    const config = readTtsConfig();
    if (!config.configured || config.provider === "none") {
      return NextResponse.json(
        { configured: false, fallback: true },
        { status: 503 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Niste prijavljeni." }, { status: 401 });
      }
    }

    const rawBody: unknown = await request.json();
    const parsed = TtsRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Neispravan zahtjev za sintezu govora (tekst 1–320 znakova)." },
        { status: 400 }
      );
    }

    const normalizedText = parsed.data.text.replace(/\s+/g, " ").trim();
    const speedTier: "slow" | "normal" =
      parsed.data.speedTier ??
      (parsed.data.speed === 0.75 ? "slow" : "normal");

    const voiceKey = `${config.provider}-${(config.voiceId || "default").replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const hash = createHash("sha256")
      .update(`${voiceKey}:${speedTier}:${normalizedText}`)
      .digest("hex");
    const folder = `${voiceKey}/${speedTier}`;
    const fileName = `${hash}.mp3`;
    const storagePath = `${folder}/${fileName}`;

    const { url: supabaseUrl } = readSupabaseEnv();
    const adminSupabase = createSupabaseAdminClient(
      supabaseUrl,
      config.serviceRoleKey,
      { auth: { persistSession: false } }
    );

    // 1. Check Supabase Storage bucket `tts-audio`
    const { data: existingFiles } = await adminSupabase.storage
      .from(TTS_BUCKET)
      .list(folder, { limit: 1, search: fileName });

    const exists = existingFiles?.some((f) => f.name === fileName) ?? false;
    if (exists) {
      const { data: urlData } = adminSupabase.storage
        .from(TTS_BUCKET)
        .getPublicUrl(storagePath);

      return NextResponse.json(
        { url: urlData.publicUrl, cached: true },
        {
          headers: {
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        }
      );
    }

    // 2. Synthesize MP3 via configured provider
    const mp3Buffer = await synthesizeWithProvider({
      provider: config.provider,
      apiKey: config.apiKey,
      voiceId: config.voiceId,
      model: config.model,
      text: normalizedText,
      speedTier,
    });

    if (!mp3Buffer || mp3Buffer.byteLength === 0) {
      return NextResponse.json(
        { configured: true, fallback: true },
        { status: 502 }
      );
    }

    // 3. Upload permanently to `tts-audio` bucket
    const { error: uploadError } = await adminSupabase.storage
      .from(TTS_BUCKET)
      .upload(storagePath, mp3Buffer, {
        contentType: "audio/mpeg",
        cacheControl: "31536000",
        upsert: true,
      });

    if (uploadError) {
      console.warn("[api/tts] Storage upload failed:", uploadError.message);
      return NextResponse.json(
        { configured: true, fallback: true },
        { status: 502 }
      );
    }

    const { data: urlData } = adminSupabase.storage
      .from(TTS_BUCKET)
      .getPublicUrl(storagePath);

    return NextResponse.json(
      { url: urlData.publicUrl, cached: false },
      {
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      }
    );
  } catch (err) {
    console.warn("[api/tts] Falling back to device speech:", err);
    return NextResponse.json(
      { fallback: true },
      { status: 503 }
    );
  }
}
