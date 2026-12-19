"use client";

import * as React from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Languages,
  Lightbulb,
  Sparkles,
  Table2,
  Volume2,
  X,
} from "lucide-react";
import type { ModuleGrammarGuide } from "@/lib/grammar/module-guides";
import { speakItalian, stopItalianSpeech } from "@/lib/tts";
import { cn } from "@/lib/utils";

type GuideTab = "ukratko" | "tablica" | "kontrast" | "primjeri" | "zamke";

const TABS: Array<{ id: GuideTab; label: string; icon: typeof BookOpen }> = [
  { id: "ukratko", label: "Ukratko", icon: Sparkles },
  { id: "tablica", label: "Tablica", icon: Table2 },
  { id: "kontrast", label: "HR vs. IT", icon: Languages },
  { id: "primjeri", label: "Primjeri", icon: BookOpen },
  { id: "zamke", label: "Zamke", icon: AlertTriangle },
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
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    } else {
      stopItalianSpeech();
      setPlayingText(null);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      stopItalianSpeech();
      setPlayingText(null);
      onOpenChange(false);
    };
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("close", handleClose);
    };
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

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-label={`Gramatički vodič: ${guide.title}`}
      className={cn(
        "fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[90dvh] w-full flex-col rounded-t-3xl border-t border-border bg-card text-card-foreground shadow-2xl focus:outline-none",
        "sm:inset-y-0 sm:left-auto sm:right-0 sm:h-dvh sm:max-h-dvh sm:max-w-xl sm:rounded-l-3xl sm:rounded-tr-none sm:border-l sm:border-t-0"
      )}
    >
      {/* Mobile drag handle */}
      <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-border sm:hidden" />

      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/80 px-5 pb-3.5 pt-4 sm:px-6 sm:pt-5">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
            <BookOpen aria-hidden="true" className="size-3" />
            <span>{guide.moduleId} · Gramatički vodič</span>
          </div>
          <h2 className="mt-1.5 font-serif text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {guide.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Zatvori gramatički vodič"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Sekcije gramatičkog vodiča"
        className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border/70 bg-secondary/40 px-4 py-2 sm:px-6"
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
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-card/80 text-muted-foreground hover:bg-card hover:text-foreground"
              )}
            >
              <Icon aria-hidden="true" className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
        style={{
          paddingBottom:
            "max(1.5rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))",
        }}
      >
        {activeTab === "ukratko" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-primary/20 bg-accent/40 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <Lightbulb aria-hidden="true" className="size-4" />
                <span>U čemu je fora?</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-foreground">
                {guide.quickHook}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background/70 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Brzo pravilo
              </div>
              <h3 className="mt-1 text-base font-semibold text-foreground">
                {guide.microRule.title}
              </h3>
              <div className="mt-2.5 rounded-xl border border-border/80 bg-secondary/70 px-3.5 py-2.5 font-mono text-xs font-semibold text-primary sm:text-sm">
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
                        <p className="text-sm font-medium text-foreground" lang="it">
                          <HighlightedItalian
                            text={ex.italian}
                            highlight={ex.highlight}
                          />
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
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
          </div>
        )}

        {activeTab === "tablica" && (
          <div className="space-y-4">
            {guide.patternTables.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Za ovu cjelinu nema posebne tablice nastavaka — pogledaj primjere i usporedbu s hrvatskim.
              </p>
            ) : (
              guide.patternTables.map((table, tIdx) => (
                <div
                  key={tIdx}
                  className="overflow-hidden rounded-2xl border border-border bg-background/70"
                >
                  <div className="border-b border-border/80 bg-secondary/50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground">
                    {table.title}
                  </div>
                  <div className="divide-y divide-border/70">
                    {table.rows.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-xs font-medium text-muted-foreground">
                              {row.label}
                            </span>
                            <span
                              className="rounded-lg bg-secondary px-2 py-0.5 text-sm font-medium text-foreground"
                              lang="it"
                            >
                              {row.stem}
                              <strong className="font-bold text-primary dark:text-emerald-300">
                                {row.ending}
                              </strong>
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-medium text-foreground" lang="it">
                            {row.example}
                          </div>
                          {row.translation && (
                            <div className="text-xs text-muted-foreground">
                              {row.translation}
                            </div>
                          )}
                        </div>
                        <MiniTtsButton
                          text={row.example}
                          activeKey={playingText}
                          onSpeak={handleSpeak}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "kontrast" && (
          <div className="space-y-3.5">
            {guide.croatianContrast.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Logika ovog modula vrlo je bliska hrvatskom jeziku — prati primjere i zamke!
              </p>
            ) : (
              guide.croatianContrast.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-border bg-background/70 p-4"
                >
                  <div className="text-sm font-bold text-foreground">
                    {item.aspect}
                  </div>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-border/70 bg-card p-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        🇭🇷 Hrvatska logika
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-foreground">
                        {item.croatianLogic}
                      </p>
                    </div>
                    <div className="rounded-xl border border-primary/25 bg-accent/35 p-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        🇮🇹 Talijanska logika
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-foreground">
                        {item.italianLogic}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-secondary/70 px-3 py-2 text-xs font-medium text-foreground">
                    <Sparkles
                      aria-hidden="true"
                      className="mt-0.5 size-3.5 shrink-0 text-primary"
                    />
                    <span>{item.takeaway}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "primjeri" && (
          <div className="space-y-3">
            {guide.contextExamples.map((ex, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-background/70 p-4"
              >
                <div className="min-w-0 flex-1">
                  <p
                    className="text-base font-medium leading-snug text-foreground"
                    lang="it"
                  >
                    <HighlightedItalian
                      text={ex.italian}
                      highlight={ex.highlight}
                    />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {ex.croatian}
                  </p>
                  {ex.note && (
                    <p className="mt-2 inline-block rounded-lg bg-secondary px-2.5 py-1 text-xs text-foreground/85">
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
          </div>
        )}

        {activeTab === "zamke" && (
          <div className="space-y-3.5">
            {guide.commonTraps.map((trap, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-background/70 p-4"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                    <X aria-hidden="true" className="size-4 shrink-0" />
                    <span className="line-through" lang="it">
                      {trap.wrong}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                    <span lang="it">{trap.right}</span>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {trap.explanation}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
