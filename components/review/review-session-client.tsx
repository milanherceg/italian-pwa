"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Mic,
  RotateCcw,
  Volume2,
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
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { Progress } from "@/components/ui/progress";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  getPreviewIntervals,
  gradeSrsCard,
  Rating,
  type Grade,
  type SessionSrsCard,
} from "@/lib/fsrs";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { getSrsCardContextMeta } from "@/lib/srs-context-cache";
import { recordReviewActivity } from "@/lib/study-db";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import {
  getSrsDeckSnapshot,
  saveSrsDeckSnapshot,
  updateSrsCardInSnapshot,
} from "@/lib/offline/offline-db";
import {
  enqueueOfflineMutation,
  isOfflineOrNetworkError,
} from "@/lib/offline/sync-queue";
import { createClient } from "@/lib/supabase/client";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

export interface ReviewSessionFilter {
  cardType: SessionSrsCard["card_type"] | null;
  /** When set, loads ALL matching cards (due or not) for a targeted refresh. */
  grammarTags: string[];
}

const NO_FILTER: ReviewSessionFilter = { cardType: null, grammarTags: [] };

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function renderHighlightedSentence(sentence: string, target: string): React.ReactNode {
  const cleanTarget = target.replace(/___/g, "").trim();
  if (!cleanTarget || cleanTarget.length < 2) return sentence;
  const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "i");
  const parts = sentence.split(regex);
  if (parts.length === 1) return sentence;
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark
        key={i}
        className="rounded bg-primary/15 px-1 font-semibold text-primary"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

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

  // Audio/Mic state for context-rich cards
  const [noAudioMode] = useSessionNoAudioMode();
  const [noMicMode, setNoMicMode] = React.useState(false);
  const [micSupported, setMicSupported] = React.useState(false);
  const [isListeningMic, setIsListeningMic] = React.useState(false);
  const [micFeedback, setMicFeedback] = React.useState<{
    isCorrect: boolean;
    transcript: string;
  } | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(null);

  React.useEffect(() => {
    setMicSupported(Boolean(getSpeechRecognitionCtor()));
    try {
      setNoMicMode(
        window.sessionStorage.getItem("italian_session_no_mic") === "true"
      );
    } catch {
      // Ignore storage errors
    }
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const sessionStartRef = React.useRef<number>(0);
  const minutesCreditedRef = React.useRef<number>(0);

  React.useEffect(() => {
    let active = true;

    async function fetchInitialQueue() {
      await Promise.resolve();

      const applyCardsToState = (rawCards: SessionSrsCard[]) => {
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
      };

      const loadFromOfflineSnapshot = async (): Promise<boolean> => {
        const snapshot = await getSrsDeckSnapshot();
        if (!snapshot) return false;
        const nowIso = new Date().toISOString();
        const tagSet = filterTagsKey
          ? new Set(filterTagsKey.split(","))
          : null;
        const filtered = snapshot
          .filter((card) => {
            if (filterCardType && card.card_type !== filterCardType) {
              return false;
            }
            if (tagSet) {
              return Boolean(card.grammar_tag && tagSet.has(card.grammar_tag));
            }
            return card.due <= nowIso;
          })
          .sort((a, b) => a.due.localeCompare(b.due));
        applyCardsToState(filtered);
        return true;
      };

      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const loaded = await loadFromOfflineSnapshot();
          if (!active) return;
          if (!loaded) {
            setSyncError("Offline način: nema spremljenih kartica za ponavljanje.");
            setQueue([]);
            setInitialDueCount(0);
          }
          return;
        }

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
          const loaded = await loadFromOfflineSnapshot();
          if (loaded) return;
          console.error("[review/session] Failed to load due srs_cards:", error);
          setSyncError(`Nije moguće učitati kartice: ${error.message}`);
          setQueue([]);
          setInitialDueCount(0);
          return;
        }

        const rawCards: SessionSrsCard[] = (data ?? []).map((row) => ({ ...row }));
        if (!filterCardType && !filterTagsKey) {
          void saveSrsDeckSnapshot(rawCards);
        }
        applyCardsToState(rawCards);
      } catch (err) {
        if (!active) return;
        const loaded = await loadFromOfflineSnapshot();
        if (loaded) return;
        console.error("[review/session] Unexpected error loading cards:", err);
        setSyncError(
          err instanceof Error ? err.message : "Nije moguće učitati kartice."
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

  const currentContextMeta = React.useMemo(() => {
    if (!currentCard) return null;
    return getSrsCardContextMeta({
      cardId: currentCard.id,
      frontItalian: currentCard.front_italian,
      lemma: currentCard.lemma,
    });
  }, [currentCard]);

  const sourceSentenceIt =
    currentCard?.context_sentence?.trim() ||
    currentContextMeta?.exampleIt ||
    "";
  const sourceSentenceHr = currentContextMeta?.exampleHr;
  const sourceLabel = currentContextMeta?.sourceLabel;

  React.useEffect(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListeningMic(false);
    setMicFeedback(null);
  }, [currentCard?.id, turnKey]);

  const startMicCheck = React.useCallback(() => {
    if (!currentCard || isListeningMic || noMicMode) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    stopItalianSpeech();
    triggerHaptic("tap");
    setMicFeedback(null);

    const expectedTarget = currentCard.front_italian.includes("___")
      ? sourceSentenceIt || currentCard.front_italian
      : currentCard.front_italian;

    const recognition = new Ctor();
    recognition.lang = "it-IT";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;
    setIsListeningMic(true);

    recognition.onresult = (event) => {
      const results = Array.from(event.results ?? []);
      const candidates: string[] = [];
      for (const r of results) {
        for (let i = 0; i < r.length; i += 1) {
          const t = r[i]?.transcript?.trim();
          if (t) candidates.push(t);
        }
      }
      const primary = candidates[0] ?? "";
      let best = gradeItalianAnswer(primary, expectedTarget, {
        mode: "speech",
      });
      for (const cand of candidates) {
        const res = gradeItalianAnswer(cand, expectedTarget, {
          mode: "speech",
        });
        if (res.isCorrect && (!best.isCorrect || res.score > best.score)) {
          best = res;
        }
      }
      setMicFeedback({
        isCorrect: best.isCorrect,
        transcript: primary || "—",
      });
      triggerHaptic(best.isCorrect ? "correct" : "error");
      setIsListeningMic(false);
    };

    recognition.onerror = () => {
      setIsListeningMic(false);
    };

    recognition.onend = () => {
      setIsListeningMic(false);
    };

    try {
      recognition.start();
    } catch {
      setIsListeningMic(false);
    }
  }, [currentCard, isListeningMic, noMicMode, sourceSentenceIt]);

  const handleReveal = React.useCallback(() => {
    if (!currentCard || isRevealed) return;
    triggerHaptic("tap");
    setRevealTime(new Date());
    setIsRevealed(true);

    // Play spoken Italian on reveal (if autoPlayReviewAudio is enabled and not in noAudioMode)
    if (settings.autoPlayReviewAudio && !noAudioMode) {
      const audioText = currentCard.front_italian.includes("___")
        ? sourceSentenceIt
        : currentCard.front_italian;
      if (audioText.trim()) {
        speakItalian(audioText, { rate: 1.0 });
      }
    }
  }, [
    currentCard,
    isRevealed,
    noAudioMode,
    settings.autoPlayReviewAudio,
    sourceSentenceIt,
  ]);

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
      const isOffline =
        typeof navigator !== "undefined" && !navigator.onLine;

      if (isOffline) {
        await updateSrsCardInSnapshot(updatedSessionRow);
        await enqueueOfflineMutation(
          "srs_card_reviewed",
          `srs_card_reviewed:${currentCard.id}:${rowUpdate.last_review ?? now.toISOString()}`,
          {
            cardId: currentCard.id,
            rowUpdate: rowUpdate as unknown as Record<string, unknown>,
          }
        );
      } else {
        const supabase = createClient();

        // 1. Update public.srs_cards and explicitly verify the row was updated
        const { data: updatedRows, error: updateError } = await supabase
          .from("srs_cards")
          .update(rowUpdate)
          .eq("id", currentCard.id)
          .select("id");

        if (updateError) {
          if (isOfflineOrNetworkError(new Error(updateError.message))) {
            await updateSrsCardInSnapshot(updatedSessionRow);
            await enqueueOfflineMutation(
              "srs_card_reviewed",
              `srs_card_reviewed:${currentCard.id}:${rowUpdate.last_review ?? now.toISOString()}`,
              {
                cardId: currentCard.id,
                rowUpdate: rowUpdate as unknown as Record<string, unknown>,
              }
            );
          } else {
            console.error(
              "[review/session] Supabase srs_cards update error:",
              updateError
            );
            throw new Error(`Nije moguće spremiti raspored kartice: ${updateError.message}`);
          }
        } else if (!updatedRows || updatedRows.length === 0) {
          console.error(
            "[review/session] Supabase srs_cards update affected 0 rows for id:",
            currentCard.id
          );
          throw new Error(
            "Ažuriranje kartice nije promijenilo nijedan redak."
          );
        } else {
          void updateSrsCardInSnapshot(updatedSessionRow);
        }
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
      if (newlyElapsedMinutes > 0 || totalReviewsSubmitted === 0) {
        recordSkillActivity(
          "srs",
          Math.max(1, newlyElapsedMinutes),
          totalReviewsSubmitted === 0 ? 1 : 0
        );
      }

      // 3. Advance queue: if rated Again, append updated card to end of active queue
      //    so it is ALWAYS shown again before completion—even if it was the last card.
      setTotalReviewsSubmitted((prev) => prev + 1);
      setIsRevealed(false);
      setTurnKey((prev) => prev + 1);

      if (grade === Rating.Again) {
        triggerHaptic("error");
        recordWeakSpot({
          category:
            currentCard.card_type === "mistake_repair" ? "gramatika" : "rijec",
          italianTarget: currentCard.front_italian,
          croatianCue: currentCard.back_english,
          whyExplanation: sourceSentenceIt
            ? `Primjer: ${sourceSentenceIt}`
            : undefined,
          sourceLabel: sourceLabel || "SRS ponavljanje",
        });
        setAgainCount((prev) => prev + 1);
        setQueue((prev) => {
          if (prev.length === 0) return prev;
          return [...prev.slice(1), updatedSessionRow];
        });
      } else {
        const willFinish = queue.length <= 1;
        triggerHaptic(willFinish ? "complete" : "correct");
        setGraduatedCount((prev) => prev + 1);
        setQueue((prev) => prev.slice(1));
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti napredak ponavljanja.";
      setSyncError(message);
    } finally {
      setSubmittingGrade(null);
    }
  };

  const replayCurrentAudio = React.useCallback(() => {
    if (!currentCard || noAudioMode) return;
    const audioText = currentCard.front_italian.includes("___")
      ? sourceSentenceIt
      : currentCard.front_italian;
    if (audioText.trim()) {
      speakItalian(audioText, { rate: 1.0 });
    }
  }, [currentCard, noAudioMode, sourceSentenceIt]);

  // Desktop keyboard support: Enter reveals, 1/2/3/4 grades once revealed, Space replays audio
  useDrillShortcuts({
    enabled: !loading && Boolean(currentCard) && submittingGrade === null,
    onSelectOption: (idx) => {
      if (!isRevealed) return;
      const grades: Grade[] = [
        Rating.Again,
        Rating.Hard,
        Rating.Good,
        Rating.Easy,
      ];
      const grade = grades[idx];
      if (grade !== undefined) {
        void handleGrade(grade);
      }
    },
    onPrimaryAction: () => {
      if (!isRevealed) {
        handleReveal();
      }
    },
    onPlayAudio: () => {
      replayCurrentAudio();
    },
    onEscape: () => {
      stopItalianSpeech();
      if (isListeningMic) {
        recognitionRef.current?.abort();
        setIsListeningMic(false);
      }
    },
  });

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
              aria-label={t.reviewSession.exitAria}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-xs font-semibold text-foreground">
                {isTargeted
                  ? t.reviewSession.targetedRefresh
                  : filterCardType
                    ? `Ponavljanje: ${cardTypeLabels[filterCardType]}`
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
                    {sourceLabel && (
                      <Badge variant="outline" className="text-[11px]">
                        {sourceLabel}
                      </Badge>
                    )}
                  </div>

                  {!currentCard.front_italian.includes("___") && !noAudioMode && (
                    <div className="flex items-center gap-1.5">
                      <AudioButton
                        text={currentCard.front_italian}
                        showSlowButton={false}
                      />
                      <KeycapBadge>Space</KeycapBadge>
                    </div>
                  )}
                </div>

                <CardTitle
                  lang="it"
                  className="pt-3 text-xl font-semibold leading-snug text-foreground"
                >
                  {currentCard.front_italian}
                </CardTitle>

                {!noMicMode && micSupported && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={startMicCheck}
                      disabled={isListeningMic}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                        isListeningMic
                          ? "border-primary bg-primary text-primary-foreground animate-pulse"
                          : "border-border bg-secondary/70 text-foreground hover:border-primary/40 hover:bg-accent"
                      )}
                    >
                      <Mic aria-hidden="true" className="size-3.5" />
                      <span>
                        {isListeningMic ? "Slušam..." : "Provjeri izgovor"}
                      </span>
                    </button>
                    {micFeedback && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold",
                          micFeedback.isCorrect
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        )}
                      >
                        {micFeedback.isCorrect
                          ? `Točno: "${micFeedback.transcript}"`
                          : `Čuo sam: "${micFeedback.transcript}"`}
                      </span>
                    )}
                  </div>
                )}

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

                  {sourceSentenceIt && (
                    <div className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-background p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            Izvorna rečenica
                          </span>
                          <p
                            lang="it"
                            className="mt-1 text-sm italic leading-relaxed text-foreground"
                          >
                            “
                            {renderHighlightedSentence(
                              sourceSentenceIt,
                              currentCard.front_italian
                            )}
                            ”
                          </p>
                          {sourceSentenceHr && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {sourceSentenceHr}
                            </p>
                          )}
                        </div>
                        {!noAudioMode && (
                          <button
                            type="button"
                            onClick={() =>
                              speakItalian(sourceSentenceIt, { rate: 0.95 })
                            }
                            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary/70 px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                          >
                            <Volume2
                              aria-hidden="true"
                              className="size-3.5 text-primary"
                            />
                            <span>Slušaj rečenicu</span>
                          </button>
                        )}
                      </div>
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
              <Button size="lg" onClick={handleReveal} className="w-full gap-2">
                <Eye aria-hidden="true" />
                <span>{t.reviewSession.showAnswer}</span>
                <KeycapBadge className="ml-1">Enter</KeycapBadge>
              </Button>
            ) : (
              previewIntervals && (
                <>
                  <div className="grid w-full grid-cols-4 gap-2">
                    {(
                      [
                        {
                          grade: Rating.Again,
                          label: t.reviewSession.again,
                          interval: previewIntervals.again,
                          highlight: false,
                        },
                        {
                          grade: Rating.Hard,
                          label: t.reviewSession.hard,
                          interval: previewIntervals.hard,
                          highlight: false,
                        },
                        {
                          grade: Rating.Good,
                          label: t.reviewSession.good,
                          interval: previewIntervals.good,
                          highlight: true,
                        },
                        {
                          grade: Rating.Easy,
                          label: t.reviewSession.easy,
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
                                <KeycapBadge
                                  className={cn(
                                    highlight
                                      ? "border-primary-foreground/35 bg-primary-foreground/15 text-primary-foreground"
                                      : ""
                                  )}
                                >
                                  {grade}
                                </KeycapBadge>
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
                    Odabir <strong>{t.reviewSession.again}</strong> vraća karticu u trenutnu sesiju dok je ne zapamtiš.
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
