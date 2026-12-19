"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PassportSignaturePhrase {
  italian: string;
  croatian: string;
}

export interface PassportStampData {
  id: string;
  kind: "chapter" | "milestone" | "unit";
  stampTitle: string;
  subtitle: string;
  code: string;
  tiltDeg: number;
  shape: "circle" | "oval";
  inkColor: "emerald" | "terracotta" | "navy";
  unlocked: boolean;
  progressLabel: string;
  unlockRequirementHr: string;
  culturalNoteHr: string;
  phrases: readonly PassportSignaturePhrase[];
}

const INK_CLASSES: Record<
  PassportStampData["inkColor"],
  {
    stroke: string;
    text: string;
    bg: string;
  }
> = {
  emerald: {
    stroke: "border-emerald-700/75 text-emerald-800 dark:border-emerald-400/75 dark:text-emerald-300",
    text: "text-emerald-800 dark:text-emerald-300",
    bg: "bg-emerald-500/[0.06] dark:bg-emerald-500/[0.1]",
  },
  terracotta: {
    stroke: "border-amber-700/75 text-amber-800 dark:border-amber-400/75 dark:text-amber-300",
    text: "text-amber-800 dark:text-amber-300",
    bg: "bg-amber-500/[0.06] dark:bg-amber-500/[0.1]",
  },
  navy: {
    stroke: "border-sky-800/75 text-sky-900 dark:border-sky-400/75 dark:text-sky-300",
    text: "text-sky-900 dark:text-sky-300",
    bg: "bg-sky-500/[0.06] dark:bg-sky-500/[0.1]",
  },
};

export function PassportStamp({
  stamp,
  onSelect,
}: {
  stamp: PassportStampData;
  onSelect: (stamp: PassportStampData) => void;
}) {
  const palette = INK_CLASSES[stamp.inkColor];

  return (
    <button
      type="button"
      onClick={() => onSelect(stamp)}
      style={{ transform: `rotate(${stamp.tiltDeg}deg)` }}
      className={cn(
        "group relative flex flex-col items-center justify-center p-3 text-center transition-all duration-200 hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        stamp.shape === "oval" ? "min-h-32 rounded-[999px]" : "aspect-square min-h-32 rounded-full",
        stamp.unlocked
          ? cn("border-2 border-double shadow-xs", palette.stroke, palette.bg)
          : "border-2 border-dashed border-muted-foreground/30 bg-secondary/20 text-muted-foreground/60 opacity-75 hover:opacity-95"
      )}
    >
      {/* Inner dashed ink ring */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-1.5 border border-dashed",
          stamp.shape === "oval" ? "rounded-[999px]" : "rounded-full",
          stamp.unlocked ? "border-current/45" : "border-muted-foreground/25"
        )}
      />

      <span className="relative z-10 flex flex-col items-center gap-1 px-2">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] opacity-80">
          {stamp.code}
        </span>
        <span className="font-serif text-xs font-extrabold uppercase leading-tight tracking-wide sm:text-sm">
          {stamp.stampTitle}
        </span>
        <span className="text-[10px] font-medium leading-tight opacity-80">
          {stamp.subtitle}
        </span>
        {!stamp.unlocked && (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-[9px] font-semibold text-muted-foreground">
            <Lock aria-hidden="true" className="size-2.5" />
            {stamp.progressLabel}
          </span>
        )}
      </span>
    </button>
  );
}
