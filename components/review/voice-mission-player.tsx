"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Keyboard,
  Lightbulb,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { SESSION_NO_AUDIO_KEY } from "@/lib/audio/no-audio-mode";
import {
  isSfxMuted,
  playCompletionTriad,
  playCorrectChime,
  playTilePop,
  setSfxMuted,
} from "@/lib/audio/sfx";
import {
  evaluateMissionTurnLocally,
  markMissionCompleted,
  type RoleplayTurnResponse,
  type VoiceMission,
} from "@/lib/curriculum/voice-missions";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import {
  recordReviewActivity,
  saveVocabularyCardToSrs,
} from "@/lib/study-db";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

const SESSION_NO_MIC_KEY = "italian_session_no_mic";
const MISSION_XP_REWARD = 60;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike
  extends ArrayLike<SpeechRecognitionAlternativeLike> {
  isFinal: boolean;
  length: number;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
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

interface ChatMessage {
  id: string;
  role: "character" | "user";
  textIt: string;
  textHr?: string;
  microFeedbackHr?: string | null;
  showTranslation?: boolean;
  showFeedback?: boolean;
}

interface VoiceMissionPlayerProps {
  mission: VoiceMission;
}

export function VoiceMissionPlayer({ mission }: VoiceMissionPlayerProps) {
  const shouldReduceMotion = useReducedMotion();
  const startedAtRef = React.useRef<number>(Date.now());
  const streamEndRef = React.useRef<HTMLDivElement>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(
    null
  );
  const settingsPopoverRef = React.useRef<HTMLDivElement>(null);

  // Audio & Mic session preferences
  const [noAudioMode, setNoAudioMode] = React.useState(false);
  const [noMicMode, setNoMicMode] = React.useState(false);
  const [speechSupported, setSpeechSupported] = React.useState(true);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  // UI state
  const [goalsExpanded, setGoalsExpanded] = React.useState(true);
  const [inputMode, setInputMode] = React.useState<"voice" | "text">("voice");
  const [isListening, setIsListening] = React.useState(false);
  const [micTranscript, setMicTranscript] = React.useState("");
  const [micError, setMicError] = React.useState<string | null>(null);
  const [typedText, setTypedText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [offlineFallbackActive, setOfflineFallbackActive] =
    React.useState(false);
  const [speakingMessageId, setSpeakingMessageId] = React.useState<
    string | null
  >(null);

  // Conversation & Mission progress
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: "opening",
      role: "character",
      textIt: mission.openingLineIt,
      textHr: mission.openingLineHr,
      showTranslation: false,
    },
  ]);
  const [completedGoalIds, setCompletedGoalIds] = React.useState<string[]>([]);
  const [hintOpen, setHintOpen] = React.useState(false);
  const [dynamicHint, setDynamicHint] = React.useState<{
    it: string;
    hr: string;
  }>(() => ({
    it: mission.suggestedHints[0].it,
    hr: mission.suggestedHints[0].hr,
  }));

  // Summary screen state
  const [phase, setPhase] = React.useState<"playing" | "summary">("playing");
  const [completionLogged, setCompletionLogged] = React.useState(false);
  const [savedSrsKeys, setSavedSrsKeys] = React.useState<Set<string>>(
    () => new Set()
  );
  const [savingSrsKey, setSavingSrsKey] = React.useState<string | null>(null);

  const userTurnCount = React.useMemo(
    () => messages.filter((m) => m.role === "user").length,
    [messages]
  );

  // Initialize audio/mic preferences & play opening line
  React.useEffect(() => {
    const hasSpeech = Boolean(getSpeechRecognitionCtor());
    setSpeechSupported(hasSpeech);

    let initNoAudio = false;
    let initNoMic = false;
    try {
      initNoAudio = window.sessionStorage.getItem(SESSION_NO_AUDIO_KEY) === "true";
      initNoMic = window.sessionStorage.getItem(SESSION_NO_MIC_KEY) === "true";
    } catch {
      // Ignore storage errors
    }

    setNoAudioMode(initNoAudio);
    setNoMicMode(initNoMic);
    if (!hasSpeech || initNoMic) {
      setInputMode("text");
    }

    if (!initNoAudio) {
      setSpeakingMessageId("opening");
      speakItalian(mission.openingLineIt, {
        onEnd: () => setSpeakingMessageId(null),
        onError: () => setSpeakingMessageId(null),
      });
    }

    return () => {
      stopItalianSpeech();
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, [mission.openingLineIt]);

  // Close settings popover on outside click / Escape
  React.useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        settingsPopoverRef.current &&
        !settingsPopoverRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [settingsOpen]);

  // Auto-scroll to latest message
  React.useEffect(() => {
    streamEndRef.current?.scrollIntoView({
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  }, [messages, sending, hintOpen, shouldReduceMotion]);

  const updateNoAudioMode = (next: boolean) => {
    setNoAudioMode(next);
    if (next) {
      stopItalianSpeech();
      setSpeakingMessageId(null);
    }
    setSfxMuted(next);
    try {
      window.sessionStorage.setItem(
        SESSION_NO_AUDIO_KEY,
        next ? "true" : "false"
      );
    } catch {
      // Ignore storage errors
    }
  };

  const updateNoMicMode = (next: boolean) => {
    setNoMicMode(next);
    if (next) {
      recognitionRef.current?.abort();
      setIsListening(false);
      setInputMode("text");
    } else if (speechSupported) {
      setInputMode("voice");
    }
    try {
      window.sessionStorage.setItem(
        SESSION_NO_MIC_KEY,
        next ? "true" : "false"
      );
    } catch {
      // Ignore storage errors
    }
  };

  const playTts = React.useCallback(
    (text: string, msgId: string, rate?: number) => {
      stopItalianSpeech();
      setSpeakingMessageId(msgId);
      speakItalian(text, {
        ...(rate ? { rate } : {}),
        onEnd: () => setSpeakingMessageId(null),
        onError: () => setSpeakingMessageId(null),
      });
    },
    []
  );

  const finalizeMission = React.useCallback(() => {
    stopItalianSpeech();
    recognitionRef.current?.abort();
    setIsListening(false);
    setPhase("summary");

    if (!completionLogged) {
      setCompletionLogged(true);
      markMissionCompleted(mission.id);
      if (!isSfxMuted() && !noAudioMode) {
        playCompletionTriad();
      }
      const elapsedMinutes = Math.max(
        2,
        Math.round((Date.now() - startedAtRef.current) / 60_000)
      );
      recordSkillActivity("speaking", elapsedMinutes, 1);
      void recordReviewActivity({
        deltaReviews: 1,
        addedMinutes: elapsedMinutes,
      }).catch(() => {
        // Offline or guest mode: ignore DB errors gracefully
      });
    }
  }, [completionLogged, mission.id, noAudioMode]);

  const startListening = () => {
    if (sending || isListening) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechSupported(false);
      setInputMode("text");
      setMicError(
        "Preglednik ne podržava glasovno prepoznavanje. Nastavi tipkanjem."
      );
      return;
    }

    stopItalianSpeech();
    setSpeakingMessageId(null);
    setMicError(null);
    setMicTranscript("");
    if (!isSfxMuted() && !noAudioMode) playTilePop();
    triggerHaptic("tap");

    const recognition = new Ctor();
    recognition.lang = "it-IT";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 2;
    recognitionRef.current = recognition;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res && res[0]?.transcript) {
          combined += (combined ? " " : "") + res[0].transcript;
        }
      }
      setMicTranscript(combined.trim());
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setIsListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicError(
          "Pristup mikrofonu je odbijen. Možeš tipkati svoj odgovor."
        );
        setInputMode("text");
      } else if (event.error === "no-speech") {
        setMicError("Nisam čuo govor. Pokušaj ponovno ili tipkaj.");
      } else if (event.error !== "aborted") {
        setMicError("Prepoznavanje govora nije uspjelo. Pokušaj ponovno.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setMicError("Mikrofon se nije mogao pokrenuti.");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const submitUserMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    stopItalianSpeech();
    recognitionRef.current?.abort();
    setIsListening(false);
    setMicTranscript("");
    setTypedText("");
    setMicError(null);
    setHintOpen(false);
    setSending(true);

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      textIt: trimmed,
      showFeedback: true,
    };

    const historyForApi = messages.map((m) => ({
      role: m.role,
      text: m.textIt,
    }));

    setMessages((prev) => [...prev, userMsg]);

    let turnResult: RoleplayTurnResponse;

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }
      const res = await fetch("/api/roleplay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId: mission.id,
          history: historyForApi,
          completedGoalIds,
          userMessage: trimmed,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as RoleplayTurnResponse;
      turnResult = json;
    } catch {
      setOfflineFallbackActive(true);
      turnResult = evaluateMissionTurnLocally(
        mission,
        completedGoalIds,
        trimmed
      );
    }

    // Merge newly completed goals
    const nextCompleted = Array.from(
      new Set([...completedGoalIds, ...turnResult.newlyCompletedGoalIds])
    );

    if (turnResult.newlyCompletedGoalIds.length > 0) {
      if (!isSfxMuted() && !noAudioMode) playCorrectChime();
      triggerHaptic("correct");
    }

    setCompletedGoalIds(nextCompleted);

    // Attach optional microFeedbackHr to the user message
    if (turnResult.microFeedbackHr) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === userMsgId
            ? { ...m, microFeedbackHr: turnResult.microFeedbackHr, showFeedback: true }
            : m
        )
      );
    }

    // Append character reply
    const charMsgId = `char-${Date.now()}`;
    const charMsg: ChatMessage = {
      id: charMsgId,
      role: "character",
      textIt: turnResult.replyIt,
      textHr: turnResult.replyHr,
      showTranslation: false,
    };
    setMessages((prev) => [...prev, charMsg]);

    // Update hint for next remaining goal
    if (turnResult.suggestedNextReplyIt && turnResult.suggestedNextReplyHr) {
      setDynamicHint({
        it: turnResult.suggestedNextReplyIt,
        hr: turnResult.suggestedNextReplyHr,
      });
    } else {
      const nextRemaining = mission.goals.find(
        (g) => !nextCompleted.includes(g.id)
      );
      const fallbackHint =
        mission.suggestedHints.find((h) => h.goalId === nextRemaining?.id) ??
        mission.suggestedHints[0];
      setDynamicHint({ it: fallbackHint.it, hr: fallbackHint.hr });
    }

    setSending(false);

    const allDone = nextCompleted.length >= mission.goals.length;

    if (!noAudioMode) {
      setSpeakingMessageId(charMsgId);
      speakItalian(turnResult.replyIt, {
        onEnd: () => {
          setSpeakingMessageId(null);
          if (allDone) {
            setTimeout(() => finalizeMission(), 600);
          }
        },
        onError: () => {
          setSpeakingMessageId(null);
          if (allDone) {
            setTimeout(() => finalizeMission(), 800);
          }
        },
      });
    } else if (allDone) {
      setTimeout(() => finalizeMission(), 1200);
    }
  };

  const handleSaveToSrs = async (
    key: string,
    frontItalian: string,
    backCroatian: string,
    lemma: string,
    grammarTag: string
  ) => {
    if (savedSrsKeys.has(key) || savingSrsKey) return;
    setSavingSrsKey(key);
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma,
        frontItalian,
        backEnglish: backCroatian,
        grammarTag,
        exampleIt: frontItalian,
        exampleHr: backCroatian,
        sourceLabel: `Glasovna misija: ${mission.title}`,
      });
      setSavedSrsKeys((prev) => new Set(prev).add(key));
      triggerHaptic("correct");
    } catch {
      // Ignore transient errors
    } finally {
      setSavingSrsKey(null);
    }
  };

  const restartMission = () => {
    stopItalianSpeech();
    recognitionRef.current?.abort();
    startedAtRef.current = Date.now();
    setMessages([
      {
        id: "opening",
        role: "character",
        textIt: mission.openingLineIt,
        textHr: mission.openingLineHr,
        showTranslation: false,
      },
    ]);
    setCompletedGoalIds([]);
    setDynamicHint({
      it: mission.suggestedHints[0].it,
      hr: mission.suggestedHints[0].hr,
    });
    setHintOpen(false);
    setOfflineFallbackActive(false);
    setCompletionLogged(false);
    setPhase("playing");
    if (!noAudioMode) {
      setSpeakingMessageId("opening");
      speakItalian(mission.openingLineIt, {
        onEnd: () => setSpeakingMessageId(null),
        onError: () => setSpeakingMessageId(null),
      });
    }
  };

  // Collect conversation corrections + mission key phrases for the summary screen
  const summaryPhrases = React.useMemo(() => {
    const items: Array<{
      key: string;
      it: string;
      hr: string;
      lemma: string;
      tag: string;
    }> = [];

    mission.keyPhrases.forEach((kp, idx) => {
      items.push({
        key: `kp-${idx}`,
        it: kp.frontItalian,
        hr: kp.backCroatian,
        lemma: kp.lemma,
        tag: kp.grammarTag,
      });
    });

    messages.forEach((m) => {
      if (m.role === "character" && m.id !== "opening" && m.textHr) {
        items.push({
          key: `msg-${m.id}`,
          it: m.textIt,
          hr: m.textHr,
          lemma: m.textIt.split(/\s+/).slice(0, 2).join(" ").toLowerCase(),
          tag: `${mission.characterRole} (${mission.level})`,
        });
      }
    });

    return items.slice(0, 5);
  }, [messages, mission]);

  // -------------------------------------------------------------------------
  // SUMMARY SCREEN
  // -------------------------------------------------------------------------
  if (phase === "summary") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between gap-6 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/25 dark:text-emerald-400">
              <Award aria-hidden="true" className="size-8" />
            </div>
            <div className="space-y-1">
              <Badge className="border border-emerald-500/25 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                {mission.level} · Misija završena
              </Badge>
              <h1 className="font-serif text-2xl font-semibold text-foreground sm:text-3xl">
                {mission.title}
              </h1>
              <p className="text-sm text-muted-foreground">
                Razgovor s: {mission.characterName} ({mission.characterRole})
              </p>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-black/[0.07] bg-card p-3.5 text-center shadow-sm dark:border-white/[0.08]">
              <p className="text-[11px] font-medium text-muted-foreground">
                Ciljevi
              </p>
              <p className="mt-0.5 text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {completedGoalIds.length}/3 ✓
              </p>
            </div>
            <div className="rounded-2xl border border-black/[0.07] bg-card p-3.5 text-center shadow-sm dark:border-white/[0.08]">
              <p className="text-[11px] font-medium text-muted-foreground">
                Potezi
              </p>
              <p className="mt-0.5 text-xl font-bold text-foreground tabular-nums">
                {userTurnCount}
              </p>
            </div>
            <div className="rounded-2xl border border-black/[0.07] bg-card p-3.5 text-center shadow-sm dark:border-white/[0.08]">
              <p className="text-[11px] font-medium text-muted-foreground">
                Nagrada
              </p>
              <p className="mt-0.5 text-xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
                +{MISSION_XP_REWARD} XP
              </p>
            </div>
          </div>

          {/* Goals recap */}
          <section
            aria-label="Ostvareni ciljevi"
            className="rounded-2xl border border-black/[0.07] bg-card p-4 shadow-sm dark:border-white/[0.08]"
          >
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sažetak ciljeva
            </h2>
            <ul className="space-y-2">
              {mission.goals.map((goal) => {
                const done = completedGoalIds.includes(goal.id);
                return (
                  <li
                    key={goal.id}
                    className="flex items-center gap-2.5 text-sm text-foreground"
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full",
                        done
                          ? "bg-emerald-500 text-white"
                          : "border border-muted-foreground/40 text-transparent"
                      )}
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                    </span>
                    <span className={cn(!done && "text-muted-foreground")}>
                      {goal.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Key phrases + 1-tap SRS */}
          <section
            aria-label="Korisne fraze za spremanje"
            className="rounded-2xl border border-black/[0.07] bg-card p-4 shadow-sm dark:border-white/[0.08]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Korisne fraze iz misije
              </h2>
              <span className="text-[11px] text-muted-foreground">
                Dodaj u ponavljanje
              </span>
            </div>
            <ul className="space-y-2.5">
              {summaryPhrases.map((phrase) => {
                const isSaved = savedSrsKeys.has(phrase.key);
                const isSaving = savingSrsKey === phrase.key;
                return (
                  <li
                    key={phrase.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.05] bg-background/70 p-3 dark:border-white/[0.07]"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p lang="it" className="text-sm font-semibold text-foreground">
                        {phrase.it}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {phrase.hr}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playTts(phrase.it, phrase.key)}
                        aria-label={`Poslušaj: ${phrase.it}`}
                        className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-card text-foreground hover:bg-accent dark:border-white/[0.1]"
                      >
                        <Volume2 aria-hidden="true" className="size-4" />
                      </button>
                      <Button
                        type="button"
                        size="sm"
                        variant={isSaved ? "secondary" : "outline"}
                        disabled={isSaved || isSaving}
                        onClick={() =>
                          void handleSaveToSrs(
                            phrase.key,
                            phrase.it,
                            phrase.hr,
                            phrase.lemma,
                            phrase.tag
                          )
                        }
                        className="h-9 gap-1 rounded-full px-3 text-xs font-semibold"
                      >
                        {isSaved ? (
                          <>
                            <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                            Spremljeno ✓
                          </>
                        ) : (
                          <>
                            <Plus aria-hidden="true" className="size-3.5" />
                            Spremi riječ
                          </>
                        )}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link href="/review/missions" className="flex-1">
            <Button size="lg" className="w-full">
              Natrag na misije
            </Button>
          </Link>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={restartMission}
            className="gap-2 sm:w-auto"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Ponovi misiju
          </Button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // ACTIVE MISSION PLAYER
  // -------------------------------------------------------------------------
  return (
    <div className="mx-auto flex h-dvh w-full max-w-2xl flex-col bg-transparent">
      {/* Sticky Mission Header + Collapsible 3-Goal Checklist */}
      <header
        className="sticky top-0 z-20 border-b border-black/[0.07] bg-[#FAF9F6]/90 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B1210]/90"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <Link
            href="/review/missions"
            aria-label="Zatvori misiju"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <X aria-hidden="true" className="size-4" />
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <div className="flex items-center justify-center gap-1.5">
              <span className="truncate text-sm font-semibold text-foreground">
                {mission.characterName} · {mission.characterRole}
              </span>
              <span className="shrink-0 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                {mission.level}
              </span>
            </div>
            <p className="flex items-center justify-center gap-1 truncate text-[11px] text-muted-foreground">
              <MapPin aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate">{mission.location}</span>
            </p>
          </div>

          {/* Audio / Mic Settings Popover */}
          <div className="relative" ref={settingsPopoverRef}>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              aria-label="Postavke zvuka i mikrofona"
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-full border transition-colors",
                noAudioMode || noMicMode
                  ? "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                  : "border-black/[0.08] bg-white/80 text-foreground hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
              )}
            >
              <Settings2 aria-hidden="true" className="size-4" />
            </button>

            {settingsOpen && (
              <div className="absolute right-0 top-12 z-30 w-64 rounded-2xl border border-black/[0.08] bg-card p-3 shadow-xl dark:border-white/[0.12]">
                <p className="mb-2 text-xs font-semibold text-foreground">
                  Postavke sesije
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!noAudioMode}
                    onClick={() => updateNoAudioMode(!noAudioMode)}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-accent"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      {noAudioMode ? (
                        <VolumeX aria-hidden="true" className="size-4 text-muted-foreground" />
                      ) : (
                        <Volume2 aria-hidden="true" className="size-4 text-primary" />
                      )}
                      Auto-govor (TTS)
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        !noAudioMode
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {!noAudioMode ? "UKLJ." : "ISKLJ."}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={!noMicMode}
                    onClick={() => updateNoMicMode(!noMicMode)}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-accent"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      {noMicMode ? (
                        <MicOff aria-hidden="true" className="size-4 text-muted-foreground" />
                      ) : (
                        <Mic aria-hidden="true" className="size-4 text-primary" />
                      )}
                      Mikrofon
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        !noMicMode
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {!noMicMode ? "UKLJ." : "ISKLJ."}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible 3-Goal Checklist Strip */}
        <div className="border-t border-black/[0.05] px-3 py-1.5 sm:px-4 dark:border-white/[0.06]">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setGoalsExpanded((prev) => !prev)}
              aria-expanded={goalsExpanded}
              className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-foreground"
            >
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-emerald-700 tabular-nums dark:text-emerald-300">
                <CheckCircle2 aria-hidden="true" className="size-3.5" />
                Ciljevi ({completedGoalIds.length}/3)
              </span>
              {goalsExpanded ? (
                <ChevronUp aria-hidden="true" className="size-3.5 text-muted-foreground" />
              ) : (
                <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
              )}
            </button>

            {userTurnCount >= 2 && completedGoalIds.length < 3 && (
              <button
                type="button"
                onClick={finalizeMission}
                className="min-h-9 rounded-full border border-black/[0.08] bg-white/80 px-3 text-[11px] font-semibold text-foreground transition-colors hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
              >
                Završi misiju
              </button>
            )}
          </div>

          {goalsExpanded && (
            <ul className="mt-1.5 space-y-1.5 pb-1.5">
              {mission.goals.map((goal) => {
                const done = completedGoalIds.includes(goal.id);
                return (
                  <li
                    key={goal.id}
                    className="flex items-center gap-2 text-xs"
                  >
                    <motion.span
                      initial={false}
                      animate={
                        done && !shouldReduceMotion
                          ? { scale: [1, 1.2, 1] }
                          : { scale: 1 }
                      }
                      transition={{ duration: 0.25 }}
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded-full transition-colors",
                        done
                          ? "bg-emerald-500 text-white"
                          : "border border-muted-foreground/40 bg-background text-transparent"
                      )}
                    >
                      <Check aria-hidden="true" className="size-3" />
                    </motion.span>
                    <span
                      className={cn(
                        "leading-snug transition-colors",
                        done
                          ? "font-medium text-emerald-700 line-through decoration-emerald-500/40 dark:text-emerald-300"
                          : "text-foreground/90"
                      )}
                    >
                      {goal.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </header>

      {/* Offline / Fallback Banner */}
      {offlineFallbackActive && (
        <div
          role="status"
          aria-live="polite"
          className="mx-3 mt-2 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 sm:mx-4 dark:text-amber-300"
        >
          <WifiOff aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            AI sugovornik je trenutno zauzet · Nastavljamo u brzom offline načinu
          </span>
        </div>
      )}

      {/* Conversation Stream */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Razgovor u misiji"
        className="flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-4"
      >
        {messages.map((msg) => {
          const isChar = msg.role === "character";
          const isSpeaking = speakingMessageId === msg.id;

          if (isChar) {
            return (
              <div key={msg.id} className="flex flex-col items-start gap-1.5">
                <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-black/[0.07] bg-card px-4 py-3 shadow-sm sm:max-w-[80%] dark:border-white/[0.09]">
                  <p
                    lang="it"
                    className="text-[15px] leading-relaxed font-medium text-foreground"
                  >
                    <InteractiveItalianText
                      text={msg.textIt}
                      sentenceHr={msg.textHr}
                      sourceLabel={`Misija · ${mission.title}`}
                    />
                  </p>

                  {msg.showTranslation && msg.textHr && (
                    <p className="mt-2 border-t border-black/[0.06] pt-2 text-xs text-muted-foreground dark:border-white/[0.08]">
                      {msg.textHr}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playTts(msg.textIt, msg.id)}
                      className={cn(
                        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors",
                        isSpeaking
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-black/[0.08] bg-background/80 text-foreground hover:bg-accent dark:border-white/[0.1]"
                      )}
                    >
                      <Volume2 aria-hidden="true" className="size-3.5" />
                      Slušaj
                    </button>

                    <button
                      type="button"
                      onClick={() => playTts(msg.textIt, msg.id, 0.75)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-black/[0.08] bg-background/80 px-2.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.1]"
                    >
                      0.75x
                    </button>

                    {msg.textHr && (
                      <button
                        type="button"
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) =>
                              m.id === msg.id
                                ? { ...m, showTranslation: !m.showTranslation }
                                : m
                            )
                          )
                        }
                        aria-expanded={Boolean(msg.showTranslation)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        {msg.showTranslation ? (
                          <>
                            <EyeOff aria-hidden="true" className="size-3.5" />
                            Sakrij prijevod
                          </>
                        ) : (
                          <>
                            <Eye aria-hidden="true" className="size-3.5" />
                            Prikaži prijevod
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-end gap-1.5">
              <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-primary-foreground shadow-sm sm:max-w-[78%]">
                <p lang="it" className="text-[15px] leading-relaxed font-medium">
                  {msg.textIt}
                </p>
              </div>

              {msg.microFeedbackHr && (
                <div className="max-w-[85%] sm:max-w-[78%]">
                  <button
                    type="button"
                    onClick={() =>
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === msg.id
                            ? { ...m, showFeedback: !m.showFeedback }
                            : m
                        )
                      )
                    }
                    aria-expanded={Boolean(msg.showFeedback)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/12 px-3 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                  >
                    <Sparkles aria-hidden="true" className="size-3" />
                    Savjet trenera
                  </button>

                  {msg.showFeedback && (
                    <p className="mt-1 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                      {msg.microFeedbackHr}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-black/[0.07] bg-card px-4 py-3 text-xs text-muted-foreground shadow-sm dark:border-white/[0.09]">
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              <span>{mission.characterName} piše odgovor…</span>
            </div>
          </div>
        )}

        <div ref={streamEndRef} />
      </div>

      {/* Tactile Bottom Voice + Text Input Dock */}
      <div
        className="sticky bottom-0 z-20 border-t border-black/[0.07] bg-[#FAF9F6]/95 px-3 pt-2.5 backdrop-blur-xl sm:px-4 dark:border-white/[0.08] dark:bg-[#0B1210]/95"
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        {/* Pomoć (Hint) Bar */}
        <div className="mb-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHintOpen((prev) => !prev)}
              aria-expanded={hintOpen}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
            >
              <Lightbulb aria-hidden="true" className="size-3.5" />
              {hintOpen ? "Sakrij pomoć" : "Treba mi pomoć"}
            </button>

            <button
              type="button"
              onClick={() =>
                setInputMode((prev) => (prev === "voice" ? "text" : "voice"))
              }
              disabled={!speechSupported && inputMode === "text"}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
            >
              {inputMode === "voice" ? (
                <>
                  <Keyboard aria-hidden="true" className="size-3.5" />
                  Upiši umjesto govora
                </>
              ) : (
                <>
                  <Mic aria-hidden="true" className="size-3.5" />
                  Koristi mikrofon
                </>
              )}
            </button>
          </div>

          {hintOpen && (
            <div className="mt-2 flex items-center justify-between gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] p-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p lang="it" className="text-sm font-semibold text-foreground">
                  <InteractiveItalianText
                    text={dynamicHint.it}
                    sentenceHr={dynamicHint.hr}
                    sourceLabel={`Misija · ${mission.title}`}
                  />
                </p>
                <p className="text-xs text-muted-foreground">
                  {dynamicHint.hr}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => playTts(dynamicHint.it, "hint")}
                  aria-label="Poslušaj prijedlog"
                  className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.08] bg-card text-foreground hover:bg-accent dark:border-white/[0.1]"
                >
                  <Volume2 aria-hidden="true" className="size-4" />
                </button>
                {inputMode === "text" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setTypedText(dynamicHint.it)}
                    className="h-9 rounded-full px-3 text-xs"
                  >
                    Umetni
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {micError && (
          <p
            role="status"
            className="mb-2 text-center text-xs text-amber-700 dark:text-amber-300"
          >
            {micError}
          </p>
        )}

        {/* Voice Mode Dock */}
        {inputMode === "voice" ? (
          <div className="flex flex-col items-center gap-2.5 pb-1">
            {(isListening || micTranscript) && (
              <div className="w-full rounded-2xl border border-black/[0.08] bg-card px-3.5 py-2.5 text-center shadow-sm dark:border-white/[0.1]">
                <p
                  lang="it"
                  className={cn(
                    "text-base font-medium",
                    micTranscript ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {micTranscript || "Slušam na talijanskom…"}
                </p>
              </div>
            )}

            <div className="flex w-full items-center justify-center gap-3">
              {micTranscript && !isListening && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setMicTranscript("");
                    startListening();
                  }}
                  className="h-12 gap-1.5 rounded-full px-4"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  Ponovi
                </Button>
              )}

              <button
                type="button"
                disabled={sending}
                onClick={isListening ? stopListening : startListening}
                aria-label={
                  isListening ? "Zaustavi snimanje" : "Govori na talijanskom"
                }
                className={cn(
                  "relative flex size-16 items-center justify-center rounded-full text-white shadow-lg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  isListening
                    ? "bg-rose-600 ring-4 ring-rose-500/30"
                    : "bg-primary hover:bg-primary/90"
                )}
              >
                {isListening && !shouldReduceMotion && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 animate-ping rounded-full bg-rose-500/35"
                  />
                )}
                <Mic aria-hidden="true" className="relative z-10 size-7" />
              </button>

              {micTranscript && !isListening && (
                <Button
                  type="button"
                  size="lg"
                  disabled={sending}
                  onClick={() => void submitUserMessage(micTranscript)}
                  className="h-12 gap-1.5 rounded-full px-5"
                >
                  <Send aria-hidden="true" className="size-4" />
                  Pošalji
                </Button>
              )}
            </div>

            {!micTranscript && (
              <p className="text-[11px] text-muted-foreground">
                {isListening
                  ? "Dodirni za kraj snimanja"
                  : "Dodirni mikrofon i odgovori na talijanskom"}
              </p>
            )}
          </div>
        ) : (
          /* Text Fallback Dock */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitUserMessage(typedText);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="mission-text-input" className="sr-only">
              Odgovor na talijanskom
            </label>
            <input
              id="mission-text-input"
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder="Napiši odgovor na talijanskom…"
              disabled={sending}
              autoComplete="off"
              className="h-12 min-w-0 flex-1 rounded-full border border-black/[0.1] bg-card px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/[0.12]"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!typedText.trim() || sending}
              aria-label="Pošalji odgovor"
              className="size-12 shrink-0 rounded-full"
            >
              {sending ? (
                <Loader2 aria-hidden="true" className="size-5 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="size-5" />
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
