"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  CHAPTER_POSTER_THEMES,
  ChapterPosterArt,
} from "@/components/path/ChapterPosterArt";
import {
  CHAPTER_STORIES,
  getModuleStoryEpisode,
} from "@/lib/curriculum/story-journey";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface HeroLessonData {
  id: string;
  moduleId: string;
  title: string;
  objective: string;
  cefrLevel: CefrLevel;
  estimatedMinutes: number;
  orderIndex: number;
}

interface HeroLessonCardProps {
  lesson: HeroLessonData | null;
  chapterCompleted: number;
  chapterTotal: number;
  activeLevel: CefrLevel;
}

function stripRedundantTypePrefix(title: string): string {
  return title.replace(/^(vježba|gramatika|rječnik|razgovor)\s*:\s*/i, "");
}

export function HeroLessonCard({
  lesson,
  chapterCompleted,
  chapterTotal,
  activeLevel,
}: HeroLessonCardProps) {
  const effectiveLevel = lesson?.cefrLevel ?? activeLevel;
  const theme = CHAPTER_POSTER_THEMES[effectiveLevel];
  const chapterMeta = CHAPTER_STORIES[effectiveLevel];
  const episode = lesson
    ? getModuleStoryEpisode(lesson.moduleId, lesson.orderIndex)
    : undefined;

  const lessonHref = lesson ? `/lesson/${encodeURIComponent(lesson.id)}` : "/path";
  const chapterPercent =
    chapterTotal > 0 ? Math.round((chapterCompleted / chapterTotal) * 100) : 0;
  const displayTitle = lesson
    ? stripRedundantTypePrefix(lesson.title)
    : "Sve lekcije završene!";
  const subtitle = lesson
    ? lesson.objective
    : "Ponovi riječi u Vježbi ili istraži novu priču u Čitaču.";
  const cityLabel = episode?.location ?? theme.city ?? chapterMeta.destination;

  return (
    <section
      aria-label="Nastavi putovanje"
      className="parla-card overflow-hidden rounded-3xl bg-card"
    >
      {/* Split Travel-Poster Top Block */}
      <div className="grid grid-cols-[58fr_42fr] items-stretch">
        {/* Left ~58%: Bold chapter color block */}
        <div
          className={cn(
            "flex flex-col justify-between gap-3 p-4 sm:p-5",
            theme.blockBgClass
          )}
        >
          <div className="flex flex-col gap-2">
            {/* Crisp white pill badge */}
            <div className="flex items-center">
              <span
                className={cn(
                  "inline-flex items-center whitespace-nowrap rounded-full border-[1.5px] px-2.5 py-0.5 text-[11px] font-bold tracking-wide",
                  theme.badgeClass
                )}
              >
                {effectiveLevel} · {theme.city}
              </span>
            </div>

            {/* Bold white editorial serif lesson title */}
            <h2 className="font-brand-serif text-xl font-bold leading-snug tracking-tight text-[#FAF5EB] sm:text-2xl">
              {displayTitle}
            </h2>

            {/* Concise 1-2 line subtitle */}
            <p className="line-clamp-2 text-xs leading-relaxed text-[#FAF5EB]/85 sm:text-sm">
              {subtitle}
            </p>
          </div>

          {/* Compact progress text + slim bordered progress bar */}
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[#FAF5EB]/90">
              <span className="truncate">{cityLabel}</span>
              <span className="shrink-0 tabular-nums">
                {chapterCompleted}/{chapterTotal || 1}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-[#1C1917] bg-black/25">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  theme.progressFillClass
                )}
                style={{ width: `${Math.min(100, Math.max(0, chapterPercent))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right ~42%: Full-bleed Mid-Century Italian Travel-Poster SVG */}
        <div className="relative min-h-[176px] border-l-[1.5px] border-parla-ink bg-[#FDF8EE] sm:min-h-[205px]">
          <ChapterPosterArt
            level={effectiveLevel}
            className="absolute inset-0 h-full w-full"
          />
        </div>
      </div>

      {/* Full-width Bottom CTA spanning cleanly across the card bottom */}
      <div className="border-t-[1.5px] border-parla-ink bg-card p-3 sm:p-3.5">
        <Link
          href={lessonHref}
          prefetch={false}
          className="parla-btn parla-cta-ochre flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-4 text-sm font-bold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
        >
          <span>{lesson ? "Nastavi lekciju" : "Otvori putovanje"}</span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
