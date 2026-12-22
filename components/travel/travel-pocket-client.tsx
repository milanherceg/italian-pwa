"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  Compass,
  Maximize2,
  Search,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { MenuScanner } from "@/components/travel/MenuScanner";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { speakItalian } from "@/lib/audio/italian-tts";
import {
  normalizeTravelSearch,
  TRAVEL_CATEGORIES,
  TRAVEL_PHRASES,
  type TravelCategoryId,
  type TravelPhrase,
} from "@/lib/curriculum/travel-pocket";
import { normalizeLemma } from "@/lib/schemas/story";
import { saveVocabularyCardToSrs } from "@/lib/study-db";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

type TravelTab = "phrases" | "scanner";

export function TravelPocketClient() {
  const { settings } = useSettings();
  const [activeTab, setActiveTab] = React.useState<TravelTab>("phrases");
  const [selectedCategory, setSelectedCategory] = React.useState<
    TravelCategoryId | "all"
  >("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showCardPhrase, setShowCardPhrase] = React.useState<TravelPhrase | null>(
    null
  );

  const [savedIds, setSavedIds] = React.useState<Set<string>>(() => new Set());
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [srsToast, setSrsToast] = React.useState<string | null>(null);

  const normalizedQuery = React.useMemo(
    () => normalizeTravelSearch(searchQuery),
    [searchQuery]
  );

  const filteredPhrases = React.useMemo(() => {
    return TRAVEL_PHRASES.filter((phrase) => {
      if (selectedCategory !== "all" && phrase.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = normalizeTravelSearch(
        `${phrase.croatian} ${phrase.italian} ${phrase.phoneticHint} ${phrase.usageNote ?? ""}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [selectedCategory, normalizedQuery]);

  // Close full-screen show-card on Escape
  React.useEffect(() => {
    if (!showCardPhrase) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCardPhrase(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCardPhrase]);

  const handleSaveToSrs = async (phrase: TravelPhrase) => {
    if (savedIds.has(phrase.id) || savingId) return;
    setSavingId(phrase.id);
    setSrsToast(null);
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma: normalizeLemma(phrase.italian) || phrase.italian.toLowerCase(),
        frontItalian: phrase.italian,
        backEnglish: phrase.croatian,
        exampleIt: phrase.italian,
        exampleHr: phrase.croatian,
        sourceLabel: "Putni džep",
      });
      setSavedIds((prev) => new Set(prev).add(phrase.id));
      setSrsToast(`Spremljeno: "${phrase.italian}"`);
      triggerHaptic("tap");
    } catch (err) {
      setSrsToast(
        err instanceof Error ? err.message : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/review"
            aria-label="Natrag na ponavljanje"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
              Putni džep
            </h1>
            <p className="text-xs text-muted-foreground truncate">
              Offline fraze za Italiju i AI skener jelovnika
            </p>
          </div>
        </div>
        <Badge
          variant="secondary"
          className="shrink-0 gap-1 text-[11px] font-medium"
        >
          <WifiOff aria-hidden="true" className="size-3" />
          <span>Fraze offline</span>
        </Badge>
      </div>

      {/* Primary Feature Tabs */}
      <div
        role="tablist"
        aria-label="Putni alati"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-border/80 bg-muted/50 p-1.5 mb-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "phrases"}
          onClick={() => setActiveTab("phrases")}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-all",
            activeTab === "phrases"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Compass aria-hidden="true" className="size-4 shrink-0" />
          <span>Fraze ({TRAVEL_PHRASES.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "scanner"}
          onClick={() => setActiveTab("scanner")}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-all",
            activeTab === "scanner"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Camera aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">Skeniraj jelovnik ili znak</span>
        </button>
      </div>

      {activeTab === "scanner" ? (
        <MenuScanner />
      ) : (
        <div className="space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pretraži fraze (npr. račun, ZTL, gluten, vlak)…"
              aria-label="Pretraži putne fraze"
              className="min-h-11 w-full rounded-xl border border-border/80 bg-card pl-10 pr-10 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Očisti pretragu"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>

          {/* Category Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors min-h-10",
                selectedCategory === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/80 bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              Sve ({TRAVEL_PHRASES.length})
            </button>
            {TRAVEL_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors min-h-10",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>

          {srsToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              <span>{srsToast}</span>
            </div>
          )}

          {/* Phrase List */}
          {filteredPhrases.length === 0 ? (
            <Card className="border-border/80 bg-card p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Nema fraza za upit “{searchQuery}”.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pokušaj s drugom ključnom riječi na hrvatskom ili talijanskom.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3">
              {filteredPhrases.map((phrase) => {
                const isSaved = savedIds.has(phrase.id);
                const isSaving = savingId === phrase.id;

                return (
                  <Card
                    key={phrase.id}
                    className="border-border/80 bg-card p-4 transition-colors"
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      {phrase.croatian}
                    </p>
                    <p className="mt-1 text-base sm:text-lg font-bold text-foreground leading-snug break-words">
                      <InteractiveItalianText
                        text={phrase.italian}
                        sentenceHr={phrase.croatian}
                        sourceLabel="Putni džep"
                      />
                    </p>
                    <p className="mt-1.5 text-xs font-mono text-primary/90 dark:text-primary break-words">
                      Izgovor: {phrase.phoneticHint}
                    </p>
                    {phrase.usageNote && (
                      <p className="mt-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground leading-relaxed">
                        {phrase.usageNote}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-2.5 border-t border-border/60">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          speakItalian(phrase.italian, {
                            rate: settings.defaultPlaybackSpeed,
                          })
                        }
                        className="min-h-10 gap-1.5 text-xs font-semibold"
                      >
                        <Volume2 aria-hidden="true" className="size-3.5" />
                        <span>Poslušaj</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowCardPhrase(phrase)}
                        className="min-h-10 gap-1.5 text-xs font-semibold"
                      >
                        <Maximize2 aria-hidden="true" className="size-3.5" />
                        <span>Pokaži ekran</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant={isSaved ? "ghost" : "outline"}
                        disabled={isSaved || isSaving}
                        onClick={() => void handleSaveToSrs(phrase)}
                        className="min-h-10 gap-1.5 text-xs font-semibold ml-auto"
                      >
                        {isSaved ? (
                          <>
                            <BookmarkCheck
                              aria-hidden="true"
                              className="size-3.5 text-emerald-600 dark:text-emerald-400"
                            />
                            <span>Spremljeno ✓</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus aria-hidden="true" className="size-3.5" />
                            <span>Spremi riječ</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* High-Contrast Full-Width "Pokaži ekran" Overlay */}
      {showCardPhrase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Prikaz rečenice na cijelom ekranu"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-zinc-950 text-zinc-50 p-5 sm:p-8"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Pokaži sugovorniku
            </span>
            <button
              type="button"
              onClick={() => setShowCardPhrase(null)}
              aria-label="Zatvori prikaz"
              className="inline-flex size-11 items-center justify-center rounded-full bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="my-auto py-8 text-center max-w-2xl mx-auto w-full">
            <p className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white break-words">
              {showCardPhrase.italian}
            </p>
            <p className="mt-6 text-base sm:text-lg text-zinc-300 leading-relaxed">
              {showCardPhrase.croatian}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pb-2">
            <Button
              type="button"
              size="lg"
              onClick={() =>
                speakItalian(showCardPhrase.italian, {
                  rate: settings.defaultPlaybackSpeed,
                })
              }
              className="min-h-12 w-full sm:w-auto gap-2 bg-white text-zinc-950 hover:bg-zinc-200 font-semibold px-6"
            >
              <Volume2 aria-hidden="true" className="size-5" />
              <span>Izgovori naglas</span>
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => setShowCardPhrase(null)}
              className="min-h-12 w-full sm:w-auto border-zinc-700 bg-transparent text-zinc-100 hover:bg-zinc-800 px-6"
            >
              Zatvori
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
