"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Dumbbell,
  Headphones,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  WifiOff,
  XCircle,
} from "lucide-react";
import { ExerciseRenderer } from "@/components/lesson/exercises/ExerciseRenderer";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import {
  playCompletionTriad,
  playCorrectChime,
  playErrorThud,
} from "@/lib/audio/sfx";
import { gradeItalianAnswer } from "@/lib/italian/answer-grader";
import type { LessonExercise } from "@/lib/lesson/buildExerciseQueue";
import {
  buildCustomPackExercises,
  deleteCustomPack,
  MAX_CUSTOM_PACKS,
  readCustomPacks,
  saveCustomPack,
  type CustomPack,
  type CustomPackDrill,
  type CustomPackPhrase,
} from "@/lib/review/custom-packs";
import { normalizeLemma } from "@/lib/schemas/story";
import { saveVocabularyCardToSrs } from "@/lib/study-db";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { triggerHaptic } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

const INSPIRATION_CHIPS = [
  "Skijanje u Dolomitima",
  "Poslovni ručak u Milanu",
  "Najam auta i vožnja",
  "Vikend u Veneciji",
  "Upoznavanje prijatelja",
] as const;

export function CustomPacksClient() {
  const { settings } = useSettings();
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  const [scenario, setScenario] = React.useState("");
  const [level, setLevel] = React.useState<CefrLevel>(settings.activeCefrLevel);
  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [packs, setPacks] = React.useState<CustomPack[]>([]);
  const [selectedPackId, setSelectedPackId] = React.useState<string | null>(null);

  // SRS state
  const [savedSrsKeys, setSavedSrsKeys] = React.useState<Set<string>>(() => new Set());
  const [savingAll, setSavingAll] = React.useState(false);
  const [srsToast, setSrsToast] = React.useState<string | null>(null);

  // Drill session state
  const [drillQueue, setDrillQueue] = React.useState<LessonExercise[] | null>(null);
  const [drillIndex, setDrillIndex] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(null);
  const [selectedTokens, setSelectedTokens] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<{
    isCorrect: boolean;
    message: string;
    correctAnswer?: string;
    explanation?: string;
  } | null>(null);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [speakFallbackMode, setSpeakFallbackMode] = React.useState(false);
  const [drillFinished, setDrillFinished] = React.useState(false);

  React.useEffect(() => {
    const loaded = readCustomPacks();
    setPacks(loaded);
    if (loaded.length > 0) {
      setSelectedPackId(loaded[0]!.id);
    }
  }, []);

  React.useEffect(() => {
    setLevel(settings.activeCefrLevel);
  }, [settings.activeCefrLevel]);

  const selectedPack = React.useMemo(
    () => packs.find((p) => p.id === selectedPackId) ?? null,
    [packs, selectedPackId]
  );

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = scenario.trim();
    if (trimmed.length < 3) {
      setError("Upiši situaciju za koju se spremaš (barem 3 znaka).");
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(
        "Trenutno si offline. Za generiranje novog paketa potrebna je internetska veza, ali svi već spremljeni paketi rade offline."
      );
      return;
    }

    setError(null);
    setSrsToast(null);
    setGenerating(true);

    try {
      const res = await fetch("/api/custom-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: trimmed, level }),
      });

      const payload = (await res.json().catch(() => null)) as
        | {
            error?: string;
            title?: string;
            scenarioTag?: string;
            level?: CefrLevel;
            phrases?: CustomPackPhrase[];
            drills?: CustomPackDrill[];
          }
        | null;

      if (!res.ok || !payload || !payload.phrases) {
        throw new Error(
          payload?.error ?? "Generiranje paketa nije uspjelo. Pokušaj ponovno."
        );
      }

      const newPack: CustomPack = {
        id: `cp-${Date.now()}`,
        title: payload.title || trimmed,
        scenarioTag: payload.scenarioTag || "Osobni paket",
        level: payload.level ?? level,
        createdAt: new Date().toISOString(),
        phrases: payload.phrases,
        drills: payload.drills ?? [],
      };

      const updated = saveCustomPack(newPack);
      setPacks(updated);
      setSelectedPackId(newPack.id);
      setScenario("");
      setDrillQueue(null);
      triggerHaptic("correct");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Neočekivana greška pri generiranju paketa."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleDeletePack = (packId: string) => {
    const updated = deleteCustomPack(packId);
    setPacks(updated);
    if (selectedPackId === packId) {
      setSelectedPackId(updated[0]?.id ?? null);
      setDrillQueue(null);
    }
  };

  const handleSavePhraseToSrs = async (phrase: CustomPackPhrase, packTitle: string) => {
    const key = phrase.italian.toLowerCase();
    if (savedSrsKeys.has(key)) return;
    try {
      await saveVocabularyCardToSrs({
        cardType: "vocabulary",
        lemma: normalizeLemma(phrase.italian) || key,
        frontItalian: phrase.italian,
        backEnglish: phrase.croatian,
        exampleIt: phrase.italian,
        exampleHr: phrase.usageNote || phrase.croatian,
        sourceLabel: `Paket: ${packTitle}`,
      });
      setSavedSrsKeys((prev) => new Set(prev).add(key));
      setSrsToast(`Spremljeno: "${phrase.italian}"`);
      triggerHaptic("tap");
    } catch (err) {
      setSrsToast(
        err instanceof Error ? err.message : "Nije moguće spremiti riječ."
      );
    }
  };

  const handleSaveAllToSrs = async (pack: CustomPack) => {
    if (savingAll) return;
    setSavingAll(true);
    setSrsToast(null);
    let added = 0;
    try {
      for (const phrase of pack.phrases) {
        const key = phrase.italian.toLowerCase();
        if (savedSrsKeys.has(key)) continue;
        await saveVocabularyCardToSrs({
          cardType: "vocabulary",
          lemma: normalizeLemma(phrase.italian) || key,
          frontItalian: phrase.italian,
          backEnglish: phrase.croatian,
          exampleIt: phrase.italian,
          exampleHr: phrase.usageNote || phrase.croatian,
          sourceLabel: `Paket: ${pack.title}`,
        });
        setSavedSrsKeys((prev) => new Set(prev).add(key));
        added += 1;
      }
      setSrsToast(
        added > 0
          ? `Dodano ${added} novih fraza u Moje riječi!`
          : "Sve fraze iz ovog paketa već su spremljene."
      );
      triggerHaptic("correct");
    } catch (err) {
      setSrsToast(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti sve fraze."
      );
    } finally {
      setSavingAll(false);
    }
  };

  // --- Drill Session Controls ---
  const startDrillSession = (pack: CustomPack) => {
    const queue = buildCustomPackExercises(pack);
    if (queue.length === 0) return;
    setDrillQueue(queue);
    setDrillIndex(0);
    setSelectedOption(null);
    setSelectedTokens([]);
    setFeedback(null);
    setCorrectCount(0);
    setSpeakFallbackMode(false);
    setDrillFinished(false);
    triggerHaptic("tap");
  };

  const currentExercise = drillQueue?.[drillIndex] ?? null;

  const advanceDrill = () => {
    stopItalianSpeech();
    if (!drillQueue) return;
    if (drillIndex + 1 >= drillQueue.length) {
      setDrillFinished(true);
      playCompletionTriad();
      triggerHaptic("correct");
      return;
    }
    setDrillIndex((i) => i + 1);
    setSelectedOption(null);
    setSelectedTokens([]);
    setFeedback(null);
  };

  const handleCheckAnswer = () => {
    if (!currentExercise || feedback) return;

    if (currentExercise.type === "fill_blank") {
      if (!selectedOption) return;
      const isCorrect =
        selectedOption.trim().toLowerCase() ===
        currentExercise.answer.trim().toLowerCase();
      if (isCorrect) {
        playCorrectChime();
        triggerHaptic("tap");
        setCorrectCount((c) => c + 1);
      } else {
        playErrorThud();
        triggerHaptic("error");
      }
      setFeedback({
        isCorrect,
        message: isCorrect ? "Točno! Odličan odabir." : "Nije sasvim točno.",
        correctAnswer: currentExercise.completedSentence,
        explanation: currentExercise.whyExplanation,
      });
      return;
    }

    if (currentExercise.type === "word_bank") {
      if (selectedTokens.length === 0) return;
      const userSentence = selectedTokens.join(" ");
      const graded = gradeItalianAnswer(
        userSentence,
        currentExercise.targetItalian,
        {
          mode: "typing",
          acceptableVariants: currentExercise.acceptableVariants,
          tolerantAccents: settings.accentGrading === "tolerant",
        }
      );
      if (graded.isCorrect) {
        playCorrectChime();
        triggerHaptic("tap");
        setCorrectCount((c) => c + 1);
      } else {
        playErrorThud();
        triggerHaptic("error");
      }
      setFeedback({
        isCorrect: graded.isCorrect,
        message: graded.isCorrect
          ? "Bravissimo! Rečenica je točno složena."
          : "Pokušaj zapamtiti ovaj redoslijed riječi.",
        correctAnswer: currentExercise.targetItalian,
        explanation: currentExercise.whyExplanation,
      });
    }
  };

  const handleMatchPairsComplete = (mistakes: number) => {
    if (feedback) return;
    const isCorrect = mistakes <= 1;
    playCorrectChime();
    triggerHaptic("tap");
    if (isCorrect) setCorrectCount((c) => c + 1);
    setFeedback({
      isCorrect: true,
      message:
        mistakes === 0
          ? "Savršeno spajanje bez greške!"
          : `Spojeno uz ${mistakes} pogrešku/e.`,
    });
  };

  const handleSpeechEvaluated = (passed: boolean, transcript: string) => {
    if (feedback || !currentExercise || currentExercise.type !== "speak_mic")
      return;
    if (passed) {
      playCorrectChime();
      triggerHaptic("tap");
      setCorrectCount((c) => c + 1);
    } else {
      playErrorThud();
      triggerHaptic("error");
    }
    setFeedback({
      isCorrect: passed,
      message: passed
        ? "Izvrsno izgovoreno!"
        : transcript
          ? `Čuli smo: “${transcript}”`
          : "Pokušaj ponoviti naglas.",
      correctAnswer: currentExercise.targetItalian,
      explanation: currentExercise.whyExplanation,
    });
  };

  // --- Render Drill Mode ---
  if (drillQueue && selectedPack) {
    if (drillFinished) {
      const total = drillQueue.length;
      const pct = Math.round((correctCount / Math.max(1, total)) * 100);
      return (
        <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6">
          <Card className="border-border/80 bg-card p-6 text-center space-y-4">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles aria-hidden="true" className="size-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Paket uvježban!
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedPack.title} · {correctCount}/{total} točno ({pct}%)
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
              <Button
                type="button"
                onClick={() => startDrillSession(selectedPack)}
                className="min-h-11 gap-2"
              >
                <Dumbbell aria-hidden="true" className="size-4" />
                <span>Vježbaj ponovno</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDrillQueue(null)}
                className="min-h-11"
              >
                Natrag na fraze
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    const canCheck =
      !feedback &&
      ((currentExercise?.type === "fill_blank" && Boolean(selectedOption)) ||
        (currentExercise?.type === "word_bank" && selectedTokens.length > 0));

    return (
      <div className="mx-auto w-full max-w-xl px-4 pb-28 pt-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={() => {
              stopItalianSpeech();
              setDrillQueue(null);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            <span>Izađi</span>
          </button>
          <span className="text-xs font-semibold text-muted-foreground">
            {drillIndex + 1} / {drillQueue.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden mb-5">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{
              width: `${Math.round(((drillIndex + 1) / drillQueue.length) * 100)}%`,
            }}
          />
        </div>

        {currentExercise && (
          <ExerciseRenderer
            exercise={currentExercise}
            disabled={Boolean(feedback)}
            selectedOption={selectedOption}
            onSelectOption={setSelectedOption}
            selectedTokens={selectedTokens}
            onChangeTokens={setSelectedTokens}
            onMatchPairsComplete={handleMatchPairsComplete}
            onSpeechEvaluated={handleSpeechEvaluated}
            speakFallbackMode={speakFallbackMode}
            onSwitchSpeakFallback={() => setSpeakFallbackMode(true)}
            noAudioMode={noAudioMode}
            onSwitchNoAudio={() => setNoAudioMode(true)}
          />
        )}

        {/* Check button for fill_blank / word_bank */}
        {!feedback &&
          (currentExercise?.type === "fill_blank" ||
            currentExercise?.type === "word_bank") && (
            <div className="mt-5">
              <Button
                type="button"
                size="lg"
                disabled={!canCheck}
                onClick={handleCheckAnswer}
                className="min-h-12 w-full font-semibold"
              >
                Provjeri odgovor
              </Button>
            </div>
          )}

        {/* Feedback Drawer */}
        {feedback && (
          <div
            className={cn(
              "mt-5 rounded-2xl border p-4 space-y-3",
              feedback.isCorrect
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-destructive/40 bg-destructive/10"
            )}
          >
            <div className="flex items-start gap-2.5">
              {feedback.isCorrect ? (
                <CheckCircle2
                  aria-hidden="true"
                  className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                />
              ) : (
                <XCircle
                  aria-hidden="true"
                  className="size-5 text-destructive shrink-0 mt-0.5"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-bold text-foreground">
                  {feedback.message}
                </p>
                {feedback.correctAnswer && (
                  <p className="text-xs sm:text-sm font-medium text-foreground/90">
                    {feedback.correctAnswer}
                  </p>
                )}
                {feedback.explanation && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {feedback.explanation}
                  </p>
                )}
              </div>
            </div>
            <Button
              type="button"
              size="lg"
              onClick={advanceDrill}
              className="min-h-11 w-full gap-2 font-semibold"
            >
              <span>
                {drillIndex + 1 >= drillQueue.length
                  ? "Završi vježbu"
                  : "Nastavi"}
              </span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/review"
            aria-label="Natrag na ponavljanje"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
              Spremi me za…
            </h1>
            <p className="text-xs text-muted-foreground truncate">
              Osobni mini-paketi za stvarne situacije (spremaju se offline)
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="shrink-0 text-[11px]">
          {packs.length}/{MAX_CUSTOM_PACKS}
        </Badge>
      </div>

      {/* Generator Card */}
      <Card className="border-border/80 bg-card p-4 sm:p-5 mb-6">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label
              htmlFor="scenario-input"
              className="block text-sm font-semibold text-foreground mb-1.5"
            >
              Za što se spremaš?
            </label>
            <input
              id="scenario-input"
              type="text"
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              maxLength={160}
              disabled={generating}
              placeholder="npr. Skijanje u Dolomitima, razgovor za posao…"
              className="min-h-11 w-full rounded-xl border border-border/80 bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* Inspiration Chips */}
          <div className="flex flex-wrap gap-1.5">
            {INSPIRATION_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={generating}
                onClick={() => setScenario(chip)}
                className="rounded-full border border-border/80 bg-muted/50 px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-primary/10 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* CEFR Level + Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground mr-1">
                Razina:
              </span>
              {CEFR_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={generating}
                  onClick={() => setLevel(lvl)}
                  className={cn(
                    "min-h-9 min-w-10 rounded-lg border px-2.5 text-xs font-bold transition-colors",
                    level === lvl
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/80 bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={generating || scenario.trim().length < 3}
              className="min-h-11 gap-2 font-semibold"
            >
              {generating ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden="true" className="size-4" />
              )}
              <span>{generating ? "Stvaram paket…" : "Generiraj paket"}</span>
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
            >
              <WifiOff aria-hidden="true" className="size-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>
      </Card>

      {/* Saved Packs List */}
      {packs.length === 0 ? (
        <Card className="border-dashed border-border/80 bg-card/50 p-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            Još nemaš spremljenih mini-paketa
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Odaberi jedan od prijedloga iznad ili upiši vlastitu situaciju. Jednom generiran paket ostaje spremljen offline.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Pack selector pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {packs.map((pack) => {
              const isSelected = pack.id === selectedPackId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    setSelectedPackId(pack.id);
                    setSrsToast(null);
                  }}
                  className={cn(
                    "shrink-0 rounded-xl border px-3.5 py-2 text-left transition-colors min-h-11",
                    isSelected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold max-w-[160px] truncate">
                      {pack.title}
                    </span>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {pack.level}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {pack.scenarioTag} · {pack.phrases.length} fraza
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Pack Detail */}
          {selectedPack && (
            <div className="space-y-4">
              <Card className="border-border/80 bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent">{selectedPack.level}</Badge>
                      <Badge variant="secondary">{selectedPack.scenarioTag}</Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-foreground break-words">
                      {selectedPack.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    aria-label="Obriši paket"
                    onClick={() => handleDeletePack(selectedPack.id)}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>

                {/* Pack Action Buttons */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Button
                    type="button"
                    onClick={() => startDrillSession(selectedPack)}
                    className="min-h-11 gap-2 font-semibold"
                  >
                    <Dumbbell aria-hidden="true" className="size-4" />
                    <span>Vježbaj paket</span>
                  </Button>

                  <Link
                    href={`/review/hands-free?packId=${encodeURIComponent(
                      selectedPack.id
                    )}`}
                    className="w-full"
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-11 w-full gap-2 font-semibold"
                    >
                      <Headphones aria-hidden="true" className="size-4" />
                      <span>Slušaj u hodu</span>
                    </Button>
                  </Link>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingAll}
                    onClick={() => void handleSaveAllToSrs(selectedPack)}
                    className="min-h-11 gap-2 font-semibold"
                  >
                    {savingAll ? (
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                    ) : (
                      <Plus aria-hidden="true" className="size-4" />
                    )}
                    <span>Dodaj sve riječi</span>
                  </Button>
                </div>

                {srsToast && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                    <span>{srsToast}</span>
                  </div>
                )}
              </Card>

              {/* 12 Phrases List */}
              <div className="grid gap-2.5">
                {selectedPack.phrases.map((phrase, idx) => {
                  const key = phrase.italian.toLowerCase();
                  const isSaved = savedSrsKeys.has(key);

                  return (
                    <Card
                      key={`${selectedPack.id}-ph-${idx}`}
                      className="border-border/80 bg-card p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-bold text-foreground break-words">
                            {phrase.italian}
                          </p>
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {phrase.croatian}
                          </p>
                        </div>
                      </div>

                      {phrase.variant && (
                        <p className="mt-1.5 text-xs font-medium text-primary">
                          {phrase.variant}
                        </p>
                      )}

                      {phrase.usageNote && (
                        <p className="mt-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground leading-relaxed">
                          {phrase.usageNote}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            speakItalian(phrase.italian, {
                              rate: settings.defaultPlaybackSpeed,
                            })
                          }
                          className="min-h-10 gap-1.5 text-xs font-semibold"
                        >
                          <Volume2 aria-hidden="true" className="size-3.5" />
                          <span>Poslušaj</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant={isSaved ? "ghost" : "outline"}
                          disabled={isSaved}
                          onClick={() =>
                            void handleSavePhraseToSrs(
                              phrase,
                              selectedPack.title
                            )
                          }
                          className="min-h-10 gap-1.5 text-xs font-semibold ml-auto"
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck
                                aria-hidden="true"
                                className="size-3.5 text-emerald-600 dark:text-emerald-400"
                              />
                              <span>Spremljeno ✓</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus
                                aria-hidden="true"
                                className="size-3.5"
                              />
                              <span>Spremi riječ</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
