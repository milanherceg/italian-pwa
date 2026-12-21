"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Car,
  Check,
  ChevronDown,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import {
  speakItalian,
  stopItalianSpeech,
  type TtsPlaybackRate,
} from "@/lib/audio/italian-tts";
import { getTabCache } from "@/lib/cache/tab-cache";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import {
  buildHandsFreeDeck,
  HANDS_FREE_SOURCES,
  type HandsFreeDeckItem,
  type HandsFreeSource,
  type HandsFreeSrsCard,
} from "@/lib/review/hands-free-deck";
import { findCustomPackById, type CustomPack } from "@/lib/review/custom-packs";
import { recordReviewActivity } from "@/lib/study-db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

type LoopPhase = "idle" | "recall_pause" | "speaking" | "shadow_pause";
type PauseDuration = 3 | 5 | 8;

const PAUSE_OPTIONS: readonly PauseDuration[] = [3, 5, 8];
const SPEED_OPTIONS: readonly TtsPlaybackRate[] = [0.75, 0.85, 1.0];

export function HandsFreeClient() {
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();

  const [source, setSource] = React.useState<HandsFreeSource>("daily");
  const [customPack, setCustomPack] = React.useState<CustomPack | null>(null);
  const [sourceSheetOpen, setSourceSheetOpen] = React.useState(false);
  const [srsCards, setSrsCards] = React.useState<HandsFreeSrsCard[]>(() => {
    const cached = getTabCache<{ cards?: HandsFreeSrsCard[] }>("review");
    return cached?.data?.cards ?? [];
  });

  const [currentIndex, setCurrentIndex] = React.useState(0);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [phase, setPhase] = React.useState<LoopPhase>("idle");
  const [pauseSeconds, setPauseSeconds] = React.useState<PauseDuration>(5);
  const [playbackRate, setPlaybackRate] = React.useState<TtsPlaybackRate>(
    (settings.defaultPlaybackSpeed as TtsPlaybackRate) ?? 0.85
  );
  const [repeatTwice, setRepeatTwice] = React.useState(false);
  const [phaseProgress, setPhaseProgress] = React.useState(0);

  const loopTokenRef = React.useRef(0);
  const timerRef = React.useRef<number | null>(null);
  const progressRafRef = React.useRef<number | null>(null);
  const wakeLockRef = React.useRef<WakeLockSentinel | null>(null);
  const listenedCountRef = React.useRef(0);
  const sessionStartMsRef = React.useRef<number | null>(null);
  const savedOnExitRef = React.useRef(false);

  // Load custom pack if ?packId= is present in URL
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const packId = new URLSearchParams(window.location.search).get("packId");
    if (!packId) return;
    const found = findCustomPackById(packId);
    if (found) {
      setCustomPack(found);
      setCurrentIndex(0);
    }
  }, []);

  // Load SRS cards from Supabase if configured
  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("srs_cards")
      .select("id, front_italian, back_english, due, state, context_sentence")
      .order("due", { ascending: true })
      .limit(50)
      .then(({ data }) => {
        if (active && data) {
          setSrsCards(data as HandsFreeSrsCard[]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const { items, usedFallback } = React.useMemo(() => {
    if (customPack) {
      const packItems: HandsFreeDeckItem[] = customPack.phrases.map((p, idx) => ({
        id: `hf-cp-${customPack.id}-${idx}`,
        italian: p.italian,
        croatian: p.croatian,
        context: p.usageNote,
        cefrLevel: customPack.level,
      }));
      return { items: packItems, usedFallback: false };
    }
    return buildHandsFreeDeck({
      source,
      activeLevel,
      srsCards,
    });
  }, [customPack, source, activeLevel, srsCards]);

  const clearTimers = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (progressRafRef.current !== null) {
      window.cancelAnimationFrame(progressRafRef.current);
      progressRafRef.current = null;
    }
  }, []);

  const stopLoop = React.useCallback(() => {
    loopTokenRef.current += 1;
    clearTimers();
    stopItalianSpeech();
    setIsPlaying(false);
    setPhase("idle");
    setPhaseProgress(0);
  }, [clearTimers]);

  const logSessionIfMeaningful = React.useCallback(() => {
    if (savedOnExitRef.current) return;
    const count = listenedCountRef.current;
    if (count < 2) return;
    savedOnExitRef.current = true;

    const elapsedMin = sessionStartMsRef.current
      ? Math.max(1, Math.round((Date.now() - sessionStartMsRef.current) / 60_000))
      : 1;

    recordSkillActivity("speaking", elapsedMin, 1);
    if (isSupabaseConfigured()) {
      void recordReviewActivity({
        deltaReviews: Math.min(10, count),
        addedMinutes: elapsedMin,
      }).catch(() => {});
    }
  }, []);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      stopLoop();
      logSessionIfMeaningful();
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [stopLoop, logSessionIfMeaningful]);

  // Screen Wake Lock while playing
  React.useEffect(() => {
    if (!settings.keepScreenAwake) return;
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;

    let cancelled = false;
    if (isPlaying) {
      void navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (cancelled) {
            void sentinel.release().catch(() => {});
          } else {
            wakeLockRef.current = sentinel;
          }
        })
        .catch(() => {});
    } else if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    return () => {
      cancelled = true;
    };
  }, [isPlaying, settings.keepScreenAwake]);

  const waitWithProgress = React.useCallback(
    (durationMs: number, token: number): Promise<boolean> => {
      return new Promise((resolve) => {
        if (loopTokenRef.current !== token) {
          resolve(false);
          return;
        }
        const start = performance.now();
        setPhaseProgress(0);

        const tick = (now: number) => {
          if (loopTokenRef.current !== token) {
            resolve(false);
            return;
          }
          const pct = Math.min(100, ((now - start) / durationMs) * 100);
          setPhaseProgress(pct);
          if (pct < 100) {
            progressRafRef.current = window.requestAnimationFrame(tick);
          }
        };
        progressRafRef.current = window.requestAnimationFrame(tick);

        timerRef.current = window.setTimeout(() => {
          clearTimers();
          setPhaseProgress(100);
          resolve(loopTokenRef.current === token);
        }, durationMs);
      });
    },
    [clearTimers]
  );

  const runItemCycle = React.useCallback(
    async (startIndex: number, token: number) => {
      if (items.length === 0) return;
      let cursor = startIndex;

      while (loopTokenRef.current === token) {
        const safeIndex = ((cursor % items.length) + items.length) % items.length;
        const item = items[safeIndex]!;
        setCurrentIndex(safeIndex);

        if (sessionStartMsRef.current === null) {
          sessionStartMsRef.current = Date.now();
        }

        // 1. Pimsleur recall pause (Croatian cue on screen, user tries to say it)
        setPhase("recall_pause");
        const okRecall = await waitWithProgress(pauseSeconds * 1000, token);
        if (!okRecall) return;

        // 2. Speak Italian clearly
        setPhase("speaking");
        setPhaseProgress(0);
        await new Promise<void>((resolve) => {
          void speakItalian(item.italian, {
            rate: playbackRate,
            useApiCache: false,
            onEnd: () => resolve(),
            onError: () => resolve(),
          });
        });
        if (loopTokenRef.current !== token) return;

        listenedCountRef.current += 1;

        // Optional 2nd slow repeat
        if (repeatTwice) {
          const okGap = await waitWithProgress(700, token);
          if (!okGap) return;
          await new Promise<void>((resolve) => {
            void speakItalian(item.italian, {
              rate: 0.75,
              useApiCache: false,
              onEnd: () => resolve(),
              onError: () => resolve(),
            });
          });
          if (loopTokenRef.current !== token) return;
        }

        // 3. Shadowing pause (user repeats aloud)
        setPhase("shadow_pause");
        const okShadow = await waitWithProgress(2600, token);
        if (!okShadow) return;

        cursor = safeIndex + 1;
      }
    },
    [items, pauseSeconds, playbackRate, repeatTwice, waitWithProgress]
  );

  const startLoopAt = React.useCallback(
    (index: number) => {
      if (items.length === 0) return;
      loopTokenRef.current += 1;
      const token = loopTokenRef.current;
      clearTimers();
      stopItalianSpeech();
      setIsPlaying(true);
      void runItemCycle(index, token);
    },
    [items.length, clearTimers, runItemCycle]
  );

  const handleTogglePlay = React.useCallback(() => {
    triggerHaptic("tap");
    if (isPlaying) {
      stopLoop();
    } else {
      startLoopAt(currentIndex);
    }
  }, [isPlaying, stopLoop, startLoopAt, currentIndex]);

  const handlePrev = React.useCallback(() => {
    if (items.length === 0) return;
    triggerHaptic("tap");
    const prevIdx = (currentIndex - 1 + items.length) % items.length;
    if (isPlaying) {
      startLoopAt(prevIdx);
    } else {
      setCurrentIndex(prevIdx);
      setPhase("idle");
    }
  }, [items.length, currentIndex, isPlaying, startLoopAt]);

  const handleNext = React.useCallback(() => {
    if (items.length === 0) return;
    triggerHaptic("tap");
    const nextIdx = (currentIndex + 1) % items.length;
    if (isPlaying) {
      startLoopAt(nextIdx);
    } else {
      setCurrentIndex(nextIdx);
      setPhase("idle");
    }
  }, [items.length, currentIndex, isPlaying, startLoopAt]);

  const handleRepeatCurrent = React.useCallback(() => {
    const item = items[currentIndex];
    if (!item) return;
    triggerHaptic("tap");
    if (isPlaying) {
      startLoopAt(currentIndex);
    } else {
      void speakItalian(item.italian, {
        rate: playbackRate,
        useApiCache: false,
      });
    }
  }, [items, currentIndex, isPlaying, startLoopAt, playbackRate]);

  // Media Session API for headphones / car controls
  const currentItem = items[currentIndex] ?? null;
  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      if (currentItem) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentItem.italian,
          artist: currentItem.croatian,
          album: "Parla · U hodu / U autu",
        });
      }
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
      navigator.mediaSession.setActionHandler("play", () => {
        if (!isPlaying) startLoopAt(currentIndex);
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        if (isPlaying) stopLoop();
      });
      navigator.mediaSession.setActionHandler("previoustrack", handlePrev);
      navigator.mediaSession.setActionHandler("nexttrack", handleNext);
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }, [
    currentItem,
    isPlaying,
    currentIndex,
    startLoopAt,
    stopLoop,
    handlePrev,
    handleNext,
  ]);

  const activeSourceMeta =
    HANDS_FREE_SOURCES.find((s) => s.id === source) ?? HANDS_FREE_SOURCES[1]!;

  const phaseLabel =
    phase === "recall_pause"
      ? "Reci na talijanskom…"
      : phase === "speaking"
        ? "Slušaj izgovor"
        : phase === "shadow_pause"
          ? "Ponovi naglas"
          : "Spremno za slušanje";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-xl flex-col justify-between gap-5 px-4 py-5 sm:py-8">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/review"
          onClick={() => {
            stopLoop();
            logSessionIfMeaningful();
          }}
        >
          <Button variant="ghost" size="sm" className="min-h-11 gap-1.5 px-3">
            <ArrowLeft aria-hidden="true" className="size-4" />
            <span>Ponavljanje</span>
          </Button>
        </Link>

        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Car aria-hidden="true" className="size-4 text-primary" />
          <span>U hodu / U autu</span>
        </div>

        <button
          type="button"
          onClick={() => setSourceSheetOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40"
        >
          <Headphones aria-hidden="true" className="size-3.5 text-primary" />
          <span className="max-w-[7rem] truncate">
            {customPack ? customPack.title : activeSourceMeta.label}
          </span>
          <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </button>
      </header>

      {usedFallback && source === "srs" && (
        <p className="rounded-2xl border border-border/70 bg-secondary/50 px-3.5 py-2 text-center text-xs text-muted-foreground">
          Tvoje spremljene riječi su trenutno prazne — puštam dnevne fraze za razinu{" "}
          {settings.activeCefrLevel}.
        </p>
      )}

      {/* Main High-Contrast Pimsleur Card */}
      <main className="flex flex-1 flex-col items-center justify-center gap-6 py-2">
        <div className="flex w-full flex-col items-center gap-4 rounded-3xl border border-border/80 bg-card p-6 text-center shadow-sm sm:p-8">
          <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
            <Badge
              variant={phase === "speaking" ? "accent" : "secondary"}
              className="gap-1.5 px-2.5 py-1 text-xs"
            >
              <Volume2 aria-hidden="true" className="size-3.5" />
              <span>{phaseLabel}</span>
            </Badge>
            <span className="font-mono tabular-nums">
              {items.length > 0 ? `${currentIndex + 1} / ${items.length}` : "0 / 0"}
            </span>
          </div>

          {/* Progress bar for current pause/phase */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-75",
                phase === "recall_pause"
                  ? "bg-amber-500"
                  : phase === "shadow_pause"
                    ? "bg-emerald-500"
                    : phase === "speaking"
                      ? "w-full animate-pulse bg-primary"
                      : "w-0 bg-primary"
              )}
              style={
                phase === "recall_pause" || phase === "shadow_pause"
                  ? { width: `${phaseProgress}%` }
                  : undefined
              }
            />
          </div>

          {currentItem ? (
            <div className="my-2 flex flex-col items-center gap-4">
              <p className="text-lg font-medium leading-snug text-muted-foreground sm:text-xl">
                {currentItem.croatian}
              </p>

              <p
                className={cn(
                  "font-serif text-2xl font-semibold leading-tight tracking-tight transition-opacity sm:text-3xl",
                  phase === "recall_pause"
                    ? "text-foreground/30 select-none"
                    : "text-foreground"
                )}
              >
                {currentItem.italian}
              </p>

              {currentItem.context && (
                <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                  {currentItem.context}
                </p>
              )}
            </div>
          ) : (
            <p className="py-8 text-sm text-muted-foreground">
              Nema dostupnih fraza za odabrani izvor.
            </p>
          )}
        </div>

        {/* Large Car/Walk Controls */}
        <div className="flex w-full items-center justify-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Prethodna fraza"
            className="flex size-16 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs transition-transform hover:border-primary/40 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SkipBack aria-hidden="true" className="size-6" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? "Pauziraj" : "Pokreni audio petlju"}
            className="flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isPlaying ? (
              <Pause aria-hidden="true" className="size-10" />
            ) : (
              <Play aria-hidden="true" className="ml-1 size-10" />
            )}
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Sljedeća fraza"
            className="flex size-16 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs transition-transform hover:border-primary/40 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SkipForward aria-hidden="true" className="size-6" />
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleRepeatCurrent}
          className="min-h-12 gap-2 rounded-2xl px-6 text-sm font-semibold"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          <span>Ponovi trenutnu frazu</span>
        </Button>
      </main>

      {/* Bottom Quick Pacing Controls (Large Touch Targets) */}
      <footer className="flex flex-col gap-3 rounded-3xl border border-border/80 bg-card/80 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              Pauza za odgovor
            </span>
            <div className="grid grid-cols-3 gap-1">
              {PAUSE_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setPauseSeconds(sec)}
                  className={cn(
                    "min-h-10 rounded-xl border text-xs font-semibold transition-colors",
                    pauseSeconds === sec
                      ? "border-primary/50 bg-primary/12 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  )}
                >
                  {sec} s
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              Brzina govora
            </span>
            <div className="grid grid-cols-3 gap-1">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackRate(spd)}
                  className={cn(
                    "min-h-10 rounded-xl border text-xs font-semibold transition-colors",
                    playbackRate === spd
                      ? "border-primary/50 bg-primary/12 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  )}
                >
                  {spd}×
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRepeatTwice((v) => !v)}
          className={cn(
            "flex min-h-11 items-center justify-between rounded-2xl border px-3.5 text-xs font-medium transition-colors",
            repeatTwice
              ? "border-primary/45 bg-primary/10 text-foreground"
              : "border-border bg-background text-muted-foreground"
          )}
        >
          <span>Ponovi talijanski 2× (drugi put sporije 0.75×)</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
              repeatTwice
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground"
            )}
          >
            {repeatTwice ? "Uključeno" : "Isključeno"}
          </span>
        </button>
      </footer>

      {/* Source Selector Bottom Sheet */}
      <Drawer
        open={sourceSheetOpen}
        onOpenChange={setSourceSheetOpen}
        title="Odaberi izvor fraza"
      >
        <div className="flex flex-col gap-2.5">
          <p className="text-xs text-muted-foreground">
            Što želiš slušati i ponavljati u hodu?
          </p>
          {HANDS_FREE_SOURCES.map((opt) => {
            const active = source === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  stopLoop();
                  setCustomPack(null);
                  setSource(opt.id);
                  setCurrentIndex(0);
                  setSourceSheetOpen(false);
                }}
                className={cn(
                  "flex min-h-14 items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors",
                  active
                    ? "border-primary/50 bg-primary/10"
                    : "border-border bg-card hover:border-primary/30"
                )}
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {opt.label}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {opt.description}
                  </p>
                </div>
                {active && (
                  <Check
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                )}
              </button>
            );
          })}
        </div>
      </Drawer>
    </div>
  );
}
