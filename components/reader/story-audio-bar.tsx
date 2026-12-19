"use client";

import * as React from "react";
import {
  ArrowDownToLine,
  Pause,
  Play,
  Repeat1,
  SkipBack,
  SkipForward,
} from "lucide-react";
import {
  STORY_PAUSE_PRESETS,
  STORY_SPEED_PRESETS,
  type StoryPauseMode,
  type StoryPlaybackSpeed,
} from "@/lib/audio/story-tts";
import { cn } from "@/lib/utils";

interface StoryAudioBarProps {
  activeSentenceIndex: number;
  totalSentences: number;
  isPlaying: boolean;
  isWaitingPause: boolean;
  loopSentence: boolean;
  autoScroll: boolean;
  speed: StoryPlaybackSpeed;
  pauseMode: StoryPauseMode;
  onTogglePlay: () => void;
  onPrevSentence: () => void;
  onNextSentence: () => void;
  onCycleSpeed: () => void;
  onCyclePauseMode: () => void;
  onToggleLoop: () => void;
  onToggleAutoScroll: () => void;
}

export function StoryAudioBar({
  activeSentenceIndex,
  totalSentences,
  isPlaying,
  isWaitingPause,
  loopSentence,
  autoScroll,
  speed,
  pauseMode,
  onTogglePlay,
  onPrevSentence,
  onNextSentence,
  onCycleSpeed,
  onCyclePauseMode,
  onToggleLoop,
  onToggleAutoScroll,
}: StoryAudioBarProps) {
  const safeTotal = Math.max(1, totalSentences);
  const currentNum = Math.min(safeTotal, activeSentenceIndex + 1);
  const progressPercent = Math.round((currentNum / safeTotal) * 100);

  const speedPreset =
    STORY_SPEED_PRESETS.find((p) => p.value === speed) ??
    STORY_SPEED_PRESETS[1]!;
  const pausePreset =
    STORY_PAUSE_PRESETS.find((p) => p.id === pauseMode) ??
    STORY_PAUSE_PRESETS[1]!;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-[#F8F7F4]/92 shadow-[0_-8px_30px_rgba(28,31,29,0.08)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/92 dark:shadow-[0_-8px_30px_rgba(0,0,0,0.45)]"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
      }}
    >
      <div
        role="region"
        aria-label="Audio reproduktor priče"
        className="mx-auto flex w-full max-w-2xl flex-col gap-1.5 px-3 py-2 sm:px-4"
      >
        {/* Row 1: Progress bar + sentence counter + Loop + Auto-scroll */}
        <div className="flex items-center gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={safeTotal}
              aria-valuenow={currentNum}
              aria-label={`Napredak slušanja: rečenica ${currentNum} od ${safeTotal}`}
              className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
              Rečenica {currentNum} / {safeTotal}
              {isPlaying && isWaitingPause ? " · pauza" : ""}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-pressed={loopSentence}
              onClick={onToggleLoop}
              title="Ponavljaj rečenicu"
              aria-label="Ponavljaj trenutnu rečenicu"
              className={cn(
                "inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                loopSentence
                  ? "border-primary bg-accent font-semibold text-primary"
                  : "border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Repeat1 aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">Ponavljaj rečenicu</span>
            </button>

            <button
              type="button"
              aria-pressed={autoScroll}
              onClick={onToggleAutoScroll}
              title="Automatsko pomicanje teksta"
              aria-label="Automatsko pomicanje teksta"
              className={cn(
                "inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                autoScroll
                  ? "border-primary/40 bg-accent/60 font-semibold text-primary"
                  : "border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <ArrowDownToLine aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">Praćenje</span>
            </button>
          </div>
        </div>

        {/* Row 2: Speed pill | Prev / Play-Pause / Next | Pause mode pill */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onCycleSpeed}
            aria-label={`Brzina reprodukcije: ${speedPreset.shortLabel} (${speedPreset.label}). Dodirni za promjenu.`}
            className="inline-flex min-h-11 min-w-[4.25rem] shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/80 px-2.5 font-mono text-xs font-semibold text-foreground transition-colors hover:bg-accent hover:text-primary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {speedPreset.shortLabel}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeSentenceIndex <= 0}
              onClick={onPrevSentence}
              aria-label="Prethodna rečenica"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <SkipBack aria-hidden="true" className="size-4" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? "Pauziraj čitanje" : "Pokreni čitanje"}
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {isPlaying ? (
                <Pause aria-hidden="true" className="size-5 fill-current" />
              ) : (
                <Play aria-hidden="true" className="ml-0.5 size-5 fill-current" />
              )}
            </button>

            <button
              type="button"
              disabled={activeSentenceIndex >= safeTotal - 1}
              onClick={onNextSentence}
              aria-label="Sljedeća rečenica"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <SkipForward aria-hidden="true" className="size-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onCyclePauseMode}
            aria-label={`Način pauze između rečenica: ${pausePreset.label} (${pausePreset.pillLabel}). Dodirni za promjenu.`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-primary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">{pausePreset.pillLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
