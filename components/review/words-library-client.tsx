"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Loader2,
  Search,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  getMemoryStrength,
  MemoryStrengthDots,
} from "@/components/review/memory-strength-dots";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import { invalidateSrsCaches } from "@/lib/cache/tab-cache";
import type { SessionSrsCard } from "@/lib/fsrs";
import {
  getSrsDeckSnapshot,
  removeSrsCardFromSnapshot,
  saveSrsDeckSnapshot,
} from "@/lib/offline/offline-db";
import { getSrsCardContextMeta } from "@/lib/srs-context-cache";
import { formatNextReviewHint } from "@/lib/srs/format-interval";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "due" | "learning" | "mastered";

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function WordsLibraryClient() {
  const supabaseReady = isSupabaseConfigured();
  const [noAudioMode] = useSessionNoAudioMode();

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [cards, setCards] = React.useState<SessionSrsCard[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<FilterTab>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    setNowMs(Date.now());

    async function loadWords() {
      try {
        if (!supabaseReady || (typeof navigator !== "undefined" && !navigator.onLine)) {
          const snapshot = await getSrsDeckSnapshot();
          if (!active) return;
          setCards(snapshot ?? []);
          setLoading(false);
          return;
        }

        const supabase = createClient();
        const { data, error: fetchError } = await supabase
          .from("srs_cards")
          .select("*")
          .order("due", { ascending: true });

        if (!active) return;
        if (fetchError) throw new Error(fetchError.message);

        const rows = (data ?? []) as SessionSrsCard[];
        setCards(rows);
        void saveSrsDeckSnapshot(rows);
      } catch (err) {
        if (!active) return;
        const snapshot = await getSrsDeckSnapshot();
        if (snapshot) {
          setCards(snapshot);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Nije moguće učitati spremljene riječi."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadWords();
    return () => {
      active = false;
      stopItalianSpeech();
    };
  }, [supabaseReady]);

  const tabCounts = React.useMemo(() => {
    let due = 0;
    let learning = 0;
    let mastered = 0;
    for (const c of cards) {
      if (new Date(c.due).getTime() <= nowMs) {
        due += 1;
      }
      const tier = getMemoryStrength(c.state ?? 0, c.stability ?? 0).tier;
      if (tier === "mastered") mastered += 1;
      else learning += 1;
    }
    return {
      all: cards.length,
      due,
      learning,
      mastered,
    };
  }, [cards, nowMs]);

  const filteredCards = React.useMemo(() => {
    const q = normalizeForSearch(searchQuery);
    return cards.filter((card) => {
      if (activeTab === "due") {
        if (new Date(card.due).getTime() > nowMs) return false;
      } else if (activeTab === "mastered") {
        if (
          getMemoryStrength(card.state ?? 0, card.stability ?? 0).tier !==
          "mastered"
        ) {
          return false;
        }
      } else if (activeTab === "learning") {
        if (
          getMemoryStrength(card.state ?? 0, card.stability ?? 0).tier ===
          "mastered"
        ) {
          return false;
        }
      }

      if (!q) return true;
      const haystack = normalizeForSearch(
        `${card.front_italian} ${card.back_english} ${card.lemma ?? ""}`
      );
      return haystack.includes(q);
    });
  }, [cards, activeTab, searchQuery, nowMs]);

  const handleSpeak = (
    e: React.MouseEvent,
    id: string,
    text: string,
    rate = 1.0
  ) => {
    e.stopPropagation();
    if (noAudioMode || !text.trim()) return;
    triggerHaptic("tap");
    if (speakingId === id) {
      stopItalianSpeech();
      setSpeakingId(null);
      return;
    }
    speakItalian(text, {
      rate,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const handleDelete = async (cardId: string) => {
    if (deletingId) return;
    setDeletingId(cardId);
    setError(null);

    try {
      if (supabaseReady && (typeof navigator === "undefined" || navigator.onLine)) {
        const supabase = createClient();
        const { error: deleteError } = await supabase
          .from("srs_cards")
          .delete()
          .eq("id", cardId);
        if (deleteError) throw new Error(deleteError.message);
      }

      await removeSrsCardFromSnapshot(cardId);
      invalidateSrsCaches();
      triggerHaptic("tap");
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setConfirmDeleteId(null);
      if (expandedId === cardId) {
        setExpandedId(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Nije moguće ukloniti riječ."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "Sve", count: tabCounts.all },
    { id: "due", label: "Za danas", count: tabCounts.due },
    { id: "learning", label: "Učim", count: tabCounts.learning },
    { id: "mastered", label: "Savladano", count: tabCounts.mastered },
  ];

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-foreground dark:bg-[#0D1512]">
      {/* Sticky Header */}
      <header
        className="sticky top-0 z-20 border-b border-black/[0.06] bg-[#FAF9F6]/90 px-4 pb-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#0D1512]/90"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/review"
              aria-label="Natrag na Vježbu"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-black/[0.07] bg-white/80 text-foreground transition-colors hover:bg-black/[0.04] dark:border-white/[0.1] dark:bg-[#13201B]/80 dark:hover:bg-white/[0.06]"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Link>

            <div className="min-w-0 flex-1 text-center">
              <h1 className="font-serif text-lg font-semibold tracking-tight text-foreground">
                Moje riječi
              </h1>
            </div>

            <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
              {cards.length}
            </span>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pretraži talijanski ili hrvatski…"
              aria-label="Pretraži spremljene riječi"
              className="h-11 w-full rounded-2xl border border-black/[0.08] bg-white pr-10 pl-10 text-base text-foreground placeholder:text-muted-foreground focus:border-primary/45 focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/[0.1] dark:bg-[#13201B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Očisti pretragu"
                className="absolute top-1/2 right-2.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.08]"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div
            className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Filtriraj riječi"
          >
            {filterTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    triggerHaptic("tap");
                    setActiveTab(tab.id);
                  }}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    isActive
                      ? "border-[#1B4332] bg-[#1B4332] text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-[#08120E]"
                      : "border-black/[0.08] bg-white/80 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-[#13201B]/80"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "tabular-nums",
                      isActive ? "opacity-85" : "opacity-65"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-20">
        {error && (
          <Card
            role="alert"
            className="mb-4 border-destructive/50 bg-destructive/5 p-3.5 text-xs text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          </Card>
        )}

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-black/[0.06] bg-white/80 dark:border-white/[0.08] dark:bg-[#13201B]/80"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          /* Empty Library State */
          <Card className="items-center rounded-[28px] border-black/[0.07] bg-white p-8 text-center dark:border-white/[0.09] dark:bg-[#13201B]">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <BookOpen aria-hidden="true" className="size-6" />
            </div>
            <h2 className="mt-4 font-serif text-lg font-semibold text-foreground">
              Još nema spremljenih riječi
            </h2>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
              Dok čitaš priče ili rješavaš lekcije, dodirni{" "}
              <strong className="text-foreground">Spremi riječ</strong> kako bi
              izgradio svoju osobnu zbirku za ponavljanje.
            </p>
            <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
              <Link href="/reader">
                <Button className="w-full">Otvori Čitač</Button>
              </Link>
              <Link href="/path">
                <Button variant="outline" className="w-full">
                  Nastavi lekcije
                </Button>
              </Link>
            </div>
          </Card>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.06] bg-white/80 p-8 text-center dark:border-white/[0.08] dark:bg-[#13201B]/80">
            <p className="text-sm font-medium text-foreground">
              Nema rezultata za ovaj filtar.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pokušaj s drugim pojmom ili odaberi karticu “Sve”.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filteredCards.map((card) => {
              const isExpanded = expandedId === card.id;
              const isConfirmingDelete = confirmDeleteId === card.id;
              const isDeleting = deletingId === card.id;
              const contextMeta = getSrsCardContextMeta({
                cardId: card.id,
                frontItalian: card.front_italian,
                lemma: card.lemma,
              });
              const sentenceIt =
                card.context_sentence?.trim() || contextMeta?.exampleIt || "";
              const sentenceHr = contextMeta?.exampleHr;
              const dueHint = formatNextReviewHint(card.due, nowMs);
              const isDueNow = dueHint === "Za danas";

              return (
                <li
                  key={card.id}
                  className="overflow-hidden rounded-2xl border border-black/[0.07] bg-white shadow-2xs transition-colors dark:border-white/[0.09] dark:bg-[#13201B]"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onClick={() => {
                      triggerHaptic("tap");
                      setExpandedId((prev) =>
                        prev === card.id ? null : card.id
                      );
                      setConfirmDeleteId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedId((prev) =>
                          prev === card.id ? null : card.id
                        );
                        setConfirmDeleteId(null);
                      }
                    }}
                    className="flex cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          lang="it"
                          className="font-serif text-base font-semibold text-foreground"
                        >
                          <InteractiveItalianText
                            text={card.front_italian}
                            fullSentence={sentenceIt || card.front_italian}
                            sentenceHr={sentenceHr || card.back_english}
                            sourceLabel="Moje riječi"
                          />
                        </span>
                        <MemoryStrengthDots
                          state={card.state ?? 0}
                          stability={card.stability ?? 0}
                          className="py-0.5"
                        />
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {card.back_english}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                          isDueNow
                            ? "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                            : "bg-black/[0.04] text-muted-foreground dark:bg-white/[0.06]"
                        )}
                      >
                        {dueHint}
                      </span>

                      {!noAudioMode && !card.front_italian.includes("___") && (
                        <button
                          type="button"
                          onClick={(e) =>
                            handleSpeak(e, card.id, card.front_italian, 1.0)
                          }
                          aria-label={`Slušaj izgovor za ${card.front_italian}`}
                          className={cn(
                            "inline-flex size-9 items-center justify-center rounded-full border transition-colors",
                            speakingId === card.id
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-black/[0.08] bg-black/[0.025] text-foreground hover:border-primary/40 dark:border-white/[0.1] dark:bg-white/[0.05]"
                          )}
                        >
                          <Volume2 aria-hidden="true" className="size-4" />
                        </button>
                      )}

                      <ChevronDown
                        aria-hidden="true"
                        className={cn(
                          "size-4 text-muted-foreground transition-transform duration-200",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </div>
                  </div>

                  {/* Expanded Details: Source Sentence + Discreet Delete */}
                  {isExpanded && (
                    <div className="space-y-3 border-t border-black/[0.05] bg-black/[0.015] px-4 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]">
                      {sentenceIt ? (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-black/[0.03] p-3 dark:bg-white/[0.04]">
                          <div className="min-w-0 flex-1 space-y-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Izvorna rečenica
                            </span>
                            <p
                              lang="it"
                              className="text-sm italic leading-relaxed text-foreground"
                            >
                              “<InteractiveItalianText
                                text={sentenceIt}
                                sentenceHr={sentenceHr || card.back_english}
                                sourceLabel="Moje riječi"
                              />”
                            </p>
                            {sentenceHr && (
                              <p className="text-xs text-muted-foreground">
                                {sentenceHr}
                              </p>
                            )}
                          </div>
                          {!noAudioMode && (
                            <button
                              type="button"
                              onClick={(e) =>
                                handleSpeak(
                                  e,
                                  `${card.id}:sentence`,
                                  sentenceIt,
                                  0.95
                                )
                              }
                              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 dark:border-white/[0.1] dark:bg-[#1B2B24]"
                            >
                              <Volume2
                                aria-hidden="true"
                                className="size-3.5 text-primary"
                              />
                              <span>Slušaj</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Nema spremljene izvorne rečenice za ovu riječ.
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-3 text-xs"
                            >
                              Odustani
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => void handleDelete(card.id)}
                              className="h-8 gap-1.5 border-rose-500/35 bg-rose-500/10 px-3 text-xs text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                            >
                              {isDeleting ? (
                                <Loader2
                                  aria-hidden="true"
                                  className="size-3.5 animate-spin"
                                />
                              ) : (
                                <Trash2 aria-hidden="true" className="size-3.5" />
                              )}
                              <span>Potvrdi uklanjanje</span>
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(card.id)}
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300"
                          >
                            <Trash2 aria-hidden="true" className="size-3.5" />
                            <span>Ukloni riječ</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
