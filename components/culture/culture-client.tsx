"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Compass,
  Hand,
  Loader2,
  Sparkles,
  Stamp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { GestureSvg } from "@/components/culture/GestureSvg";
import { useSettings } from "@/components/providers/SettingsProvider";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  ITALIAN_GESTURES,
  UNWRITTEN_RULES,
  type UnwrittenRuleCard,
} from "@/lib/curriculum/italian-culture";
import { saveReaderTokenToSrs } from "@/lib/study-db";
import { cn } from "@/lib/utils";

const CULTURE_READ_KEY = "parla_culture_read_v1";
const TOTAL_CARDS = ITALIAN_GESTURES.length + UNWRITTEN_RULES.length;

type CultureTab = "gestures" | "rules";
type RuleCategory = "all" | UnwrittenRuleCard["category"];

const RULE_CATEGORY_LABELS: Record<RuleCategory, string> = {
  all: "Sve (14)",
  hrana: "Hrana & kava",
  promet: "Promet",
  bonbon: "Bonton",
  svakodnevica: "Svakodnevica",
};

function readStoredReadMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CULTURE_READ_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function CultureClient({ embedded = false }: { embedded?: boolean }) {
  const { settings } = useSettings();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  const [tab, setTab] = React.useState<CultureTab>("gestures");
  const [ruleCategory, setRuleCategory] = React.useState<RuleCategory>("all");
  const [readMap, setReadMap] = React.useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = React.useState<string | null>(null);
  const [savedSrs, setSavedSrs] = React.useState<Record<string, boolean>>({});
  const [savingSrsKey, setSavingSrsKey] = React.useState<string | null>(null);
  const [srsError, setSrsError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setReadMap(readStoredReadMap());
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const toggleRead = React.useCallback((id: string) => {
    setReadMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      try {
        window.localStorage.setItem(CULTURE_READ_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleSpeak = React.useCallback(
    (key: string, text: string) => {
      if (noAudioMode || !text.trim()) return;
      setSpeakingKey(key);
      speakItalian(text, {
        rate: settings.defaultPlaybackSpeed ?? 0.9,
        onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
        onError: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
      });
    },
    [noAudioMode, settings.defaultPlaybackSpeed]
  );

  const handleSaveToSrs = React.useCallback(
    async (
      key: string,
      frontItalian: string,
      backCroatian: string,
      contextSentence: string,
      grammarNote: string
    ) => {
      if (savedSrs[key] || savingSrsKey === key) return;
      setSavingSrsKey(key);
      setSrsError(null);
      try {
        await saveReaderTokenToSrs({
          lemma: frontItalian.toLowerCase(),
          surface: frontItalian,
          contextualMeaning: backCroatian,
          contextSentence,
          grammarNote,
          exampleIt: contextSentence,
          sourceLabel: "Talijanska kultura",
        });
        setSavedSrs((prev) => ({ ...prev, [key]: true }));
      } catch (err) {
        setSrsError(
          err instanceof Error
            ? err.message
            : "Nije moguće spremiti riječ."
        );
      } finally {
        setSavingSrsKey(null);
      }
    },
    [savedSrs, savingSrsKey]
  );

  const readCount = React.useMemo(
    () => Object.values(readMap).filter(Boolean).length,
    [readMap]
  );
  const readPercent = Math.round((readCount / TOTAL_CARDS) * 100);

  const filteredRules = React.useMemo(() => {
    if (ruleCategory === "all") return UNWRITTEN_RULES;
    return UNWRITTEN_RULES.filter((r) => r.category === ruleCategory);
  }, [ruleCategory]);

  return (
    <div
      className={
        embedded
          ? "flex flex-col gap-5"
          : "mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8"
      }
    >
      {/* Top Bar (standalone mode only) */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/reader"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3.5 text-xs font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/75"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              <span>Čitač</span>
            </Link>
            <Link
              href="/passport"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
            >
              <Stamp aria-hidden="true" className="size-3.5" />
              <span>Putovnica</span>
            </Link>
          </div>

          <Button
            type="button"
            variant={noAudioMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setNoAudioMode(!noAudioMode)}
            className="min-h-9 rounded-full text-xs"
          >
            {noAudioMode ? (
              <VolumeX aria-hidden="true" className="size-3.5" />
            ) : (
              <Volume2 aria-hidden="true" className="size-3.5" />
            )}
            <span className="hidden sm:inline">
              {noAudioMode ? "Bez zvuka" : "Zvuk uključen"}
            </span>
          </Button>
        </div>
      )}

      {/* Header + Local Read Progress */}
      <header className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-amber-500/[0.06] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="accent" className="gap-1">
            <Sparkles aria-hidden="true" className="size-3" />
            <span>Come si fa in Italia</span>
          </Badge>
          <span className="font-mono text-xs font-semibold tabular-nums text-muted-foreground">
            {readCount} / {TOTAL_CARDS} kartica pročitano
          </span>
        </div>

        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Talijanske geste i nepisana pravila
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Govor tijela koji Talijani koriste svaki dan i praktični savjeti da
          naručiš kavu, kupiš kartu za vlak i ostaviš dobar dojam kao domaći.
        </p>

        <Progress
          value={readPercent}
          label={`Pročitano ${readCount} od ${TOTAL_CARDS} kartica`}
          className="mt-1 h-2"
        />
      </header>

      {srsError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive"
        >
          {srsError}
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Kulturne kategorije"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border/80 bg-secondary/45 p-1 sm:max-w-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "gestures"}
          onClick={() => setTab("gestures")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all sm:text-sm",
            tab === "gestures"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Hand aria-hidden="true" className="size-4 text-primary" />
          <span>Talijanske geste (12)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "rules"}
          onClick={() => setTab("rules")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all sm:text-sm",
            tab === "rules"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Compass aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-400" />
          <span>Nepisana pravila (14)</span>
        </button>
      </div>

      {/* Tab 1: Talijanske geste */}
      {tab === "gestures" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ITALIAN_GESTURES.map((g) => {
            const isRead = Boolean(readMap[g.id]);
            const isSaved = Boolean(savedSrs[g.id]);
            const isSaving = savingSrsKey === g.id;

            return (
              <Card
                key={g.id}
                className={cn(
                  "flex flex-col justify-between border-border/80 bg-card transition-colors",
                  isRead && "border-emerald-600/35 bg-emerald-500/[0.03]"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-secondary/45 p-1.5">
                      <GestureSvg svgKey={g.svgKey} className="size-16" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {g.italianName}
                      </span>
                      <CardTitle lang="it" className="font-serif text-lg leading-snug">
                        <InteractiveItalianText
                          text={g.italianPhrase}
                          sentenceHr={g.croatianMeaning}
                          sourceLabel={`Kultura · ${g.italianName}`}
                        />
                      </CardTitle>
                      <CardDescription className="text-xs font-medium text-foreground/85">
                        {g.croatianMeaning}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-3.5 pt-0">
                  <div className="space-y-2 text-xs leading-relaxed">
                    <p className="text-muted-foreground">
                      <strong className="text-foreground">Kako izvesti: </strong>
                      {g.howToDoItHr}
                    </p>
                    <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-amber-900 dark:text-amber-200">
                      <AlertTriangle
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                      />
                      <span>
                        <strong>Kada ne koristiti: </strong>
                        {g.whenNotToUseHr}
                      </span>
                    </p>
                  </div>

                  {/* Example sentence + TTS + +SRS */}
                  <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          lang="it"
                          className="font-serif text-sm font-semibold text-foreground"
                        >
                          <InteractiveItalianText
                            text={g.exampleIt}
                            sentenceHr={g.exampleHr}
                            sourceLabel={`Kultura · ${g.italianName}`}
                          />
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {g.exampleHr}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={noAudioMode}
                        onClick={() => handleSpeak(g.id, g.exampleIt)}
                        aria-label={`Poslušaj: ${g.exampleIt}`}
                        className={cn(
                          "size-9 shrink-0 rounded-full",
                          speakingKey === g.id && "border-primary text-primary"
                        )}
                      >
                        <Volume2 aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant={isSaved ? "secondary" : "outline"}
                      size="sm"
                      disabled={isSaved || isSaving}
                      onClick={() =>
                        void handleSaveToSrs(
                          g.id,
                          g.italianPhrase,
                          g.croatianMeaning,
                          g.exampleIt,
                          "Gesta / fraza"
                        )
                      }
                      className="min-h-9 gap-1.5 text-xs"
                    >
                      {isSaving ? (
                        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                      ) : isSaved ? (
                        <BookmarkCheck aria-hidden="true" className="size-3.5 text-primary" />
                      ) : (
                        <BookmarkPlus aria-hidden="true" className="size-3.5" />
                      )}
                      <span>{isSaved ? "Spremljeno ✓" : "Spremi riječ"}</span>
                    </Button>

                    <Button
                      type="button"
                      variant={isRead ? "default" : "ghost"}
                      size="sm"
                      onClick={() => toggleRead(g.id)}
                      className="min-h-9 gap-1.5 text-xs"
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      <span>{isRead ? "Pročitano ✓" : "Označi pročitano"}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 2: Nepisana pravila */}
      {tab === "rules" && (
        <div className="flex flex-col gap-4">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(RULE_CATEGORY_LABELS) as RuleCategory[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRuleCategory(cat)}
                  className={cn(
                    "min-h-9 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    ruleCategory === cat
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {RULE_CATEGORY_LABELS[cat]}
                </button>
              )
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredRules.map((rule) => {
              const isRead = Boolean(readMap[rule.id]);

              return (
                <Card
                  key={rule.id}
                  className={cn(
                    "flex flex-col justify-between border-border/80 bg-card transition-colors",
                    isRead && "border-emerald-600/35 bg-emerald-500/[0.03]"
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="text-[11px]">
                        {RULE_CATEGORY_LABELS[rule.category]}
                      </Badge>
                      <span
                        lang="it"
                        className="font-mono text-[11px] font-medium text-primary"
                      >
                        {rule.italianTag}
                      </span>
                    </div>
                    <CardTitle className="pt-1 font-serif text-lg leading-snug">
                      {rule.titleHr}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col justify-between gap-3.5 pt-0">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {rule.takeawayHr}
                    </p>

                    <div className="flex flex-col gap-2">
                      {rule.survivalSentences.map((s, idx) => {
                        const sKey = `${rule.id}-s-${idx}`;
                        const isSaved = Boolean(savedSrs[sKey]);
                        const isSaving = savingSrsKey === sKey;

                        return (
                          <div
                            key={sKey}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 px-3 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                lang="it"
                                className="font-serif text-sm font-semibold text-foreground"
                              >
                                <InteractiveItalianText
                                  text={s.italian}
                                  sentenceHr={s.croatian}
                                  sourceLabel={`Kultura · ${rule.titleHr}`}
                                />
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {s.croatian}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                disabled={noAudioMode}
                                onClick={() => handleSpeak(sKey, s.italian)}
                                aria-label={`Poslušaj: ${s.italian}`}
                                className={cn(
                                  "size-8 rounded-full",
                                  speakingKey === sKey &&
                                    "border-primary text-primary"
                                )}
                              >
                                <Volume2 aria-hidden="true" className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant={isSaved ? "secondary" : "outline"}
                                size="sm"
                                disabled={isSaved || isSaving}
                                onClick={() =>
                                  void handleSaveToSrs(
                                    sKey,
                                    s.italian,
                                    s.croatian,
                                    s.italian,
                                    rule.titleHr
                                  )
                                }
                                className="h-8 px-2.5 text-[11px]"
                              >
                                {isSaving ? (
                                  <Loader2
                                    aria-hidden="true"
                                    className="size-3 animate-spin"
                                  />
                                ) : isSaved ? (
                                  <BookmarkCheck
                                    aria-hidden="true"
                                    className="size-3 text-primary"
                                  />
                                ) : (
                                  "Spremi riječ"
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        variant={isRead ? "default" : "ghost"}
                        size="sm"
                        onClick={() => toggleRead(rule.id)}
                        className="min-h-9 gap-1.5 text-xs"
                      >
                        <Check aria-hidden="true" className="size-3.5" />
                        <span>{isRead ? "Pročitano ✓" : "Označi pročitano"}</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
