"use client";

import {
  getBestItalianVoice,
  isSpeechSynthesisSupported,
  selectBestItalianVoice,
  speakItalian,
  stopItalianSpeech,
} from "@/lib/audio/italian-tts";

export {
  getBestItalianVoice,
  isSpeechSynthesisSupported,
  selectBestItalianVoice,
};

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
  stopItalianSpeech();
}

export interface SpeakSentenceOptions {
  rate: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Speaks a single Italian sentence or word cleanly using the unified Italian TTS engine.
 */
export function speakItalianText(
  text: string,
  options: SpeakSentenceOptions
): void {
  void speakItalian(text, {
    rate: options.rate,
    useApiCache: false,
    onStart: options.onStart,
    onEnd: options.onEnd,
    onError: options.onError,
  });
}
