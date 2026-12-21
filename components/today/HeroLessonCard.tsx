"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, Compass } from "lucide-react";
import {
  AnimatedProgressBar,
  TactilePress,
} from "@/components/motion/MotionPrimitives";
import { ChapterSilhouette } from "@/components/path/ChapterSilhouette";
import {
  CHAPTER_STORIES,
  getModuleStoryEpisode,
} from "@/lib/curriculum/story-journey";
import type { CefrLevel } from "@/lib/types";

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

const LEVEL_NUMBER: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

function inferLessonTypeLabel(title: string, objective: string): string {
  const combined = `${title} ${objective}`.toLowerCase();
  if (combined.includes("gramat") || combined.includes("glagol") || combined.includes("član")) {
    return "Gramatika";
  }
  if (combined.includes("razgovor") || combined.includes("dijalog") || combined.includes("kafić")) {
    return "Razgovor";
  }
  if (combined.includes("vježb") || combined.includes("ponavl")) {
    return "Vježba";
  }
  return "Rječnik";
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
  const chapterMeta = CHAPTER_STORIES[effectiveLevel];
  const episode = lesson
    ? getModuleStoryEpisode(lesson.moduleId, lesson.orderIndex)
    : undefined;

  const chapterNum = LEVEL_NUMBER[effectiveLevel];
  const unitNum = episode?.unitNumber ?? 1;
  const lessonHref = lesson ? `/lesson/${encodeURIComponent(lesson.id)}` : "/path";
  const chapterPercent =
    chapterTotal > 0 ? Math.round((chapterCompleted / chapterTotal) * 100) : 0;
  const lessonType = lesson
    ? inferLessonTypeLabel(lesson.title, lesson.objective)
    : "Kurikulum";
  const displayTitle = lesson
    ? stripRedundantTypePrefix(lesson.title)
    : "Sve dostupne lekcije su završene!";
  const eyebrowLocation = episode?.location ?? chapterMeta.destination;

  return (
    <section
      aria-label="Nastavi putovanje"
      className="relative overflow-hidden rounded-3xl border border-emerald-950/20 bg-gradient-to-br from-[#123326] via-[#1B4332] to-[#0D5C46] p-5 text-white shadow-[0_18px_45px_rgba(17,48,36,0.22)] dark:border-emerald-400/20 dark:from-[#0E281E] dark:via-[#143D2D] dark:to-[#0E4F3D]"
    >
      {/* Subtle decorative Italian architectural silhouette in upper-right background */}
      <ChapterSilhouette
        level={effectiveLevel}
        className="pointer-events-none absolute -top-2 -right-4 h-36 w-64 !text-white opacity-[0.07] [mask-image:radial-gradient(ellipse_at_top_right,black_25%,transparent_75%)] sm:h-44 sm:w-72"
      />

      {/* Soft ambient highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 size-48 rounded-full bg-emerald-300/12 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-3.5">
        {/* Top metadata row: 1 crisp line */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/14 px-2.5 py-1 text-xs font-semibold tracking-wide text-emerald-50 backdrop-blur-sm">
            <Compass aria-hidden="true" className="size-3.5 shrink-0" />
            Poglavlje {chapterNum} · Cjelina {unitNum}
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
            <BookMarked aria-hidden="true" className="size-3 shrink-0" />
            {lessonType}
          </span>
        </div>

        {/* Location eyebrow + Editorial title & 2-line clamped objective */}
        <div className="max-w-2xl space-y-1.5">
          <p className="truncate text-xs font-medium tracking-wide text-emerald-200/75">
            {eyebrowLocation}
          </p>
          <h2 className="font-serif text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl">
            {displayTitle}
          </h2>
          <p className="line-clamp-2 text-sm leading-relaxed text-emerald-50/80">
            {lesson
              ? lesson.objective
              : "Sjajan tempo! Ponovi riječi u Vježbi ili istraži novu priču u Čitaču."}
          </p>
        </div>

        {/* Progress & Meta Footer */}
        <div className="flex flex-col gap-2 pt-0.5">
          <div className="flex items-center justify-between gap-2 text-xs text-emerald-100/85">
            <span className="font-medium tabular-nums">
              Napredak {effectiveLevel} · {chapterCompleted}/{chapterTotal || 1}
            </span>
            {lesson && (
              <span className="whitespace-nowrap font-medium tabular-nums text-emerald-100/85">
                ~{lesson.estimatedMinutes} min · +50 XP
              </span>
            )}
          </div>
          <AnimatedProgressBar
            percent={chapterPercent}
            className="bg-white/15 dark:bg-white/15"
            barClassName="bg-gradient-to-r from-[#18B87A] to-emerald-300"
            heightClassName="h-1.5"
          />
        </div>

        {/* Single-line Primary CTA */}
        <TactilePress className="w-full pt-0.5">
          <Link
            href={lessonHref}
            prefetch={false}
            className="flex h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#FAF9F6] px-5 text-sm font-bold text-[#1B4332] shadow-sm transition hover:bg-emerald-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#143D2D] sm:h-[52px] dark:bg-[#18B87A] dark:text-[#052015] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] dark:hover:bg-emerald-400"
          >
            <span>{lesson ? "Nastavi lekciju" : "Otvori putovanje"}</span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </TactilePress>
      </div>
    </section>
  );
}
