"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Check,
  Languages,
  Lightbulb,
  Loader2,
  MessageCircle,
  Sparkles,
  Table2,
  Volume2,
  X,
} from "lucide-react";
import type { ModuleGrammarGuide } from "@/lib/grammar/module-guides";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { FALSE_FRIENDS } from "@/lib/curriculum/false-friends";
import { REAL_ITALIAN_ITEMS } from "@/lib/curriculum/real-italian";
import { saveReaderTokenToSrs } from "@/lib/study-db";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type GuideTab =
  | "ukratko"
  | "tablica"
  | "kontrast"
  | "primjeri"
  | "zamke"
  | "stvarni";

const TABS: Array<{ id: GuideTab; label: string; icon: typeof BookOpen }> = [
  { id: "ukratko", label: "Ukratko", icon: Sparkles },
  { id: "tablica", label: "Tablica", icon: Table2 },
  { id: "kontrast", label: "HR vs. IT", icon: Languages },
  { id: "primjeri", label: "Primjeri", icon: BookOpen },
  { id: "zamke", label: "Zamke", icon: AlertTriangle },
  { id: "stvarni", label: "Stvarni jezik", icon: MessageCircle },
];

interface GrammarGuideSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guide: ModuleGrammarGuide;
  initialTab?: GuideTab;
}

function HighlightedItalian({
  text,
  highlight,
}: {
  text: string;
  highlight?: string;
}) {
  if (!highlight || !highlight.trim()) {
    return <span>{text}</span>;
  }

  const idx = text.toLowerCase().indexOf(highlight.trim().toLowerCase());
  if (idx < 0) {
    return <span>{text}</span>;
  }

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + highlight.trim().length);
  const after = text.slice(idx + highlight.trim().length);

  return (
    <span>
      {before}
      <mark className="rounded bg-primary/15 px-1 py-0.5 font-semibold text-primary dark:bg-primary/25 dark:text-emerald-300">
        {match}
      </mark>
      {after}
    </span>
  );
}

function MiniTtsButton({
  text,
  activeKey,
  onSpeak,
  label,
}: {
  text: string;
  activeKey: string | null;
  onSpeak: (text: string) => void;
  label?: string;
}) {
  const isPlaying = activeKey === text;
  return (
    <button
      type="button"
      onClick={() => onSpeak(text)}
      aria-label={label ?? `Poslušaj: ${text}`}
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isPlaying
          ? "border-primary bg-primary text-primary-foreground shadow-xs"
          : "border-border/80 bg-secondary/60 text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-primary"
      )}
    >
      <Volume2 aria-hidden="true" className="size-4" />
    </button>
  );
}

export function GrammarGuideSheet({
  open,
  onOpenChange,
  guide,
  initialTab = "ukratko",
}: GrammarGuideSheetProps) {
  const [activeTab, setActiveTab] = React.useState<GuideTab>(initialTab);
  const [playingText, setPlayingText] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const [savedSrsIds, setSavedSrsIds] = React.useState<Record<string, boolean>>({});
  const [savingSrsId, setSavingSrsId] = React.useState<string | null>(null);
  const titleId = React.useId();

  const unitLevel = (guide.moduleId.slice(0, 2) as CefrLevel) || "A1";
  const unitNum = Number.parseInt(guide.moduleId.split(".")[1] ?? "1", 10) || 1;

  const curatedRealItems = React.useMemo(() => {
    const levelItems = REAL_ITALIAN_ITEMS.filter((i) => i.cefrLevel === unitLevel);
    const pool = levelItems.length >= 3 ? levelItems : REAL_ITALIAN_ITEMS;
    const offset = ((unitNum - 1) * 3) % pool.length;
    return [0, 1, 2]
      .map((i) => pool[(offset + i) % pool.length])
      .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx);
  }, [unitLevel, unitNum]);

  const curatedFalseFriends = React.useMemo(() => {
    const levelItems = FALSE_FRIENDS.filter((f) => f.cefrLevel === unitLevel);
    const pool = levelItems.length >= 2 ? levelItems : FALSE_FRIENDS;
    const offset = ((unitNum - 1) * 2) % pool.length;
    return [0, 1]
      .map((i) => pool[(offset + i) % pool.length])
      .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx);
  }, [unitLevel, unitNum]);

  const handleSaveToSrs = React.useCallback(
    async (payload: {
      id: string;
      lemma: string;
      surface: string;
      meaning: string;
      context: string;
      tag: string;
    }) => {
      if (savedSrsIds[payload.id] || savingSrsId === payload.id) return;
      setSavingSrsId(payload.id);
      try {
        await saveReaderTokenToSrs({
          lemma: payload.lemma.toLowerCase(),
          surface: payload.surface,
          contextualMeaning: payload.meaning,
          contextSentence: payload.context,
          grammarNote: payload.tag,
          exampleIt: payload.context,
          sourceLabel: `${guide.moduleId} · Stvarni jezik`,
        });
        setSavedSrsIds((prev) => ({ ...prev, [payload.id]: true }));
      } catch {
        // Ignore non-fatal SRS errors inside quick sheet
      } finally {
        setSavingSrsId(null);
      }
    },
    [guide.moduleId, savedSrsIds, savingSrsId]
  );

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    } else {
      stopItalianSpeech();
      setPlayingText(null);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopItalianSpeech();
        setPlayingText(null);
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      stopItalianSpeech();
    };
  }, [open, onOpenChange]);

  const handleClose = React.useCallback(() => {
    stopItalianSpeech();
    setPlayingText(null);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleSpeak = React.useCallback(
    (text: string) => {
      if (playingText === text) {
        stopItalianSpeech();
        setPlayingText(null);
        return;
      }
      speakItalian(text, {
        rate: 1.0,
        onStart: () => setPlayingText(text),
        onEnd: () => setPlayingText(null),
        onError: () => setPlayingText(null),
      });
    },
    [playingText]
  );

  if (!mounted || !open) {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[90]"
    >
      {/* Dimmed Backdrop */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      {/* Sheet (Mobile) / Right Drawer (Desktop) */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex h-[90dvh] max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t-[1.5px] border-x-[1.5px] border-parla-ink bg-card text-card-foreground shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:h-[100dvh] md:max-h-[100dvh] md:max-w-xl md:rounded-l-3xl md:rounded-tr-none md:border-l-[1.5px] md:border-t-0 md:border-r-0">
        {/* 1. Header (shrink-0) */}
        <div className="shrink-0 border-b border-border/80">
          {/* Subtle top drag bar (mobile) */}
          <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-border md:hidden" />

          <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-3 md:px-6 md:pt-5">
            <div className="min-w-0 flex-1">
              <div className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
                <BookOpen aria-hidden="true" className="size-3 shrink-0" />
                <span className="truncate">{guide.moduleId} · Gramatički vodič</span>
              </div>
              <h2
                id={titleId}
                className="mt-1.5 truncate font-serif text-lg font-semibold tracking-tight text-foreground md:text-2xl"
              >
                {guide.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Zatvori gramatički vodič"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>

        {/* 2. Horizontal Scrollable Tab Strip (shrink-0) */}
        <div
          role="tablist"
          aria-label="Sekcije gramatičkog vodiča"
          className="flex shrink-0 flex-nowrap gap-2 overflow-x-auto border-b border-border/70 bg-secondary/40 px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-6"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={(e) => {
                  setActiveTab(tab.id);
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-card/85 text-muted-foreground hover:bg-card hover:text-foreground"
                )}
              >
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3. Scrollable Content Body (flex-1 min-h-0 overflow-y-auto overscroll-contain) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] md:px-6">
          <div className="space-y-4">
            {activeTab === "ukratko" && (
              <>
                <div className="rounded-2xl border border-primary/20 bg-accent/40 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Lightbulb aria-hidden="true" className="size-4 shrink-0" />
                    <span>U čemu je fora?</span>
                  </div>
                  <p className="mt-2 break-words text-sm leading-relaxed text-foreground">
                    {guide.quickHook}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-background/70 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Brzo pravilo
                  </div>
                  <h3 className="mt-1 break-words text-base font-semibold text-foreground">
                    {guide.microRule.title}
                  </h3>
                  <div className="mt-2.5 break-words rounded-xl border border-border/80 bg-secondary/70 px-3.5 py-2.5 font-mono text-xs font-semibold text-primary sm:text-sm">
                    {guide.microRule.formula}
                  </div>

                  {guide.microRule.examples.length > 0 && (
                    <div className="mt-3.5 space-y-2.5">
                      {guide.microRule.examples.map((ex, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className="break-words text-sm font-medium leading-relaxed text-foreground"
                              lang="it"
                            >
                              <InteractiveItalianText
                                text={ex.italian}
                                sentenceHr={ex.croatian}
                                sourceLabel={`Gramatika · ${guide.title}`}
                              />
                            </p>
                            <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
                              {ex.croatian}
                            </p>
                          </div>
                          <MiniTtsButton
                            text={ex.italian}
                            activeKey={playingText}
                            onSpeak={handleSpeak}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === "tablica" && (
              <>
                {guide.patternTables.length === 0 ? (
                  <p className="break-words text-sm leading-relaxed text-muted-foreground">
                    Za ovu cjelinu nema posebne tablice nastavaka — pogledaj primjere i usporedbu s hrvatskim.
                  </p>
                ) : (
                  guide.patternTables.map((table, tIdx) => (
                    <div
                      key={tIdx}
                      className="overflow-hidden rounded-2xl border border-border bg-background/70"
                    >
                      <div className="border-b border-border/80 bg-secondary/50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground break-words">
                        {table.title}
                      </div>
                      <div className="divide-y divide-border/70">
                        {table.rows.map((row, rIdx) => (
                          <div
                            key={rIdx}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-block rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  {row.label}
                                </span>
                                <span
                                  className="break-words text-base font-medium text-foreground"
                                  lang="it"
                                >
                                  <InteractiveItalianText
                                    text={`${row.stem}${row.ending}`}
                                    fullSentence={row.example || `${row.stem}${row.ending}`}
                                    sentenceHr={row.translation}
                                    sourceLabel={`Gramatika · ${guide.title}`}
                                  />
                                </span>
                              </div>
                              {row.example && (
                                <div
                                  className="break-words text-sm leading-snug text-foreground/90"
                                  lang="it"
                                >
                                  <InteractiveItalianText
                                    text={row.example}
                                    sentenceHr={row.translation}
                                    sourceLabel={`Gramatika · ${guide.title}`}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              {row.translation && (
                                <span className="max-w-[105px] break-words text-right text-xs leading-snug text-muted-foreground">
                                  {row.translation}
                                </span>
                              )}
                              <MiniTtsButton
                                text={row.example || `${row.stem}${row.ending}`}
                                activeKey={playingText}
                                onSpeak={handleSpeak}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {activeTab === "kontrast" && (
              <>
                {guide.croatianContrast.length === 0 ? (
                  <p className="break-words text-sm leading-relaxed text-muted-foreground">
                    Logika ovog modula vrlo je bliska hrvatskom jeziku — prati primjere i zamke!
                  </p>
                ) : (
                  guide.croatianContrast.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-border bg-background/70 p-4"
                    >
                      <div className="break-words text-sm font-bold text-foreground">
                        {item.aspect}
                      </div>
                      <div className="mt-3 flex flex-col gap-2.5">
                        <div className="rounded-xl border border-border/70 bg-card p-3">
                          <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Hrvatski
                          </span>
                          <p className="mt-1.5 break-words text-xs leading-relaxed text-foreground">
                            {item.croatianLogic}
                          </p>
                        </div>
                        <div className="rounded-xl border border-primary/25 bg-accent/35 p-3">
                          <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary dark:text-emerald-300">
                            Talijanski
                          </span>
                          <p className="mt-1.5 break-words text-xs leading-relaxed text-foreground">
                            {item.italianLogic}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-primary/15 bg-secondary/70 px-3 py-2.5 text-xs font-medium text-foreground">
                        <Sparkles
                          aria-hidden="true"
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                        />
                        <div className="min-w-0 flex-1 break-words leading-relaxed">
                          <span className="font-bold text-primary dark:text-emerald-300">
                            Ključno pravilo:{" "}
                          </span>
                          {item.takeaway}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {activeTab === "primjeri" && (
              <>
                {guide.contextExamples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-background/70 p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className="break-words text-base font-medium leading-relaxed text-foreground"
                        lang="it"
                      >
                        <InteractiveItalianText
                          text={ex.italian}
                          sentenceHr={ex.croatian}
                          sourceLabel={`Gramatika · ${guide.title}`}
                        />
                      </p>
                      <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">
                        {ex.croatian}
                      </p>
                      {ex.note && (
                        <p className="mt-2 inline-block break-words rounded-lg bg-secondary px-2.5 py-1 text-xs leading-relaxed text-foreground/85">
                          💡 {ex.note}
                        </p>
                      )}
                    </div>
                    <MiniTtsButton
                      text={ex.italian}
                      activeKey={playingText}
                      onSpeak={handleSpeak}
                    />
                  </div>
                ))}
              </>
            )}

            {activeTab === "zamke" && (
              <>
                {guide.commonTraps.map((trap, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-border bg-background/70 p-4"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                        <X aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        <span className="min-w-0 flex-1 break-words line-through" lang="it">
                          <InteractiveItalianText text={trap.wrong} />
                        </span>
                      </div>
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        <span className="min-w-0 flex-1 break-words" lang="it">
                          <InteractiveItalianText text={trap.right} />
                        </span>
                      </div>
                    </div>
                    <p className="mt-2.5 break-words text-xs leading-relaxed text-muted-foreground">
                      {trap.explanation}
                    </p>
                  </div>
                ))}
              </>
            )}

            {activeTab === "stvarni" && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Kako se stvarno govori ({unitLevel})
                  </p>
                  {curatedRealItems.map((item) => {
                    const spoken =
                      item.casualItalian ??
                      item.exampleItalian ??
                      item.expression ??
                      item.srsFront;
                    const saved = Boolean(savedSrsIds[item.id]);
                    const saving = savingSrsId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-border bg-background/70 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                              {item.titleHr}
                            </span>
                            <p className="mt-1 text-base font-semibold text-foreground" lang="it">
                              <InteractiveItalianText
                                text={item.srsFront}
                                fullSentence={item.srsContext || item.srsFront}
                                sentenceHr={item.srsBack}
                                sourceLabel={`Stvarni jezik · ${guide.title}`}
                              />
                            </p>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              {item.srsBack}
                            </p>
                            {item.srsContext && (
                              <p className="mt-2 rounded-lg bg-secondary px-2.5 py-1.5 text-xs text-foreground/85" lang="it">
                                „<InteractiveItalianText
                                  text={item.srsContext}
                                  sentenceHr={item.srsBack}
                                  sourceLabel={`Stvarni jezik · ${guide.title}`}
                                />”
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <MiniTtsButton
                              text={spoken}
                              activeKey={playingText}
                              onSpeak={handleSpeak}
                            />
                            <button
                              type="button"
                              disabled={saved || saving}
                              onClick={() =>
                                void handleSaveToSrs({
                                  id: item.id,
                                  lemma: item.srsFront,
                                  surface: item.srsFront,
                                  meaning: item.srsBack,
                                  context: item.srsContext,
                                  tag: item.srsGrammarTag,
                                })
                              }
                              className={cn(
                                "inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors",
                                saved
                                  ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                  : "border-border bg-card text-foreground hover:border-primary/40 hover:text-primary"
                              )}
                            >
                              {saving ? (
                                <Loader2 aria-hidden="true" className="size-3 animate-spin" />
                              ) : saved ? (
                                <BookmarkCheck aria-hidden="true" className="size-3" />
                              ) : (
                                <BookmarkPlus aria-hidden="true" className="size-3" />
                              )}
                              <span>{saved ? "Spremljeno ✓" : "Spremi riječ"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Lažni prijatelji (HR vs. IT)
                  </p>
                  {curatedFalseFriends.map((ff) => {
                    const saved = Boolean(savedSrsIds[ff.id]);
                    const saving = savingSrsId === ff.id;
                    return (
                      <div
                        key={ff.id}
                        className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-base font-semibold text-foreground" lang="it">
                              <InteractiveItalianText
                                text={ff.italianWord}
                                sentenceHr={ff.trueCroatian}
                                sourceLabel={`Lažni prijatelji · ${guide.title}`}
                              />
                            </p>
                            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                              Ne znači: <span className="line-through">{ff.trapCroatian}</span>{" "}
                              ({ff.trueItalianForTrap})
                            </p>
                            <p className="mt-0.5 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                              Znači: {ff.trueCroatian}
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                              {ff.explanationHr}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <MiniTtsButton
                              text={ff.exampleItalian}
                              activeKey={playingText}
                              onSpeak={handleSpeak}
                            />
                            <button
                              type="button"
                              disabled={saved || saving}
                              onClick={() =>
                                void handleSaveToSrs({
                                  id: ff.id,
                                  lemma: ff.lemma,
                                  surface: ff.italianWord,
                                  meaning: ff.trueCroatian,
                                  context: ff.exampleItalian,
                                  tag: "Lažni prijatelj",
                                })
                              }
                              className={cn(
                                "inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors",
                                saved
                                  ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                  : "border-border bg-card text-foreground hover:border-primary/40 hover:text-primary"
                              )}
                            >
                              {saving ? (
                                <Loader2 aria-hidden="true" className="size-3 animate-spin" />
                              ) : saved ? (
                                <BookmarkCheck aria-hidden="true" className="size-3" />
                              ) : (
                                <BookmarkPlus aria-hidden="true" className="size-3" />
                              )}
                              <span>{saved ? "Spremljeno ✓" : "Spremi riječ"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
