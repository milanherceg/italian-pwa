"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Dumbbell,
  Flame,
  RotateCcw,
  Sparkles,
  Table2,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { ItalianAccentBar } from "@/components/lesson/italian-accent-bar";
import {
  AnimatedProgressBar,
  TactilePress,
} from "@/components/motion/MotionPrimitives";
import { useActiveCefrLevel } from "@/components/shell/nav-items";
import { useSettings } from "@/components/providers/SettingsProvider";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { useDrillShortcuts } from "@/hooks/useDrillShortcuts";
import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import {
  recordReviewActivity,
  saveVocabularyCardToSrs,
} from "@/lib/study-db";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";
import {
  generateVerbDrillSession,
  VERB_PERSONS,
  VERB_TENSES,
  type LocalVerbDrillQuestion,
  type VerbTenseKey,
} from "@/lib/verbs/italian-verbs";

function gradeVerbAnswer(
  userInput: string,
  expected: string,
  tolerantAccents: boolean
): { isCorrect: boolean; accentWarning: boolean; note?: string } {
  const result = gradeItalianAnswer(userInput, expected, {
    mode: "typing",
    tolerantAccents,
  });
  return {
    isCorrect: result.isCorrect,
    accentWarning: Boolean(result.note),
    note: result.note,
  };
}

type TenseFilter = VerbTenseKey | "mixed";
type LevelFilter = CefrLevel | "all";
type SessionLength = 8 | 12 | 16;

export function VerbTrainerClient({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const { settings } = useSettings();
  const activeLevel = useActiveCefrLevel();
  const shouldReduceMotion = useReducedMotion();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const startTimeRef = React.useRef<number>(0);

  // Setup state
  const [selectedTense, setSelectedTense] =
    React.useState<TenseFilter>("presente");
  const [levelFilter, setLevelFilter] = React.useState<LevelFilter>(activeLevel);
  const [sessionLength, setSessionLength] = React.useState<SessionLength>(8);

  // Active drill state
  const [queue, setQueue] = React.useState<LocalVerbDrillQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [requeuedCount, setRequeuedCount] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );
  const [typedAnswer, setTypedAnswer] = React.useState("");
  const [checkedResult, setCheckedResult] = React.useState<{
    isCorrect: boolean;
    accentWarning: boolean;
  } | null>(null);

  const [firstPassCorrect, setFirstPassCorrect] = React.useState(0);
  const [xpEarned, setXpEarned] = React.useState(0);
  const [missedVerbInfinitives, setMissedVerbInfinitives] = React.useState<
    Set<string>
  >(new Set());
  const [practicedMap, setPracticedMap] = React.useState<
    Map<string, LocalVerbDrillQuestion>
  >(new Map());
  const [savedVerbs, setSavedVerbs] = React.useState<Record<string, boolean>>(
    {}
  );
  const [savingVerb, setSavingVerb] = React.useState<string | null>(null);
  const [peekOpen, setPeekOpen] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const currentQuestion = queue[currentIdx] ?? null;

  const startSession = (
    overrideTense?: TenseFilter,
    overrideLevel?: LevelFilter
  ) => {
    stopItalianSpeech();
    const t = overrideTense ?? selectedTense;
    const l = overrideLevel ?? levelFilter;
    const generated = generateVerbDrillSession({
      tense: t,
      levelFilter: l,
      count: sessionLength,
    });

    setQueue(generated);
    setCurrentIdx(0);
    setRequeuedCount(0);
    setSelectedOption(null);
    setTypedAnswer("");
    setCheckedResult(null);
    setFirstPassCorrect(0);
    setXpEarned(0);
    setMissedVerbInfinitives(new Set());
    setPracticedMap(new Map());
    setSavedVerbs({});
    setPeekOpen(false);
    setCompleted(false);
    startTimeRef.current = Date.now();

    if (generated[0]?.mode === "type") {
      queueMicrotask(() => inputRef.current?.focus());
    }
  };

  const evaluateAnswer = (rawAnswer: string) => {
    if (!currentQuestion || checkedResult) return;
    const result = gradeVerbAnswer(
      rawAnswer,
      currentQuestion.expectedAnswer,
      settings.accentGrading !== "strict"
    );
    setCheckedResult(result);

    setPracticedMap((prev) => {
      const next = new Map(prev);
      if (!next.has(currentQuestion.verb.infinitive)) {
        next.set(currentQuestion.verb.infinitive, currentQuestion);
      }
      return next;
    });

    const isRetryItem = currentQuestion.id.includes("-retry-");
    if (result.isCorrect) {
      triggerHaptic("correct");
      if (!isRetryItem) {
        setFirstPassCorrect((c) => c + 1);
      }
      setXpEarned((xp) => xp + 10);
    } else {
      triggerHaptic("error");
      recordWeakSpot({
        category: "glagol",
        italianTarget: currentQuestion.expectedAnswer,
        croatianCue: `${currentQuestion.verb.infinitive} (${currentQuestion.person}, ${currentQuestion.tenseLabel}) — ${currentQuestion.verb.croatian}`,
        hintOrOptions: currentQuestion.options,
        whyExplanation: currentQuestion.completedSentence,
        sourceLabel: `Glagoli · ${currentQuestion.tenseLabel}`,
      });
      setMissedVerbInfinitives((prev) =>
        new Set(prev).add(currentQuestion.verb.infinitive)
      );
      // Re-queue missed verb at the end (once per question)
      if (!isRetryItem) {
        setRequeuedCount((r) => r + 1);
        setQueue((prev) => [
          ...prev,
          {
            ...currentQuestion,
            id: `${currentQuestion.id}-retry-${prev.length}`,
          },
        ]);
      }
    }

    if (settings.autoPlayReviewAudio) {
      speakItalian(currentQuestion.completedSentence, { rate: 0.85 });
    }
  };

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  const handleNext = () => {
    stopItalianSpeech();
    setPeekOpen(false);
    if (currentIdx + 1 >= queue.length) {
      triggerHaptic("complete");
      setCompleted(true);
      const elapsedMinutes = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 60_000)
      );
      void recordReviewActivity({
        deltaReviews: sessionLength,
        addedMinutes: elapsedMinutes,
      }).catch(() => {});
      recordSkillActivity("verbs", elapsedMinutes);
      return;
    }

    const nextIdx = currentIdx + 1;
    setCurrentIdx(nextIdx);
    setSelectedOption(null);
    setTypedAnswer("");
    setCheckedResult(null);

    if (queue[nextIdx]?.mode === "type") {
      queueMicrotask(() => inputRef.current?.focus());
    }
  };

  const handleSaveVerbToSrs = async (q: LocalVerbDrillQuestion) => {
    const key = q.verb.infinitive;
    if (savedVerbs[key] || savingVerb === key) return;
    setSavingVerb(key);
    try {
      await saveVocabularyCardToSrs({
        lemma: q.verb.infinitive,
        frontItalian: `${q.verb.infinitive} (${q.tenseLabel})`,
        backEnglish: `${q.verb.croatian} · ${q.expectedAnswer}`,
        contextSentence: q.completedSentence,
        grammarTag: `verb_${q.tense}`,
        exampleIt: q.completedSentence,
        sourceLabel: `Glagoli · ${q.tenseLabel}`,
      });
      setSavedVerbs((prev) => ({ ...prev, [key]: true }));
    } catch {
      // Non-blocking
    } finally {
      setSavingVerb(null);
    }
  };

  const handleInsertAccent = (char: string) => {
    setTypedAnswer((prev) => prev + char);
    inputRef.current?.focus();
  };

  useDrillShortcuts({
    enabled: queue.length > 0 && !completed && Boolean(currentQuestion),
    modalOpen: peekOpen,
    onSelectOption: (idx) => {
      if (!currentQuestion || checkedResult || currentQuestion.mode !== "choice") {
        return;
      }
      const opt = currentQuestion.options[idx];
      if (opt !== undefined) {
        triggerHaptic("tap");
        setSelectedOption(opt);
        evaluateAnswer(opt);
      }
    },
    onPrimaryAction: () => {
      if (!currentQuestion) return;
      if (checkedResult) {
        handleNext();
      } else if (currentQuestion.mode === "type" && typedAnswer.trim()) {
        evaluateAnswer(typedAnswer);
      }
    },
    onPlayAudio: () => {
      if (!currentQuestion) return;
      speakItalian(currentQuestion.completedSentence, { rate: 0.85 });
    },
    onEscape: () => {
      if (peekOpen) setPeekOpen(false);
    },
  });

  // ---------------------------------------------------------------------------
  // 1. Setup Screen
  // ---------------------------------------------------------------------------
  if (queue.length === 0) {
    return (
      <div
        className={
          embedded
            ? "flex flex-col gap-5"
            : "mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8"
        }
      >
        {!embedded && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => router.push("/review")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/35 dark:border-white/[0.1] dark:bg-[#121D19]/80"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Ponavljanje</span>
            </button>

            <Badge variant="accent">36 talijanskih glagola</Badge>
          </div>
        )}

        <section className="rounded-3xl border border-black/[0.06] bg-white/80 p-6 shadow-sm backdrop-blur-md sm:p-7 dark:border-white/[0.08] dark:bg-[#121D19]/80">
          <div className="flex items-start gap-3.5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Dumbbell aria-hidden="true" className="size-6" />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                Trening glagola
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Trenutne vježbe konjugacije u kontekstu s automatskim ponavljanjem
                grešaka i tablicom svih lica.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-5">
            {/* Tense selector */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Glagolsko vrijeme
              </span>
              <div className="flex flex-wrap gap-2">
                {VERB_TENSES.map((tense) => {
                  const active = selectedTense === tense.key;
                  return (
                    <button
                      key={tense.key}
                      type="button"
                      onClick={() => setSelectedTense(tense.key)}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.97]",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-black/[0.08] bg-white/70 text-foreground hover:border-primary/35 dark:border-white/[0.1] dark:bg-white/[0.04]"
                      )}
                    >
                      <span>{tense.label}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px]",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-black/[0.06] text-muted-foreground dark:bg-white/[0.08]"
                        )}
                      >
                        {tense.cefrLevel}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedTense("mixed")}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.97]",
                    selectedTense === "mixed"
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-black/[0.08] bg-white/70 text-foreground hover:border-primary/35 dark:border-white/[0.1] dark:bg-white/[0.04]"
                  )}
                >
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  <span>Miješano</span>
                </button>
              </div>
            </div>

            {/* CEFR level filter */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                CEFR razina glagola
              </span>
              <div className="flex flex-wrap gap-2">
                {([...CEFR_LEVELS, "all"] as const).map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevelFilter(lvl)}
                      className={cn(
                        "inline-flex min-h-10 min-w-14 items-center justify-center rounded-2xl border px-3.5 text-xs font-semibold transition-all active:scale-[0.97]",
                        active
                          ? "border-primary bg-primary/14 text-primary ring-1 ring-primary/30"
                          : "border-black/[0.08] bg-white/70 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-white/[0.04]"
                      )}
                    >
                      {lvl === "all" ? "Sve" : lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Session length */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Duljina treninga
              </span>
              <div className="grid grid-cols-3 gap-2">
                {([8, 12, 16] as const).map((len) => {
                  const active = sessionLength === len;
                  return (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setSessionLength(len)}
                      className={cn(
                        "inline-flex min-h-11 items-center justify-center rounded-2xl border text-xs font-semibold transition-all active:scale-[0.97]",
                        active
                          ? "border-primary bg-primary/14 text-primary ring-1 ring-primary/30"
                          : "border-black/[0.08] bg-white/70 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-white/[0.04]"
                      )}
                    >
                      {len} pitanja
                    </button>
                  );
                })}
              </div>
            </div>

            <TactilePress className="pt-2">
              <Button
                type="button"
                size="lg"
                onClick={() => startSession()}
                className="min-h-[52px] w-full rounded-2xl text-base font-bold shadow-md"
              >
                <span>Započni trening</span>
                <ArrowRight aria-hidden="true" className="ml-2 size-5" />
              </Button>
            </TactilePress>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Completion Screen
  // ---------------------------------------------------------------------------
  if (completed) {
    const accuracy =
      sessionLength > 0
        ? Math.min(100, Math.round((firstPassCorrect / sessionLength) * 100))
        : 100;
    const practicedList = Array.from(practicedMap.values());

    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-3xl border border-black/[0.06] bg-white/85 p-6 shadow-sm backdrop-blur-md sm:p-7 dark:border-white/[0.08] dark:bg-[#121D19]/85">
          <div className="flex flex-col items-center text-center">
            <span className="flex size-14 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 aria-hidden="true" className="size-8" />
            </span>
            <h1 className="mt-3 font-serif text-2xl font-semibold text-foreground">
              Trening završen!
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {requeuedCount > 0
                ? `Ponovio/la si i ${requeuedCount} pogrešno odgovorenih oblika.`
                : "Bez greške — odličan osjećaj za talijanske glagole!"}
            </p>

            <div className="mt-5 grid w-full grid-cols-2 gap-3">
              <div className="rounded-2xl border border-black/[0.06] bg-black/[0.02] p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <p className="text-xs text-muted-foreground">Točnost</p>
                <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                  {accuracy}%
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                <p className="text-xs text-emerald-800 dark:text-emerald-200">
                  Osvojeni XP
                </p>
                <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                  <Flame aria-hidden="true" className="size-5" />+{xpEarned}
                </p>
              </div>
            </div>
          </div>

          {/* Practiced verbs list */}
          <div className="mt-6 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Uvježbani glagoli ({practicedList.length})
            </h2>
            <div className="flex flex-col gap-2">
              {practicedList.map((item) => {
                const isMissed = missedVerbInfinitives.has(
                  item.verb.infinitive
                );
                const isSaved = savedVerbs[item.verb.infinitive];
                return (
                  <div
                    key={item.verb.infinitive}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white/60 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {item.verb.infinitive}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          — {item.verb.croatian}
                        </span>
                        {isMissed && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            Za ponoviti
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSaveVerbToSrs(item)}
                      disabled={isSaved || savingVerb === item.verb.infinitive}
                      className={cn(
                        "inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors",
                        isSaved
                          ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                          : "border-black/[0.08] bg-white/80 text-foreground hover:border-primary/35 dark:border-white/[0.1] dark:bg-white/[0.06]"
                      )}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck aria-hidden="true" className="size-3.5" />
                          <span>Spremljeno</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus aria-hidden="true" className="size-3.5" />
                          <span>Spremi riječ</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              size="lg"
              onClick={() => startSession()}
              className="min-h-12 flex-1 rounded-2xl font-bold"
            >
              <RotateCcw aria-hidden="true" className="mr-2 size-4" />
              Novi trening
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                setQueue([]);
                setCompleted(false);
              }}
              className="min-h-12 flex-1 rounded-2xl"
            >
              Promijeni postavke
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={() => router.push("/review")}
              className="min-h-12 rounded-2xl"
            >
              Natrag
            </Button>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. Active Drill Screen
  // ---------------------------------------------------------------------------
  if (!currentQuestion) return null;

  const progressPercent = Math.round(((currentIdx + 1) / queue.length) * 100);
  const sentenceParts = currentQuestion.sentenceWithBlank.split("___");
  const isRetry = currentQuestion.id.includes("-retry-");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between gap-4 px-4 pb-36 pt-4 sm:px-6 sm:pt-6">
      {/* Top bar: Close + Progress + XP */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopItalianSpeech();
              setQueue([]);
            }}
            aria-label="Zatvori trening"
            className="inline-flex size-10 items-center justify-center rounded-full border border-black/[0.08] bg-white/80 text-foreground transition-colors hover:border-primary/35 dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <X aria-hidden="true" className="size-4" />
          </button>

          <div className="flex-1">
            <AnimatedProgressBar percent={progressPercent} heightClassName="h-2.5" />
          </div>

          <span className="inline-flex h-9 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-3 text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
            <Sparkles aria-hidden="true" className="size-3.5" />+{xpEarned} XP
          </span>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Pitanje {currentIdx + 1} / {queue.length}
            {isRetry ? " · Ponovimo grešku" : ""}
          </span>

          <button
            type="button"
            onClick={() => setPeekOpen((p) => !p)}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:border-primary/35 dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <Table2 aria-hidden="true" className="size-3.5" />
            <span>Tablica glagola</span>
          </button>
        </div>
      </div>

      {/* Main Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-5 rounded-3xl border border-black/[0.06] bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-7 dark:border-white/[0.08] dark:bg-[#121D19]/85"
        >
          {/* Prompt & Verb Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              {currentQuestion.mode === "choice"
                ? "Odaberi točan oblik"
                : "Upiši točan oblik"}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="accent">{currentQuestion.tenseLabel}</Badge>
              <Badge variant="outline">
                {currentQuestion.verb.infinitive} · {currentQuestion.verb.croatian}
              </Badge>
            </div>
          </div>

          {/* Sentence with blank */}
          <div className="space-y-2.5 py-2">
            <p className="font-serif text-2xl leading-snug text-foreground sm:text-[1.7rem]">
              <InteractiveItalianText
                text={sentenceParts[0] ?? ""}
                fullSentence={currentQuestion.completedSentence}
                sentenceHr={currentQuestion.croatianCue}
                sourceLabel={`Glagoli · ${currentQuestion.verb.infinitive}`}
              />
              <span
                className={cn(
                  "mx-1 inline-block min-w-[84px] border-b-2 px-2 text-center font-sans text-xl font-bold",
                  checkedResult
                    ? checkedResult.isCorrect
                      ? "border-emerald-500 text-emerald-700 dark:text-emerald-300"
                      : "border-rose-500 text-rose-700 dark:text-rose-300"
                    : "border-primary/50 text-primary"
                )}
              >
                {checkedResult
                  ? currentQuestion.expectedAnswer
                  : selectedOption || typedAnswer || "___"}
              </span>
              <InteractiveItalianText
                text={sentenceParts[1] ?? ""}
                fullSentence={currentQuestion.completedSentence}
                sentenceHr={currentQuestion.croatianCue}
                sourceLabel={`Glagoli · ${currentQuestion.verb.infinitive}`}
              />
            </p>
            <p className="text-sm text-muted-foreground">
              {currentQuestion.croatianCue}
            </p>
          </div>

          {/* Mode 1: 4-Option Choice */}
          {currentQuestion.mode === "choice" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                const isAnswer = opt === currentQuestion.expectedAnswer;
                return (
                  <TactilePress key={opt}>
                    <button
                      type="button"
                      disabled={Boolean(checkedResult)}
                      onClick={() => {
                        triggerHaptic("tap");
                        setSelectedOption(opt);
                        evaluateAnswer(opt);
                      }}
                      className={cn(
                        "flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-base font-semibold transition-all",
                        checkedResult
                          ? isAnswer
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                            : isSelected
                              ? "border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200"
                              : "border-black/[0.06] bg-white/50 text-muted-foreground opacity-60 dark:border-white/[0.08] dark:bg-white/[0.02]"
                          : "border-black/[0.08] bg-white/80 text-foreground hover:border-primary/45 hover:bg-accent/50 dark:border-white/[0.1] dark:bg-white/[0.04]"
                      )}
                    >
                      <span className="flex-1 text-center">{opt}</span>
                      {idx < 4 && <KeycapBadge>{idx + 1}</KeycapBadge>}
                    </button>
                  </TactilePress>
                );
              })}
            </div>
          )}

          {/* Mode 2: Quick Typing */}
          {currentQuestion.mode === "type" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (typedAnswer.trim()) {
                  evaluateAnswer(typedAnswer);
                }
              }}
              className="flex flex-col gap-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                disabled={Boolean(checkedResult)}
                placeholder={`Upiši oblik (${currentQuestion.person})...`}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="min-h-[52px] w-full rounded-2xl border border-black/[0.1] bg-white/90 px-4 text-base font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/[0.12] dark:bg-white/[0.05]"
              />
              {!checkedResult && (
                <>
                  <ItalianAccentBar
                    targetRef={inputRef}
                    value={typedAnswer}
                    onChange={setTypedAnswer}
                  />
                  <Button
                    type="submit"
                    size="lg"
                    disabled={!typedAnswer.trim()}
                    className="min-h-[48px] w-full gap-2 rounded-2xl font-bold"
                  >
                    <span>Provjeri odgovor</span>
                    <KeycapBadge>Enter</KeycapBadge>
                  </Button>
                </>
              )}
            </form>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Quick Conjugation Peek Sheet */}
      <AnimatePresence>
        {peekOpen && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            className="rounded-3xl border border-primary/25 bg-white/95 p-5 shadow-lg backdrop-blur-xl dark:bg-[#121D19]/95"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-base font-semibold text-foreground">
                  {currentQuestion.verb.infinitive} · {currentQuestion.tenseLabel}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {currentQuestion.verb.croatian} ({currentQuestion.verb.group})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPeekOpen(false)}
                aria-label="Zatvori tablicu"
                className="inline-flex size-8 items-center justify-center rounded-full bg-black/[0.05] text-foreground dark:bg-white/[0.08]"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {VERB_PERSONS.map((person, idx) => {
                const form =
                  currentQuestion.verb.conjugations[currentQuestion.tense]?.[
                    idx
                  ] ?? "—";
                const isTarget = person === currentQuestion.person;
                return (
                  <div
                    key={person}
                    className={cn(
                      "rounded-2xl border px-3 py-2 text-xs",
                      isTarget && checkedResult
                        ? "border-primary/40 bg-primary/10 font-semibold text-primary"
                        : "border-black/[0.06] bg-black/[0.02] dark:border-white/[0.08] dark:bg-white/[0.03]"
                    )}
                  >
                    <span className="text-muted-foreground">{person}: </span>
                    <span className="font-semibold text-foreground">
                      {isTarget && !checkedResult ? "•••" : form}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Bottom Feedback Drawer */}
      <AnimatePresence>
        {checkedResult && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "fixed inset-x-0 bottom-0 z-40 border-t p-4 backdrop-blur-xl sm:p-5",
              checkedResult.isCorrect
                ? "border-emerald-500/30 bg-emerald-50/95 dark:bg-[#0F241C]/95"
                : "border-rose-500/30 bg-rose-50/95 dark:bg-[#261416]/95"
            )}
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
            }}
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {checkedResult.isCorrect ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <XCircle
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400"
                    />
                  )}
                  <div>
                    <p
                      className={cn(
                        "text-sm font-bold",
                        checkedResult.isCorrect
                          ? "text-emerald-800 dark:text-emerald-200"
                          : "text-rose-800 dark:text-rose-200"
                      )}
                    >
                      {checkedResult.isCorrect
                        ? "Točno! +10 XP"
                        : `Netočno · Točan oblik: ${currentQuestion.expectedAnswer}`}
                    </p>
                    {checkedResult.accentWarning && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Pazi na naglasak u riječi ({currentQuestion.expectedAnswer}).
                      </p>
                    )}
                    <p className="mt-1 text-xs font-medium text-foreground">
                      <InteractiveItalianText
                        text={currentQuestion.completedSentence}
                        sentenceHr={currentQuestion.croatianCue}
                        sourceLabel={`Glagoli · ${currentQuestion.verb.infinitive}`}
                      />
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Zašto? </span>
                      {currentQuestion.tip}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speakItalian(currentQuestion.completedSentence, { rate: 0.85 })
                  }
                  aria-label="Poslušaj rečenicu"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-black/[0.1] bg-white/85 text-foreground transition-colors hover:border-primary/40 dark:border-white/[0.15] dark:bg-white/[0.08]"
                >
                  <Volume2 aria-hidden="true" className="size-4" />
                </button>
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleNext}
                className={cn(
                  "min-h-[48px] w-full rounded-2xl font-bold",
                  checkedResult.isCorrect
                    ? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600"
                    : "bg-rose-700 text-white hover:bg-rose-800 dark:bg-rose-600"
                )}
              >
                <span>
                  {currentIdx + 1 >= queue.length ? "Završi trening" : "Nastavi"}
                </span>
                <ArrowRight aria-hidden="true" className="ml-2 size-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
