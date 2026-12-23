"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { GrammarGuideSheet } from "@/components/grammar/GrammarGuideSheet";
import { ExerciseRenderer } from "@/components/lesson/exercises/ExerciseRenderer";
import {
  InteractiveItalianInQuotes,
  InteractiveItalianText,
} from "@/components/word-inspector/InteractiveItalianText";
import { Button } from "@/components/ui/button";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import {
  isSfxMuted,
  playCompletionTriad,
  playCorrectChime,
  playErrorThud,
  setSfxMuted,
} from "@/lib/audio/sfx";
import { getModuleGrammarGuide } from "@/lib/grammar/module-guides";
import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import { evaluateOpenItalianResponse } from "@/lib/lesson/open-prompt-detection";
import {
  buildExerciseQueue,
  type LessonExercise,
} from "@/lib/lesson/buildExerciseQueue";
import {
  getDialogueLineHr,
  getVocabExampleHr,
  getVocabMeaningHr,
} from "@/lib/lesson/croatian-fields";
import { convertExerciseFallback } from "@/lib/lesson/convertExerciseFallback";
import {
  clearLessonDraft,
  formatDraftRelativeTimeHr,
  readLessonDraft,
  saveLessonDraft,
  type LessonDraft,
} from "@/lib/lesson/lesson-draft";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import type { Lesson } from "@/lib/schemas/lesson";
import {
  completeLessonAndIncrementActivity,
  saveVocabularyCardToSrs,
} from "@/lib/study-db";
import { saveLessonContent } from "@/lib/offline/offline-db";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

interface LessonPlayerProps {
  lesson: Lesson;
  initialStep?: number;
  userId?: string | null;
}

interface FeedbackState {
  isCorrect: boolean;
  xpEarned: number;
  correctAnswerDisplay: string;
  whyExplanation?: string;
}

const SESSION_NO_MIC_KEY = "italian_session_no_mic";
const SESSION_NO_AUDIO_KEY = "italian_session_no_audio";

interface SessionNotice {
  type: "mic" | "audio";
  text: string;
  reason?: string;
}

export function LessonPlayer({ lesson, userId }: LessonPlayerProps) {
  const router = useRouter();
  const guide = React.useMemo(
    () => getModuleGrammarGuide(lesson.meta.moduleId, lesson.grammarNote),
    [lesson.meta.moduleId, lesson.grammarNote]
  );

  const initialQueue = React.useMemo(() => buildExerciseQueue(lesson), [lesson]);
  const isL1Lesson =
    lesson.meta.orderIndex === 1 || lesson.meta.lessonId.endsWith(".L1");

  const [phase, setPhase] = React.useState<"warmup" | "playing" | "completed">(
    isL1Lesson ? "warmup" : "playing"
  );
  const [queue, setQueue] = React.useState<LessonExercise[]>(initialQueue);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [requeuedIds, setRequeuedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Per-exercise interaction state
  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );
  const [selectedTokens, setSelectedTokens] = React.useState<string[]>([]);
  const [typedAnswer, setTypedAnswer] = React.useState("");
  const [speakFallbackMode, setSpeakFallbackMode] = React.useState(false);
  const [feedback, setFeedback] = React.useState<FeedbackState | null>(null);
  const [showWhyOnCorrect, setShowWhyOnCorrect] = React.useState(false);

  // Gamification & stats
  const [combo, setCombo] = React.useState(0);
  const [maxCombo, setMaxCombo] = React.useState(0);
  const [bonusXp, setBonusXp] = React.useState(0);
  const [firstPassTotal] = React.useState(initialQueue.length);
  const [firstPassCorrect, setFirstPassCorrect] = React.useState(0);
  const [totalAttempted, setTotalAttempted] = React.useState(0);
  const [baseElapsedSeconds, setBaseElapsedSeconds] = React.useState(0);
  const [startedAt, setStartedAt] = React.useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [pendingDraft, setPendingDraft] = React.useState<LessonDraft | null>(
    null
  );
  const [draftChecked, setDraftChecked] = React.useState(false);

  // UI & audio/mic accessibility controls
  const [muted, setMuted] = React.useState(false);
  const [noMicMode, setNoMicMode] = React.useState(false);
  const [noAudioMode, setNoAudioMode] = React.useState(false);
  const [audioPopoverOpen, setAudioPopoverOpen] = React.useState(false);
  const [sessionNotice, setSessionNotice] = React.useState<SessionNotice | null>(
    null
  );
  const audioPopoverRef = React.useRef<HTMLDivElement | null>(null);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [guideTab, setGuideTab] = React.useState<
    "ukratko" | "tablica" | "kontrast" | "primjeri" | "zamke"
  >("ukratko");

  // Completion & SRS saving state
  const [savingCompletion, setSavingCompletion] = React.useState(false);
  const [completionSaved, setCompletionSaved] = React.useState(false);
  const [completionError, setCompletionError] = React.useState<string | null>(
    null
  );
  const [savedVocabLemmas, setSavedVocabLemmas] = React.useState<Set<string>>(
    () => new Set()
  );
  const [savingLemma, setSavingLemma] = React.useState<string | null>(null);

  React.useEffect(() => {
    void saveLessonContent(
      lesson.meta.lessonId,
      lesson.meta.cefrLevel,
      lesson
    );
  }, [lesson]);

  React.useEffect(() => {
    setMuted(isSfxMuted());
    try {
      if (window.sessionStorage.getItem(SESSION_NO_MIC_KEY) === "true") {
        setNoMicMode(true);
      }
      if (window.sessionStorage.getItem(SESSION_NO_AUDIO_KEY) === "true") {
        setNoAudioMode(true);
      }
    } catch {
      // Ignore sessionStorage access errors
    }
    const draft = readLessonDraft(lesson.meta.lessonId, userId);
    if (draft) {
      setPendingDraft(draft);
    }
    setDraftChecked(true);
    return () => {
      stopItalianSpeech();
    };
  }, [lesson.meta.lessonId, userId]);

  React.useEffect(() => {
    if (!audioPopoverOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        audioPopoverRef.current &&
        !audioPopoverRef.current.contains(e.target as Node)
      ) {
        setAudioPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAudioPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [audioPopoverOpen]);

  const fallbackDistractorPool = React.useMemo(
    () => [
      ...lesson.dialogue.lines.map((l) => getDialogueLineHr(l)),
      ...lesson.vocabulary.map((v) => getVocabExampleHr(v) || getVocabMeaningHr(v)),
    ].filter(Boolean),
    [lesson]
  );

  const rawExercise = queue[currentIndex];
  const currentExercise = React.useMemo(
    () =>
      rawExercise
        ? convertExerciseFallback(rawExercise, {
            noMicMode,
            noAudioMode,
            distractorPool: fallbackDistractorPool,
          })
        : undefined,
    [rawExercise, noMicMode, noAudioMode, fallbackDistractorPool]
  );
  const isReviewRound =
    currentExercise !== undefined && requeuedIds.has(currentExercise.id);
  const progressPercent =
    queue.length > 0
      ? Math.round(
          ((currentIndex + (feedback ? 1 : 0)) / queue.length) * 100
        )
      : 100;

  const resetPerCardState = () => {
    setSelectedOption(null);
    setSelectedTokens([]);
    setTypedAnswer("");
    setSpeakFallbackMode(false);
    setFeedback(null);
    setShowWhyOnCorrect(false);
  };

  const openGuide = (
    tab: "ukratko" | "tablica" | "kontrast" | "primjeri" | "zamke" = "ukratko"
  ) => {
    stopItalianSpeech();
    setGuideTab(tab);
    setGuideOpen(true);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
  };

  const updateNoMicMode = React.useCallback((enabled: boolean, reason?: string) => {
    setNoMicMode(enabled);
    setSpeakFallbackMode(false);
    setSelectedTokens([]);
    try {
      window.sessionStorage.setItem(
        SESSION_NO_MIC_KEY,
        enabled ? "true" : "false"
      );
    } catch {
      // Ignore storage errors
    }
    if (enabled) {
      setSessionNotice({
        type: "mic",
        text: "Mikrofon isključen za ovu sesiju",
        reason,
      });
    } else {
      setSessionNotice((prev) => (prev?.type === "mic" ? null : prev));
    }
  }, []);

  const updateNoAudioMode = React.useCallback((enabled: boolean) => {
    if (enabled) {
      stopItalianSpeech();
      setMuted(true);
      setSfxMuted(true);
    } else {
      setMuted(false);
      setSfxMuted(false);
    }
    setNoAudioMode(enabled);
    setSelectedOption(null);
    try {
      window.sessionStorage.setItem(
        SESSION_NO_AUDIO_KEY,
        enabled ? "true" : "false"
      );
    } catch {
      // Ignore storage errors
    }
    if (enabled) {
      setSessionNotice({
        type: "audio",
        text: "Slušanje isključeno za ovu sesiju",
      });
    } else {
      setSessionNotice((prev) => (prev?.type === "audio" ? null : prev));
    }
  }, []);

  const handleExit = () => {
    stopItalianSpeech();
    router.push("/path");
    router.refresh();
  };

  const finalizeLesson = React.useCallback(
    async (finalCorrect: number, finalTotal: number) => {
      const secs = Math.max(
        15,
        baseElapsedSeconds + Math.round((Date.now() - startedAt) / 1000)
      );
      setElapsedSeconds(secs);
      setPhase("completed");
      clearLessonDraft(lesson.meta.lessonId, userId);
      playCompletionTriad();
      triggerHaptic("complete");

      const accuracy =
        finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 100;

      setSavingCompletion(true);
      setCompletionError(null);
      try {
        await completeLessonAndIncrementActivity({
          lessonId: lesson.meta.lessonId,
          lastScore: accuracy,
          estimatedMinutes: Math.max(1, Math.round(secs / 60)),
        });
        recordSkillActivity("lessons", Math.max(1, Math.round(secs / 60)));
        setCompletionSaved(true);
      } catch (err) {
        setCompletionError(
          err instanceof Error
            ? err.message
            : "Nije moguće spremiti završetak lekcije."
        );
      } finally {
        setSavingCompletion(false);
      }
    },
    [baseElapsedSeconds, lesson.meta.lessonId, startedAt, userId]
  );

  // Throttled auto-save of mid-lesson progress on transitions/answers
  const lastDraftSaveRef = React.useRef<number>(0);
  React.useEffect(() => {
    if (!draftChecked || pendingDraft) return;
    if (phase !== "playing" || currentIndex <= 0 || currentIndex >= queue.length) {
      return;
    }
    const now = Date.now();
    const delay = now - lastDraftSaveRef.current < 350 ? 350 : 0;
    const timer = window.setTimeout(() => {
      lastDraftSaveRef.current = Date.now();
      saveLessonDraft(
        {
          lessonId: lesson.meta.lessonId,
          exerciseQueue: queue,
          currentIndex,
          missedQueue: Array.from(requeuedIds),
          combo,
          maxCombo,
          correctCount: firstPassCorrect,
          totalAttempted,
          bonusXp,
          elapsedSeconds:
            baseElapsedSeconds + Math.round((Date.now() - startedAt) / 1000),
        },
        userId
      );
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    baseElapsedSeconds,
    bonusXp,
    combo,
    currentIndex,
    draftChecked,
    firstPassCorrect,
    lesson.meta.lessonId,
    maxCombo,
    pendingDraft,
    phase,
    queue,
    requeuedIds,
    startedAt,
    totalAttempted,
    userId,
  ]);

  const handleResumeDraft = () => {
    if (!pendingDraft) return;
    triggerHaptic("tap");
    setQueue(pendingDraft.exerciseQueue);
    setCurrentIndex(pendingDraft.currentIndex);
    setRequeuedIds(new Set(pendingDraft.missedQueue));
    setCombo(pendingDraft.combo);
    setMaxCombo(pendingDraft.maxCombo);
    setFirstPassCorrect(pendingDraft.correctCount);
    setTotalAttempted(pendingDraft.totalAttempted);
    setBonusXp(pendingDraft.bonusXp);
    setBaseElapsedSeconds(pendingDraft.elapsedSeconds);
    setStartedAt(Date.now());
    setPendingDraft(null);
    setPhase("playing");
    resetPerCardState();
  };

  const handleRestartFromScratch = () => {
    triggerHaptic("tap");
    clearLessonDraft(lesson.meta.lessonId, userId);
    setQueue(initialQueue);
    setCurrentIndex(0);
    setRequeuedIds(new Set());
    setCombo(0);
    setMaxCombo(0);
    setFirstPassCorrect(0);
    setTotalAttempted(0);
    setBonusXp(0);
    setBaseElapsedSeconds(0);
    setStartedAt(Date.now());
    setPendingDraft(null);
    resetPerCardState();
  };

  const recordOutcome = (
    isCorrect: boolean,
    correctAnswerDisplay: string,
    whyExplanation?: string,
    autoSpeakItalian?: string
  ) => {
    setTotalAttempted((prev) => prev + 1);
    if (isCorrect) {
      playCorrectChime();
      triggerHaptic("correct");
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo((prev) => Math.max(prev, nextCombo));
      const xp = 10 + (nextCombo >= 3 ? 5 : 0);
      setBonusXp((prev) => prev + xp);

      if (!isReviewRound) {
        setFirstPassCorrect((prev) => prev + 1);
      }

      if (autoSpeakItalian && !noAudioMode) {
        speakItalian(autoSpeakItalian, { rate: 1.0 });
      }

      setFeedback({
        isCorrect: true,
        xpEarned: xp,
        correctAnswerDisplay,
        whyExplanation,
      });
    } else {
      playErrorThud();
      triggerHaptic("error");
      setCombo(0);

      // Capture persistent weak spot for targeted cleanup drill
      if (currentExercise) {
        const sourceLabel = `${lesson.meta.lessonId} · ${lesson.meta.title}`;
        switch (currentExercise.type) {
          case "fill_blank":
            recordWeakSpot(
              {
                category: "gramatika",
                italianTarget: currentExercise.answer,
                croatianCue: `${currentExercise.sentenceWithBlank} — ${currentExercise.cueCroatian}`,
                hintOrOptions: currentExercise.options,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
          case "word_bank":
            recordWeakSpot(
              {
                category: "gramatika",
                italianTarget: currentExercise.targetItalian,
                croatianCue: currentExercise.cueCroatian,
                hintOrOptions: currentExercise.acceptableVariants,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
          case "speak_mic":
            recordWeakSpot(
              {
                category: "izgovor",
                italianTarget: currentExercise.targetItalian,
                croatianCue: currentExercise.cueCroatian,
                hintOrOptions: currentExercise.acceptableVariants,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
          case "type_open":
            recordWeakSpot(
              {
                category: "gramatika",
                italianTarget: currentExercise.sampleAnswerIt,
                croatianCue:
                  currentExercise.sampleAnswerHr ?? currentExercise.taskPromptHr,
                hintOrOptions: currentExercise.acceptableVariants,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
          case "listen_select":
            recordWeakSpot(
              {
                category: "slusanje",
                italianTarget: currentExercise.audioTextItalian,
                croatianCue: currentExercise.answerCroatian,
                hintOrOptions: currentExercise.options,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
          case "dialogue_choice":
            recordWeakSpot(
              {
                category: "gramatika",
                italianTarget: currentExercise.correctReplyItalian,
                croatianCue: `${currentExercise.contextItalian} (${currentExercise.correctReplyCroatian})`,
                hintOrOptions: currentExercise.options,
                whyExplanation: currentExercise.whyExplanation,
                sourceLabel,
              },
              userId
            );
            break;
        }
      }

      // Re-queue missed exercise at the end until mastered
      if (currentExercise) {
        setQueue((prev) => [...prev, currentExercise]);
        setRequeuedIds((prev) => {
          const next = new Set(prev);
          next.add(currentExercise.id);
          return next;
        });
      }

      setFeedback({
        isCorrect: false,
        xpEarned: 0,
        correctAnswerDisplay,
        whyExplanation,
      });
    }
  };

  const canCheck = React.useMemo(() => {
    if (!currentExercise || feedback) return false;
    switch (currentExercise.type) {
      case "fill_blank":
      case "listen_select":
      case "read_select":
      case "dialogue_choice":
        return selectedOption !== null;
      case "word_bank":
        return selectedTokens.length > 0;
      case "speak_mic":
        return speakFallbackMode && selectedTokens.length > 0;
      case "type_open":
        return typedAnswer.trim().length > 0;
      case "match_pairs":
        return false; // Auto-completes when all pairs are matched
    }
  }, [
    currentExercise,
    feedback,
    selectedOption,
    selectedTokens.length,
    speakFallbackMode,
    typedAnswer,
  ]);

  const handleCheck = () => {
    if (!currentExercise || feedback) return;

    switch (currentExercise.type) {
      case "fill_blank": {
        const ok = selectedOption === currentExercise.answer;
        recordOutcome(
          ok,
          currentExercise.completedSentence,
          currentExercise.whyExplanation,
          ok ? currentExercise.completedSentence : undefined
        );
        break;
      }
      case "listen_select": {
        const ok = selectedOption === currentExercise.answerCroatian;
        recordOutcome(
          ok,
          `${currentExercise.audioTextItalian} — ${currentExercise.answerCroatian}`,
          currentExercise.whyExplanation
        );
        break;
      }
      case "read_select": {
        const ok = selectedOption === currentExercise.answerCroatian;
        recordOutcome(
          ok,
          `${currentExercise.italianText} — ${currentExercise.answerCroatian}`,
          currentExercise.whyExplanation
        );
        break;
      }
      case "dialogue_choice": {
        const ok = selectedOption === currentExercise.correctReplyItalian;
        recordOutcome(
          ok,
          currentExercise.correctReplyItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.correctReplyItalian : undefined
        );
        break;
      }
      case "word_bank": {
        const graded = gradeItalianAnswer(
          selectedTokens.join(" "),
          currentExercise.targetItalian,
          {
            mode: "typing",
            acceptableVariants: currentExercise.acceptableVariants,
          }
        );
        const ok = graded.isCorrect;
        recordOutcome(
          ok,
          currentExercise.targetItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.targetItalian : undefined
        );
        break;
      }
      case "speak_mic": {
        if (!speakFallbackMode) return;
        const graded = gradeItalianAnswer(
          selectedTokens.join(" "),
          currentExercise.targetItalian,
          {
            mode: "typing",
            acceptableVariants: currentExercise.acceptableVariants,
          }
        );
        const ok = graded.isCorrect;
        recordOutcome(
          ok,
          currentExercise.targetItalian,
          currentExercise.whyExplanation,
          ok ? currentExercise.targetItalian : undefined
        );
        break;
      }
      case "type_open": {
        const res = evaluateOpenItalianResponse(
          typedAnswer,
          currentExercise.sampleAnswerIt,
          currentExercise.acceptableVariants
        );
        recordOutcome(
          res.isCorrect,
          `Primjer točnog odgovora: ${currentExercise.sampleAnswerIt}`,
          currentExercise.whyExplanation,
          res.isCorrect ? currentExercise.sampleAnswerIt : undefined
        );
        break;
      }
    }
  };

  const handleContinue = () => {
    stopItalianSpeech();
    if (currentIndex + 1 >= queue.length) {
      void finalizeLesson(firstPassCorrect, firstPassTotal);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    resetPerCardState();
  };

  const handleSaveVocab = async (item: Lesson["vocabulary"][number]) => {
    if (savedVocabLemmas.has(item.lemma) || savingLemma === item.lemma) return;
    setSavingLemma(item.lemma);
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma: item.lemma,
        frontItalian: item.italian,
        backEnglish: getVocabMeaningHr(item),
        contextSentence: item.exampleItalian,
        grammarTag: lesson.meta.grammarTags[0],
        exampleIt: item.exampleItalian,
        exampleHr: getVocabExampleHr(item),
        sourceLabel: `${lesson.meta.lessonId} · ${lesson.meta.title}`,
      });
      setSavedVocabLemmas((prev) => {
        const next = new Set(prev);
        next.add(item.lemma);
        return next;
      });
    } finally {
      setSavingLemma(null);
    }
  };

  useDrillShortcuts({
    enabled: phase !== "completed",
    modalOpen: guideOpen || audioPopoverOpen,
    onSelectOption: (idx) => {
      if (pendingDraft || phase !== "playing" || feedback || !currentExercise) {
        return;
      }
      if (
        currentExercise.type === "fill_blank" ||
        currentExercise.type === "listen_select" ||
        currentExercise.type === "read_select" ||
        currentExercise.type === "dialogue_choice"
      ) {
        const opt = currentExercise.options[idx];
        if (opt !== undefined) {
          triggerHaptic("tap");
          setSelectedOption(opt);
        }
      }
    },
    onPrimaryAction: () => {
      if (pendingDraft) {
        handleResumeDraft();
        return;
      }
      if (phase === "warmup") {
        stopItalianSpeech();
        setPhase("playing");
        return;
      }
      if (phase === "playing") {
        if (feedback) {
          handleContinue();
        } else if (canCheck) {
          handleCheck();
        }
      }
    },
    onPlayAudio: () => {
      if (pendingDraft || phase !== "playing" || !currentExercise || noAudioMode) {
        return;
      }
      let audioText = "";
      if (currentExercise.type === "listen_select") {
        audioText = currentExercise.audioTextItalian;
      } else if (currentExercise.type === "read_select") {
        audioText = currentExercise.italianText;
      } else if (currentExercise.type === "dialogue_choice") {
        audioText = currentExercise.contextItalian;
      } else if (currentExercise.type === "speak_mic") {
        audioText = currentExercise.targetItalian;
      } else if (currentExercise.type === "fill_blank" && feedback) {
        audioText = currentExercise.completedSentence;
      } else if (currentExercise.type === "word_bank" && feedback) {
        audioText = currentExercise.targetItalian;
      } else if (currentExercise.type === "type_open" && feedback) {
        audioText = currentExercise.sampleAnswerIt;
      }
      if (audioText.trim()) {
        speakItalian(audioText, { rate: 1.0 });
      }
    },
    onToggleGuide: () => {
      if (pendingDraft) return;
      setGuideOpen((prev) => {
        if (!prev) {
          stopItalianSpeech();
          setGuideTab("ukratko");
        }
        return !prev;
      });
    },
    onEscape: () => {
      if (guideOpen) {
        setGuideOpen(false);
      } else if (audioPopoverOpen) {
        setAudioPopoverOpen(false);
      }
    },
  });

  // =========================================================================
  // MID-LESSON RESUME CARD (saved draft in localStorage)
  // =========================================================================
  if (pendingDraft) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <header
          className="flex items-center justify-between border-b border-border/70 px-4 pb-3"
          style={{
            paddingTop:
              "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
          }}
        >
          <button
            type="button"
            onClick={handleExit}
            aria-label="Izađi iz lekcije"
            className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {lesson.meta.lessonId} · {lesson.meta.title}
          </span>
          <span className="size-11" aria-hidden="true" />
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-end px-4 pb-8 pt-6 sm:justify-center">
          <div className="rounded-3xl border border-primary/25 bg-card p-6 shadow-sm sm:p-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
              <Clock aria-hidden="true" className="size-3.5" />
              <span>Nedovršena lekcija</span>
            </div>

            <h1 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Nastavi gdje si stao
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Zadatak {pendingDraft.currentIndex + 1} od{" "}
              {pendingDraft.exerciseQueue.length} · Spremljeno{" "}
              {formatDraftRelativeTimeHr(pendingDraft.updatedAt)}
            </p>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{
                  width: `${Math.max(
                    8,
                    Math.round(
                      (pendingDraft.currentIndex /
                        pendingDraft.exerciseQueue.length) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                onClick={handleResumeDraft}
                className="min-h-12 flex-1 gap-2 rounded-2xl border-b-4 border-emerald-900/40 text-base font-bold"
              >
                <span>Nastavi lekciju</span>
                <KeycapBadge>Enter</KeycapBadge>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleRestartFromScratch}
                className="min-h-12 flex-1 gap-2 rounded-2xl"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Počni ispočetka</span>
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // WARM-UP CARD FOR L1 (5-second Micro-Tip Start)
  // =========================================================================
  if (phase === "warmup") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <header
          className="flex items-center justify-between border-b border-border/70 px-4 pb-3"
          style={{
            paddingTop:
              "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
          }}
        >
          <button
            type="button"
            onClick={handleExit}
            aria-label="Izađi iz lekcije"
            className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {lesson.meta.lessonId} · {lesson.meta.title}
          </span>
          <span className="size-11" aria-hidden="true" />
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
          <div className="rounded-3xl border border-primary/25 bg-card p-6 shadow-sm sm:p-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
              <Zap aria-hidden="true" className="size-3.5" />
              <span>Brzi trik prije starta</span>
            </div>

            <h1 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {guide.microRule.title}
            </h1>

            <div className="mt-4 rounded-2xl border border-border bg-secondary/60 px-4 py-3 font-mono text-sm font-semibold text-primary">
              {guide.microRule.formula}
            </div>

            <div className="mt-4 space-y-2.5">
              {guide.microRule.examples.slice(0, 2).map((ex, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/70 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-foreground" lang="it">
                      {ex.italian}
                    </p>
                    <p className="text-xs text-muted-foreground">{ex.croatian}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakItalian(ex.italian, { rate: 1.0 })}
                    aria-label={`Poslušaj: ${ex.italian}`}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary hover:bg-accent"
                  >
                    <Volume2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => openGuide("ukratko")}
                className="min-h-12 flex-1 gap-2 rounded-2xl"
              >
                <BookOpen aria-hidden="true" className="size-4" />
                <span>Pokaži cijeli vodič</span>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  stopItalianSpeech();
                  setPhase("playing");
                }}
                className="min-h-12 flex-1 gap-2 rounded-2xl border-b-4 border-emerald-900/40 text-base font-bold"
              >
                <span>Kreni na vježbe</span>
                <KeycapBadge>Enter</KeycapBadge>
              </Button>
            </div>
          </div>
        </main>

        <GrammarGuideSheet
          open={guideOpen}
          onOpenChange={setGuideOpen}
          guide={guide}
          initialTab={guideTab}
        />
      </div>
    );
  }

  // =========================================================================
  // ENERGETIC COMPLETION SCREEN
  // =========================================================================
  if (phase === "completed") {
    const accuracy =
      firstPassTotal > 0
        ? Math.round((firstPassCorrect / firstPassTotal) * 100)
        : 100;
    const baseXp = 50;
    const comboBonus = maxCombo >= 3 ? maxCombo * 5 : 0;
    const totalXp = baseXp + comboBonus;
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    const timeFormatted = `${mins}:${String(secs).padStart(2, "0")}`;

    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
          <div className="rounded-3xl border border-primary/25 bg-card p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
              <Award aria-hidden="true" className="size-8" />
            </div>

            <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-foreground">
              Bravissimo! Lekcija završena
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {lesson.meta.lessonId} · {lesson.meta.title}
            </p>

            {/* Stats Grid */}
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Osvojeni XP
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xl font-extrabold text-foreground">
                  <Zap aria-hidden="true" className="size-4 text-amber-500" />
                  <span>+{totalXp}</span>
                </div>
                {comboBonus > 0 && (
                  <div className="text-[10px] text-muted-foreground">
                    +{comboBonus} niz bonus
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Točnost
                </div>
                <div className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                  {accuracy}%
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-secondary/60 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Vrijeme
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xl font-extrabold tabular-nums text-foreground">
                  <Clock aria-hidden="true" className="size-4 text-primary" />
                  <span>{timeFormatted}</span>
                </div>
              </div>
            </div>

            {completionError && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {completionError}
              </div>
            )}

            {/* Quick SRS Vocab Chips */}
            {lesson.vocabulary.length > 0 && (
              <div className="mt-6 rounded-2xl border border-border bg-background/70 p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Spremi ključne riječi u kartice
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Dodirni za spremanje
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {lesson.vocabulary.slice(0, 6).map((item) => {
                    const isSaved = savedVocabLemmas.has(item.lemma);
                    const isSaving = savingLemma === item.lemma;
                    return (
                      <button
                        key={item.lemma}
                        type="button"
                        disabled={isSaved || isSaving}
                        onClick={() => void handleSaveVocab(item)}
                        className={cn(
                          "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all",
                          isSaved
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent"
                        )}
                      >
                        {isSaved ? (
                          <Check aria-hidden="true" className="size-3.5" />
                        ) : (
                          <Plus aria-hidden="true" className="size-3.5 text-primary" />
                        )}
                        <span lang="it">{item.italian}</span>
                        <span className="text-muted-foreground">
                          · {getVocabMeaningHr(item)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href={`/path?fromLesson=${encodeURIComponent(lesson.meta.lessonId)}`}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-b-4 border-emerald-900/40 bg-primary px-6 text-base font-bold text-primary-foreground shadow-sm transition-all hover:brightness-110 active:translate-y-0.5"
              >
                {savingCompletion
                  ? "Spremanje napretka…"
                  : completionSaved
                    ? "Nastavi stazu"
                    : "Natrag na stazu"}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE INTERACTIVE EXERCISE STREAM
  // =========================================================================
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Bar */}
      <header
        className="shrink-0 border-b-[1.5px] border-parla-ink bg-[#FDF8EE] px-4 pb-3 dark:bg-[#141210]"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2.5">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Izađi iz lekcije"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>

          {/* Animated Progress Bar */}
          <div className="flex-1">
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3.5 w-full overflow-hidden rounded-full border-[1.5px] border-parla-ink bg-secondary"
            >
              <div
                className="h-full rounded-full bg-poster-emerald transition-all duration-300 ease-out dark:bg-[#40916C]"
                style={{ width: `${Math.max(6, progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Live Combo Badge */}
          {combo >= 2 && (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
              <Flame aria-hidden="true" className="size-3.5 fill-current" />
              <span>{combo}x niz!</span>
            </div>
          )}

          {/* Audio & Mic Control Popover */}
          <div className="relative" ref={audioPopoverRef}>
            <button
              type="button"
              onClick={() => setAudioPopoverOpen((prev) => !prev)}
              aria-expanded={audioPopoverOpen}
              aria-haspopup="dialog"
              aria-label="Postavke zvuka i mikrofona"
              className={cn(
                "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-secondary hover:text-foreground",
                noAudioMode || noMicMode || muted
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {noAudioMode || muted ? (
                <VolumeX aria-hidden="true" className="size-4" />
              ) : (
                <Volume2 aria-hidden="true" className="size-4" />
              )}
              {(noAudioMode || noMicMode) && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 size-2 rounded-full bg-amber-500 ring-2 ring-card"
                />
              )}
            </button>

            {audioPopoverOpen && (
              <div
                role="dialog"
                aria-label="Postavke zvuka i mikrofona"
                className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-border bg-card p-3.5 shadow-xl"
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Zvuk i mikrofon
                  </span>
                  {(noAudioMode || noMicMode) && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      Prilagođeno
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {/* Switch 1: Zvučni efekti */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!muted}
                    onClick={toggleMute}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-secondary/70"
                  >
                    <div className="flex items-center gap-2.5">
                      {muted ? (
                        <VolumeX
                          aria-hidden="true"
                          className="size-4 text-muted-foreground"
                        />
                      ) : (
                        <Sparkles
                          aria-hidden="true"
                          className="size-4 text-primary"
                        />
                      )}
                      <span className="text-sm font-semibold text-foreground">
                        Zvučni efekti
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
                        !muted ? "bg-primary" : "bg-secondary"
                      )}
                    >
                      <span
                        className={cn(
                          "size-5 rounded-full bg-white shadow-xs transition-transform",
                          !muted ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </span>
                  </button>

                  {/* Switch 2: Slušanje / Zvučnik */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!noAudioMode}
                    onClick={() => updateNoAudioMode(!noAudioMode)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-secondary/70"
                  >
                    <div className="flex items-center gap-2.5">
                      {noAudioMode ? (
                        <VolumeX
                          aria-hidden="true"
                          className="size-4 text-amber-600 dark:text-amber-400"
                        />
                      ) : (
                        <Volume2
                          aria-hidden="true"
                          className="size-4 text-primary"
                        />
                      )}
                      <span className="text-sm font-semibold text-foreground">
                        Slušanje / Zvučnik
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
                        !noAudioMode ? "bg-primary" : "bg-secondary"
                      )}
                    >
                      <span
                        className={cn(
                          "size-5 rounded-full bg-white shadow-xs transition-transform",
                          !noAudioMode ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </span>
                  </button>

                  {/* Switch 3: Mikrofon / Govor */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!noMicMode}
                    onClick={() => updateNoMicMode(!noMicMode)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-secondary/70"
                  >
                    <div className="flex items-center gap-2.5">
                      {noMicMode ? (
                        <MicOff
                          aria-hidden="true"
                          className="size-4 text-amber-600 dark:text-amber-400"
                        />
                      ) : (
                        <Mic
                          aria-hidden="true"
                          className="size-4 text-primary"
                        />
                      )}
                      <span className="text-sm font-semibold text-foreground">
                        Mikrofon / Govor
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
                        !noMicMode ? "bg-primary" : "bg-secondary"
                      )}
                    >
                      <span
                        className={cn(
                          "size-5 rounded-full bg-white shadow-xs transition-transform",
                          !noMicMode ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Vodič Button */}
          <button
            type="button"
            onClick={() => openGuide("ukratko")}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary/70 px-3 text-xs font-bold text-foreground transition-colors hover:bg-accent hover:text-primary"
          >
            <BookOpen aria-hidden="true" className="size-4 text-primary" />
            <span>Vodič</span>
            <KeycapBadge>V</KeycapBadge>
          </button>
        </div>
      </header>

      {/* Main Exercise Body */}
      <main className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-32">
          {sessionNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-foreground"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                {sessionNotice.type === "mic" ? (
                  <MicOff
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  />
                ) : (
                  <VolumeX
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  />
                )}
                <span className="font-medium">
                  {sessionNotice.reason || sessionNotice.text}
                </span>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() =>
                    sessionNotice.type === "mic"
                      ? updateNoMicMode(false)
                      : updateNoAudioMode(false)
                  }
                  className="font-bold text-primary underline-offset-2 hover:underline"
                >
                  Uključi
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSessionNotice(null)}
                aria-label="Zatvori obavijest"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          )}

          {isReviewRound && (
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Ponovimo greške</span>
            </div>
          )}

          {currentExercise && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {currentExercise.prompt}
                </h1>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {currentIndex + 1}/{queue.length}
                </span>
              </div>

              <ExerciseRenderer
                exercise={currentExercise}
                disabled={feedback !== null}
                selectedOption={selectedOption}
                onSelectOption={setSelectedOption}
                selectedTokens={selectedTokens}
                onChangeTokens={setSelectedTokens}
                onMatchPairsComplete={(mistakes) => {
                  const ok = mistakes <= 1;
                  recordOutcome(
                    ok,
                    mistakes === 0
                      ? "Svi parovi spojeni bez greške!"
                      : `Spojeno uz ${mistakes} pogrešna pokušaja`,
                    currentExercise.whyExplanation
                  );
                }}
                onSpeechEvaluated={(passed) => {
                  if (currentExercise.type !== "speak_mic") return;
                  recordOutcome(
                    passed,
                    currentExercise.targetItalian,
                    currentExercise.whyExplanation
                  );
                }}
                speakFallbackMode={speakFallbackMode}
                onSwitchSpeakFallback={(reason) => {
                  updateNoMicMode(true, reason);
                }}
                noAudioMode={noAudioMode}
                onSwitchNoAudio={() => {
                  updateNoAudioMode(true);
                }}
                typedAnswer={typedAnswer}
                onChangeTypedAnswer={setTypedAnswer}
              />
            </>
          )}
        </div>
      </main>

      {/* Bottom Action Bar OR Instant Feedback Drawer */}
      <footer
        className={cn(
          "shrink-0 border-t px-4 pt-3 transition-colors sm:px-6",
          feedback
            ? feedback.isCorrect
              ? "border-t-[1.5px] border-parla-ink bg-poster-sage-tint"
              : "border-t-[1.5px] border-parla-ink bg-poster-terracotta-tint"
            : "border-t-[1.5px] border-parla-ink bg-[#FDF8EE] dark:bg-[#141210]"
        )}
        style={{
          paddingBottom:
            "max(0.85rem, calc(env(safe-area-inset-bottom, 0px) + 0.6rem))",
        }}
      >
        <div className="mx-auto w-full max-w-2xl">
          {!feedback ? (
            <div className="flex items-center justify-between gap-3">
              <div className="hidden text-xs text-muted-foreground sm:block">
                {bonusXp > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <Sparkles aria-hidden="true" className="size-3.5" />+
                    {bonusXp} XP u ovoj lekciji
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ochre"
                disabled={!canCheck}
                onClick={handleCheck}
                className="min-h-12 w-full gap-2 rounded-2xl text-base font-bold sm:ml-auto sm:w-auto sm:min-w-44"
              >
                <span>Provjeri</span>
                <KeycapBadge>Enter</KeycapBadge>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  {feedback.isCorrect ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 size-6 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <XCircle
                      aria-hidden="true"
                      className="mt-0.5 size-6 shrink-0 text-rose-600 dark:text-rose-400"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-base font-extrabold",
                          feedback.isCorrect
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        )}
                      >
                        {feedback.isCorrect ? "Točno!" : "Skoro! Točan odgovor:"}
                      </span>
                      {feedback.isCorrect && (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          +{feedback.xpEarned} XP
                        </span>
                      )}
                    </div>

                    {feedback.isCorrect && feedback.correctAnswerDisplay && (
                      <p
                        className="mt-1 text-sm font-semibold text-foreground"
                        lang="it"
                      >
                        <InteractiveItalianText
                          text={feedback.correctAnswerDisplay}
                          sourceLabel={`${lesson.meta.lessonId} · ${lesson.meta.title}`}
                        />
                      </p>
                    )}

                    {!feedback.isCorrect && (
                      <p
                        className="mt-1 text-sm font-semibold text-foreground"
                        lang="it"
                      >
                        <InteractiveItalianText
                          text={feedback.correctAnswerDisplay}
                          sourceLabel={`${lesson.meta.lessonId} · ${lesson.meta.title}`}
                        />
                      </p>
                    )}

                    {/* Incorrect: automatically show Zašto? + Otvori pravilo */}
                    {!feedback.isCorrect && feedback.whyExplanation && (
                      <div className="mt-2 rounded-xl border border-rose-500/25 bg-card/90 p-3 text-xs leading-relaxed text-foreground">
                        <span className="font-bold text-rose-700 dark:text-rose-300">
                          Zašto?{" "}
                        </span>
                        <InteractiveItalianInQuotes
                          text={feedback.whyExplanation}
                          sourceLabel={`${lesson.meta.lessonId} · ${lesson.meta.title}`}
                        />
                      </div>
                    )}

                    {/* Correct: subtle expandable Zašto? pill */}
                    {feedback.isCorrect && feedback.whyExplanation && (
                      <div className="mt-1.5">
                        {!showWhyOnCorrect ? (
                          <button
                            type="button"
                            onClick={() => setShowWhyOnCorrect(true)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-card/80 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-card dark:text-emerald-300"
                          >
                            <HelpCircle aria-hidden="true" className="size-3.5" />
                            <span>Zašto?</span>
                          </button>
                        ) : (
                          <p className="mt-1 rounded-xl border border-emerald-500/25 bg-card/90 p-2.5 text-xs leading-relaxed text-foreground">
                            <InteractiveItalianInQuotes
                              text={feedback.whyExplanation}
                              sourceLabel={`${lesson.meta.lessonId} · ${lesson.meta.title}`}
                            />
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {!feedback.isCorrect && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openGuide("ukratko")}
                    className="min-h-11 gap-1.5 rounded-2xl bg-card"
                  >
                    <BookOpen aria-hidden="true" className="size-4" />
                    <span>Otvori pravilo</span>
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={handleContinue}
                  className={cn(
                    "min-h-12 flex-1 gap-2 rounded-2xl text-base font-bold sm:flex-none sm:min-w-44",
                    feedback.isCorrect
                      ? "bg-poster-emerald text-[#FAF5EB] hover:opacity-95"
                      : "bg-poster-terracotta text-white hover:opacity-95"
                  )}
                >
                  <span>Nastavi</span>
                  <KeycapBadge>Enter</KeycapBadge>
                </Button>
              </div>
            </div>
          )}
        </div>
      </footer>

      <GrammarGuideSheet
        open={guideOpen}
        onOpenChange={setGuideOpen}
        guide={guide}
        initialTab={guideTab}
      />
    </div>
  );
}
