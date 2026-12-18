"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getPreviewIntervals,
  gradeSrsCard,
  Rating,
  type Grade,
  type SessionSrsCard,
} from "@/lib/fsrs";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { recordReviewActivity } from "@/lib/study-db";
import { createClient } from "@/lib/supabase/client";
import { speakItalian, stopItalianSpeech } from "@/lib/tts";
import { cn } from "@/lib/utils";

const CARD_TYPE_LABELS: Record<SessionSrsCard["card_type"], string> = {
  vocabulary: "Vocabulary",
  cloze: "Cloze",
  mistake_repair: "Mistake Repair",
};

export interface ReviewSessionFilter {
  cardType: SessionSrsCard["card_type"] | null;
  /** When set, loads ALL matching cards (due or not) for a targeted refresh. */
  grammarTags: string[];
}

const NO_FILTER: ReviewSessionFilter = { cardType: null, grammarTags: [] };

export function ReviewSessionClient({
  filter = NO_FILTER,
}: {
  filter?: ReviewSessionFilter;
}) {
  const router = useRouter();
  const { settings } = useSettings();
  const { t } = useTranslation();

  const cardTypeLabels: Record<SessionSrsCard["card_type"], string> = {
    vocabulary: t.reviewSession.typeVocabulary,
    cloze: t.reviewSession.typeCloze,
    mistake_repair: t.reviewSession.typeRepair,
  };
  const filterCardType = filter.cardType;
  const filterTagsKey = filter.grammarTags.join(",");
  const isTargeted = filterTagsKey.length > 0;

  const [loading, setLoading] = React.useState(true);
  const [queue, setQueue] = React.useState<SessionSrsCard[]>([]);
  const [initialDueCount, setInitialDueCount] = React.useState(0);
  const [graduatedCount, setGraduatedCount] = React.useState(0);
  const [totalReviewsSubmitted, setTotalReviewsSubmitted] = React.useState(0);
  const [againCount, setAgainCount] = React.useState(0);

  const [isRevealed, setIsRevealed] = React.useState(false);
  const [revealTime, setRevealTime] = React.useState<Date | null>(null);
  const [turnKey, setTurnKey] = React.useState(0);
  const [submittingGrade, setSubmittingGrade] = React.useState<Grade | null>(
    null
  );
  const [syncError, setSyncError] = React.useState<string | null>(null);

  const sessionStartRef = React.useRef<number>(0);
  const minutesCreditedRef = React.useRef<number>(0);

  React.useEffect(() => {
    let active = true;

    async function fetchInitialQueue() {
      await Promise.resolve();
      try {
        const supabase = createClient();
        const nowIso = new Date().toISOString();

        let query = supabase.from("srs_cards").select("*");
        if (filterCardType) {
          query = query.eq("card_type", filterCardType);
        }
        if (filterTagsKey) {
          // Targeted refresh: practice every card for these structures.
          query = query.in("grammar_tag", filterTagsKey.split(","));
        } else {
          query = query.lte("due", nowIso);
        }

        const { data, error } = await query.order("due", { ascending: true });

        if (!active) return;

        if (error) {
          console.error("[review/session] Failed to load due srs_cards:", error);
          setSyncError(`Failed to load due cards: ${error.message}`);
          setQueue([]);
          setInitialDueCount(0);
          return;
        }

        const rawCards: SessionSrsCard[] = (data ?? []).map((row) => ({ ...row }));
        let newUsed = 0;
        const cards = isTargeted
          ? rawCards
          : rawCards
              .filter((card) => {
                if (card.state === 0) {
                  if (newUsed >= settings.dailyNewCardLimit) return false;
                  newUsed += 1;
                }
                return true;
              })
              .slice(0, settings.dailyReviewLimit);
        setSyncError(null);
        setQueue(cards);
        setInitialDueCount(cards.length);
        setGraduatedCount(0);
        setTotalReviewsSubmitted(0);
        setAgainCount(0);
        setIsRevealed(false);
        setTurnKey(0);
        sessionStartRef.current = Date.now();
        minutesCreditedRef.current = 0;
      } catch (err) {
        if (!active) return;
        console.error("[review/session] Unexpected error loading cards:", err);
        setSyncError(
          err instanceof Error ? err.message : "Failed to load due cards."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchInitialQueue();
    return () => {
      active = false;
      stopItalianSpeech();
    };
  }, [filterCardType, filterTagsKey]);

  const currentCard = queue[0] ?? null;

  const handleReveal = React.useCallback(() => {
    if (!currentCard || isRevealed) return;
    setRevealTime(new Date());
    setIsRevealed(true);

    // Play spoken Italian on reveal (if autoPlayReviewAudio is enabled)
    if (settings.autoPlayReviewAudio) {
      const audioText = currentCard.front_italian.includes("___")
        ? currentCard.context_sentence ?? ""
        : currentCard.front_italian;
      if (audioText.trim()) {
        speakItalian(audioText, { rate: 1.0 });
      }
    }
  }, [currentCard, isRevealed, settings.autoPlayReviewAudio]);

  const handleGrade = async (grade: Grade) => {
    if (!currentCard || submittingGrade !== null) return;

    stopItalianSpeech();
    setSubmittingGrade(grade);
    setSyncError(null);

    const now = new Date();
    const { rowUpdate, updatedSessionRow } = gradeSrsCard(
      currentCard,
      grade,
      now,
      settings.fsrsRetention
    );

    try {
      const supabase = createClient();

      // 1. Update public.srs_cards and explicitly verify the row was updated
      const { data: updatedRows, error: updateError } = await supabase
        .from("srs_cards")
        .update(rowUpdate)
        .eq("id", currentCard.id)
        .select("id");

      if (updateError) {
        console.error(
          "[review/session] Supabase srs_cards update error:",
          updateError
        );
        throw new Error(`Could not save card schedule: ${updateError.message}`);
      }

      if (!updatedRows || updatedRows.length === 0) {
        console.error(
          "[review/session] Supabase srs_cards update affected 0 rows for id:",
          currentCard.id
        );
        throw new Error(
          "Card update returned 0 updated rows (check Supabase RLS UPDATE policy on srs_cards)."
        );
      }

      // 2. Track daily_activity using local YYYY-MM-DD date string
      const elapsedMinutesTotal = Math.floor(
        (Date.now() - sessionStartRef.current) / 60_000
      );
      const newlyElapsedMinutes = Math.max(
        0,
        elapsedMinutesTotal - minutesCreditedRef.current
      );
      if (newlyElapsedMinutes > 0) {
        minutesCreditedRef.current += newlyElapsedMinutes;
      }

      await recordReviewActivity({
        deltaReviews: 1,
        addedMinutes: newlyElapsedMinutes,
        now,
      });

      // 3. Advance queue: if rated Again, append updated card to end of active queue
      //    so it is ALWAYS shown again before completion—even if it was the last card.
      setTotalReviewsSubmitted((prev) => prev + 1);
      setIsRevealed(false);
      setTurnKey((prev) => prev + 1);

      if (grade === Rating.Again) {
        setAgainCount((prev) => prev + 1);
        setQueue((prev) => {
          if (prev.length === 0) return prev;
          return [...prev.slice(1), updatedSessionRow];
        });
      } else {
        setGraduatedCount((prev) => prev + 1);
        setQueue((prev) => prev.slice(1));
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to save review progress to Supabase.";
      setSyncError(message);
    } finally {
      setSubmittingGrade(null);
    }
  };

  const replayCurrentAudio = React.useCallback(() => {
    if (!currentCard) return;
    const audioText = currentCard.front_italian.includes("___")
      ? currentCard.context_sentence ?? ""
      : currentCard.front_italian;
    if (audioText.trim()) {
      speakItalian(audioText, { rate: 1.0 });
    }
  }, [currentCard]);

  // Keyboard support: Space/Enter reveals, 1/2/3/4 grades once revealed, R/A replays audio
  useKeyboardShortcuts(
    (event) => {
      if (loading || !currentCard || submittingGrade !== null) return;

      const lower = event.key.toLowerCase();
      if (lower === "r" || lower === "a") {
        event.preventDefault();
        replayCurrentAudio();
        return;
      }

      if (!isRevealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        handleReveal();
        return;
      }

      if (isRevealed) {
        if (event.key === "1") void handleGrade(Rating.Again);
        else if (event.key === "2") void handleGrade(Rating.Hard);
        else if (event.key === "3") void handleGrade(Rating.Good);
        else if (event.key === "4") void handleGrade(Rating.Easy);
      }
    },
    { enabled: !loading && Boolean(currentCard) }
  );

  const navigateOut = (destination: "/today" | "/review" | "/progress") => {
    stopItalianSpeech();
    router.push(destination);
    router.refresh();
  };

  const progressPercent =
    initialDueCount > 0
      ? Math.min(100, Math.round((graduatedCount / initialDueCount) * 100))
      : 100;

  const previewIntervals = React.useMemo(() => {
    if (!currentCard || !revealTime) return null;
    return getPreviewIntervals(currentCard, revealTime, settings.fsrsRetention);
  }, [currentCard, revealTime, settings.fsrsRetention]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Session Header */}
      <header
        className="shrink-0 border-b border-black/5 bg-[#F8F7F4]/80 px-4 pb-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/80"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigateOut(isTargeted ? "/progress" : "/review")}
              aria-label="Exit review session"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-xs font-semibold text-foreground">
                {isTargeted
                  ? "Quick Refresh"
                  : filterCardType
                    ? `Ponavljanje: ${CARD_TYPE_LABELS[filterCardType]}`
                    : "FSRS ponavljanje"}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {loading
                  ? "Učitavanje kartica..."
                  : `${queue.length} preostalo · ${graduatedCount} riješeno`}
              </div>
            </div>

            <span className="size-11 shrink-0" aria-hidden="true" />
          </div>

          <Progress
            value={loading ? 0 : progressPercent}
            label="Napredak sesije ponavljanja"
          />
        </div>
      </header>

      {/* Main Session Body (Centered within dvh) */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 lg:py-8">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-4">
          {syncError && (
            <Card
              role="alert"
              className="border-destructive/50 bg-destructive/5 p-4"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-destructive">
                    Greška pri sinkronizaciji
                  </p>
                  <p className="mt-1 leading-relaxed text-foreground/90">
                    {syncError}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {loading ? (
            <Card className="h-64 animate-pulse bg-card/80" aria-busy="true" />
          ) : currentCard ? (
            <Card key={`${currentCard.id}-${turnKey}`} className="gap-5">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="accent">
                      {cardTypeLabels[currentCard.card_type]}
                    </Badge>
                    {currentCard.grammar_tag && (
                      <Badge variant="secondary">
                        {currentCard.grammar_tag}
                      </Badge>
                    )}
                  </div>

                  {!currentCard.front_italian.includes("___") && (
                    <div className="flex items-center gap-1.5">
                      <AudioButton
                        text={currentCard.front_italian}
                        showSlowButton={false}
                      />
                      <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                        R
                      </kbd>
                    </div>
                  )}
                </div>

                <CardTitle
                  lang="it"
                  className="pt-3 text-xl font-semibold leading-snug text-foreground"
                >
                  {currentCard.front_italian}
                </CardTitle>

                {!isRevealed && (
                  <CardDescription className="text-xs">
                    {currentCard.front_italian.includes("___")
                      ? "Prisjeti se talijanskog oblika koji nedostaje prije otkrivanja."
                      : "Prisjeti se hrvatskog značenja i upotrebe prije otkrivanja."}
                  </CardDescription>
                )}
              </CardHeader>

              {isRevealed && (
                <CardContent className="flex flex-col gap-3.5 border-t border-border/80 pt-4">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Odgovor
                    </span>
                    <p className="mt-1 text-base font-semibold leading-snug text-foreground">
                      {currentCard.back_english}
                    </p>
                  </div>

                  {currentCard.lemma && (
                    <div className="rounded-lg bg-secondary/65 px-3 py-2 text-xs text-muted-foreground">
                      Osnovni oblik:{" "}
                      <strong lang="it" className="text-foreground">
                        {currentCard.lemma}
                      </strong>
                    </div>
                  )}

                  {currentCard.context_sentence && (
                    <div className="flex items-start justify-between gap-3 rounded-xl border border-border/80 bg-background p-3.5">
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          Primjer u rečenici
                        </span>
                        <p
                          lang="it"
                          className="mt-1 text-sm italic leading-relaxed text-foreground"
                        >
                          “{currentCard.context_sentence}”
                        </p>
                      </div>
                      <AudioButton text={currentCard.context_sentence} />
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          ) : (
            /* Session Completion / Empty Due Queue Screen */
            <Card className="items-center text-center py-8">
              <div className="flex size-12 items-center justify-center rounded-full bg-accent text-primary">
                <CheckCircle2 aria-hidden="true" className="size-6" />
              </div>

              <CardHeader className="items-center">
                <CardTitle className="text-lg">
                  {totalReviewsSubmitted > 0
                    ? "Sesija završena"
                    : "Sve je ponovljeno"}
                </CardTitle>
                <CardDescription className="max-w-xs text-xs">
                  {totalReviewsSubmitted > 0
                    ? `Obrađeno ${totalReviewsSubmitted} ponavljanja za ${graduatedCount} kartica${againCount > 0 ? ` (${againCount} ponovno utvrđeno)` : ""}.`
                    : isTargeted
                      ? "Još nema kartica za ispravak za ove gramatičke strukture."
                      : "Trenutno nema kartica za ponavljanje. Spremi riječi iz priča ili lekcija za proširenje špila."}
                </CardDescription>
              </CardHeader>

              <CardFooter className="flex w-full flex-col gap-2.5 pt-2">
                <Button
                  size="lg"
                  onClick={() => navigateOut("/today")}
                  className="w-full"
                >
                  Povratak na Danas
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigateOut(isTargeted ? "/progress" : "/review")}
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>{isTargeted ? "Natrag na statistiku" : "Natrag na pregled"}</span>
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>
      </div>

      {/* Bottom Action Dock: Reveal or 4-Column FSRS Rating Buttons */}
      {!loading && currentCard && (
        <footer
          className="shrink-0 border-t border-black/5 bg-[#F8F7F4]/85 px-4 pt-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/85"
          style={{
            paddingBottom:
              "max(0.875rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem))",
          }}
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
            {!isRevealed ? (
              <Button size="lg" onClick={handleReveal} className="w-full">
                <Eye aria-hidden="true" />
                <span>{t.reviewSession.showAnswer}</span>
                <kbd className="ml-1 hidden rounded border border-primary-foreground/30 bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-[10px] lg:inline-flex">
                  Space
                </kbd>
              </Button>
            ) : (
              previewIntervals && (
                <>
                  <div className="grid w-full grid-cols-4 gap-2">
                    {(
                      [
                        {
                          grade: Rating.Again,
                          label: "Again",
                          interval: previewIntervals.again,
                          highlight: false,
                        },
                        {
                          grade: Rating.Hard,
                          label: "Hard",
                          interval: previewIntervals.hard,
                          highlight: false,
                        },
                        {
                          grade: Rating.Good,
                          label: "Good",
                          interval: previewIntervals.good,
                          highlight: true,
                        },
                        {
                          grade: Rating.Easy,
                          label: "Easy",
                          interval: previewIntervals.easy,
                          highlight: false,
                        },
                      ] as const
                    ).map(({ grade, label, interval, highlight }) => {
                      const isThisLoading = submittingGrade === grade;
                      return (
                        <Button
                          key={label}
                          variant={highlight ? "default" : "outline"}
                          disabled={submittingGrade !== null}
                          onClick={() => void handleGrade(grade)}
                          className={cn(
                            "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1.5 py-2",
                            grade === Rating.Again &&
                              !highlight &&
                              "hover:border-destructive/50 hover:text-destructive"
                          )}
                        >
                          {isThisLoading ? (
                            <Loader2
                              aria-hidden="true"
                              className="size-4 animate-spin"
                            />
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                                <span>{label}</span>
                                <kbd
                                  className={cn(
                                    "hidden rounded border px-1 py-0 font-mono text-[9px] lg:inline-flex",
                                    highlight
                                      ? "border-primary-foreground/35 bg-primary-foreground/15 text-primary-foreground"
                                      : "border-border bg-secondary text-muted-foreground"
                                  )}
                                >
                                  {grade}
                                </kbd>
                              </span>
                              <span
                                className={cn(
                                  "font-mono text-[11px]",
                                  highlight
                                    ? "text-primary-foreground/85"
                                    : "text-muted-foreground"
                                )}
                              >
                                {interval}
                              </span>
                            </>
                          )}
                        </Button>
                      );
                    })}
                  </div>
                  <p className="text-center text-[11px] text-muted-foreground">
                    Selecting <strong>Again</strong> requeues this card in the
                    current session until recalled.
                  </p>
                </>
              )
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
