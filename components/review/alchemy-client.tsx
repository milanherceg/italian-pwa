"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Keyboard,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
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
import { KeycapBadge } from "@/components/ui/keycap-badge";
import { Progress } from "@/components/ui/progress";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  buildAlchemyChoices,
  DEFINITE_ARTICLES,
  isAlchemyAnswerCorrect,
  PREPOSITION_ALCHEMY_ITEMS,
  PREPOSITION_BASES,
  PREPOSITION_MATRIX,
  PREPOSITION_MEANINGS_HR,
  PRONOUN_ALCHEMY_ITEMS,
  type AlchemyItem,
  type AlchemyMode,
} from "@/lib/curriculum/italian-alchemy";
import { recordWeakSpot } from "@/lib/progress/weak-spots";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

const ROUND_SIZE = 10;

function pickRoundItems(
  pool: readonly AlchemyItem[],
  roundIndex: number
): AlchemyItem[] {
  const arr = [...pool];
  let seed = (roundIndex + 1) * 7919;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr.slice(0, Math.min(ROUND_SIZE, arr.length));
}

export function AlchemyClient({ embedded = false }: { embedded?: boolean }) {
  const { settings } = useSettings();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  const [mode, setMode] = React.useState<AlchemyMode>("prepositions");
  const [inputMode, setInputMode] = React.useState<"choices" | "type">(
    "choices"
  );
  const [showCheatSheet, setShowCheatSheet] = React.useState(false);

  const [roundIndex, setRoundIndex] = React.useState(0);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [selectedAnswer, setSelectedAnswer] = React.useState<string | null>(
    null
  );
  const [typedValue, setTypedValue] = React.useState("");
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [bestStreak, setBestStreak] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [isSpeaking, setIsSpeaking] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement>(null);

  const items = React.useMemo(() => {
    const pool =
      mode === "prepositions"
        ? PREPOSITION_ALCHEMY_ITEMS
        : PRONOUN_ALCHEMY_ITEMS;
    return pickRoundItems(pool, roundIndex);
  }, [mode, roundIndex]);

  const currentItem = items[currentIndex] ?? items[0]!;
  const choices = React.useMemo(
    () => buildAlchemyChoices(currentItem, roundIndex),
    [currentItem, roundIndex]
  );

  const hasAnswered = isCorrect !== null;

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  React.useEffect(() => {
    if (inputMode === "type" && !hasAnswered && !finished) {
      inputRef.current?.focus();
    }
  }, [inputMode, hasAnswered, finished, currentIndex]);

  const playSentenceAudio = React.useCallback(
    (text: string) => {
      if (noAudioMode || !text.trim()) return;
      setIsSpeaking(true);
      speakItalian(text, {
        rate: settings.defaultPlaybackSpeed ?? 0.9,
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [noAudioMode, settings.defaultPlaybackSpeed]
  );

  const resetRound = React.useCallback((nextRoundOffset = 1) => {
    stopItalianSpeech();
    setRoundIndex((prev) => prev + nextRoundOffset);
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setTypedValue("");
    setIsCorrect(null);
    setCorrectCount(0);
    setStreak(0);
    setFinished(false);
  }, []);

  const handleModeChange = React.useCallback(
    (nextMode: AlchemyMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      stopItalianSpeech();
      setCurrentIndex(0);
      setSelectedAnswer(null);
      setTypedValue("");
      setIsCorrect(null);
      setCorrectCount(0);
      setStreak(0);
      setFinished(false);
    },
    [mode]
  );

  const gradeAnswer = React.useCallback(
    (answer: string) => {
      if (hasAnswered || finished) return;
      const ok = isAlchemyAnswerCorrect(currentItem, answer);
      setSelectedAnswer(answer);
      setIsCorrect(ok);

      if (ok) {
        triggerHaptic("correct");
        setCorrectCount((prev) => prev + 1);
        setStreak((prev) => {
          const next = prev + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
        playSentenceAudio(currentItem.fullSentence);
      } else {
        triggerHaptic("error");
        setStreak(0);
        recordWeakSpot({
          category: "gramatika",
          italianTarget: currentItem.target,
          croatianCue: currentItem.croatianTranslation,
          hintOrOptions: choices,
          whyExplanation: currentItem.whyHr,
          sourceLabel:
            mode === "prepositions"
              ? "Alkemija prijedloga"
              : "Alkemija zamjenica",
        });
      }
    },
    [
      choices,
      currentItem,
      finished,
      hasAnswered,
      mode,
      playSentenceAudio,
    ]
  );

  const handleNext = React.useCallback(() => {
    stopItalianSpeech();
    setIsSpeaking(false);
    if (currentIndex + 1 >= items.length) {
      triggerHaptic("complete");
      setFinished(true);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedAnswer(null);
    setTypedValue("");
    setIsCorrect(null);
  }, [currentIndex, items.length]);

  const handleTypedSubmit = React.useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (hasAnswered) {
        handleNext();
        return;
      }
      if (!typedValue.trim()) return;
      gradeAnswer(typedValue);
    },
    [gradeAnswer, handleNext, hasAnswered, typedValue]
  );

  // Keyboard shortcuts: 1-4 (choice mode), Enter (next / submit), Space (audio)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      const targetEl = e.target as HTMLElement | null;
      const isTypingInInput =
        targetEl?.tagName === "INPUT" || targetEl?.tagName === "TEXTAREA";

      if (e.code === "Space" && !isTypingInInput) {
        e.preventDefault();
        playSentenceAudio(
          hasAnswered
            ? currentItem.fullSentence
            : `${currentItem.leftPill} ${currentItem.rightPill}`
        );
        return;
      }

      if (e.key === "Enter" && hasAnswered && !isTypingInInput) {
        e.preventDefault();
        handleNext();
        return;
      }

      if (
        inputMode === "choices" &&
        !hasAnswered &&
        !isTypingInInput &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        const choice = choices[idx];
        if (choice) {
          e.preventDefault();
          gradeAnswer(choice);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    choices,
    currentItem,
    finished,
    gradeAnswer,
    handleNext,
    hasAnswered,
    inputMode,
    playSentenceAudio,
  ]);

  const sentenceParts = React.useMemo(() => {
    const idx = currentItem.sentenceTemplate.indexOf("___");
    if (idx === -1) {
      return { before: currentItem.sentenceTemplate, after: "" };
    }
    return {
      before: currentItem.sentenceTemplate.slice(0, idx),
      after: currentItem.sentenceTemplate.slice(idx + 3),
    };
  }, [currentItem.sentenceTemplate]);

  const progressPercent = finished
    ? 100
    : Math.round(((currentIndex + (hasAnswered ? 1 : 0)) / items.length) * 100);

  return (
    <div
      className={
        embedded
          ? "flex flex-col gap-5"
          : "mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8"
      }
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {!embedded ? (
          <Link
            href="/review"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3.5 text-xs font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/75"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            <span>Natrag na Ponovi</span>
          </Link>
        ) : (
          <span />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={showCheatSheet ? "default" : "outline"}
            size="sm"
            onClick={() => setShowCheatSheet((prev) => !prev)}
            aria-expanded={showCheatSheet}
            className="min-h-9 rounded-full text-xs"
          >
            <BookOpen aria-hidden="true" className="size-3.5" />
            <span>Tablica spajanja</span>
            {showCheatSheet ? (
              <ChevronUp aria-hidden="true" className="size-3.5" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3.5" />
            )}
          </Button>

          <Button
            type="button"
            variant={noAudioMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setNoAudioMode(!noAudioMode)}
            className="min-h-9 rounded-full text-xs"
            aria-label={noAudioMode ? "Uključi zvuk" : "Isključi zvuk"}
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
      </div>

      {/* Header */}
      <header className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent" className="gap-1">
            <Sparkles aria-hidden="true" className="size-3" />
            <span>Jezični laboratorij</span>
          </Badge>
          <Badge variant="secondary">
            {mode === "prepositions" ? "A1–A2 · 36 rečenica" : "B1–B2 · 26 rečenica"}
          </Badge>
        </div>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Alkemija prijedloga i zamjenica
        </h1>
        <p className="text-sm text-muted-foreground">
          Spoji dvije čestice u prirodan talijanski oblik. Svaka pogreška ide
          izravno u tvoje slabe točke za kasnije čišćenje.
        </p>
      </header>

      {/* Expandable Cheat Sheet (Mobile Card Layout) */}
      <AnimatePresence initial={false}>
        {showCheatSheet && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
            aria-label="Tablica spajanja"
          >
            <Card className="border-primary/20 bg-card/95">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Tablica spajanja (Preposizioni articolate &amp; Pronomi)
                </CardTitle>
                <CardDescription className="text-xs">
                  Brzi šalabahter za spajanje prijedloga s određenim članovima i
                  kombinirane zamjenice.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {PREPOSITION_BASES.map((prep) => {
                    const info = PREPOSITION_MEANINGS_HR[prep];
                    return (
                      <div
                        key={prep}
                        className="flex flex-col gap-2 rounded-xl border border-border/75 bg-background/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-sm font-bold text-primary">
                            {info.label}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {info.stemHint}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {DEFINITE_ARTICLES.map((art) => (
                            <span
                              key={art}
                              className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-secondary/45 px-2 py-0.5 text-xs"
                            >
                              <span className="text-muted-foreground">
                                {art}
                              </span>
                              <span className="text-muted-foreground">→</span>
                              <span
                                lang="it"
                                className="font-semibold text-foreground"
                              >
                                {PREPOSITION_MATRIX[prep][art]}
                              </span>
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {info.exampleHr}
                        </p>
                      </div>
                    );
                  })}

                  {/* Combined pronouns quick card */}
                  <div className="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.05] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-sm font-bold text-amber-700 dark:text-amber-300">
                        Spojene zamjenice
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        B1–B2
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {[
                        "mi → me",
                        "ti → te",
                        "ci → ce",
                        "vi → ve",
                        "si → se",
                        "gli / le → glie-",
                      ].map((rule) => (
                        <span
                          key={rule}
                          className="rounded-lg border border-amber-500/25 bg-background/80 px-2 py-0.5 font-mono font-medium text-foreground"
                        >
                          {rule}
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Samo se <strong className="text-foreground">glie-</strong>{" "}
                      uvijek spaja u jednu riječ (<span lang="it">glielo, gliene</span>);
                      ostale ostaju odvojene (<span lang="it">me lo, te ne, ce l&apos;ho</span>).
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Mode & Input Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Način alkemije"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border/80 bg-secondary/45 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "prepositions"}
            onClick={() => handleModeChange("prepositions")}
            className={cn(
              "min-h-10 rounded-xl px-3 text-xs font-semibold transition-all sm:px-4 sm:text-sm",
              mode === "prepositions"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Spojeni prijedlozi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "pronouns"}
            onClick={() => handleModeChange("pronouns")}
            className={cn(
              "min-h-10 rounded-xl px-3 text-xs font-semibold transition-all sm:px-4 sm:text-sm",
              mode === "pronouns"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Spojene zamjenice
          </button>
        </div>

        <div className="flex items-center gap-1.5 self-start rounded-full border border-border/80 bg-card/80 p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setInputMode("choices")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
              inputMode === "choices"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MousePointerClick aria-hidden="true" className="size-3.5" />
            <span>Izbor (1–4)</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode("type")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
              inputMode === "type"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Keyboard aria-hidden="true" className="size-3.5" />
            <span>Upiši sam</span>
          </button>
        </div>
      </div>

      {/* Main Arena or Completion Summary */}
      {finished ? (
        <Card className="border-primary/25 bg-gradient-to-br from-card via-card to-accent/35">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Sparkles aria-hidden="true" className="size-6" />
            </div>
            <CardTitle className="font-serif text-2xl">
              Runda završena!
            </CardTitle>
            <CardDescription>
              Točno riješeno:{" "}
              <strong className="text-foreground">
                {correctCount} / {items.length}
              </strong>{" "}
              ({Math.round((correctCount / items.length) * 100)}%) · Najbolji
              niz: <strong className="text-foreground">{bestStreak}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col justify-center gap-2.5 sm:flex-row">
            <Button
              type="button"
              size="lg"
              onClick={() => resetRound(1)}
              className="gap-2"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Nova runda ({ROUND_SIZE})</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() =>
                handleModeChange(
                  mode === "prepositions" ? "pronouns" : "prepositions"
                )
              }
            >
              <span>
                Prijeđi na{" "}
                {mode === "prepositions"
                  ? "Spojene zamjenice"
                  : "Spojene prijedloge"}
              </span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/80 bg-card shadow-xs">
          <CardHeader className="gap-3 pb-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-mono font-semibold tabular-nums">
                Zadatak {currentIndex + 1} / {items.length}
              </span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                  <Flame aria-hidden="true" className="size-3.5" />
                  Niz: {streak}
                </span>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {currentItem.cefrLevel}
                </Badge>
              </div>
            </div>
            <Progress
              value={progressPercent}
              label={`Napredak runde: ${progressPercent}%`}
              className="h-2"
            />
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            {/* Alchemy Pill Combiner */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border/75 bg-secondary/35 px-4 py-5">
              <span className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {hasAnswered ? "Rezultat spajanja" : "Spoji čestice"}
              </span>

              <AnimatePresence mode="wait">
                {!hasAnswered ? (
                  <motion.div
                    key={`unmerged-${currentItem.id}`}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.88 }}
                    transition={{ type: "spring", stiffness: 360, damping: 24 }}
                    className="flex flex-wrap items-center justify-center gap-3"
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span
                        lang="it"
                        className="inline-flex min-w-16 items-center justify-center rounded-2xl border-2 border-primary/35 bg-card px-4 py-2 font-serif text-xl font-bold text-primary shadow-xs"
                      >
                        {currentItem.leftPill}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {currentItem.leftGlossHr}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="mb-5 text-lg font-bold text-muted-foreground"
                    >
                      +
                    </span>

                    <div className="flex flex-col items-center gap-1">
                      <span
                        lang="it"
                        className="inline-flex min-w-16 items-center justify-center rounded-2xl border-2 border-amber-500/40 bg-card px-4 py-2 font-serif text-xl font-bold text-amber-700 shadow-xs dark:text-amber-300"
                      >
                        {currentItem.rightPill}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {currentItem.rightGlossHr}
                      </span>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`merged-${currentItem.id}`}
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <span
                      lang="it"
                      className={cn(
                        "inline-flex items-center gap-2 rounded-2xl border-2 px-6 py-2.5 font-serif text-2xl font-bold shadow-sm",
                        isCorrect
                          ? "border-emerald-600/45 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/45 dark:text-emerald-200"
                          : "border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-200"
                      )}
                    >
                      <Sparkles aria-hidden="true" className="size-4" />
                      {currentItem.target}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {currentItem.logicFormula}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Sentence with Blank Slot + Audio Button */}
            <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <p
                  lang="it"
                  className="font-serif text-lg leading-relaxed text-foreground sm:text-xl"
                >
                  <InteractiveItalianText
                    text={sentenceParts.before}
                    fullSentence={currentItem.fullSentence}
                    sentenceHr={currentItem.croatianTranslation}
                    sourceLabel="Alkemija riječi"
                  />
                  <span
                    className={cn(
                      "mx-1 inline-flex min-w-16 items-center justify-center rounded-lg border px-2.5 py-0.5 font-sans text-base font-bold transition-colors",
                      !hasAnswered
                        ? "border-dashed border-primary/45 bg-accent/60 text-primary"
                        : isCorrect
                          ? "border-emerald-600/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                          : "border-destructive/40 bg-destructive/10 text-destructive"
                    )}
                  >
                    {hasAnswered ? (
                      <InteractiveItalianText
                        text={currentItem.target}
                        fullSentence={currentItem.fullSentence}
                        sentenceHr={currentItem.croatianTranslation}
                        sourceLabel="Alkemija riječi"
                      />
                    ) : (
                      "___"
                    )}
                  </span>
                  <InteractiveItalianText
                    text={sentenceParts.after}
                    fullSentence={currentItem.fullSentence}
                    sentenceHr={currentItem.croatianTranslation}
                    sourceLabel="Alkemija riječi"
                  />
                </p>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={noAudioMode}
                  onClick={() => playSentenceAudio(currentItem.fullSentence)}
                  aria-label="Poslušaj talijansku rečenicu"
                  className={cn(
                    "shrink-0 rounded-full",
                    isSpeaking && "border-primary text-primary"
                  )}
                >
                  <Volume2 aria-hidden="true" className="size-4" />
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                {currentItem.croatianTranslation}
              </p>
            </div>

            {/* Answer Controls: 4 Choices or Type-in */}
            {inputMode === "choices" ? (
              <div className="grid grid-cols-2 gap-2.5">
                {choices.map((choice, idx) => {
                  const isTarget =
                    choice.toLowerCase() === currentItem.target.toLowerCase();
                  const isSelected = selectedAnswer === choice;

                  let stateClass =
                    "border-border/80 bg-card hover:border-primary/45 hover:bg-accent/50";
                  if (hasAnswered) {
                    if (isTarget) {
                      stateClass =
                        "border-emerald-600/50 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200";
                    } else if (isSelected) {
                      stateClass =
                        "border-destructive/50 bg-destructive/10 text-destructive";
                    } else {
                      stateClass = "border-border/50 bg-card/50 opacity-60";
                    }
                  }

                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => gradeAnswer(choice)}
                      className={cn(
                        "flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all",
                        stateClass
                      )}
                    >
                      <span
                        lang="it"
                        className="font-serif text-base font-semibold sm:text-lg"
                      >
                        {choice}
                      </span>
                      <KeycapBadge className="hidden sm:inline-flex">
                        {idx + 1}
                      </KeycapBadge>
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                onSubmit={handleTypedSubmit}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={typedValue}
                  disabled={hasAnswered}
                  onChange={(e) => setTypedValue(e.target.value)}
                  placeholder="Upiši spojeni oblik (npr. alla, glielo...)"
                  aria-label="Upiši spojeni oblik"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="min-h-12 flex-1 rounded-xl border border-border bg-background px-4 text-base font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {!hasAnswered && (
                  <Button
                    type="submit"
                    size="lg"
                    disabled={!typedValue.trim()}
                    className="min-h-12 px-6"
                  >
                    Provjeri
                  </Button>
                )}
              </form>
            )}

            {/* Feedback & "Zašto?" Explanation */}
            {hasAnswered && (
              <div
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border p-4",
                  isCorrect
                    ? "border-emerald-600/30 bg-emerald-500/[0.07]"
                    : "border-destructive/30 bg-destructive/[0.06]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isCorrect ? (
                      <CheckCircle2
                        aria-hidden="true"
                        className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      />
                    ) : (
                      <XCircle
                        aria-hidden="true"
                        className="size-5 shrink-0 text-destructive"
                      />
                    )}
                    <span className="text-sm font-semibold text-foreground">
                      {isCorrect
                        ? "Točno! Odličan spoj."
                        : `Točan oblik je "${currentItem.target}".`}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  <strong className="text-foreground">Zašto? </strong>
                  {currentItem.whyHr}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="hidden text-[11px] text-muted-foreground sm:inline">
                    <KeycapBadge>Enter</KeycapBadge> za dalje ·{" "}
                    <KeycapBadge>Space</KeycapBadge> za izgovor
                  </span>
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleNext}
                    className="ml-auto gap-2"
                  >
                    <span>
                      {currentIndex + 1 >= items.length
                        ? "Završi rundu"
                        : "Sljedeća"}
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
