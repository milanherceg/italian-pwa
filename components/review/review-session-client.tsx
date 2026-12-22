"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { MemoryStrengthDots } from "@/components/review/memory-strength-dots";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { Progress } from "@/components/ui/progress";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import {
  speakItalian,
  stopItalianSpeech,
  type TtsPlaybackRate,
} from "@/lib/audio/italian-tts";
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
import {
  getSrsDeckSnapshot,
  saveSrsDeckSnapshot,
  updateSrsCardInSnapshot,
} from "@/lib/offline/offline-db";
import {
  enqueueOfflineMutation,
  isOfflineOrNetworkError,
} from "@/lib/offline/sync-queue";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { getSrsCardContextMeta } from "@/lib/srs-context-cache";
import { recordReviewActivity } from "@/lib/study-db";
import { createClient } from "@/lib/supabase/client";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

export interface ReviewSessionFilter {
  cardType: SessionSrsCard["card_type"] | null;
  /** When set, loads ALL matching cards (due or not) for a targeted refresh. */
  grammarTags: string[];
}

const NO_FILTER: ReviewSessionFilter = { cardType: null, grammarTags: [] };
const SWIPE_THRESHOLD_PX = 95;

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor():
  | (new () => SpeechRecognitionInstanceLike)
  | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function renderHighlightedSentence(
  sentence: string,
  target: string
): React.ReactNode {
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

/**
 * Compact, tactile Audio + Slow (0.7×) pill controls for the flashcard.
 * Stops click propagation so tapping audio never accidentally flips the card.
 */
function CardAudioPills({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const [activeRate, setActiveRate] = React.useState<TtsPlaybackRate | null>(
    null
  );

  React.useEffect(() => {
    setActiveRate(null);
  }, [text]);

  const handlePlay = (e: React.MouseEvent, rate: TtsPlaybackRate) => {
    e.stopPropagation();
    if (activeRate === rate) {
      stopItalianSpeech();
      setActiveRate(null);
      return;
    }
    triggerHaptic("tap");
    speakItalian(text, {
      rate,
      onStart: () => setActiveRate(rate),
      onEnd: () => setActiveRate(null),
      onError: () => setActiveRate(null),
    });
  };

  return (
    <div
      className="inline-flex items-center gap-2"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => handlePlay(e, 1.0)}
        aria-label={
          activeRate === 1.0
            ? "Zaustavi talijanski zvuk"
            : "Slušaj talijanski izgovor"
        }
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "min-h-9 px-3 text-xs" : "min-h-10 px-4 text-xs",
          activeRate === 1.0
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-black/[0.08] bg-black/[0.03] text-foreground hover:border-primary/40 hover:bg-primary/10 dark:border-white/[0.1] dark:bg-white/[0.05]"
        )}
      >
        {activeRate === 1.0 ? (
          <Square aria-hidden="true" className="size-3.5 fill-current" />
        ) : (
          <Volume2 aria-hidden="true" className="size-4 text-primary" />
        )}
        <span>Slušaj</span>
      </button>

      <button
        type="button"
        onClick={(e) => handlePlay(e, 0.75)}
        aria-label={
          activeRate === 0.75
            ? "Zaustavi usporeni zvuk"
            : "Slušaj usporeno (0.75×)"
        }
        className={cn(
          "inline-flex items-center justify-center rounded-full border font-semibold tabular-nums transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "min-h-9 px-2.5 text-xs" : "min-h-10 px-3 text-xs",
          activeRate === 0.75
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-black/[0.08] bg-black/[0.03] text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/[0.1] dark:bg-white/[0.05]"
        )}
      >
        0.7×
      </button>
    </div>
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
  const prefersReducedMotion = useReducedMotion();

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
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(
    null
  );

  // Swipe-to-rate motion values for flipped card
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-220, 0, 220], [-7, 0, 7]);
  const leftTintOpacity = useTransform(dragX, [-150, -30, 0], [1, 0.25, 0]);
  const rightTintOpacity = useTransform(dragX, [0, 30, 150], [0, 0.25, 1]);
  const crossedThresholdRef = React.useRef<"left" | "right" | null>(null);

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
        dragX.set(0);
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
            setSyncError(
              "Offline način: nema spremljenih kartica za ponavljanje."
            );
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
          query = query.in("grammar_tag", filterTagsKey.split(","));
        } else {
          query = query.lte("due", nowIso);
        }

        const { data, error } = await query.order("due", { ascending: true });

        if (!active) return;

        if (error) {
          const loaded = await loadFromOfflineSnapshot();
          if (loaded) return;
          console.error(
            "[review/session] Failed to load due srs_cards:",
            error
          );
          setSyncError(`Nije moguće učitati kartice: ${error.message}`);
          setQueue([]);
          setInitialDueCount(0);
          return;
        }

        const rawCards: SessionSrsCard[] = (data ?? []).map((row) => ({
          ...row,
        }));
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
  }, [
    dragX,
    filterCardType,
    filterTagsKey,
    isTargeted,
    settings.dailyNewCardLimit,
    settings.dailyReviewLimit,
  ]);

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
    dragX.set(0);
    crossedThresholdRef.current = null;
  }, [currentCard?.id, turnKey, dragX]);

  const startMicCheck = React.useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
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
            const transcript = r[i]?.transcript?.trim();
            if (transcript) candidates.push(transcript);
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
    },
    [currentCard, isListeningMic, noMicMode, sourceSentenceIt]
  );

  const handleReveal = React.useCallback(() => {
    if (!currentCard || isRevealed) return;
    triggerHaptic("tap");
    setRevealTime(new Date());
    setIsRevealed(true);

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

  const handleGrade = React.useCallback(
    async (grade: Grade) => {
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
              throw new Error(
                `Nije moguće spremiti raspored kartice: ${updateError.message}`
              );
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

        setTotalReviewsSubmitted((prev) => prev + 1);
        setIsRevealed(false);
        setTurnKey((prev) => prev + 1);
        dragX.set(0);

        if (grade === Rating.Again) {
          triggerHaptic("error");
          recordWeakSpot({
            category:
              currentCard.card_type === "mistake_repair"
                ? "gramatika"
                : "rijec",
            italianTarget: currentCard.front_italian,
            croatianCue: currentCard.back_english,
            whyExplanation: sourceSentenceIt
              ? `Primjer: ${sourceSentenceIt}`
              : undefined,
            sourceLabel: sourceLabel || "Ponavljanje riječi",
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
    },
    [
      currentCard,
      dragX,
      queue.length,
      settings.fsrsRetention,
      sourceLabel,
      sourceSentenceIt,
      submittingGrade,
      totalReviewsSubmitted,
    ]
  );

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

  const handleCardDrag = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!isRevealed || submittingGrade !== null) return;
    if (info.offset.x <= -SWIPE_THRESHOLD_PX) {
      if (crossedThresholdRef.current !== "left") {
        crossedThresholdRef.current = "left";
        triggerHaptic("tap");
      }
    } else if (info.offset.x >= SWIPE_THRESHOLD_PX) {
      if (crossedThresholdRef.current !== "right") {
        crossedThresholdRef.current = "right";
        triggerHaptic("tap");
      }
    } else {
      crossedThresholdRef.current = null;
    }
  };

  const handleCardDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    crossedThresholdRef.current = null;
    if (!isRevealed || submittingGrade !== null) return;
    if (info.offset.x <= -SWIPE_THRESHOLD_PX) {
      void handleGrade(Rating.Again);
    } else if (info.offset.x >= SWIPE_THRESHOLD_PX) {
      void handleGrade(Rating.Good);
    }
  };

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
    return getPreviewIntervals(
      currentCard,
      revealTime,
      settings.fsrsRetention
    );
  }, [currentCard, revealTime, settings.fsrsRetention]);

  const frontAudioText = currentCard
    ? currentCard.front_italian.includes("___")
      ? sourceSentenceIt
      : currentCard.front_italian
    : "";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAF9F6] text-foreground dark:bg-[#0D1512]">
      {/* Top Session Header */}
      <header
        className="shrink-0 border-b border-black/[0.06] bg-[#FAF9F6]/85 px-4 pb-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#0D1512]/85"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigateOut(isTargeted ? "/progress" : "/review")}
              aria-label={t.reviewSession.exitAria}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-xs font-semibold tracking-tight text-foreground">
                {isTargeted
                  ? t.reviewSession.targetedRefresh
                  : filterCardType
                    ? `Ponavljanje: ${cardTypeLabels[filterCardType]}`
                    : "Ponavljanje riječi"}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {loading
                  ? "Učitavanje kartica…"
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

      {/* Main Session Body (Centered Tactile Deck) */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 lg:py-8">
        <div className="mx-auto flex min-h-full w-full max-w-xl flex-col justify-center gap-4">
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
            <div
              className="h-[340px] w-full animate-pulse rounded-[28px] border border-black/[0.06] bg-white/80 dark:border-white/[0.08] dark:bg-[#13201B]/80"
              aria-busy="true"
            />
          ) : currentCard ? (
            <div className="relative pb-6">
              {/* Stacked Deck Edges (Thin as queue shrinks) */}
              {queue.length > 2 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 bottom-6 translate-y-5 scale-[0.92] rounded-[28px] border border-black/[0.06] bg-white/70 opacity-30 shadow-xs dark:border-white/[0.08] dark:bg-[#13201B]/70"
                />
              )}
              {queue.length > 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 bottom-6 translate-y-2.5 scale-[0.96] rounded-[28px] border border-black/[0.07] bg-white/85 opacity-60 shadow-sm dark:border-white/[0.09] dark:bg-[#13201B]/85"
                />
              )}

              {/* Active Card with 3D Flip + Swipe-to-Rate when revealed */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${currentCard.id}-${turnKey}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: 12, scale: 0.98 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -8, scale: 0.98 }
                  }
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  style={{
                    x: isRevealed ? dragX : 0,
                    rotate: isRevealed && !prefersReducedMotion ? dragRotate : 0,
                    perspective: 1200,
                  }}
                  drag={isRevealed && submittingGrade === null ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.45}
                  dragSnapToOrigin
                  onDrag={handleCardDrag}
                  onDragEnd={handleCardDragEnd}
                  className={cn(
                    "relative select-none",
                    isRevealed && "cursor-grab active:cursor-grabbing"
                  )}
                >
                  {/* Swipe Feedback Overlays (visible only while dragging revealed card) */}
                  {isRevealed && (
                    <>
                      <motion.div
                        aria-hidden="true"
                        style={{ opacity: leftTintOpacity }}
                        className="pointer-events-none absolute inset-0 z-20 flex items-start justify-end rounded-[28px] border-2 border-rose-500/60 bg-rose-500/[0.08] p-5"
                      >
                        <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                          Ne znam
                        </span>
                      </motion.div>
                      <motion.div
                        aria-hidden="true"
                        style={{ opacity: rightTintOpacity }}
                        className="pointer-events-none absolute inset-0 z-20 flex items-start justify-start rounded-[28px] border-2 border-emerald-500/60 bg-emerald-500/[0.08] p-5"
                      >
                        <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                          Znam
                        </span>
                      </motion.div>
                    </>
                  )}

                  {prefersReducedMotion ? (
                    /* Reduced Motion Fallback: Crisp Crossfade */
                    <div
                      onClick={() => {
                        if (!isRevealed) handleReveal();
                      }}
                      className={cn(
                        "rounded-[28px] border border-black/[0.08] bg-white p-6 shadow-[0_12px_36px_-12px_rgba(27,67,50,0.12)] dark:border-white/[0.1] dark:bg-[#13201B]",
                        !isRevealed && "cursor-pointer"
                      )}
                    >
                      {!isRevealed ? (
                        <FrontCardFace
                          card={currentCard}
                          cardTypeLabel={cardTypeLabels[currentCard.card_type]}
                          audioText={frontAudioText}
                          noAudioMode={noAudioMode}
                        />
                      ) : (
                        <BackCardFace
                          card={currentCard}
                          cardTypeLabel={cardTypeLabels[currentCard.card_type]}
                          audioText={frontAudioText}
                          sourceSentenceIt={sourceSentenceIt}
                          sourceSentenceHr={sourceSentenceHr}
                          sourceLabel={sourceLabel}
                          noAudioMode={noAudioMode}
                          noMicMode={noMicMode}
                          micSupported={micSupported}
                          isListeningMic={isListeningMic}
                          micFeedback={micFeedback}
                          onStartMic={startMicCheck}
                        />
                      )}
                    </div>
                  ) : (
                    /* 3D GPU-Accelerated Flip Container */
                    <motion.div
                      animate={{ rotateY: isRevealed ? 180 : 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 26,
                      }}
                      style={{ transformStyle: "preserve-3d" }}
                      className="relative grid w-full"
                    >
                      {/* FRONT FACE */}
                      <div
                        onClick={() => {
                          if (!isRevealed) handleReveal();
                        }}
                        aria-hidden={isRevealed}
                        style={{ backfaceVisibility: "hidden" }}
                        className={cn(
                          "col-start-1 row-start-1 flex min-h-[340px] flex-col justify-between rounded-[28px] border border-black/[0.08] bg-white p-6 shadow-[0_12px_36px_-12px_rgba(27,67,50,0.12)] transition-shadow hover:shadow-[0_16px_40px_-12px_rgba(27,67,50,0.16)] dark:border-white/[0.1] dark:bg-[#13201B]",
                          !isRevealed ? "cursor-pointer" : "pointer-events-none"
                        )}
                      >
                        <FrontCardFace
                          card={currentCard}
                          cardTypeLabel={cardTypeLabels[currentCard.card_type]}
                          audioText={frontAudioText}
                          noAudioMode={noAudioMode}
                        />
                      </div>

                      {/* BACK FACE */}
                      <div
                        aria-hidden={!isRevealed}
                        style={{
                          backfaceVisibility: "hidden",
                          transform: "rotateY(180deg)",
                        }}
                        className={cn(
                          "col-start-1 row-start-1 flex min-h-[340px] flex-col justify-between rounded-[28px] border border-black/[0.08] bg-white p-6 shadow-[0_12px_36px_-12px_rgba(27,67,50,0.12)] dark:border-white/[0.1] dark:bg-[#13201B]",
                          isRevealed ? "pointer-events-auto" : "pointer-events-none"
                        )}
                      >
                        <BackCardFace
                          card={currentCard}
                          cardTypeLabel={cardTypeLabels[currentCard.card_type]}
                          audioText={frontAudioText}
                          sourceSentenceIt={sourceSentenceIt}
                          sourceSentenceHr={sourceSentenceHr}
                          sourceLabel={sourceLabel}
                          noAudioMode={noAudioMode}
                          noMicMode={noMicMode}
                          micSupported={micSupported}
                          isListeningMic={isListeningMic}
                          micFeedback={micFeedback}
                          onStartMic={startMicCheck}
                        />
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          ) : (
            /* Session Completion / Empty Due Queue Screen */
            <Card className="items-center rounded-[28px] py-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-emerald-500/12 text-[#1B4332] dark:text-emerald-300">
                <CheckCircle2 aria-hidden="true" className="size-6" />
              </div>

              <CardHeader className="items-center">
                <CardTitle className="font-serif text-xl">
                  {totalReviewsSubmitted > 0
                    ? "Sesija završena"
                    : "Sve riječi za danas su na sigurnom ✓"}
                </CardTitle>
                <CardDescription className="max-w-xs text-xs leading-relaxed">
                  {totalReviewsSubmitted > 0
                    ? `Obrađeno ${totalReviewsSubmitted} ponavljanja za ${graduatedCount} riječi${againCount > 0 ? ` (${againCount} ponovno utvrđeno)` : ""}.`
                    : isTargeted
                      ? "Još nema kartica za ispravak za ove gramatičke strukture."
                      : "Parla vraća riječi taman prije nego ih zaboraviš. Spremi nove riječi u čitaču ili lekcijama."}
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
                  onClick={() =>
                    navigateOut(isTargeted ? "/progress" : "/review")
                  }
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>
                    {isTargeted ? "Natrag na statistiku" : "Natrag na Vježbu"}
                  </span>
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>
      </div>

      {/* Bottom Action Dock: Reveal or 4-Column Color-Coded Rating Buttons */}
      {!loading && currentCard && (
        <footer
          className="shrink-0 border-t border-black/[0.06] bg-[#FAF9F6]/90 px-4 pt-3 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#0D1512]/90"
          style={{
            paddingBottom:
              "max(0.875rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem))",
          }}
        >
          <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
            {!isRevealed ? (
              <Button size="lg" onClick={handleReveal} className="min-h-12 w-full gap-2 rounded-2xl">
                <Eye aria-hidden="true" className="size-4" />
                <span>Pokaži prijevod</span>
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
                          label: "Ne znam",
                          interval: previewIntervals.again,
                          tone:
                            "border-rose-500/25 bg-rose-500/[0.08] text-rose-800 hover:bg-rose-500/[0.14] dark:border-rose-400/25 dark:bg-rose-500/[0.12] dark:text-rose-200",
                          subTone: "text-rose-700/80 dark:text-rose-300/80",
                        },
                        {
                          grade: Rating.Hard,
                          label: "Teško",
                          interval: previewIntervals.hard,
                          tone:
                            "border-amber-500/25 bg-amber-500/[0.08] text-amber-900 hover:bg-amber-500/[0.14] dark:border-amber-400/25 dark:bg-amber-500/[0.12] dark:text-amber-200",
                          subTone: "text-amber-800/80 dark:text-amber-300/80",
                        },
                        {
                          grade: Rating.Good,
                          label: "Znam",
                          interval: previewIntervals.good,
                          tone:
                            "border-emerald-600/30 bg-emerald-500/[0.12] text-[#1B4332] hover:bg-emerald-500/[0.18] dark:border-emerald-400/30 dark:bg-emerald-500/[0.16] dark:text-emerald-200",
                          subTone: "text-emerald-800/85 dark:text-emerald-300/85",
                        },
                        {
                          grade: Rating.Easy,
                          label: "Lagano",
                          interval: previewIntervals.easy,
                          tone:
                            "border-teal-600/25 bg-teal-500/[0.09] text-teal-900 hover:bg-teal-500/[0.15] dark:border-teal-400/25 dark:bg-teal-500/[0.12] dark:text-teal-200",
                          subTone: "text-teal-800/80 dark:text-teal-300/80",
                        },
                      ] as const
                    ).map(({ grade, label, interval, tone, subTone }) => {
                      const isThisLoading = submittingGrade === grade;
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={submittingGrade !== null}
                          onClick={() => void handleGrade(grade)}
                          className={cn(
                            "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border px-1.5 py-2 transition-all active:scale-[0.97] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            tone
                          )}
                        >
                          {isThisLoading ? (
                            <Loader2
                              aria-hidden="true"
                              className="size-4 animate-spin"
                            />
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1 text-xs font-bold">
                                <span>{label}</span>
                                <KeycapBadge className="hidden sm:inline-flex">
                                  {grade}
                                </KeycapBadge>
                              </span>
                              <span
                                className={cn(
                                  "text-[11px] font-medium leading-tight",
                                  subTone
                                )}
                              >
                                {interval}
                              </span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-center text-[11px] text-muted-foreground">
                    Povuci karticu lijevo (<strong>Ne znam</strong>) ili desno (
                    <strong>Znam</strong>) · tipke 1–4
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

function FrontCardFace({
  card,
  cardTypeLabel,
  audioText,
  noAudioMode,
}: {
  card: SessionSrsCard;
  cardTypeLabel: string;
  audioText: string;
  noAudioMode: boolean;
}) {
  return (
    <>
      {/* Top Row: Category Badge + 4-Dot Strength */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="text-[11px] font-medium">
            {cardTypeLabel}
          </Badge>
          {card.grammar_tag && (
            <Badge variant="outline" className="text-[11px]">
              {card.grammar_tag}
            </Badge>
          )}
        </div>
        <MemoryStrengthDots state={card.state} stability={card.stability} />
      </div>

      {/* Center: Generous Negative Space + Editorial Italian Word */}
      <div className="my-auto flex flex-col items-center justify-center gap-5 py-8 text-center">
        <h2
          lang="it"
          className="font-serif text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl"
        >
          {card.front_italian}
        </h2>

        {!card.front_italian.includes("___") && !noAudioMode && audioText && (
          <div className="flex items-center gap-2">
            <CardAudioPills text={audioText} />
            <KeycapBadge className="hidden sm:inline-flex">Space</KeycapBadge>
          </div>
        )}
      </div>

      {/* Calm Bottom Prompt */}
      <div className="text-center">
        <p className="text-xs font-medium text-muted-foreground">
          {card.front_italian.includes("___")
            ? "Prisjeti se oblika koji nedostaje · dodirni za prijevod"
            : "Dodirni karticu za prijevod"}
        </p>
      </div>
    </>
  );
}

function BackCardFace({
  card,
  cardTypeLabel,
  audioText,
  sourceSentenceIt,
  sourceSentenceHr,
  sourceLabel,
  noAudioMode,
  noMicMode,
  micSupported,
  isListeningMic,
  micFeedback,
  onStartMic,
}: {
  card: SessionSrsCard;
  cardTypeLabel: string;
  audioText: string;
  sourceSentenceIt: string;
  sourceSentenceHr?: string;
  sourceLabel?: string;
  noAudioMode: boolean;
  noMicMode: boolean;
  micSupported: boolean;
  isListeningMic: boolean;
  micFeedback: { isCorrect: boolean; transcript: string } | null;
  onStartMic: (e: React.MouseEvent) => void;
}) {
  const showLemma =
    card.lemma &&
    card.lemma.trim().toLowerCase() !== card.front_italian.trim().toLowerCase();

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      {/* Top Row: Category + 4-Dot Strength */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="text-[11px] font-medium">
            {cardTypeLabel}
          </Badge>
          {card.grammar_tag && (
            <Badge variant="outline" className="text-[11px]">
              {card.grammar_tag}
            </Badge>
          )}
        </div>
        <MemoryStrengthDots state={card.state} stability={card.stability} />
      </div>

      {/* Zone 1: Croatian Translation + Grammar Hint */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
          Prijevod
        </span>
        <p className="text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-[1.65rem]">
          {card.back_english}
        </p>
        {showLemma && (
          <p className="text-xs text-muted-foreground">
            Osnovni oblik:{" "}
            <strong lang="it" className="font-semibold text-foreground">
              {card.lemma}
            </strong>
          </p>
        )}
      </div>

      {/* Zone 2: Italian Word + Compact Audio + Optional Pronunciation Mic */}
      <div className="flex flex-col gap-2.5 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            lang="it"
            className="font-serif text-lg font-semibold text-foreground"
          >
            <InteractiveItalianText
              text={card.front_italian}
              fullSentence={sourceSentenceIt || card.front_italian}
              sentenceHr={sourceSentenceHr || card.back_english}
              sourceLabel={sourceLabel ?? undefined}
            />
          </p>
          {!noAudioMode && audioText && (
            <CardAudioPills text={audioText} compact />
          )}
        </div>

        {!noMicMode && micSupported && (
          <div
            className="flex flex-wrap items-center gap-2"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onStartMic}
              disabled={isListeningMic}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                isListeningMic
                  ? "animate-pulse border-primary bg-primary text-primary-foreground"
                  : "border-black/[0.08] bg-black/[0.03] text-foreground hover:border-primary/40 hover:bg-primary/10 dark:border-white/[0.1] dark:bg-white/[0.05]"
              )}
            >
              <Mic aria-hidden="true" className="size-3.5 text-primary" />
              <span>{isListeningMic ? "Slušam…" : "Provjeri izgovor"}</span>
            </button>
            {micFeedback && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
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
      </div>

      {/* Zone 3: Context Sentence Inset Panel */}
      {sourceSentenceIt && (
        <div
          className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.04]"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Primjer u kontekstu
                </span>
                {sourceLabel && (
                  <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-muted-foreground dark:bg-white/[0.07]">
                    {sourceLabel}
                  </span>
                )}
              </div>
              <p
                lang="it"
                className="text-sm italic leading-relaxed text-foreground"
              >
                “<InteractiveItalianText
                  text={sourceSentenceIt}
                  sentenceHr={sourceSentenceHr || card.back_english}
                  sourceLabel={sourceLabel ?? undefined}
                />”
              </p>
              {sourceSentenceHr && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {sourceSentenceHr}
                </p>
              )}
            </div>

            {!noAudioMode && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("tap");
                  speakItalian(sourceSentenceIt, { rate: 0.95 });
                }}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-primary/10 dark:border-white/[0.1] dark:bg-[#1B2B24]"
              >
                <Volume2 aria-hidden="true" className="size-3.5 text-primary" />
                <span>Slušaj rečenicu</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
