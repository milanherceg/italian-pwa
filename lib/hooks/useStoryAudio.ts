"use client";

import * as React from "react";
import {
  cancelStorySpeech,
  DEFAULT_STORY_PAUSE_MODE,
  DEFAULT_STORY_SPEED,
  getPauseDurationMs,
  isSpeechSynthesisSupported,
  readStoredStoryPauseMode,
  readStoredStorySpeed,
  speakItalianText,
  STORY_PAUSE_PRESETS,
  STORY_SPEED_PRESETS,
  type StoryPauseMode,
  type StoryPlaybackSpeed,
  writeStoredStoryPauseMode,
  writeStoredStorySpeed,
} from "@/lib/audio/story-tts";
import type { StorySentence } from "@/lib/schemas/story";

interface UseStoryAudioOptions {
  sentences: readonly StorySentence[];
  initialIndex?: number;
  keepScreenAwake?: boolean;
}

export function useStoryAudio({
  sentences,
  initialIndex = 0,
  keepScreenAwake = true,
}: UseStoryAudioOptions) {
  const maxIndex = Math.max(0, sentences.length - 1);
  const clampedInitial = Math.min(maxIndex, Math.max(0, initialIndex));

  const [activeSentenceIndex, setActiveSentenceIndex] =
    React.useState<number>(clampedInitial);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isWaitingPause, setIsWaitingPause] = React.useState(false);
  const [loopSentence, setLoopSentence] = React.useState(false);
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [speed, setSpeedState] =
    React.useState<StoryPlaybackSpeed>(DEFAULT_STORY_SPEED);
  const [pauseMode, setPauseModeState] =
    React.useState<StoryPauseMode>(DEFAULT_STORY_PAUSE_MODE);
  const [speakingWord, setSpeakingWord] = React.useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = React.useState(true);

  // Hydrate persisted audio preferences on client mount (avoids SSR mismatch)
  React.useEffect(() => {
    setSpeedState(readStoredStorySpeed());
    setPauseModeState(readStoredStoryPauseMode());
    setSpeechSupported(isSpeechSynthesisSupported());
  }, []);

  const isPlayingRef = React.useRef(false);
  const loopRef = React.useRef(false);
  const speedRef = React.useRef<StoryPlaybackSpeed>(DEFAULT_STORY_SPEED);
  const pauseModeRef = React.useRef<StoryPauseMode>(DEFAULT_STORY_PAUSE_MODE);
  const playSessionRef = React.useRef(0);
  const pauseTimerRef = React.useRef<number | null>(null);
  const wakeLockRef = React.useRef<WakeLockSentinel | null>(null);
  const playSentenceAtRef = React.useRef<
    ((index: number, overrideSpeed?: StoryPlaybackSpeed) => void) | null
  >(null);

  React.useEffect(() => {
    loopRef.current = loopSentence;
  }, [loopSentence]);

  React.useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  React.useEffect(() => {
    pauseModeRef.current = pauseMode;
  }, [pauseMode]);

  const clearPauseTimer = React.useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  const acquireWakeLock = React.useCallback(async () => {
    if (
      !keepScreenAwake ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator) ||
      wakeLockRef.current !== null
    ) {
      return;
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
      wakeLockRef.current.addEventListener("release", () => {
        wakeLockRef.current = null;
      });
    } catch {
      // Ignore if disallowed
    }
  }, [keepScreenAwake]);

  const releaseWakeLock = React.useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore
      } finally {
        wakeLockRef.current = null;
      }
    }
  }, []);

  React.useEffect(() => {
    if (isPlaying) {
      void acquireWakeLock();
    } else {
      void releaseWakeLock();
    }
  }, [isPlaying, acquireWakeLock, releaseWakeLock]);

  React.useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState === "visible" && isPlayingRef.current) {
        void acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [acquireWakeLock]);

  const pause = React.useCallback(() => {
    playSessionRef.current += 1;
    isPlayingRef.current = false;
    setIsPlaying(false);
    setIsWaitingPause(false);
    setSpeakingWord(null);
    clearPauseTimer();
    cancelStorySpeech();
  }, [clearPauseTimer]);

  React.useEffect(() => {
    return () => {
      pause();
      void releaseWakeLock();
    };
  }, [pause, releaseWakeLock]);

  const playSentenceAt = React.useCallback(
    (index: number, overrideSpeed?: StoryPlaybackSpeed) => {
      const sentence = sentences[index];
      if (!sentence) {
        pause();
        return;
      }

      clearPauseTimer();
      setIsWaitingPause(false);
      setSpeakingWord(null);

      const sessionToken = ++playSessionRef.current;
      isPlayingRef.current = true;
      setIsPlaying(true);
      setActiveSentenceIndex(index);

      const rateToUse = overrideSpeed ?? speedRef.current;

      speakItalianText(sentence.italian, {
        rate: rateToUse,
        onEnd: () => {
          if (
            !isPlayingRef.current ||
            playSessionRef.current !== sessionToken
          ) {
            return;
          }

          if (loopRef.current) {
            const loopDelayMs = Math.min(
              getPauseDurationMs(pauseModeRef.current),
              900
            );
            setIsWaitingPause(true);
            pauseTimerRef.current = window.setTimeout(() => {
              if (
                isPlayingRef.current &&
                playSessionRef.current === sessionToken
              ) {
                setIsWaitingPause(false);
                playSentenceAtRef.current?.(index);
              }
            }, loopDelayMs);
            return;
          }

          const nextIdx = index + 1;
          if (nextIdx < sentences.length) {
            const delayMs = getPauseDurationMs(pauseModeRef.current);
            setIsWaitingPause(true);
            pauseTimerRef.current = window.setTimeout(() => {
              if (
                isPlayingRef.current &&
                playSessionRef.current === sessionToken
              ) {
                setIsWaitingPause(false);
                playSentenceAtRef.current?.(nextIdx);
              }
            }, delayMs);
          } else {
            pause();
          }
        },
        onError: () => {
          if (playSessionRef.current === sessionToken) {
            pause();
          }
        },
      });
    },
    [sentences, clearPauseTimer, pause]
  );

  React.useEffect(() => {
    playSentenceAtRef.current = playSentenceAt;
  }, [playSentenceAt]);

  const play = React.useCallback(() => {
    playSentenceAt(activeSentenceIndex);
  }, [activeSentenceIndex, playSentenceAt]);

  const togglePlay = React.useCallback(() => {
    if (isPlayingRef.current) {
      pause();
    } else {
      playSentenceAt(activeSentenceIndex);
    }
  }, [activeSentenceIndex, pause, playSentenceAt]);

  const prevSentence = React.useCallback(() => {
    const prevIdx = Math.max(0, activeSentenceIndex - 1);
    setActiveSentenceIndex(prevIdx);
    if (isPlayingRef.current) {
      playSentenceAt(prevIdx);
    }
  }, [activeSentenceIndex, playSentenceAt]);

  const nextSentence = React.useCallback(() => {
    const nextIdx = Math.min(maxIndex, activeSentenceIndex + 1);
    setActiveSentenceIndex(nextIdx);
    if (isPlayingRef.current) {
      playSentenceAt(nextIdx);
    }
  }, [activeSentenceIndex, maxIndex, playSentenceAt]);

  const jumpToSentence = React.useCallback(
    (index: number, autoPlay = true) => {
      const safeIdx = Math.min(maxIndex, Math.max(0, index));
      setActiveSentenceIndex(safeIdx);
      if (autoPlay) {
        playSentenceAt(safeIdx);
      } else if (isPlayingRef.current) {
        playSentenceAt(safeIdx);
      }
    },
    [maxIndex, playSentenceAt]
  );

  const selectSentence = React.useCallback(
    (index: number) => {
      const safeIdx = Math.min(maxIndex, Math.max(0, index));
      setActiveSentenceIndex(safeIdx);
      if (isPlayingRef.current) {
        playSentenceAt(safeIdx);
      }
    },
    [maxIndex, playSentenceAt]
  );

  const setSpeed = React.useCallback(
    (nextSpeed: StoryPlaybackSpeed) => {
      setSpeedState(nextSpeed);
      speedRef.current = nextSpeed;
      writeStoredStorySpeed(nextSpeed);
      if (isPlayingRef.current) {
        playSentenceAt(activeSentenceIndex, nextSpeed);
      }
    },
    [activeSentenceIndex, playSentenceAt]
  );

  const cycleSpeed = React.useCallback(() => {
    const idx = STORY_SPEED_PRESETS.findIndex(
      (p) => p.value === speedRef.current
    );
    const next =
      STORY_SPEED_PRESETS[(idx + 1) % STORY_SPEED_PRESETS.length]!.value;
    setSpeed(next);
  }, [setSpeed]);

  const setPauseMode = React.useCallback((nextMode: StoryPauseMode) => {
    setPauseModeState(nextMode);
    pauseModeRef.current = nextMode;
    writeStoredStoryPauseMode(nextMode);
  }, []);

  const cyclePauseMode = React.useCallback(() => {
    const idx = STORY_PAUSE_PRESETS.findIndex(
      (p) => p.id === pauseModeRef.current
    );
    const next =
      STORY_PAUSE_PRESETS[(idx + 1) % STORY_PAUSE_PRESETS.length]!.id;
    setPauseMode(next);
  }, [setPauseMode]);

  const toggleLoopSentence = React.useCallback(() => {
    setLoopSentence((prev) => !prev);
  }, []);

  const toggleAutoScroll = React.useCallback(() => {
    setAutoScroll((prev) => !prev);
  }, []);

  /**
   * Pauses story playback (preserving activeSentenceIndex) and clearly
   * pronounces a single word on demand.
   */
  const speakWord = React.useCallback(
    (word: string, rate = 0.85) => {
      const trimmed = word.trim();
      if (!trimmed) return;

      if (isPlayingRef.current) {
        pause();
      } else {
        clearPauseTimer();
        cancelStorySpeech();
      }

      setSpeakingWord(trimmed);
      speakItalianText(trimmed, {
        rate,
        onEnd: () => setSpeakingWord((curr) => (curr === trimmed ? null : curr)),
        onError: () =>
          setSpeakingWord((curr) => (curr === trimmed ? null : curr)),
      });
    },
    [pause, clearPauseTimer]
  );

  return {
    activeSentenceIndex,
    isPlaying,
    isWaitingPause,
    loopSentence,
    autoScroll,
    speed,
    pauseMode,
    speakingWord,
    speechSupported,
    play,
    pause,
    togglePlay,
    prevSentence,
    nextSentence,
    jumpToSentence,
    selectSentence,
    setSpeed,
    cycleSpeed,
    setPauseMode,
    cyclePauseMode,
    toggleLoopSentence,
    setAutoScroll,
    toggleAutoScroll,
    speakWord,
  };
}
