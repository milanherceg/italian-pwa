"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Layers,
  MessageCircle,
  Mic,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  AnimatedProgressBar,
  TactilePress,
} from "@/components/motion/MotionPrimitives";
import {
  getWeakSpotCount,
  subscribeWeakSpots,
} from "@/lib/progress/weak-spots";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface DailyStoryCardData {
  id: string;
  title: string;
  cefrLevel: CefrLevel;
  wordCount: number;
  isInProgress: boolean;
}

interface DailyActionsSliderProps {
  dueReviewsCount: number;
  reviewsToday: number;
  continueStory: DailyStoryCardData | null;
  activeLevel: CefrLevel;
  levelCompleted: number;
  levelTotal: number;
}

export function DailyActionsSlider({
  dueReviewsCount,
  reviewsToday,
  continueStory,
  activeLevel,
  levelCompleted,
  levelTotal,
}: DailyActionsSliderProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [weakSpotCount, setWeakSpotCount] = React.useState(0);

  React.useEffect(() => {
    setWeakSpotCount(getWeakSpotCount());
    return subscribeWeakSpots(() => {
      setWeakSpotCount(getWeakSpotCount());
    });
  }, []);

  const handleScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 280;
    const idx = Math.round(el.scrollLeft / (cardWidth + 14));
    setActiveIndex(Math.max(0, Math.min(4, idx)));
  }, []);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 280;
    el.scrollBy({
      left: direction * (cardWidth + 14),
      behavior: "smooth",
    });
  };

  const scrollToIndex = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 280;
    el.scrollTo({
      left: idx * (cardWidth + 14),
      behavior: "smooth",
    });
  };

  const reviewTotalToday = dueReviewsCount + reviewsToday;
  const reviewPercent =
    reviewTotalToday > 0
      ? Math.round((reviewsToday / reviewTotalToday) * 100)
      : 100;

  const readingMinutes = continueStory
    ? Math.max(1, Math.round(continueStory.wordCount / 90))
    : 2;

  const examUnlockPercent =
    levelTotal > 0 ? Math.min(100, Math.round((levelCompleted / levelTotal) * 100)) : 0;

  const reviewHref = dueReviewsCount > 0 ? "/review/session" : "/review";
  const storyHref = continueStory
    ? `/reader/${encodeURIComponent(continueStory.id)}`
    : "/reader";

  return (
    <section aria-label="Brzi zadaci za danas" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            Brzi zadaci za danas
          </h2>
          <p className="text-xs text-muted-foreground">
            Odaberi sljedeći kratki korak u svom ritmu
          </p>
        </div>

        {/* Desktop scroll arrows */}
        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Prethodni zadatak"
            className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Sljedeći zadatak"
            className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      {/* Horizontal scroll-snap track (contained overflow) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1"
      >
        {/* 1. SRS Ponavljanje */}
        <TactilePress className="w-[78%] shrink-0 snap-start sm:w-[270px] lg:w-[calc(25%-11px)]">
          <Link
            href={reviewHref}
            prefetch={false}
            className="flex h-full flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/92 p-4.5 shadow-sm transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                <Layers aria-hidden="true" className="size-5" />
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  dueReviewsCount > 0
                    ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                )}
              >
                {dueReviewsCount > 0
                  ? `${dueReviewsCount} spremno`
                  : "Sve ponovljeno ✓"}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Ponavljanje riječi
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dueReviewsCount > 0
                  ? `${dueReviewsCount} kartica čeka pametno ponavljanje.`
                  : "Nema zaostalih kartica za danas."}
              </p>
            </div>

            <div className="space-y-2">
              <AnimatedProgressBar percent={reviewPercent} heightClassName="h-1.5" />
              <div className="flex items-center justify-between text-xs font-semibold text-primary">
                <span>{dueReviewsCount > 0 ? "Pokreni sesiju" : "Otvori hub"}</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </div>
            </div>
          </Link>
        </TactilePress>

        {/* 2. Priča dana */}
        <TactilePress className="w-[78%] shrink-0 snap-start sm:w-[270px] lg:w-[calc(25%-11px)]">
          <Link
            href={storyHref}
            prefetch={false}
            className="flex h-full flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/92 p-4.5 shadow-sm transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-700 dark:text-amber-300">
                <BookOpen aria-hidden="true" className="size-5" />
              </span>
              <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-foreground dark:bg-white/[0.08]">
                {continueStory ? `${continueStory.cefrLevel} · ~${readingMinutes} min` : "Čitač"}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Priča dana
              </h3>
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {continueStory
                  ? continueStory.title
                  : "Istraži autentične talijanske priče uz audio."}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-semibold text-primary">
              <span>{continueStory?.isInProgress ? "Nastavi čitati" : "Pročitaj priču"}</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </div>
          </Link>
        </TactilePress>

        {/* 3. Trening glagola */}
        <TactilePress className="w-[78%] shrink-0 snap-start sm:w-[270px] lg:w-[calc(25%-11px)]">
          <Link
            href="/review/verbs"
            prefetch={false}
            className="flex h-full flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/92 p-4.5 shadow-sm transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-700 dark:text-sky-300">
                <Dumbbell aria-hidden="true" className="size-5" />
              </span>
              <span className="rounded-full bg-sky-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                Brzi fokus
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Trening glagola
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Uvježbaj konjugacije u prezentu, prošlosti i kondicionalu.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-semibold text-primary">
              <span>Vježbaj glagole</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </div>
          </Link>
        </TactilePress>

        {/* 4. Glasovne misije */}
        <TactilePress className="w-[78%] shrink-0 snap-start sm:w-[270px] lg:w-[calc(25%-11px)]">
          <Link
            href="/review/missions"
            prefetch={false}
            className="flex h-full flex-col justify-between gap-4 rounded-3xl border border-primary/25 bg-gradient-to-br from-white/95 via-white/95 to-primary/[0.06] p-4.5 shadow-sm transition-colors hover:border-primary/45 dark:border-primary/25 dark:from-[#121D19]/95 dark:via-[#121D19]/95 dark:to-primary/[0.1]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/14 text-primary">
                <Mic aria-hidden="true" className="size-5" />
              </span>
              <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                A1–B2 · +60 XP
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Glasovne misije
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Snađi se u situaciji: naruči espresso, riješi let ili razgovaraj u ljekarni.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs font-semibold text-primary">
              <span>Pokreni misiju</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </div>
          </Link>
        </TactilePress>

        {/* 5. Ispit razine / Izazov */}
        <TactilePress className="w-[78%] shrink-0 snap-start sm:w-[270px] lg:w-[calc(25%-11px)]">
          <Link
            href={`/exam/${activeLevel}`}
            prefetch={false}
            className="flex h-full flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/92 p-4.5 shadow-sm transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-700 dark:text-violet-300">
                <Award aria-hidden="true" className="size-5" />
              </span>
              <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-violet-800 dark:text-violet-300">
                Razina {activeLevel}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                Ispit razine
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Otključaj sljedeće poglavlje kad budeš spreman/na.
              </p>
            </div>

            <div className="space-y-2">
              <AnimatedProgressBar
                percent={examUnlockPercent}
                heightClassName="h-1.5"
                barClassName="bg-violet-600 dark:bg-violet-400"
              />
              <div className="flex items-center justify-between text-xs font-semibold text-primary">
                <span>Provjeri znanje ({examUnlockPercent}%)</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </div>
            </div>
          </Link>
        </TactilePress>
      </div>

      {/* Slide indicator dots */}
      <div className="flex items-center justify-center gap-1.5 lg:hidden">
        {[0, 1, 2, 3, 4].map((idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => scrollToIndex(idx)}
            aria-label={`Zadaci slajd ${idx + 1}`}
            className={cn(
              "h-1.5 min-h-0 min-w-0 rounded-full transition-all",
              activeIndex === idx
                ? "w-5 bg-primary"
                : "w-1.5 bg-black/15 dark:bg-white/20"
            )}
          />
        ))}
      </div>

      {/* Compact Quick Links for Croatian-Native Modules */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {weakSpotCount > 0 && (
          <Link
            href="/review/weak-spots"
            prefetch={false}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-800 transition-colors hover:border-amber-500/60 hover:bg-amber-500/15 dark:text-amber-200"
          >
            <Sparkles aria-hidden="true" className="size-3.5" />
            <span>Popravi slabe točke ({weakSpotCount})</span>
          </Link>
        )}
        <Link
          href="/review/real-italian"
          prefetch={false}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
        >
          <MessageCircle aria-hidden="true" className="size-3.5 text-primary" />
          <span>Kako se stvarno govori</span>
        </Link>
        <Link
          href="/review/traps"
          prefetch={false}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
        >
          <ShieldAlert aria-hidden="true" className="size-3.5 text-primary" />
          <span>Lažni prijatelji & suglasnici</span>
        </Link>
      </div>
    </section>
  );
}
