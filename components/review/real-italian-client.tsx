"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  REAL_ITALIAN_CATEGORIES,
  REAL_ITALIAN_ITEMS,
  type RealItalianCategory,
  type RealItalianItem,
} from "@/lib/curriculum/real-italian";
import { saveReaderTokenToSrs } from "@/lib/study-db";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type CategoryFilter = "all" | RealItalianCategory;
type LevelFilter = "all" | CefrLevel;

export function RealItalianClient() {
  const { settings } = useSettings();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  const [categoryFilter, setCategoryFilter] =
    React.useState<CategoryFilter>("all");
  const [levelFilter, setLevelFilter] = React.useState<LevelFilter>("all");

  // Per-card formal/casual audio toggle for "formal_vs_casual" cards
  const [registerSelection, setRegisterSelection] = React.useState<
    Record<string, "formal" | "casual">
  >({});

  // SRS save tracking
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [srsError, setSrsError] = React.useState<string | null>(null);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const filteredItems = React.useMemo(() => {
    return REAL_ITALIAN_ITEMS.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (levelFilter !== "all" && item.cefrLevel !== levelFilter) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, levelFilter]);

  const handleSpeak = React.useCallback(
    (id: string, text: string) => {
      if (noAudioMode || !text.trim()) return;
      setSpeakingId(id);
      speakItalian(text, {
        rate: settings.defaultPlaybackSpeed ?? 0.9,
        onEnd: () => setSpeakingId((prev) => (prev === id ? null : prev)),
        onError: () => setSpeakingId((prev) => (prev === id ? null : prev)),
      });
    },
    [noAudioMode, settings.defaultPlaybackSpeed]
  );

  const handleSaveToSrs = React.useCallback(
    async (item: RealItalianItem) => {
      if (savedIds[item.id] || savingId === item.id) return;
      setSavingId(item.id);
      setSrsError(null);
      try {
        await saveReaderTokenToSrs({
          lemma: item.srsFront.toLowerCase(),
          surface: item.srsFront,
          contextualMeaning: item.srsBack,
          contextSentence: item.srsContext,
          grammarNote: item.srsGrammarTag,
          exampleIt: item.srsContext,
          sourceLabel: "Come si dice davvero",
        });
        setSavedIds((prev) => ({ ...prev, [item.id]: true }));
      } catch (err) {
        setSrsError(
          err instanceof Error
            ? err.message
            : "Nije moguće spremiti riječ."
        );
      } finally {
        setSavingId(null);
      }
    },
    [savedIds, savingId]
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/review"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3.5 text-xs font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/75"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span>Natrag na Ponavljanje</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            const next = !noAudioMode;
            if (next) stopItalianSpeech();
            setNoAudioMode(next);
          }}
          aria-pressed={noAudioMode}
          className={cn(
            "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-md transition-colors",
            noAudioMode
              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
              : "border-black/[0.08] bg-white/75 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-[#121D19]/75"
          )}
        >
          {noAudioMode ? (
            <>
              <VolumeX aria-hidden="true" className="size-3.5" />
              <span>Bez zvuka</span>
            </>
          ) : (
            <>
              <Volume2 aria-hidden="true" className="size-3.5" />
              <span>Audio uključen</span>
            </>
          )}
        </button>
      </div>

      {/* Hero Header */}
      <header className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-xs backdrop-blur-md sm:p-6 dark:border-white/[0.08] dark:bg-[#121D19]/80">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">Come si dice davvero</Badge>
          <Badge variant="secondary">A1–B2</Badge>
          <Badge variant="secondary">{REAL_ITALIAN_ITEMS.length} izraza</Badge>
        </div>
        <h1 className="mt-2.5 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Kako se stvarno govori
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Razlika između udžbeničkog i pravog uličnog talijanskog: kada koristiti{" "}
          <span className="font-medium text-foreground">Lei</span> ili{" "}
          <span className="font-medium text-foreground">tu</span>, razgovorni
          fileri, WhatsApp kratice i regionalne nijanse.
        </p>

        {/* Category Filter Pills */}
        <div
          role="tablist"
          aria-label="Kategorije govornog talijanskog"
          className="mt-4 flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={categoryFilter === "all"}
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors",
              categoryFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background/70 text-muted-foreground hover:text-foreground"
            )}
          >
            Sve ({REAL_ITALIAN_ITEMS.length})
          </button>
          {REAL_ITALIAN_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                "min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                categoryFilter === cat.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background/70 text-muted-foreground hover:text-foreground"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* CEFR Level Filter Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Razina:
          </span>
          {(["all", ...CEFR_LEVELS] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={cn(
                "min-h-8 rounded-full border px-2.5 text-xs font-medium transition-colors",
                levelFilter === lvl
                  ? "border-primary/60 bg-accent text-primary"
                  : "border-transparent bg-secondary/70 text-muted-foreground hover:text-foreground"
              )}
            >
              {lvl === "all" ? "Sve" : lvl}
            </button>
          ))}
        </div>
      </header>

      {srsError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {srsError}
        </div>
      )}

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-black/[0.06] bg-white/75 p-8 text-center text-sm text-muted-foreground backdrop-blur-md dark:border-white/[0.08] dark:bg-[#121D19]/75">
          Nema izraza za odabranu kombinaciju kategorije i razine.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const isSaved = Boolean(savedIds[item.id]);
            const isSaving = savingId === item.id;
            const activeReg = registerSelection[item.id] ?? "casual";

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-3xl border border-black/[0.06] bg-white/85 p-5 shadow-xs backdrop-blur-md transition-colors hover:border-primary/30 dark:border-white/[0.08] dark:bg-[#121D19]/85"
              >
                <div className="flex flex-col gap-3">
                  {/* Card Top Meta */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[11px]">
                        {
                          REAL_ITALIAN_CATEGORIES.find(
                            (c) => c.id === item.category
                          )?.shortLabel
                        }
                      </Badge>
                      <Badge variant="accent" className="text-[11px]">
                        {item.cefrLevel}
                      </Badge>
                      {item.toneTag && (
                        <Badge variant="secondary" className="text-[11px]">
                          {item.toneTag}
                        </Badge>
                      )}
                      {item.regionLabel && (
                        <Badge
                          variant="secondary"
                          className="inline-flex items-center gap-1 text-[11px]"
                        >
                          <MapPin aria-hidden="true" className="size-3" />
                          {item.regionLabel}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <h2 className="font-serif text-lg font-semibold leading-snug text-foreground">
                    {item.titleHr}
                  </h2>

                  {/* Category 1: Formal vs Casual */}
                  {item.category === "formal_vs_casual" && (
                    <div className="flex flex-col gap-2.5">
                      {/* Quick Formal / Informal Toggle */}
                      <div className="inline-flex w-fit rounded-xl border border-border/80 bg-secondary/50 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setRegisterSelection((prev) => ({
                              ...prev,
                              [item.id]: "formal",
                            }))
                          }
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                            activeReg === "formal"
                              ? "bg-card text-foreground shadow-2xs"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          Formalno (Lei)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRegisterSelection((prev) => ({
                              ...prev,
                              [item.id]: "casual",
                            }))
                          }
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                            activeReg === "casual"
                              ? "bg-card text-primary shadow-2xs"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          Svakodnevno (tu)
                        </button>
                      </div>

                      <div className="rounded-2xl border border-border/70 bg-background/65 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              lang="it"
                              className="text-base font-semibold leading-snug text-foreground"
                            >
                              {activeReg === "formal"
                                ? item.formalItalian
                                : item.casualItalian}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {activeReg === "formal"
                                ? item.formalCroatian
                                : item.casualCroatian}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={noAudioMode}
                            onClick={() =>
                              handleSpeak(
                                `${item.id}-${activeReg}`,
                                (activeReg === "formal"
                                  ? item.formalItalian
                                  : item.casualItalian) ?? ""
                              )
                            }
                            aria-label="Poslušaj izgovor"
                            className={cn(
                              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-primary transition-colors hover:bg-accent disabled:opacity-40",
                              speakingId === `${item.id}-${activeReg}` &&
                                "border-primary bg-accent"
                            )}
                          >
                            <Volume2 aria-hidden="true" className="size-4" />
                          </button>
                        </div>
                      </div>

                      {item.whenToUseHr && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.whenToUseHr}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Category 2: Fillers & Reactions */}
                  {item.category === "fillers_reactions" && (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/70 bg-background/65 p-3.5">
                        <div className="min-w-0">
                          <p
                            lang="it"
                            className="text-base font-semibold text-foreground"
                          >
                            “{item.exampleItalian}”
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.exampleCroatian}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={noAudioMode}
                          onClick={() =>
                            handleSpeak(item.id, item.exampleItalian ?? "")
                          }
                          aria-label="Poslušaj primjer"
                          className={cn(
                            "inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-primary transition-colors hover:bg-accent disabled:opacity-40",
                            speakingId === item.id && "border-primary bg-accent"
                          )}
                        >
                          <Volume2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                      {item.whenToUseHr && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.whenToUseHr}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Category 3: SMS & Abbreviations (Mini Chat Bubbles) */}
                  {item.category === "sms_abbreviations" && (
                    <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-background/60 p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                        <MessageCircle aria-hidden="true" className="size-3.5" />
                        <span>WhatsApp razgovor</span>
                      </div>

                      {/* Incoming bubble */}
                      <div className="max-w-[88%] self-start rounded-2xl rounded-tl-xs border border-border/60 bg-card px-3 py-2">
                        <p lang="it" className="text-xs font-medium text-foreground">
                          {item.chatIncomingIt}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {item.chatIncomingHr}
                        </p>
                      </div>

                      {/* Outgoing SMS short bubble + audio */}
                      <div className="flex max-w-[92%] items-end gap-1.5 self-end">
                        <button
                          type="button"
                          disabled={noAudioMode}
                          onClick={() =>
                            handleSpeak(item.id, item.chatReplyExpandedIt ?? "")
                          }
                          aria-label="Poslušaj puni izgovor poruke"
                          title="Poslušaj puni oblik"
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card text-primary transition-colors hover:bg-accent disabled:opacity-40"
                        >
                          <Volume2 aria-hidden="true" className="size-3.5" />
                        </button>
                        <div className="rounded-2xl rounded-tr-xs bg-primary/12 px-3 py-2 text-right dark:bg-primary/20">
                          <p
                            lang="it"
                            className="text-xs font-semibold text-foreground"
                          >
                            {item.chatReplyShortIt}
                          </p>
                          <p
                            lang="it"
                            className="mt-0.5 text-[11px] font-medium text-primary"
                          >
                            → {item.chatReplyExpandedIt}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {item.chatReplyHr}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Category 4: Regional Notes */}
                  {item.category === "regional_notes" && (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2 rounded-2xl border border-border/70 bg-background/65 p-3.5">
                        <div className="min-w-0">
                          <p
                            lang="it"
                            className="text-base font-semibold text-foreground"
                          >
                            {item.regionalItalian}
                          </p>
                          {item.standardItalian &&
                            item.standardItalian !== item.regionalItalian && (
                              <p
                                lang="it"
                                className="mt-0.5 text-xs text-primary"
                              >
                                Standardno: {item.standardItalian}
                              </p>
                            )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.regionalMeaningHr}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={noAudioMode}
                          onClick={() =>
                            handleSpeak(item.id, item.standardItalian ?? "")
                          }
                          aria-label="Poslušaj standardni izgovor"
                          className={cn(
                            "inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-primary transition-colors hover:bg-accent disabled:opacity-40",
                            speakingId === item.id && "border-primary bg-accent"
                          )}
                        >
                          <Volume2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                      {item.regionalNoteHr && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.regionalNoteHr}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer: + SRS Button */}
                <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Sparkles aria-hidden="true" className="size-3 text-primary" />
                    <span className="truncate">{item.srsFront}</span>
                  </span>

                  <Button
                    size="sm"
                    variant={isSaved ? "secondary" : "outline"}
                    disabled={isSaved || isSaving}
                    onClick={() => void handleSaveToSrs(item)}
                    className={cn(
                      "shrink-0",
                      isSaved && "border-primary/30 bg-accent text-primary"
                    )}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                        <span>Spremanje…</span>
                      </>
                    ) : isSaved ? (
                      <>
                        <BookmarkCheck aria-hidden="true" className="size-3.5" />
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
