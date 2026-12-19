"use client";

import * as React from "react";

export const SESSION_NO_AUDIO_KEY = "italian_session_no_audio";

export function readSessionNoAudioMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SESSION_NO_AUDIO_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeSessionNoAudioMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      SESSION_NO_AUDIO_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    // Ignore storage errors
  }
}

export function useSessionNoAudioMode(): [
  boolean,
  (next: boolean) => void,
] {
  const [noAudioMode, setNoAudioModeState] = React.useState(false);

  React.useEffect(() => {
    setNoAudioModeState(readSessionNoAudioMode());
  }, []);

  const setNoAudioMode = React.useCallback((next: boolean) => {
    setNoAudioModeState(next);
    writeSessionNoAudioMode(next);
  }, []);

  return [noAudioMode, setNoAudioMode];
}
