"use client";

export type StoryPlaybackSpeed = 0.65 | 0.8 | 0.95 | 1.1;
export type StoryPauseMode = "short" | "normal" | "shadowing";

export const STORY_SPEED_PRESETS: readonly {
  value: StoryPlaybackSpeed;
  label: string;
  shortLabel: string;
}[] = [
  { value: 0.65, label: "Polako", shortLabel: "0.65×" },
  { value: 0.8, label: "Ugodno", shortLabel: "0.8×" },
  { value: 0.95, label: "Prirodno", shortLabel: "0.95×" },
  { value: 1.1, label: "Brzo", shortLabel: "1.1×" },
] as const;

export const STORY_PAUSE_PRESETS: readonly {
  id: StoryPauseMode;
  label: string;
  pillLabel: string;
  ms: number;
}[] = [
  { id: "short", label: "Kratka", pillLabel: "Pauza: 0.5s", ms: 500 },
  { id: "normal", label: "Normalna", pillLabel: "Pauza: 0.9s", ms: 900 },
  { id: "shadowing", label: "Shadowing", pillLabel: "Shadowing", ms: 2500 },
] as const;

export const DEFAULT_STORY_SPEED: StoryPlaybackSpeed = 0.8;
export const DEFAULT_STORY_PAUSE_MODE: StoryPauseMode = "normal";

const SPEED_STORAGE_KEY = "reader-audio-speed";
const PAUSE_STORAGE_KEY = "reader-audio-pause-mode";

let cachedBestVoice: SpeechSynthesisVoice | null = null;
// Keep a module-level reference to the active utterance so Safari/Chrome GC
// does not drop onend callbacks mid-sentence.
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let currentSpeechSession = 0;

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function scoreItalianVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase().replace("_", "-");
  if (!lang.startsWith("it")) return -1;

  let score = 0;
  if (lang === "it-it") score += 100;
  else score += 40;

  const name = voice.name.toLowerCase();
  if (/enhanced|premium|natural|neural/.test(name)) score += 60;
  if (/google/.test(name)) score += 50;
  if (/alice|federica|luca/.test(name)) score += 45;
  if (/elsa|diego|isabella|cosimo/.test(name)) score += 40;
  if (!voice.localService) score += 15;
  if (/compact|espeak/.test(name)) score -= 25;

  return score;
}

export function selectBestItalianVoice(
  voices: readonly SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreItalianVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

export function getBestItalianVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedBestVoice = selectBestItalianVoice(voices);
  }
  return cachedBestVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    getBestItalianVoice();
  });
}

export function getPauseDurationMs(mode: StoryPauseMode): number {
  return STORY_PAUSE_PRESETS.find((p) => p.id === mode)?.ms ?? 900;
}

export function readStoredStorySpeed(): StoryPlaybackSpeed {
  if (typeof window === "undefined") return DEFAULT_STORY_SPEED;
  try {
    const raw = window.localStorage.getItem(SPEED_STORAGE_KEY);
    const num = raw ? Number(raw) : NaN;
    if (STORY_SPEED_PRESETS.some((p) => p.value === num)) {
      return num as StoryPlaybackSpeed;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_STORY_SPEED;
}

export function writeStoredStorySpeed(speed: StoryPlaybackSpeed): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SPEED_STORAGE_KEY, String(speed));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredStoryPauseMode(): StoryPauseMode {
  if (typeof window === "undefined") return DEFAULT_STORY_PAUSE_MODE;
  try {
    const raw = window.localStorage.getItem(PAUSE_STORAGE_KEY);
    if (raw === "short" || raw === "normal" || raw === "shadowing") {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_STORY_PAUSE_MODE;
}

export function writeStoredStoryPauseMode(mode: StoryPauseMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAUSE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function cancelStorySpeech(): void {
  currentSpeechSession += 1;
  activeUtteranceRef = null;
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeakSentenceOptions {
  rate: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Speaks a single Italian sentence or word cleanly using `window.speechSynthesis`.
 * Always sets `utterance.lang = 'it-IT'` and selects the highest-quality Italian voice.
 */
export function speakItalianText(
  text: string,
  options: SpeakSentenceOptions
): number {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (!cleaned || !isSpeechSynthesisSupported()) {
    options.onError?.();
    return -1;
  }

  // Cancel any prior queued or active speech before starting a new utterance
  window.speechSynthesis.cancel();
  const sessionId = ++currentSpeechSession;

  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.lang = "it-IT";
  utterance.rate = options.rate;
  utterance.pitch = 1.0;

  const voice = getBestItalianVoice();
  if (voice) {
    utterance.voice = voice;
    // Always enforce 'it-IT' as requested
    utterance.lang = "it-IT";
  }

  activeUtteranceRef = utterance;

  utterance.onstart = () => {
    if (sessionId === currentSpeechSession) {
      options.onStart?.();
    }
  };

  utterance.onend = () => {
    if (activeUtteranceRef === utterance) {
      activeUtteranceRef = null;
    }
    if (sessionId === currentSpeechSession) {
      options.onEnd?.();
    }
  };

  utterance.onerror = (event) => {
    if (activeUtteranceRef === utterance) {
      activeUtteranceRef = null;
    }
    // 'interrupted' / 'canceled' happen naturally when user pauses or seeks
    if (
      sessionId === currentSpeechSession &&
      event.error !== "interrupted" &&
      event.error !== "canceled"
    ) {
      options.onError?.();
    }
  };

  window.speechSynthesis.speak(utterance);
  return sessionId;
}
