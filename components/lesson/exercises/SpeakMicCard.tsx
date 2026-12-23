"use client";

import * as React from "react";
import { Keyboard, Mic, MicOff, RotateCcw, Volume2 } from "lucide-react";
import { playTilePop } from "@/lib/audio/sfx";
import { triggerHaptic } from "@/lib/ui/haptics";
import {
  evaluateSpokenItalian,
  type SpeakMicExercise,
  type SpeechEvalResult,
} from "@/lib/lesson/buildExerciseQueue";
import { speakItalian } from "@/lib/audio/italian-tts";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { cn } from "@/lib/utils";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionAlternativeLike> {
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

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface SpeakMicCardProps {
  exercise: SpeakMicExercise;
  disabled: boolean;
  onSpeechEvaluated: (passed: boolean, transcript: string) => void;
  onFallbackSelectionChange: (selectedTokens: string[]) => void;
  fallbackMode: boolean;
  onSwitchToFallback: (reason?: string) => void;
}

export function SpeakMicCard({
  exercise,
  disabled,
  onSpeechEvaluated,
  onFallbackSelectionChange,
  fallbackMode,
  onSwitchToFallback,
}: SpeakMicCardProps) {
  const [isListening, setIsListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState("");
  const [evalResult, setEvalResult] = React.useState<SpeechEvalResult | null>(
    null
  );
  const [micUnsupportedNotice, setMicUnsupportedNotice] = React.useState<
    string | null
  >(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(
    null
  );
  const latestTranscriptRef = React.useRef<string>("");
  const latestAlternativesRef = React.useRef<string[]>([]);
  const evaluatedCurrentTurnRef = React.useRef<boolean>(false);

  // Fallback word_bank state
  const [chosenIndices, setChosenIndices] = React.useState<number[]>([]);

  React.useEffect(() => {
    setIsListening(false);
    setTranscript("");
    setEvalResult(null);
    setMicUnsupportedNotice(null);
    setChosenIndices([]);
    latestTranscriptRef.current = "";
    latestAlternativesRef.current = [];
    evaluatedCurrentTurnRef.current = false;
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, [exercise.id]);

  React.useEffect(() => {
    if (!getSpeechRecognitionCtor() && !fallbackMode) {
      const msg =
        "Preglednik ne podržava glasovno prepoznavanje — prebačeno na slaganje riječi.";
      setMicUnsupportedNotice(msg);
      onSwitchToFallback(msg);
    }
  }, [fallbackMode, onSwitchToFallback]);

  const startListening = () => {
    if (disabled || isListening) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onSwitchToFallback("Mikrofon nije podržan u ovom pregledniku.");
      return;
    }

    playTilePop();
    triggerHaptic("tap");
    setTranscript("");
    setEvalResult(null);
    latestTranscriptRef.current = "";
    latestAlternativesRef.current = [];
    evaluatedCurrentTurnRef.current = false;

    const recognition = new Ctor();
    recognition.lang = "it-IT";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;

    const evaluateBestAlternative = (
      primaryText: string,
      alternatives: string[]
    ): { bestEval: SpeechEvalResult; bestText: string } => {
      const candidates = Array.from(
        new Set([primaryText, ...alternatives].map((s) => s.trim()).filter(Boolean))
      );
      let bestEval = evaluateSpokenItalian(
        primaryText,
        exercise.targetItalian,
        exercise.acceptableVariants
      );
      let bestText = primaryText;

      for (const cand of candidates) {
        const res = evaluateSpokenItalian(
          cand,
          exercise.targetItalian,
          exercise.acceptableVariants
        );
        if (res.passed && (!bestEval.passed || res.similarity > bestEval.similarity)) {
          bestEval = res;
          bestText = cand;
        } else if (!bestEval.passed && res.similarity > bestEval.similarity) {
          bestEval = res;
          bestText = cand;
        }
      }
      return { bestEval, bestText };
    };

    const finalizeIfNeeded = () => {
      if (evaluatedCurrentTurnRef.current) return;
      const latestText = latestTranscriptRef.current.trim();
      if (!latestText) return;
      evaluatedCurrentTurnRef.current = true;
      const { bestEval, bestText } = evaluateBestAlternative(
        latestText,
        latestAlternativesRef.current
      );
      setTranscript(bestText);
      setEvalResult(bestEval);
      onSpeechEvaluated(bestEval.passed, bestText);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let combinedPrimary = "";
      const altCount = 3;
      const altBuffers = ["", "", ""];

      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const first = res[0]?.transcript ?? "";
        combinedPrimary += (combinedPrimary ? " " : "") + first.trim();
        for (let a = 0; a < altCount; a++) {
          const alt = res[a]?.transcript ?? first;
          altBuffers[a] += (altBuffers[a] ? " " : "") + alt.trim();
        }
      }

      const primary = combinedPrimary.trim();
      latestTranscriptRef.current = primary;
      latestAlternativesRef.current = altBuffers
        .map((s) => s.trim())
        .filter(Boolean);

      if (primary) {
        const { bestEval, bestText } = evaluateBestAlternative(
          primary,
          latestAlternativesRef.current
        );
        setTranscript(bestText);
        setEvalResult(bestEval);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setIsListening(false);
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed" ||
        event.error === "audio-capture"
      ) {
        onSwitchToFallback(
          "Pristup mikrofonu nije dostupan — prebaci se na slaganje rečenice."
        );
      } else {
        finalizeIfNeeded();
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      finalizeIfNeeded();
    };

    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      onSwitchToFallback("Nije moguće pokrenuti mikrofon.");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const handleToggleBankToken = (idx: number) => {
    if (disabled) return;
    playTilePop();
    const next = chosenIndices.includes(idx)
      ? chosenIndices.filter((i) => i !== idx)
      : [...chosenIndices, idx];
    setChosenIndices(next);
    onFallbackSelectionChange(next.map((i) => exercise.fallbackBankTokens[i]));
  };

  if (fallbackMode) {
    return (
      <div className="space-y-4">
        {micUnsupportedNotice && (
          <div className="rounded-xl border border-border bg-secondary/60 px-3.5 py-2 text-xs text-muted-foreground">
            {micUnsupportedNotice}
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
              <Keyboard aria-hidden="true" className="size-3.5" />
              <span>Složi odgovor bez mikrofona</span>
            </span>
          </div>
          <p className="mt-3 text-lg font-semibold leading-snug text-foreground">
            {exercise.sampleAnswerHr || exercise.cueCroatian}
          </p>
        </div>

        {/* Answer Tray */}
        <div className="min-h-16 rounded-2xl border-2 border-dashed border-border bg-secondary/35 p-3">
          {chosenIndices.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted-foreground">
              Dodirni riječi ispod da složiš talijansku rečenicu
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {chosenIndices.map((bankIdx) => (
                <button
                  key={`tray-${bankIdx}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleToggleBankToken(bankIdx)}
                  lang="it"
                  className="inline-flex min-h-11 items-center rounded-xl border border-primary/40 border-b-4 bg-card px-3.5 text-sm font-semibold text-foreground shadow-xs transition-all active:translate-y-0.5"
                >
                  {exercise.fallbackBankTokens[bankIdx]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Word Bank */}
        <div className="flex flex-wrap justify-center gap-2">
          {exercise.fallbackBankTokens.map((token, idx) => {
            const isUsed = chosenIndices.includes(idx);
            return (
              <button
                key={`bank-${idx}`}
                type="button"
                disabled={disabled || isUsed}
                onClick={() => handleToggleBankToken(idx)}
                lang="it"
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl border border-b-4 px-3.5 text-sm font-semibold transition-all",
                  isUsed
                    ? "border-border/40 bg-secondary/40 text-transparent select-none"
                    : "border-border bg-card text-foreground shadow-xs hover:border-primary/40 hover:bg-accent/40 active:translate-y-0.5"
                )}
              >
                {token}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">
            <Mic aria-hidden="true" className="size-3.5" />
            <span>Govorna vježba</span>
          </span>
          <button
            type="button"
            onClick={() => speakItalian(exercise.targetItalian, { rate: 0.85 })}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <Volume2 aria-hidden="true" className="size-4 text-primary" />
            <span>Poslušaj uzor</span>
          </button>
        </div>

        <p className="mt-3 text-lg font-semibold leading-snug text-foreground sm:text-xl">
          {exercise.cueCroatian}
        </p>

        {/* Target words with live match highlighting */}
        <div className="mt-3 flex flex-wrap gap-1.5" lang="it">
          {(evalResult?.targetWords ?? exercise.targetItalian.split(/\s+/)).map(
            (word, idx) => {
              const isMatched = evalResult?.matchedWords[idx];
              return (
                <span
                  key={idx}
                  className={cn(
                    "rounded-lg px-2 py-0.5 text-sm font-medium transition-colors",
                    isMatched
                      ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                      : "bg-secondary/70 text-muted-foreground"
                  )}
                >
                  <InteractiveItalianText
                    text={word}
                    fullSentence={exercise.targetItalian}
                    sentenceHr={exercise.cueCroatian}
                  />
                </span>
              );
            }
          )}
        </div>
      </div>

      {/* Pulsing Mic Action Area */}
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/80 bg-secondary/35 p-6">
        <button
          type="button"
          disabled={disabled}
          onClick={isListening ? stopListening : startListening}
          aria-label={
            isListening ? "Zaustavi snimanje glasa" : "Pokreni snimanje glasa"
          }
          className={cn(
            "relative flex size-20 items-center justify-center rounded-full border-b-4 transition-all active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isListening
              ? "border-rose-700 bg-rose-600 text-white shadow-lg"
              : "border-emerald-900/40 bg-primary text-primary-foreground shadow-md hover:brightness-110"
          )}
        >
          {isListening && (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-ping rounded-full bg-rose-500/40"
            />
          )}
          {isListening ? (
            <MicOff aria-hidden="true" className="relative size-8" />
          ) : (
            <Mic aria-hidden="true" className="relative size-8" />
          )}
        </button>

        <div className="text-center">
          <p className="text-sm font-semibold text-foreground">
            {isListening
              ? "Slušam… Izgovori rečenicu na talijanskom"
              : transcript
                ? "Dodirni mikrofon za novi pokušaj"
                : "Dodirni mikrofon i reci na talijanskom"}
          </p>
          {transcript && (
            <p
              className="mt-1.5 rounded-xl bg-card px-3.5 py-2 text-sm font-medium text-foreground shadow-xs"
              lang="it"
            >
              “{transcript}”
              {evalResult && (
                <span className="ml-2 font-mono text-xs text-muted-foreground">
                  ({evalResult.similarity}%)
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {transcript && !disabled && (
            <button
              type="button"
              onClick={startListening}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-accent"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Ponovi</span>
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSwitchToFallback()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <MicOff aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Ne mogu sada pričati</span>
          </button>
        </div>
      </div>
    </div>
  );
}
