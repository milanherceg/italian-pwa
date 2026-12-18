import { readLocalSettings } from "@/lib/settings";

export type TtsPlaybackRate = 0.75 | 0.85 | 1.0 | 1.15;

export interface SpeakItalianOptions {
  rate?: TtsPlaybackRate;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

let cachedItalianVoice: SpeechSynthesisVoice | null = null;
let activeUtteranceId = 0;
let activeAudioElement: HTMLAudioElement | null = null;
let ttsBackendUnavailable = false;

const sessionUrlCache = new Map<string, string>();

export function clearTtsSessionCache(): void {
  sessionUrlCache.clear();
  ttsBackendUnavailable = false;
}

export function isItalianTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    (("speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined") ||
      typeof Audio !== "undefined")
  );
}

function isWebSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function selectItalianVoice(
  voices: readonly SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const italianVoices = voices.filter((voice) =>
    voice.lang.toLowerCase().replace("_", "-").startsWith("it")
  );
  if (italianVoices.length === 0) {
    return null;
  }

  const exactIt = italianVoices.filter(
    (voice) => voice.lang.toLowerCase().replace("_", "-") === "it-it"
  );
  const pool = exactIt.length > 0 ? exactIt : italianVoices;

  const preferred = pool.find((voice) =>
    /natural|neural|google|alice|federica|luca|premium/i.test(voice.name)
  );

  return preferred ?? pool[0] ?? null;
}

function resolveItalianVoice(
  preferredVoiceURI?: string | null
): SpeechSynthesisVoice | null {
  if (!isWebSpeechSupported()) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    if (preferredVoiceURI) {
      const exact = voices.find((v) => v.voiceURI === preferredVoiceURI);
      if (exact) return exact;
    }
    cachedItalianVoice = selectItalianVoice(voices);
  }
  return cachedItalianVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    resolveItalianVoice();
  });
}

function stopActiveAudioElement(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.src = "";
    activeAudioElement = null;
  }
}

/**
 * Cancels any currently playing or queued speech immediately.
 */
export function stopItalianSpeech(): void {
  activeUtteranceId += 1;
  stopActiveAudioElement();
  if (isWebSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

function speakWithWebSpeech(
  text: string,
  rate: TtsPlaybackRate,
  currentId: number,
  options: SpeakItalianOptions,
  preferredVoiceURI?: string | null
): void {
  if (!isWebSpeechSupported()) {
    if (currentId === activeUtteranceId) {
      options.onError?.();
    }
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "it-IT";
  utterance.rate = rate;
  utterance.pitch = 1.0;

  const voice = resolveItalianVoice(preferredVoiceURI);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }

  utterance.onstart = () => {
    if (currentId === activeUtteranceId) {
      options.onStart?.();
    }
  };

  utterance.onend = () => {
    if (currentId === activeUtteranceId) {
      options.onEnd?.();
    }
  };

  utterance.onerror = () => {
    if (currentId === activeUtteranceId) {
      options.onEnd?.();
    }
  };

  window.speechSynthesis.speak(utterance);
}

function playAudioUrl(
  url: string,
  text: string,
  rate: TtsPlaybackRate,
  currentId: number,
  options: SpeakItalianOptions
): void {
  stopActiveAudioElement();
  const audio = new Audio(url);
  activeAudioElement = audio;

  audio.onplay = () => {
    if (currentId === activeUtteranceId) {
      options.onStart?.();
    }
  };

  audio.onended = () => {
    if (activeAudioElement === audio) {
      activeAudioElement = null;
    }
    if (currentId === activeUtteranceId) {
      options.onEnd?.();
    }
  };

  audio.onerror = () => {
    if (activeAudioElement === audio) {
      activeAudioElement = null;
    }
    if (currentId === activeUtteranceId) {
      speakWithWebSpeech(text, rate, currentId, options);
    }
  };

  void audio.play().catch(() => {
    if (currentId === activeUtteranceId) {
      speakWithWebSpeech(text, rate, currentId, options);
    }
  });
}

/**
 * Hybrid Italian TTS:
 * 1. Checks in-memory session URL cache -> plays via HTMLAudioElement
 * 2. Calls POST /api/tts (Supabase audio_cache + Google Cloud Neural2 TTS)
 * 3. Falls back seamlessly to browser Web Speech API (`it-IT`)
 */
export function speakItalian(
  text: string,
  options: SpeakItalianOptions = {}
): void {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (!trimmed || typeof window === "undefined") {
    options.onError?.();
    return;
  }

  stopActiveAudioElement();
  if (isWebSpeechSupported()) {
    window.speechSynthesis.cancel();
  }

  const currentId = ++activeUtteranceId;
  const localSettings = readLocalSettings();
  const rate = (options.rate ?? localSettings.defaultPlaybackSpeed) as TtsPlaybackRate;
  const preferredVoiceURI = localSettings.preferredVoiceURI;
  const cacheKey = `${rate}:${trimmed}`;

  const cachedUrl = sessionUrlCache.get(cacheKey);
  if (cachedUrl) {
    playAudioUrl(cachedUrl, trimmed, rate, currentId, options);
    return;
  }

  if (ttsBackendUnavailable) {
    speakWithWebSpeech(trimmed, rate, currentId, options, preferredVoiceURI);
    return;
  }

  const apiSpeed = rate <= 0.85 ? 0.75 : 1.0;

  void fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: trimmed, speed: apiSpeed }),
  })
    .then(async (res) => {
      if (currentId !== activeUtteranceId) return;
      if (!res.ok) {
        speakWithWebSpeech(trimmed, rate, currentId, options, preferredVoiceURI);
        return;
      }
      const data = (await res.json()) as {
        url?: string;
        fallback?: string;
      };
      if (currentId !== activeUtteranceId) return;

      if (data.url) {
        sessionUrlCache.set(cacheKey, data.url);
        playAudioUrl(data.url, trimmed, rate, currentId, options);
      } else {
        if (data.fallback === "web_speech") {
          ttsBackendUnavailable = true;
        }
        speakWithWebSpeech(trimmed, rate, currentId, options, preferredVoiceURI);
      }
    })
    .catch(() => {
      if (currentId === activeUtteranceId) {
        speakWithWebSpeech(trimmed, rate, currentId, options, preferredVoiceURI);
      }
    });
}
