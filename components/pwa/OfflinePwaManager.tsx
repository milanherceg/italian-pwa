"use client";

import * as React from "react";
import { Check, RefreshCw, WifiOff } from "lucide-react";
import {
  flushSyncQueue,
  refreshSyncStatusCount,
  subscribeSyncStatus,
  type SyncStatusSnapshot,
} from "@/lib/offline/sync-queue";

export function OfflinePwaManager() {
  const [isOnline, setIsOnline] = React.useState(true);
  const [syncStatus, setSyncStatus] = React.useState<SyncStatusSnapshot>({
    phase: "idle",
    pendingCount: 0,
    lastSyncedCount: 0,
  });
  const [waitingWorker, setWaitingWorker] =
    React.useState<ServiceWorker | null>(null);
  const reloadingRef = React.useRef(false);

  // Track online/offline & sync queue
  React.useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const unsub = subscribeSyncStatus(setSyncStatus);
    void refreshSyncStatusCount();

    if (typeof navigator !== "undefined" && navigator.onLine) {
      void flushSyncQueue();
    }

    const handleOnline = () => {
      setIsOnline(true);
      void flushSyncQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleFocusOrVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine) {
        setIsOnline(true);
        void flushSyncQueue();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    return () => {
      unsub();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
    };
  }, []);

  // Register Service Worker in production only
  React.useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let cancelled = false;

    const handleControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (cancelled) return;

        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch((err) => {
        console.warn("[pwa] Service Worker registration failed:", err);
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
    };
  }, []);

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    setWaitingWorker(null);
  };

  const showOfflinePill = !isOnline;
  const showSyncingPill = isOnline && syncStatus.phase === "syncing";
  const showSyncedPill = isOnline && syncStatus.phase === "synced";

  if (!waitingWorker && !showOfflinePill && !showSyncingPill && !showSyncedPill) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-22 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      aria-live="polite"
    >
      {waitingWorker && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-primary/25 bg-card/95 px-4 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur-md">
          <span>Nova verzija aplikacije je spremna ·</span>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Osvježi</span>
          </button>
        </div>
      )}

      {showOfflinePill && (
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/15 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur-md dark:bg-amber-950/75">
          <WifiOff aria-hidden="true" className="size-3.5 text-amber-600 dark:text-amber-400" />
          <span>Radiš offline · Napredak se sprema lokalno</span>
        </div>
      )}

      {showSyncingPill && (
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur-md">
          <RefreshCw aria-hidden="true" className="size-3.5 animate-spin text-primary" />
          <span>Sinkroniziranje ({syncStatus.pendingCount})...</span>
        </div>
      )}

      {showSyncedPill && (
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur-md dark:bg-emerald-950/75">
          <Check aria-hidden="true" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Sinkronizirano ✓</span>
        </div>
      )}
    </div>
  );
}
