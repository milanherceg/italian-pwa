"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, Clock, Compass, Sparkles } from "lucide-react";
import {
  AnimatedProgressBar,
  TactilePress,
} from "@/components/motion/MotionPrimitives";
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
  return "Rječnik i dijalog";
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

  return (
    <section
      aria-label="Nastavi svoju priču"
      className="relative overflow-hidden rounded-3xl border border-emerald-950/20 bg-gradient-to-br from-[#123326] via-[#1B4332] to-[#0D5C46] p-6 text-white shadow-[0_18px_45px_rgba(17,48,36,0.22)] sm:p-7 dark:border-emerald-400/20 dark:from-[#0E281E] dark:via-[#143D2D] dark:to-[#0E4F3D]"
    >
      {/* Subtle decorative Italian arch & skyline silhouette */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 220"
        className="pointer-events-none absolute -bottom-4 -right-6 h-48 w-80 opacity-[0.12] sm:h-56 sm:w-96"
        fill="none"
      >
        <path
          d="M40 220V115C40 76 72 45 110 45C148 45 180 76 180 115V220"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path
          d="M72 220V125C72 104 89 87 110 87C131 87 148 104 148 125V220"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M210 220V92C210 56 239 27 275 27C311 27 340 56 340 92V220"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <circle cx="275" cy="78" r="18" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 220H408" stroke="currentColor" strokeWidth="2" />
      </svg>

      {/* Soft ambient highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-emerald-300/15 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Top badges row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-50 backdrop-blur-sm">
              <Compass aria-hidden="true" className="size-3.5" />
              Poglavlje {chapterNum} · Cjelina {unitNum}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
              <BookMarked aria-hidden="true" className="size-3" />
              {lessonType}
            </span>
          </div>

          <span className="text-xs font-medium text-emerald-100/85">
            {chapterMeta.destination}
          </span>
        </div>

        {/* Main title & objective */}
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200/90">
            Nastavi svoju priču
          </p>
          <h2 className="font-serif text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[1.9rem]">
            {lesson ? lesson.title : "Sve dostupne lekcije su završene!"}
          </h2>
          <p className="text-sm leading-relaxed text-emerald-50/85">
            {lesson
              ? lesson.objective
              : "Sjajan tempo! Ponovi kartice u FSRS-u ili istraži novu priču u Čitaču."}
          </p>
        </div>

        {/* Chapter progress bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-emerald-100/90">
            <span>Napredak poglavlja {effectiveLevel}</span>
            <span className="font-semibold tabular-nums">
              {chapterCompleted} / {chapterTotal || 1} lekcija ({chapterPercent}%)
            </span>
          </div>
          <AnimatedProgressBar
            percent={chapterPercent}
            className="bg-white/15 dark:bg-white/15"
            barClassName="bg-gradient-to-r from-emerald-300 to-amber-200"
            heightClassName="h-2.5"
          />
        </div>

        {/* Primary 52px Tactile CTA */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <TactilePress className="w-full sm:w-auto">
            <Link
              href={lessonHref}
              prefetch={false}
              className="inline-flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-[#143D2D] shadow-md transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto sm:justify-center"
            >
              <span className="inline-flex items-center gap-2">
                {lesson ? "Nastavi lekciju" : "Otvori stazu"}
                <ArrowRight aria-hidden="true" className="size-4" />
              </span>
              {lesson && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1B4332]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1B4332]">
                  <Clock aria-hidden="true" className="size-3" />~
                  {lesson.estimatedMinutes} min ·{" "}
                  <Sparkles aria-hidden="true" className="size-3" />
                  +50 XP
                </span>
              )}
            </Link>
          </TactilePress>
        </div>
      </div>
    </section>
  );
}
