import { readLocalSettings } from "@/lib/settings";

export type TtsPlaybackRate = 0.75 | 0.85 | 1.0 | 1.15;

export interface SpeakItalianOptions {
  /** Playback rate (default from user settings, typically 0.85–1.0). */
  rate?: number;
  /** Explicit pause duration in ms between sentences/turns (overrides automatic pacing). */
  pauseMs?: number;
  /** Whether to try /api/tts MP3 cache before falling back to Web Speech (default: true). */
  useApiCache?: boolean;
  /** Optional explicit Web Speech voiceURI override (e.g. for testing voices in /settings). */
  voiceURI?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface ItalianSpeechSegment {
  text: string;
  isLineBreakAfter: boolean;
}

const DEFAULT_PLAYBACK_RATE = 0.85;

/**
 * Common Italian abbreviations (lowercased, without trailing dot) that must NOT
 * trigger a sentence split when followed by a period.
 */
const ITALIAN_ABBREVIATIONS = new Set([
  "sig",
  "sig.ra",
  "sig.na",
  "dott",
  "dr",
  "dott.ssa",
  "prof",
  "prof.ssa",
  "ing",
  "avv",
  "ecc",
  "es",
  "n",
  "s",
  "st",
  "m",
  "f",
  "km",
  "min",
]);

const CLOSING_PUNCTUATION_RE = /^["'”’»)\]]/;
const SINGLE_LETTER_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ]$/;

function splitLineIntoSegments(line: string): string[] {
  const normalized = line.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const segments: string[] = [];
  let start = 0;
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i]!;

    const isEllipsisAscii =
      ch === "." &&
      normalized[i + 1] === "." &&
      normalized[i + 2] === ".";
    const isEllipsisUnicode = ch === "…";
    const isQuestionOrBang = ch === "?" || ch === "!";
    const isSingleDot = ch === "." && !isEllipsisAscii;

    if (!isEllipsisAscii && !isEllipsisUnicode && !isQuestionOrBang && !isSingleDot) {
      i += 1;
      continue;
    }

    // Advance past the punctuation token itself
    let punctEnd = i;
    if (isEllipsisAscii) {
      punctEnd = i + 2;
      while (punctEnd + 1 < normalized.length && normalized[punctEnd + 1] === ".") {
        punctEnd += 1;
      }
    } else if (isQuestionOrBang) {
      while (
        punctEnd + 1 < normalized.length &&
        (normalized[punctEnd + 1] === "?" || normalized[punctEnd + 1] === "!")
      ) {
        punctEnd += 1;
      }
    }

    // For a single dot, skip numbers/decimals (e.g. 2.50, 1.000) and mid-word dots (e.g. sig.ra)
    if (isSingleDot) {
      const prevChar = i > 0 ? normalized[i - 1]! : "";
      const nextChar = i + 1 < normalized.length ? normalized[i + 1]! : "";

      if (/\d/.test(prevChar) && /\d/.test(nextChar)) {
        i += 1;
        continue;
      }

      // Check what follows optional closing quotes/brackets
      let afterClosing = punctEnd + 1;
      while (
        afterClosing < normalized.length &&
        CLOSING_PUNCTUATION_RE.test(normalized[afterClosing]!)
      ) {
        afterClosing += 1;
      }
      if (
        afterClosing < normalized.length &&
        !/\s/.test(normalized[afterClosing]!)
      ) {
        // Attached to next character (e.g. sig.ra, dott.ssa, U.S.A., 2.50)
        i += 1;
        continue;
      }

      // Extract the token immediately before this dot to check abbreviations & initials
      let wordStart = i - 1;
      while (
        wordStart >= start &&
        !/[\s"'“‘«(\[/—-]/.test(normalized[wordStart]!)
      ) {
        wordStart -= 1;
      }
      const tokenBeforeDot = normalized.slice(wordStart + 1, i);
      const lowerToken = tokenBeforeDot.toLowerCase();

      if (
        SINGLE_LETTER_RE.test(tokenBeforeDot) ||
        ITALIAN_ABBREVIATIONS.has(lowerToken)
      ) {
        i += 1;
        continue;
      }
    }

    // Consume any closing quotes/brackets attached to the sentence (e.g. ?", !", .")
    let end = punctEnd;
    while (
      end + 1 < normalized.length &&
      CLOSING_PUNCTUATION_RE.test(normalized[end + 1]!)
    ) {
      end += 1;
    }

    const segment = normalized.slice(start, end + 1).trim();
    if (segment) {
      segments.push(segment);
    }

    i = end + 1;
    while (i < normalized.length && /\s/.test(normalized[i]!)) {
      i += 1;
    }
    start = i;
  }

  const tail = normalized.slice(start).trim();
  if (tail) {
    segments.push(tail);
  }

  return segments;
}

/**
 * Splits Italian text into individual sentences / dialogue turns for natural
 * utterance-by-utterance TTS playback.
 */
export function splitItalianSegments(text: string): ItalianSpeechSegment[] {
  if (!text) return [];

  const lines = text.split(/\r?\n/);
  const result: ItalianSpeechSegment[] = [];

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const lineSegments = splitLineIntoSegments(lines[lineIdx]!);
    if (lineSegments.length === 0) continue;

    const hasMoreNonEmptyLines = lines
      .slice(lineIdx + 1)
      .some((l) => l.trim().length > 0);

    for (let segIdx = 0; segIdx < lineSegments.length; segIdx += 1) {
      const isLastInLine = segIdx === lineSegments.length - 1;
      result.push({
        text: lineSegments[segIdx]!,
        isLineBreakAfter: isLastInLine && hasMoreNonEmptyLines,
      });
    }
  }

  return result;
}

export function splitItalianSentences(text: string): string[] {
  return splitItalianSegments(text).map((s) => s.text);
}

/**
 * Computes a natural pause duration (ms) after speaking `segment` at `rate`.
 */
function computeInterSentencePauseMs(
  segment: ItalianSpeechSegment,
  rate: number,
  explicitPauseMs?: number
): number {
  if (typeof explicitPauseMs === "number" && explicitPauseMs >= 0) {
    return explicitPauseMs;
  }

  const isSlow = rate <= 0.75;

  if (segment.isLineBreakAfter) {
    return isSlow ? 1200 : 850;
  }

  const stripped = segment.text.replace(/["'”’»)\]]+$/g, "").trim();
  const wordCount = stripped ? stripped.split(/\s+/).length : 0;
  const endsWithQuestionOrBang = /[?!]$/.test(stripped);

  if (isSlow) {
    return endsWithQuestionOrBang ? 1125 : 1050;
  }

  if (wordCount > 0 && wordCount <= 2) {
    return 550;
  }

  return endsWithQuestionOrBang ? 750 : 700;
}

// ---------------------------------------------------------------------------
// Voice selection & browser support
// ---------------------------------------------------------------------------

let cachedBestVoice: SpeechSynthesisVoice | null = null;
let activePlaybackId = 0;
let activeTimeoutId: ReturnType<typeof setTimeout> | null = null;
// Keep a module-level reference to the active utterance so Safari/Chrome GC
// does not drop onend callbacks mid-sentence.
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let activeAudioElement: HTMLAudioElement | null = null;
let activeFinalizer: ((outcome: "done" | "cancelled" | "error") => void) | null =
  null;
let ttsBackendStatus: { checked: boolean; configured: boolean } = {
  checked: false,
  configured: false,
};

const TTS_BROWSER_CACHE_NAME = "italiano-tts-audio-v1";
const sessionUrlCache = new Map<string, string>();

export function clearTtsSessionCache(): void {
  sessionUrlCache.clear();
  ttsBackendStatus = { checked: false, configured: false };
}

export async function checkNeuralTtsConfigured(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (ttsBackendStatus.checked) return ttsBackendStatus.configured;
  if (!navigator.onLine) return false;

  try {
    const res = await fetch("/api/tts?status=1", { cache: "no-store" });
    if (!res.ok) {
      ttsBackendStatus = { checked: true, configured: false };
      return false;
    }
    const data = (await res.json()) as { configured?: boolean };
    const configured = Boolean(data.configured);
    ttsBackendStatus = { checked: true, configured };
    return configured;
  } catch {
    return false;
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function isItalianTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    (isSpeechSynthesisSupported() || typeof Audio !== "undefined")
  );
}

export const PREFERRED_ITALIAN_VOICE_KEY = "preferredItalianVoiceURI";

export function getPreferredItalianVoiceURI(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFERRED_ITALIAN_VOICE_KEY);
    return raw && raw.trim().length > 0 ? raw : null;
  } catch {
    return null;
  }
}

export function setPreferredItalianVoiceURI(voiceURI: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (voiceURI && voiceURI.trim().length > 0) {
      window.localStorage.setItem(PREFERRED_ITALIAN_VOICE_KEY, voiceURI);
    } else {
      window.localStorage.removeItem(PREFERRED_ITALIAN_VOICE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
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

/**
 * Returns deduplicated Italian (`it-IT` / `it`) Web Speech voices on this device,
 * sorted by quality (Enhanced/Premium/Google/Alice/Federica/Luca/Elsa/Diego first).
 */
export function getAvailableItalianVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  const raw = window.speechSynthesis.getVoices();
  const seen = new Set<string>();
  const italian: SpeechSynthesisVoice[] = [];

  for (const voice of raw) {
    const lang = voice.lang.toLowerCase().replace("_", "-");
    if (!lang.startsWith("it")) continue;
    const dedupeKey = `${voice.voiceURI}::${voice.name}::${lang}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    italian.push(voice);
  }

  italian.sort((a, b) => {
    const diff = scoreItalianVoice(b) - scoreItalianVoice(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });

  return italian;
}

/**
 * Subscribes to async `voiceschanged` updates (needed on Safari/Chrome).
 * Invokes `callback` immediately with current voices and again whenever voices load.
 */
export function subscribeItalianVoices(
  callback: (voices: SpeechSynthesisVoice[]) => void
): () => void {
  if (typeof window === "undefined" || !isSpeechSynthesisSupported()) {
    return () => {};
  }

  const emit = () => {
    callback(getAvailableItalianVoices());
  };

  emit();
  window.speechSynthesis.addEventListener?.("voiceschanged", emit);
  // Safari sometimes populates voices slightly after mount without firing voiceschanged
  const fallbackTimer = window.setTimeout(emit, 350);

  return () => {
    window.speechSynthesis.removeEventListener?.("voiceschanged", emit);
    window.clearTimeout(fallbackTimer);
  };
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

export function getBestItalianVoice(
  preferredVoiceURI?: string | null
): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  const targetURI =
    preferredVoiceURI !== undefined
      ? preferredVoiceURI
      : (getPreferredItalianVoiceURI() ?? readLocalSettings().preferredVoiceURI);

  if (voices.length > 0) {
    if (targetURI) {
      const exact = voices.find((v) => v.voiceURI === targetURI);
      if (exact) return exact;
    }
    cachedBestVoice = selectBestItalianVoice(voices);
  }
  return cachedBestVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    getBestItalianVoice();
  });
}

// ---------------------------------------------------------------------------
// Cancellation & timers
// ---------------------------------------------------------------------------

function clearActiveTimeout(): void {
  if (activeTimeoutId !== null) {
    clearTimeout(activeTimeoutId);
    activeTimeoutId = null;
  }
}

function stopActiveAudioElement(): void {
  if (activeAudioElement) {
    activeAudioElement.onplay = null;
    activeAudioElement.onended = null;
    activeAudioElement.onerror = null;
    activeAudioElement.pause();
    activeAudioElement.src = "";
    activeAudioElement = null;
  }
}

/**
 * Immediately cancels any active or queued Italian speech, clears pending
 * inter-sentence pause timers, and resolves any awaiting playback promise.
 */
export function stopItalianSpeech(): void {
  activePlaybackId += 1;
  clearActiveTimeout();
  activeUtteranceRef = null;
  stopActiveAudioElement();

  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }

  const finalizer = activeFinalizer;
  activeFinalizer = null;
  finalizer?.("cancelled");
}

function waitCancellable(ms: number, playbackId: number): Promise<boolean> {
  if (ms <= 0) {
    return Promise.resolve(playbackId === activePlaybackId);
  }
  return new Promise((resolve) => {
    clearActiveTimeout();
    activeTimeoutId = setTimeout(() => {
      activeTimeoutId = null;
      resolve(playbackId === activePlaybackId);
    }, ms);
  });
}

// ---------------------------------------------------------------------------
// Single-sentence playback primitives
// ---------------------------------------------------------------------------

function speakSegmentWithWebSpeech(
  text: string,
  rate: number,
  playbackId: number,
  preferredVoiceURI: string | null | undefined,
  onFirstStart: () => void
): Promise<"done" | "cancelled" | "error"> {
  return new Promise((resolve) => {
    if (!isSpeechSynthesisSupported() || playbackId !== activePlaybackId) {
      resolve(playbackId !== activePlaybackId ? "cancelled" : "error");
      return;
    }

    const launch = () => {
      if (playbackId !== activePlaybackId) {
        resolve("cancelled");
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "it-IT";
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voice = getBestItalianVoice(preferredVoiceURI);
      if (voice) {
        utterance.voice = voice;
        // Always enforce 'it-IT'
        utterance.lang = "it-IT";
      }

      activeUtteranceRef = utterance;
      let settled = false;

      const finish = (result: "done" | "cancelled" | "error") => {
        if (settled) return;
        settled = true;
        if (activeUtteranceRef === utterance) {
          activeUtteranceRef = null;
        }
        resolve(result);
      };

      utterance.onstart = () => {
        if (playbackId === activePlaybackId) {
          onFirstStart();
        }
      };

      utterance.onend = () => {
        finish(playbackId === activePlaybackId ? "done" : "cancelled");
      };

      utterance.onerror = (event) => {
        if (
          playbackId !== activePlaybackId ||
          event.error === "interrupted" ||
          event.error === "canceled"
        ) {
          finish("cancelled");
        } else {
          finish("error");
        }
      };

      window.speechSynthesis.speak(utterance);
    };

    const wasBusy =
      window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (wasBusy) {
      window.speechSynthesis.cancel();
      void waitCancellable(50, playbackId).then((stillActive) => {
        if (!stillActive) {
          resolve("cancelled");
          return;
        }
        launch();
      });
    } else {
      launch();
    }
  });
}

function playAudioUrl(
  url: string,
  text: string,
  rate: number,
  playbackId: number,
  preferredVoiceURI: string | null | undefined,
  onFirstStart: () => void
): Promise<"done" | "cancelled" | "error"> {
  return new Promise((resolve) => {
    if (playbackId !== activePlaybackId) {
      resolve("cancelled");
      return;
    }

    stopActiveAudioElement();
    const audio = new Audio(url);
    activeAudioElement = audio;
    let settled = false;

    const finish = (result: "done" | "cancelled" | "error") => {
      if (settled) return;
      settled = true;
      if (activeAudioElement === audio) {
        activeAudioElement = null;
      }
      resolve(result);
    };

    audio.onplay = () => {
      if (playbackId === activePlaybackId) {
        onFirstStart();
      }
    };

    audio.onended = () => {
      finish(playbackId === activePlaybackId ? "done" : "cancelled");
    };

    audio.onerror = () => {
      if (activeAudioElement === audio) {
        activeAudioElement = null;
      }
      if (playbackId !== activePlaybackId) {
        finish("cancelled");
        return;
      }
      void speakSegmentWithWebSpeech(
        text,
        rate,
        playbackId,
        preferredVoiceURI,
        onFirstStart
      ).then(finish);
    };

    void audio.play().catch(() => {
      if (playbackId !== activePlaybackId) {
        finish("cancelled");
        return;
      }
      void speakSegmentWithWebSpeech(
        text,
        rate,
        playbackId,
        preferredVoiceURI,
        onFirstStart
      ).then(finish);
    });
  });
}

async function speakSingleSegment(
  text: string,
  rate: number,
  playbackId: number,
  useApiCache: boolean,
  preferredVoiceURI: string | null | undefined,
  onFirstStart: () => void
): Promise<"done" | "cancelled" | "error"> {
  if (playbackId !== activePlaybackId) return "cancelled";

  const localSettings = readLocalSettings();
  const wantsNeural = localSettings.audioEngine === "neural" && useApiCache;

  if (!wantsNeural) {
    return speakSegmentWithWebSpeech(
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  }

  const speedTier: "slow" | "normal" = rate <= 0.85 ? "slow" : "normal";
  const cacheKey = `${speedTier}:${text}`;
  const cachedUrl = sessionUrlCache.get(cacheKey);

  // Instant replay from session URL cache (works offline too if SW/Cache API cached the MP3)
  if (cachedUrl) {
    return playAudioUrl(
      cachedUrl,
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return speakSegmentWithWebSpeech(
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  }

  const configured = await checkNeuralTtsConfigured();
  if (playbackId !== activePlaybackId) return "cancelled";

  if (!configured || text.length > 320) {
    return speakSegmentWithWebSpeech(
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  }

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, speedTier }),
    });
    if (playbackId !== activePlaybackId) return "cancelled";

    if (!res.ok) {
      if (res.status === 503) {
        ttsBackendStatus = { checked: true, configured: false };
      }
      return speakSegmentWithWebSpeech(
        text,
        rate,
        playbackId,
        preferredVoiceURI,
        onFirstStart
      );
    }

    const data = (await res.json()) as {
      url?: string;
      fallback?: boolean;
    };
    if (playbackId !== activePlaybackId) return "cancelled";

    if (data.url) {
      sessionUrlCache.set(cacheKey, data.url);
      if ("caches" in window) {
        void window.caches
          .open(TTS_BROWSER_CACHE_NAME)
          .then((cache) => cache.add(data.url!))
          .catch(() => {});
      }
      return playAudioUrl(
        data.url,
        text,
        rate,
        playbackId,
        preferredVoiceURI,
        onFirstStart
      );
    }

    return speakSegmentWithWebSpeech(
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  } catch {
    if (playbackId !== activePlaybackId) return "cancelled";
    return speakSegmentWithWebSpeech(
      text,
      rate,
      playbackId,
      preferredVoiceURI,
      onFirstStart
    );
  }
}

// ---------------------------------------------------------------------------
// Public playback API
// ---------------------------------------------------------------------------

/**
 * Speaks a sequence of Italian sentences or dialogue turns one utterance at a
 * time, inserting natural pauses between consecutive segments.
 * Always resolves cleanly on completion, interruption, or error.
 */
export function speakItalianSequence(
  inputSegments: readonly (string | ItalianSpeechSegment)[],
  options: SpeakItalianOptions = {}
): Promise<void> {
  if (typeof window === "undefined" || !isItalianTtsSupported()) {
    options.onError?.();
    return Promise.resolve();
  }

  const segments: ItalianSpeechSegment[] = [];
  for (const item of inputSegments) {
    if (typeof item === "string") {
      const cleaned = item.replace(/\s+/g, " ").trim();
      if (cleaned) {
        segments.push({ text: cleaned, isLineBreakAfter: false });
      }
    } else {
      const cleaned = item.text.replace(/\s+/g, " ").trim();
      if (cleaned) {
        segments.push({
          text: cleaned,
          isLineBreakAfter: item.isLineBreakAfter,
        });
      }
    }
  }

  if (segments.length === 0) {
    options.onError?.();
    return Promise.resolve();
  }

  stopItalianSpeech();

  const playbackId = ++activePlaybackId;
  const localSettings = readLocalSettings();
  const rate = options.rate ?? localSettings.defaultPlaybackSpeed ?? DEFAULT_PLAYBACK_RATE;
  const preferredVoiceURI =
    options.voiceURI !== undefined
      ? options.voiceURI
      : (getPreferredItalianVoiceURI() ?? localSettings.preferredVoiceURI);
  const useApiCache = options.useApiCache ?? true;

  return new Promise<void>((resolve) => {
    let finalized = false;
    let started = false;

    const finalize = (outcome: "done" | "cancelled" | "error") => {
      if (finalized) return;
      finalized = true;
      if (activeFinalizer === finalize) {
        activeFinalizer = null;
      }
      if (outcome === "error") {
        options.onError?.();
      } else {
        options.onEnd?.();
      }
      resolve();
    };

    activeFinalizer = finalize;

    const notifyStartOnce = () => {
      if (!started && playbackId === activePlaybackId) {
        started = true;
        options.onStart?.();
      }
    };

    void (async () => {
      for (let idx = 0; idx < segments.length; idx += 1) {
        if (playbackId !== activePlaybackId) {
          finalize("cancelled");
          return;
        }

        const segment = segments[idx]!;
        const status = await speakSingleSegment(
          segment.text,
          rate,
          playbackId,
          useApiCache,
          preferredVoiceURI,
          notifyStartOnce
        );

        if (playbackId !== activePlaybackId || status === "cancelled") {
          finalize("cancelled");
          return;
        }

        if (status === "error") {
          finalize("error");
          return;
        }

        if (idx < segments.length - 1) {
          const delayMs = computeInterSentencePauseMs(
            segment,
            rate,
            options.pauseMs
          );
          const stillActive = await waitCancellable(delayMs, playbackId);
          if (!stillActive) {
            finalize("cancelled");
            return;
          }
        }
      }

      finalize("done");
    })();
  });
}

/**
 * Speaks Italian text sentence-by-sentence with natural inter-sentence pauses.
 * Splits multi-sentence text and multi-line dialogues automatically.
 */
export function speakItalian(
  text: string,
  options: SpeakItalianOptions = {}
): Promise<void> {
  const segments = splitItalianSegments(text);
  if (segments.length === 0) {
    options.onError?.();
    return Promise.resolve();
  }
  return speakItalianSequence(segments, options);
}
