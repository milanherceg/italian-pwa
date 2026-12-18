"use client";

import * as React from "react";

const DISMISS_STORAGE_KEY = "pwa_install_dismissed_until";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export type PwaPlatform = "android" | "ios" | "desktop" | "unsupported";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

function detectPlatform(): PwaPlatform {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "unsupported";
  }

  const ua = navigator.userAgent || "";
  const isIosDevice =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);

  if (isIosDevice) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Windows|Macintosh|Linux|CrOS/i.test(ua)) return "desktop";
  return "unsupported";
}

function checkIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMatch =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(standaloneMatch || iosStandalone);
}

function readIsDismissed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until)) return false;
    return Date.now() < until;
  } catch {
    return false;
  }
}

export function usePwaInstall() {
  const [hydrated, setHydrated] = React.useState(false);
  const [platform, setPlatform] = React.useState<PwaPlatform>("unsupported");
  const [isInstalled, setIsInstalled] = React.useState(false);
  const [isDismissed, setIsDismissed] = React.useState(true);
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    setPlatform(detectPlatform());
    setIsInstalled(checkIsStandalone());
    setIsDismissed(readIsDismissed());
    setHydrated(true);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;

    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    mediaQuery?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      mediaQuery?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const dismiss = React.useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(
        DISMISS_STORAGE_KEY,
        String(Date.now() + SNOOZE_MS)
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const triggerNativeInstall = React.useCallback(async (): Promise<
    "accepted" | "dismissed" | "unavailable"
  > => {
    if (!deferredPrompt) return "unavailable";
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return choice.outcome;
    } catch {
      return "unavailable";
    }
  }, [deferredPrompt]);

  const canPromptNative = deferredPrompt !== null;
  const isIos = platform === "ios";

  return {
    hydrated,
    platform,
    isIos,
    isInstalled,
    isDismissed,
    canPromptNative,
    canInstall: !isInstalled && (canPromptNative || isIos),
    shouldShowBanner:
      hydrated && !isInstalled && !isDismissed && (canPromptNative || isIos),
    triggerNativeInstall,
    dismiss,
  };
}
