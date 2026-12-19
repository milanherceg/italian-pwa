"use client";

import * as React from "react";
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Volume2,
} from "lucide-react";
import { getDailyPhrasesForLevel } from "@/lib/curriculum/daily-phrases";
import { saveReaderTokenToSrs } from "@/lib/study-db";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DailyPhrasesSliderProps {
  activeLevel: CefrLevel;
}

export function DailyPhrasesSlider({ activeLevel }: DailyPhrasesSliderProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [flippedIds, setFlippedIds] = React.useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = React.useState<Set<string>>(new Set());
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);

  const phrases = React.useMemo(
    () => getDailyPhrasesForLevel(activeLevel),
    [activeLevel]
  );

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const handleSpeak = (
    e: React.MouseEvent,
    id: string,
    italianText: string
  ) => {
    e.stopPropagation();
    if (speakingId === id) {
      stopItalianSpeech();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    void speakItalian(italianText, {
      rate: 0.85,
      onEnd: () => setSpeakingId((curr) => (curr === id ? null : curr)),
      onError: () => setSpeakingId((curr) => (curr === id ? null : curr)),
    });
  };

  const handleSaveToSrs = async (
    e: React.MouseEvent,
    phrase: (typeof phrases)[number]
  ) => {
    e.stopPropagation();
    if (savedIds.has(phrase.id) || savingId === phrase.id) return;
    setSavingId(phrase.id);
    try {
      await saveReaderTokenToSrs({
        lemma: phrase.lemma,
        surface: phrase.italian,
        contextualMeaning: phrase.croatian,
        contextSentence: phrase.example,
        grammarNote: phrase.usageTip,
        exampleIt: phrase.example,
        sourceLabel: "Dnevne fraze",
      });
      setSavedIds((prev) => new Set(prev).add(phrase.id));
    } catch {
      // Optimistically mark saved if offline/unconfigured? Keep silent if error
    } finally {
      setSavingId(null);
    }
  };

  const handleScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 300;
    const idx = Math.round(el.scrollLeft / (cardWidth + 14));
    setActiveIndex(Math.max(0, Math.min(phrases.length - 1, idx)));
  }, [phrases.length]);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 300;
    el.scrollBy({
      left: direction * (cardWidth + 14),
      behavior: "smooth",
    });
  };

  const scrollToIndex = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width ?? 300;
    el.scrollTo({
      left: idx * (cardWidth + 14),
      behavior: "smooth",
    });
  };

  return (
    <section
      aria-label="Talijanski izrazi dana"
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            Talijanski izrazi dana
          </h2>
          <p className="text-xs text-muted-foreground">
            Dodirni karticu za prijevod i savjet za korištenje · Razina {activeLevel}
          </p>
        </div>

        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Prethodni izraz"
            className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Sljedeći izraz"
            className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      {/* Horizontal scroll-snap phrase deck */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1"
      >
        {phrases.map((phrase, index) => {
          const isFlipped = flippedIds.has(phrase.id);
          const isSaved = savedIds.has(phrase.id);
          const isSaving = savingId === phrase.id;
          const isSpeaking = speakingId === phrase.id;

          return (
            <div
              key={phrase.id}
              onClick={() => toggleFlip(phrase.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleFlip(phrase.id);
                }
              }}
              role="button"
              tabIndex={0}
              aria-pressed={isFlipped}
              aria-label={`${phrase.italian} — dodirni za prijevod`}
              className={cn(
                "flex min-h-[196px] w-[84%] shrink-0 cursor-pointer snap-start flex-col justify-between gap-3 rounded-3xl border p-5 text-left shadow-sm transition-all duration-200 select-none sm:w-[320px]",
                isFlipped
                  ? "border-primary/35 bg-emerald-50/90 dark:border-emerald-400/30 dark:bg-[#162821]/90"
                  : "border-black/[0.06] bg-white/80 hover:border-primary/25 dark:border-white/[0.08] dark:bg-[#121D19]/80"
              )}
            >
              {/* Card top bar */}
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {index + 1}/{phrases.length} · {phrase.cefrLevel}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => handleSpeak(e, phrase.id, phrase.italian)}
                    aria-label={`Poslušaj izgovor: ${phrase.italian}`}
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-full border transition-colors",
                      isSpeaking
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-black/[0.08] bg-white/75 text-foreground hover:border-primary/35 dark:border-white/[0.1] dark:bg-white/[0.06]"
                    )}
                  >
                    <Volume2 aria-hidden="true" className="size-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => void handleSaveToSrs(e, phrase)}
                    disabled={isSaved || isSaving}
                    aria-label={
                      isSaved ? "Spremljeno u SRS" : "Spremi izraz u SRS"
                    }
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors",
                      isSaved
                        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                        : "border-black/[0.08] bg-white/75 text-foreground hover:border-primary/35 dark:border-white/[0.1] dark:bg-white/[0.06]"
                    )}
                  >
                    {isSaved ? (
                      <>
                        <Check aria-hidden="true" className="size-3" />
                        <span>Spremljeno ✓</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus aria-hidden="true" className="size-3" />
                        <span>{isSaving ? "..." : "+ SRS"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Card body: Front (Italian) vs Back (Croatian + Tip) */}
              {!isFlipped ? (
                <div className="my-auto space-y-2 py-1">
                  <p className="font-serif text-xl font-semibold leading-snug text-foreground">
                    “{phrase.italian}”
                  </p>
                  <p className="text-xs italic text-muted-foreground">
                    Primjer: {phrase.example}
                  </p>
                </div>
              ) : (
                <div className="my-auto space-y-2 py-1">
                  <p className="text-base font-semibold leading-snug text-foreground">
                    {phrase.croatian}
                  </p>
                  <div className="rounded-2xl bg-black/[0.04] p-2.5 text-xs leading-relaxed text-muted-foreground dark:bg-white/[0.06]">
                    <span className="font-semibold text-primary">
                      Kad se koristi:{" "}
                    </span>
                    {phrase.usageTip}
                  </div>
                </div>
              )}

              {/* Card footer hint */}
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <RotateCw aria-hidden="true" className="size-3" />
                  {isFlipped ? "Dodirni za talijanski" : "Dodirni za prijevod"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Slide indicator dots */}
      <div className="flex items-center justify-center gap-1.5">
        {phrases.map((phrase, idx) => (
          <button
            key={phrase.id}
            type="button"
            onClick={() => scrollToIndex(idx)}
            aria-label={`Izraz ${idx + 1}`}
            className={cn(
              "h-1.5 min-h-0 min-w-0 rounded-full transition-all",
              activeIndex === idx
                ? "w-5 bg-primary"
                : "w-1.5 bg-black/15 dark:bg-white/20"
            )}
          />
        ))}
      </div>
    </section>
  );
}
