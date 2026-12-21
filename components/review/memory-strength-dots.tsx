"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type MemoryStrengthTier = "new" | "learning" | "mastered";

export interface MemoryStrengthInfo {
  dots: 1 | 2 | 3 | 4;
  tier: MemoryStrengthTier;
  label: "Nova" | "Učim" | "Savladano";
}

/**
 * Derives a calm, jargon-free 4-dot memory strength indicator from a card's
 * FSRS `state` and `stability`.
 */
export function getMemoryStrength(
  state: number,
  stability: number
): MemoryStrengthInfo {
  if (state === 0 || stability < 1) {
    return { dots: 1, tier: "new", label: "Nova" };
  }
  if (state === 2 && stability >= 21) {
    return { dots: 4, tier: "mastered", label: "Savladano" };
  }
  if (stability >= 7) {
    return { dots: 3, tier: "learning", label: "Učim" };
  }
  return { dots: 2, tier: "learning", label: "Učim" };
}

export function MemoryStrengthDots({
  state,
  stability,
  className,
}: {
  state: number;
  stability: number;
  className?: string;
}) {
  const { dots, tier, label } = getMemoryStrength(state, stability);

  const activeDotClass =
    tier === "new"
      ? "bg-amber-600/80 dark:bg-amber-400/85"
      : tier === "mastered"
        ? "bg-[#1B4332] dark:bg-emerald-400"
        : "bg-emerald-500/85 dark:bg-emerald-400/80";

  const labelClass =
    tier === "new"
      ? "text-amber-700/90 dark:text-amber-300/90"
      : tier === "mastered"
        ? "text-[#1B4332] dark:text-emerald-300"
        : "text-emerald-700/90 dark:text-emerald-300/90";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-black/[0.025] px-2.5 py-1 dark:border-white/[0.08] dark:bg-white/[0.04]",
        className
      )}
      aria-label={`Snaga pamćenja: ${label} (${dots} od 4)`}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((index) => (
          <span
            key={index}
            className={cn(
              "size-1.5 rounded-full transition-colors",
              index <= dots
                ? activeDotClass
                : "bg-black/[0.12] dark:bg-white/[0.15]"
            )}
          />
        ))}
      </span>
      <span className={cn("text-[11px] font-semibold leading-none", labelClass)}>
        {label}
      </span>
    </span>
  );
}
