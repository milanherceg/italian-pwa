"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Loader2,
  Pause,
  Play,
  Repeat1,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { useSettings } from "@/components/providers/SettingsProvider";
import { StoryQuizCard } from "@/components/reader/story-quiz-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  fetchLocalizedStory,
  seedStoryCache,
} from "@/lib/localize-client";
import {
  normalizeLemma,
  type Story,
  type StorySentence,
  type StoryToken,
} from "@/lib/schemas/story";
import {
  completeStoryAndIncrementWordsRead,
  markLemmaKnown,
  saveReaderTokenToSrs,
  updateStoryReadingProgress,
} from "@/lib/study-db";
import {
  speakItalian,
  stopItalianSpeech,
  type TtsPlaybackRate,
} from "@/lib/tts";
import { cn } from "@/lib/utils";

type TranslationMode = "off" | "tap" | "parallel";

interface InteractiveReaderClientProps {
  story: Story;
  wordCount: number;
  coverImage?: string;
  initialSentenceIndex: number;
  initialQuizScore: number | null;
  initialKnownLemmas: string[];
  initialLearningLemmas: string[];
  initialLocalizedStory?: Story | null;
}

interface SelectedTokenContext {
  token: StoryToken;
  sentence: StorySentence;
}

type SentenceSegment =
  | { type: "plain"; text: string }
  | { type: "token"; text: string; token: StoryToken };

function segmentSentenceTokens(
  italian: string,
  tokens: readonly StoryToken[]
): SentenceSegment[] {
  if (tokens.length === 0) {
    return [{ type: "plain", text: italian }];
  }

  const sorted = [...tokens]
    .filter((t) => t.surface.trim().length > 0)
    .sort((a, b) => b.surface.length - a.surface.length);

  const matches: Array<{ start: number; end: number; token: StoryToken }> = [];
  const lower = italian.toLowerCase();

  const isWordChar = (ch: string | undefined) =>
    Boolean(ch && /[\p{L}\p{N}]/u.test(ch));

  for (const token of sorted) {
    const target = token.surface.toLowerCase();
    let from = 0;

    while (from < lower.length) {
      const idx = lower.indexOf(target, from);
      if (idx === -1) break;
      const end = idx + target.length;

      // Respect word boundaries so short tokens like 'è' don't match inside longer words
      const prevChar = idx > 0 ? italian[idx - 1] : undefined;
      const nextChar = end < italian.length ? italian[end] : undefined;
      const boundaryStartOk = !isWordChar(target[0]) || !isWordChar(prevChar);
      const boundaryEndOk =
        !isWordChar(target[target.length - 1]) || !isWordChar(nextChar);

      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (boundaryStartOk && boundaryEndOk && !overlaps) {
        matches.push({ start: idx, end, token });
        break;
      }

      from = idx + 1;
    }
  }

  if (matches.length === 0) {
    return [{ type: "plain", text: italian }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: SentenceSegment[] = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start > cursor) {
      segments.push({ type: "plain", text: italian.slice(cursor, m.start) });
    }
    segments.push({
      type: "token",
      text: italian.slice(m.start, m.end),
      token: m.token,
    });
    cursor = m.end;
  }
  if (cursor < italian.length) {
    segments.push({ type: "plain", text: italian.slice(cursor) });
  }
  return segments;
}

export function InteractiveReaderClient({
  story,
  wordCount,
  coverImage,
  initialSentenceIndex,
  initialQuizScore,
  initialKnownLemmas,
  initialLearningLemmas,
  initialLocalizedStory = null,
}: InteractiveReaderClientProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const { t, lang, hydrated } = useTranslation();

  const [localizedStory, setLocalizedStory] = React.useState<Story | null>(
    initialLocalizedStory
  );
  const [translatingStory, setTranslatingStory] = React.useState(false);
  const [translationError, setTranslationError] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  React.useEffect(() => {
    if (initialLocalizedStory) {
      seedStoryCache("hr", initialLocalizedStory);
    }
  }, [initialLocalizedStory]);

  React.useEffect(() => {
    if (!hydrated) return;
    if (lang !== "hr") {
      setTranslatingStory(false);
      setTranslationError(false);
      return;
    }
    if (localizedStory?.storyId === story.storyId) {
      setTranslatingStory(false);
      setTranslationError(false);
      return;
    }

    const controller = new AbortController();
    setTranslatingStory(true);
    setTranslationError(false);

    fetchLocalizedStory(story.storyId, "hr", controller.signal)
      .then((tr) => {
        if (!controller.signal.aborted) {
          setLocalizedStory(tr);
          setTranslationError(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setTranslationError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTranslatingStory(false);
      });

    return () => {
      controller.abort();
    };
  }, [hydrated, lang, story.storyId, localizedStory?.storyId, retryNonce]);

  const activeStory =
    lang === "hr" && localizedStory?.storyId === story.storyId
      ? localizedStory
      : story;

  const maxIndex = Math.max(0, activeStory.sentences.length - 1);
  const clampedStart = Math.min(maxIndex, Math.max(0, initialSentenceIndex));

  const [translationMode, setTranslationMode] =
    React.useState<TranslationMode>(settings.readerTranslationMode);
  const [tappedTranslations, setTappedTranslations] = React.useState<
    Record<number, boolean>
  >({});

  const [activeSentenceIndex, setActiveSentenceIndex] =
    React.useState<number>(clampedStart);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [playbackRate, setPlaybackRate] =
    React.useState<TtsPlaybackRate>(1.0);
  const [loopSentence, setLoopSentence] = React.useState(false);

  const [knownLemmas, setKnownLemmas] = React.useState<Set<string>>(
    () => new Set(initialKnownLemmas.map(normalizeLemma).filter(Boolean))
  );
  const [learningLemmas, setLearningLemmas] = React.useState<Set<string>>(
    () => new Set(initialLearningLemmas.map(normalizeLemma).filter(Boolean))
  );

  const [selectedToken, setSelectedToken] =
    React.useState<SelectedTokenContext | null>(null);
  const [drawerError, setDrawerError] = React.useState<string | null>(null);
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const sentenceRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const isPlayingRef = React.useRef(false);
  const loopRef = React.useRef(false);
  const rateRef = React.useRef<TtsPlaybackRate>(1.0);
  const playSessionIdRef = React.useRef(0);
  const loopTimerRef = React.useRef<number | null>(null);
  const wakeLockRef = React.useRef<WakeLockSentinel | null>(null);
  const playFromSentenceRef = React.useRef<
    ((idx: number, overrideRate?: TtsPlaybackRate) => void) | null
  >(null);

  React.useEffect(() => {
    loopRef.current = loopSentence;
  }, [loopSentence]);

  React.useEffect(() => {
    rateRef.current = playbackRate;
  }, [playbackRate]);

  // Screen Wake Lock management while audio is playing
  const acquireWakeLock = React.useCallback(async () => {
    if (
      !settings.keepScreenAwake ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator) ||
      wakeLockRef.current !== null
    ) {
      return;
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
      wakeLockRef.current.addEventListener("release", () => {
        wakeLockRef.current = null;
      });
    } catch {
      // Ignore if wakeLock is disallowed by battery saver or hidden tab
    }
  }, [settings.keepScreenAwake]);

  const releaseWakeLock = React.useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore release errors
      } finally {
        wakeLockRef.current = null;
      }
    }
  }, []);

  React.useEffect(() => {
    if (isPlaying) {
      void acquireWakeLock();
    } else {
      void releaseWakeLock();
    }
  }, [isPlaying, acquireWakeLock, releaseWakeLock]);

  React.useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState === "visible" && isPlayingRef.current) {
        void acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [acquireWakeLock]);

  // Persist initial open / sentence position to story_progress
  React.useEffect(() => {
    void updateStoryReadingProgress(story.storyId, activeSentenceIndex);
  }, [story.storyId, activeSentenceIndex]);

  // Scroll active sentence smoothly into view
  React.useEffect(() => {
    const node = sentenceRefs.current[activeSentenceIndex];
    node?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSentenceIndex]);

  const stopPlayback = React.useCallback(() => {
    playSessionIdRef.current += 1;
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    stopItalianSpeech();
  }, []);

  React.useEffect(() => {
    return () => {
      stopPlayback();
      void releaseWakeLock();
    };
  }, [stopPlayback, releaseWakeLock]);

  const playFromSentence = React.useCallback(
    (indexToPlay: number, overrideRate?: TtsPlaybackRate) => {
      const sentence = story.sentences[indexToPlay];
      if (!sentence) {
        stopPlayback();
        return;
      }

      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }

      const sessionToken = ++playSessionIdRef.current;
      isPlayingRef.current = true;
      setIsPlaying(true);
      setActiveSentenceIndex(indexToPlay);

      const rateToUse = overrideRate ?? rateRef.current;

      speakItalian(sentence.italian, {
        rate: rateToUse,
        onEnd: () => {
          if (
            !isPlayingRef.current ||
            playSessionIdRef.current !== sessionToken
          ) {
            return;
          }

          if (loopRef.current) {
            loopTimerRef.current = window.setTimeout(() => {
              if (
                isPlayingRef.current &&
                playSessionIdRef.current === sessionToken
              ) {
                playFromSentenceRef.current?.(indexToPlay);
              }
            }, 350);
            return;
          }

          const nextIdx = indexToPlay + 1;
          if (nextIdx < story.sentences.length) {
            playFromSentenceRef.current?.(nextIdx);
          } else {
            stopPlayback();
          }
        },
        onError: () => {
          if (playSessionIdRef.current === sessionToken) {
            stopPlayback();
          }
        },
      });
    },
    [story.sentences, stopPlayback]
  );

  React.useEffect(() => {
    playFromSentenceRef.current = playFromSentence;
  }, [playFromSentence]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      playFromSentence(activeSentenceIndex);
    }
  };

  const handleStepSentence = (delta: -1 | 1) => {
    const nextIdx = Math.min(maxIndex, Math.max(0, activeSentenceIndex + delta));
    setActiveSentenceIndex(nextIdx);
    if (isPlaying) {
      playFromSentence(nextIdx);
    }
  };

  useKeyboardShortcuts((event) => {
    if (event.key === " ") {
      event.preventDefault();
      handleTogglePlay();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (activeSentenceIndex > 0) handleStepSentence(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (activeSentenceIndex < maxIndex) handleStepSentence(1);
    } else if (event.key.toLowerCase() === "l") {
      event.preventDefault();
      setLoopSentence((prev) => !prev);
    }
  });

  const handleToggleSpeed = () => {
    const nextRate: TtsPlaybackRate = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    rateRef.current = nextRate;
    if (isPlaying) {
      playFromSentence(activeSentenceIndex, nextRate);
    }
  };

  const handleNavigate = (destination: "/reader" | "/today") => {
    stopPlayback();
    void releaseWakeLock();
    router.push(destination);
    router.refresh();
  };

  const selectedNormLemma = selectedToken
    ? normalizeLemma(selectedToken.token.lemma || selectedToken.token.surface)
    : "";
  const isSelectedKnown = Boolean(
    selectedNormLemma && knownLemmas.has(selectedNormLemma)
  );
  const isSelectedInSrs = Boolean(
    selectedNormLemma && learningLemmas.has(selectedNormLemma)
  );

  const handleOptimisticSaveToSrs = async () => {
    if (!selectedToken || !selectedNormLemma || isSelectedInSrs) return;
    setDrawerError(null);

    const prevLearning = new Set(learningLemmas);
    setLearningLemmas((prev) => new Set(prev).add(selectedNormLemma));

    try {
      const baseSentence = story.sentences[selectedToken.sentence.index];
      const baseToken = baseSentence?.tokens.find(
        (tok) =>
          tok.surface.toLowerCase() ===
            selectedToken.token.surface.toLowerCase() ||
          normalizeLemma(tok.lemma || tok.surface) === selectedNormLemma
      );

      await saveReaderTokenToSrs({
        lemma: selectedNormLemma,
        surface: selectedToken.token.surface,
        contextualMeaning: selectedToken.token.contextualMeaning,
        englishMeaning: baseToken?.contextualMeaning,
        contextSentence: selectedToken.sentence.italian,
        grammarNote: selectedToken.token.grammarNote,
        nativeLanguage: lang,
      });
    } catch (err) {
      setLearningLemmas(prevLearning);
      setDrawerError(
        err instanceof Error ? err.message : "Could not save word to SRS."
      );
    }
  };

  const handleOptimisticMarkKnown = async () => {
    if (!selectedToken || !selectedNormLemma || isSelectedKnown) return;
    setDrawerError(null);

    const prevKnown = new Set(knownLemmas);
    setKnownLemmas((prev) => new Set(prev).add(selectedNormLemma));

    try {
      await markLemmaKnown(selectedNormLemma);
    } catch (err) {
      setKnownLemmas(prevKnown);
      setDrawerError(
        err instanceof Error ? err.message : "Could not mark word as known."
      );
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Focus Header */}
      <header
        className="shrink-0 border-b border-black/5 bg-[#F8F7F4]/80 px-4 pb-3 backdrop-blur-xl backdrop-saturate-150 sm:px-6 dark:border-white/10 dark:bg-[#141413]/80"
        style={{
          paddingTop:
            "max(0.75rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))",
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-2.5 lg:min-w-0 lg:flex-1">
            <button
              type="button"
              onClick={() => handleNavigate("/reader")}
              aria-label="Back to Reader Library"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </button>

            <div className="min-w-0 flex-1 text-center lg:text-left">
              <h1
                lang="it"
                className="truncate font-serif text-base font-semibold text-foreground lg:text-lg"
              >
                {story.title}
              </h1>
              <div className="text-[11px] text-muted-foreground">
                {activeStory.topicTag} · {wordCount} {t.common.words}
              </div>
            </div>

            <Badge variant="accent" className="shrink-0">
              {story.cefrLevel}
            </Badge>
          </div>

          {/* Translation Mode Segmented Control: Off | Tap | Parallel */}
          <div className="flex items-center justify-between gap-2 lg:shrink-0">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.reader.translationLabel}:
            </span>
            <div
              role="group"
              aria-label={t.reader.translationLabel}
              className="inline-grid grid-cols-3 gap-1 rounded-lg border border-border/80 bg-secondary p-0.5"
            >
              {(
                [
                  { id: "off", label: t.reader.modeOff },
                  { id: "tap", label: t.reader.modeTap },
                  { id: "parallel", label: t.reader.modeParallel },
                ] as const
              ).map((mode) => {
                const active = translationMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTranslationMode(mode.id)}
                    className={cn(
                      "min-h-9 min-w-14 rounded-md px-2.5 text-xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:min-w-15",
                      active
                        ? "bg-card font-semibold text-primary shadow-xs"
                        : "font-medium text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Scrollable Reading Canvas (2-col Split Pane on Desktop lg:) */}
      <div
        className="flex-1 overflow-y-auto overscroll-contain px-4 pt-5 sm:px-6 lg:pt-8"
        style={{
          paddingBottom:
            "calc(6rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          {/* Left Column: Editorial Reading Surface + Quiz */}
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 lg:mx-0">
            {/* Minimalist Underline Status Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-card/75 px-3.5 py-2 text-[11px] text-muted-foreground">
              <span>Tap any word for audio &amp; SRS</span>
              <div className="flex items-center gap-3">
                <span className="border-b border-dashed border-muted-foreground/65 pb-0.5">
                  New
                </span>
                <span className="border-b-2 border-solid border-amber-600/75 pb-0.5 text-foreground/90">
                  Learning
                </span>
                <span className="pb-0.5 text-foreground">Known</span>
              </div>
            </div>

            {/* Story Reading Surface (Editorial Serif Prose) */}
            <article className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(28,31,29,0.04)] sm:p-7">
              {coverImage && (
                <div className="mb-1 overflow-hidden rounded-xl border border-border/70 bg-secondary/35">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImage}
                    alt=""
                    className="h-36 w-full object-cover sm:h-44"
                  />
                </div>
              )}
              <header className="mb-2 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <span>{activeStory.topicTag}</span>
                  <span>·</span>
                  <span>CEFR {story.cefrLevel}</span>
                </div>
                <h2
                  lang="it"
                  className="mt-1.5 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
                >
                  {story.title}
                </h2>
              </header>

              {translatingStory && (
                <div className="inline-flex items-center gap-2 self-start rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-xs">
                  <Loader2
                    aria-hidden="true"
                    className="size-3.5 animate-spin text-primary"
                  />
                  <span>{t.reader.translatingHint}</span>
                </div>
              )}

              {translationError && !translatingStory && lang === "hr" && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2 text-xs text-destructive"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    <span>{t.common.translationFailed}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRetryNonce((n) => n + 1)}
                    className="rounded-lg border border-destructive/40 bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    {t.common.retry}
                  </button>
                </div>
              )}

              {activeStory.sentences.map((sentence) => {
                const isActive = activeSentenceIndex === sentence.index;
                const segments = segmentSentenceTokens(
                  sentence.italian,
                  sentence.tokens
                );
                const showEnglish =
                  translationMode === "parallel" ||
                  (translationMode === "tap" &&
                    Boolean(tappedTranslations[sentence.index]));

                return (
                  <div
                    key={sentence.index}
                    ref={(el) => {
                      sentenceRefs.current[sentence.index] = el;
                    }}
                    onClick={() => {
                      setActiveSentenceIndex(sentence.index);
                      if (translationMode === "tap") {
                        setTappedTranslations((prev) => ({
                          ...prev,
                          [sentence.index]: !prev[sentence.index],
                        }));
                      }
                    }}
                    className={cn(
                      "rounded-xl px-3.5 py-2.5 transition-colors",
                      isActive
                        ? "bg-accent/70 ring-1 ring-primary/20"
                        : "hover:bg-secondary/45",
                      translationMode === "tap" && "cursor-pointer"
                    )}
                  >
                    <p
                      lang="it"
                      className={cn(
                        "font-serif leading-[1.7] text-foreground",
                        settings.readerFontSize === "xl"
                          ? "text-[22px]"
                          : settings.readerFontSize === "large"
                            ? "text-[20px]"
                            : "text-[18px]"
                      )}
                    >
                      {segments.map((seg, sIdx) => {
                        if (seg.type === "plain") {
                          return (
                            <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                          );
                        }

                        const lemmaKey = normalizeLemma(
                          seg.token.lemma || seg.token.surface
                        );
                        const isKnown = knownLemmas.has(lemmaKey);
                        const isLearning =
                          !isKnown && learningLemmas.has(lemmaKey);

                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isPlaying) {
                                stopPlayback();
                              }
                              setActiveSentenceIndex(sentence.index);
                              setDrawerError(null);
                              setSelectedToken({
                                token: seg.token,
                                sentence,
                              });
                            }}
                            className={cn(
                              "inline min-h-0 min-w-0 rounded-xs px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              isKnown && "hover:bg-secondary/80",
                              isLearning &&
                                "border-b-2 border-solid border-amber-600/75 hover:bg-amber-500/10",
                              !isKnown &&
                                !isLearning &&
                                "border-b border-dashed border-muted-foreground/60 hover:border-primary hover:bg-accent/60"
                            )}
                          >
                            {seg.text}
                          </button>
                        );
                      })}
                    </p>

                    {showEnglish && (
                      <p className="mt-1.5 font-sans text-xs leading-relaxed text-muted-foreground">
                        {sentence.english}
                      </p>
                    )}
                  </div>
                );
              })}
            </article>

            {/* End-of-Story Comprehension Quiz */}
            <StoryQuizCard
              questions={activeStory.comprehensionQuestions}
              wordCount={wordCount}
              initialQuizScore={initialQuizScore}
              onQuizCompleted={async (quizScore) => {
                stopPlayback();
                await completeStoryAndIncrementWordsRead({
                  storyId: story.storyId,
                  lastSentenceIndex: maxIndex,
                  quizScore,
                  wordCount,
                });
              }}
              onNavigate={handleNavigate}
            />
          </div>

          {/* Right Column (Desktop lg:): Sticky Word & Sentence Inspector */}
          <aside
            aria-label="Word and sentence inspector"
            className="hidden lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-4"
          >
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(28,31,29,0.04)]">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Word Inspector
                </span>
                {selectedToken && (
                  <button
                    type="button"
                    onClick={() => setSelectedToken(null)}
                    className="min-h-0 min-w-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>

              {selectedToken ? (
                <div className="mt-4 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3
                        lang="it"
                        className="font-serif text-2xl font-semibold tracking-tight text-foreground"
                      >
                        {selectedToken.token.surface}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {selectedToken.token.lemma} ·{" "}
                        {selectedToken.token.grammarNote}
                      </p>
                    </div>
                    <AudioButton
                      text={selectedToken.token.surface}
                      showSlowButton={false}
                    />
                  </div>

                  <div className="rounded-xl border border-border/80 bg-secondary/45 p-3.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Contextual Meaning
                    </span>
                    <p className="mt-0.5 text-base font-semibold text-foreground">
                      {selectedToken.token.contextualMeaning}
                    </p>
                  </div>

                  {drawerError && (
                    <p className="text-xs text-destructive" role="alert">
                      {drawerError}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      variant={isSelectedInSrs ? "secondary" : "default"}
                      disabled={isSelectedInSrs}
                      onClick={() => void handleOptimisticSaveToSrs()}
                      className="w-full"
                    >
                      {isSelectedInSrs ? (
                        <>
                          <BookmarkCheck aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus aria-hidden="true" />
                          <span>Save SRS</span>
                        </>
                      )}
                    </Button>

                    <Button
                      variant={isSelectedKnown ? "secondary" : "outline"}
                      disabled={isSelectedKnown}
                      onClick={() => void handleOptimisticMarkKnown()}
                      className="w-full"
                    >
                      <Check aria-hidden="true" />
                      <span>{isSelectedKnown ? "Known" : "Mark Known"}</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Click any word in the Italian text to inspect its dictionary
                  lemma, grammatical note, pronunciation, and save it to your
                  FSRS review deck.
                </p>
              )}
            </div>

            {/* Active Sentence Context Card */}
            {activeStory.sentences[activeSentenceIndex] && (
              <div className="rounded-2xl border border-border/80 bg-card/85 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Sentence {activeSentenceIndex + 1} of{" "}
                    {activeStory.sentences.length}
                  </span>
                  <AudioButton
                    text={activeStory.sentences[activeSentenceIndex]!.italian}
                    showSlowButton={false}
                  />
                </div>
                <p
                  lang="it"
                  className="mt-2.5 font-serif text-base leading-relaxed text-foreground"
                >
                  {activeStory.sentences[activeSentenceIndex]!.italian}
                </p>
                <p className="mt-2 border-t border-border/60 pt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {activeStory.sentences[activeSentenceIndex]!.english}
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Fixed Bottom Audio Dock (68px + safe-area-inset-bottom) */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-[#F8F7F4]/80 shadow-[0_-8px_30px_rgba(28,31,29,0.06)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/80"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
          paddingRight: "env(safe-area-inset-right, 0px)",
        }}
      >
        <div
          role="region"
          aria-label="Story audio player"
          className="mx-auto flex h-[68px] w-full max-w-2xl items-center justify-between gap-2 px-4"
        >
          {/* 0.75x / 1.0x Speed Toggle */}
          <button
            type="button"
            onClick={handleToggleSpeed}
            aria-label={`Playback speed ${playbackRate}x. Tap to toggle.`}
            className="inline-flex min-h-11 min-w-14 items-center justify-center rounded-xl border border-border bg-secondary/75 px-2.5 font-mono text-xs font-semibold text-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {playbackRate === 1.0 ? "1.0×" : "0.75×"}
          </button>

          {/* Prev / Play-Pause / Next Sentence Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeSentenceIndex <= 0}
              onClick={() => handleStepSentence(-1)}
              aria-label="Previous sentence"
              className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <SkipBack aria-hidden="true" className="size-4" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? "Pause story audio" : "Play story audio"}
              className="inline-flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {isPlaying ? (
                <Pause aria-hidden="true" className="size-5 fill-current" />
              ) : (
                <Play aria-hidden="true" className="size-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              disabled={activeSentenceIndex >= maxIndex}
              onClick={() => handleStepSentence(1)}
              aria-label="Next sentence"
              className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <SkipForward aria-hidden="true" className="size-4" />
            </button>
          </div>

          {/* Loop Active Sentence Toggle */}
          <button
            type="button"
            aria-pressed={loopSentence}
            onClick={() => setLoopSentence((prev) => !prev)}
            aria-label="Loop active sentence for shadowing"
            className={cn(
              "inline-flex min-h-11 min-w-14 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              loopSentence
                ? "border-primary bg-accent font-semibold text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Repeat1 aria-hidden="true" className="size-4" />
            <span>Loop</span>
            <kbd className="hidden rounded border border-border bg-secondary px-1 py-0 font-mono text-[9px] text-muted-foreground lg:inline-flex">
              L
            </kbd>
          </button>
        </div>
      </div>

      {/* Token Inspection Bottom Sheet (Mobile < lg Drawer) */}
      <Drawer
        open={!isDesktop && selectedToken !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedToken(null);
        }}
        title={selectedToken?.token.surface ?? ""}
        subtitle={
          selectedToken
            ? `${selectedToken.token.lemma} · ${selectedToken.token.grammarNote}`
            : undefined
        }
        className="min-h-[35dvh]"
      >
        {selectedToken && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-secondary/55 p-3.5">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Contextual Meaning
                </span>
                <p className="mt-0.5 text-base font-semibold text-foreground">
                  {selectedToken.token.contextualMeaning}
                </p>
              </div>
              <AudioButton
                text={selectedToken.token.surface}
                showSlowButton={false}
              />
            </div>

            {drawerError && (
              <p className="text-xs text-destructive" role="alert">
                {drawerError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                variant={isSelectedInSrs ? "secondary" : "default"}
                disabled={isSelectedInSrs}
                onClick={() => void handleOptimisticSaveToSrs()}
                className="min-h-12 w-full"
              >
                {isSelectedInSrs ? (
                  <>
                    <BookmarkCheck aria-hidden="true" />
                    <span>Saved to SRS</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus aria-hidden="true" />
                    <span>Save to SRS</span>
                  </>
                )}
              </Button>

              <Button
                variant={isSelectedKnown ? "secondary" : "outline"}
                disabled={isSelectedKnown}
                onClick={() => void handleOptimisticMarkKnown()}
                className="min-h-12 w-full"
              >
                <Check aria-hidden="true" />
                <span>{isSelectedKnown ? "Marked Known" : "Mark Known"}</span>
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
