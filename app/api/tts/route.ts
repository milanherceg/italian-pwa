import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import * as z from "zod";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

const VOICE_ID = "it-IT-Neural2-A";
const TTS_BUCKET = "tts-audio";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  speed: z.union([z.literal(0.75), z.literal(1.0)]).optional().default(1.0),
});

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
    const parsed = TtsRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Neispravan zahtjev za sintezu govora." },
        { status: 400 }
      );
    }

    const normalizedText = parsed.data.text.replace(/\s+/g, " ").trim();
    const speed = parsed.data.speed;
    const hash = createHash("sha256")
      .update(`${VOICE_ID}:${speed}:${normalizedText}`)
      .digest("hex");
    const storagePath = `${hash}.mp3`;

    if (isSupabaseConfigured()) {
      // 1. Check audio_cache first
      const { data: cached } = await supabase
        .from("audio_cache")
        .select("storage_path")
        .eq("text_hash", hash)
        .maybeSingle();

      if (cached?.storage_path) {
        const { data: urlData } = supabase.storage
          .from(TTS_BUCKET)
          .getPublicUrl(cached.storage_path);
        return NextResponse.json({
          url: urlData.publicUrl,
          cached: true,
        });
      }

      // 2. Synthesize via Google Cloud TTS if configured
      const ttsApiKey = process.env.GOOGLE_TTS_API_KEY?.trim();
      if (!ttsApiKey) {
        return NextResponse.json({ fallback: "web_speech" });
      }

      const ttsResponse = await fetch(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(ttsApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: { text: normalizedText },
            voice: {
              languageCode: "it-IT",
              name: VOICE_ID,
            },
            audioConfig: {
              audioEncoding: "MP3",
              speakingRate: speed,
            },
          }),
        }
      );

      if (!ttsResponse.ok) {
        console.warn("[api/tts] Google TTS error:", ttsResponse.status);
        return NextResponse.json({ fallback: "web_speech" });
      }

      const ttsJson = (await ttsResponse.json()) as { audioContent?: string };
      if (!ttsJson.audioContent) {
        return NextResponse.json({ fallback: "web_speech" });
      }

      const mp3Buffer = Buffer.from(ttsJson.audioContent, "base64");
      const { error: uploadError } = await supabase.storage
        .from(TTS_BUCKET)
        .upload(storagePath, mp3Buffer, {
          contentType: "audio/mpeg",
          upsert: true,
        });

      if (uploadError) {
        console.warn("[api/tts] Storage upload failed:", uploadError.message);
        return NextResponse.json({ fallback: "web_speech" });
      }

      await supabase.from("audio_cache").upsert(
        {
          text_hash: hash,
          storage_path: storagePath,
          voice_id: VOICE_ID,
        },
        { onConflict: "text_hash" }
      );

      const { data: urlData } = supabase.storage
        .from(TTS_BUCKET)
        .getPublicUrl(storagePath);

      return NextResponse.json({
        url: urlData.publicUrl,
        cached: false,
      });
    }

    return NextResponse.json({ fallback: "web_speech" });
  } catch (err) {
    console.warn("[api/tts] Falling back to web_speech:", err);
    return NextResponse.json({ fallback: "web_speech" });
  }
}
