"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Languages,
  Loader2,
  Play,
  Volume2,
  X,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useWordInspector } from "@/components/word-inspector/GlobalWordInspector";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { StoryAudioBar } from "@/components/reader/story-audio-bar";
import { StoryQuizCard } from "@/components/reader/story-quiz-card";
import {
  StoryVocabularyCard,
  type StoryVocabularyItem,
} from "@/components/reader/story-vocabulary-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import { useStoryAudio } from "@/lib/hooks/useStoryAudio";
import {
  normalizeLemma,
  type Story,
  type StorySentence,
  type StoryToken,
} from "@/lib/schemas/story";
import {
  getStorySentenceHr,
  getTokenMeaningHr,
} from "@/lib/lesson/croatian-fields";
import {
  completeDialogueLocal,
  getDialogueProgress,
  updateDialogueReadingProgressLocal,
} from "@/lib/curriculum/dialogue-progress";
import type { DialogueSpeakerMeta } from "@/lib/curriculum/mini-dialogues";
import {
  completeStoryAndIncrementWordsRead,
  saveReaderTokenToSrs,
  updateStoryReadingProgress,
} from "@/lib/study-db";
import { saveStoryContent } from "@/lib/offline/offline-db";
import { recordSkillActivity } from "@/lib/progress/skill-tracker";
import { cn } from "@/lib/utils";

type ReaderFontSize = "small" | "medium" | "large";
type ReaderTypeface = "serif" | "sans";
type ReaderTranslationMode = "off" | "tap" | "parallel";

interface ReaderDisplayPrefs {
  fontSize: ReaderFontSize;
  typeface: ReaderTypeface;
  translationMode: ReaderTranslationMode;
}

const DISPLAY_PREFS_KEY = "reader-display-prefs";

const DEFAULT_DISPLAY_PREFS: ReaderDisplayPrefs = {
  fontSize: "medium",
  typeface: "serif",
  translationMode: "tap",
};

function readDisplayPrefs(): ReaderDisplayPrefs {
  if (typeof window === "undefined") return DEFAULT_DISPLAY_PREFS;
  try {
    const raw = window.localStorage.getItem(DISPLAY_PREFS_KEY);
    if (!raw) return DEFAULT_DISPLAY_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderDisplayPrefs>;
    return {
      fontSize:
        parsed.fontSize === "small" ||
        parsed.fontSize === "medium" ||
        parsed.fontSize === "large"
          ? parsed.fontSize
          : "medium",
      typeface:
        parsed.typeface === "serif" || parsed.typeface === "sans"
          ? parsed.typeface
          : "serif",
      translationMode:
        parsed.translationMode === "off" ||
        parsed.translationMode === "tap" ||
        parsed.translationMode === "parallel"
          ? parsed.translationMode
          : "tap",
    };
  } catch {
    return DEFAULT_DISPLAY_PREFS;
  }
}

function writeDisplayPrefs(prefs: ReaderDisplayPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

interface InteractiveReaderClientProps {
  story: Story;
  wordCount: number;
  coverImage?: string;
  initialSentenceIndex: number;
  initialQuizScore: number | null;
  initialCompleted?: boolean;
  initialKnownLemmas: string[];
  initialLearningLemmas: string[];
  isDialogue?: boolean;
  speakersByIndex?: Record<number, DialogueSpeakerMeta>;
  culturalNote?: string;
  settingCroatian?: string;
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
  initialCompleted = false,
  initialKnownLemmas,
  initialLearningLemmas,
  isDialogue = false,
  speakersByIndex,
  culturalNote,
  settingCroatian,
}: InteractiveReaderClientProps) {
  const router = useRouter();
  const { settings } = useSettings();

  const { inspectWord } = useWordInspector();
  const [displayPrefs, setDisplayPrefs] = React.useState<ReaderDisplayPrefs>(
    DEFAULT_DISPLAY_PREFS
  );
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [tappedTranslations, setTappedTranslations] = React.useState<
    Record<number, boolean>
  >({});

  const [learningLemmas, setLearningLemmas] = React.useState<Set<string>>(
    () =>
      new Set(
        [...initialLearningLemmas, ...initialKnownLemmas]
          .map(normalizeLemma)
          .filter(Boolean)
      )
  );
  const [selectedToken, setSelectedToken] =
    React.useState<SelectedTokenContext | null>(null);
  const [inspectorError, setInspectorError] = React.useState<string | null>(
    null
  );
  const [savingSrs, setSavingSrs] = React.useState(false);
  const [isDesktop, setIsDesktop] = React.useState(false);

  const [isCompleted, setIsCompleted] = React.useState(initialCompleted);
  const [resolvedQuizScore, setResolvedQuizScore] = React.useState<number | null>(
    initialQuizScore
  );
  const [markingComplete, setMarkingComplete] = React.useState(false);

  // Persist story payload into IndexedDB for offline reading
  React.useEffect(() => {
    if (isDialogue) return;
    void saveStoryContent(
      story.storyId,
      story,
      wordCount,
      coverImage ?? `/images/stories/${story.storyId}.svg`
    );
  }, [isDialogue, story, wordCount, coverImage]);

  // Hydrate local completion state for dialogues
  React.useEffect(() => {
    if (!isDialogue) return;
    const saved = getDialogueProgress(story.storyId);
    if (saved?.status === "finished") {
      setIsCompleted(true);
    }
    if (typeof saved?.quizScore === "number") {
      setResolvedQuizScore(saved.quizScore);
    }
  }, [isDialogue, story.storyId]);
  const [completionError, setCompletionError] = React.useState<string | null>(
    null
  );

  // Hydrate display preferences from localStorage on client mount
  React.useEffect(() => {
    setDisplayPrefs(readDisplayPrefs());
  }, []);

  React.useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const updateDisplayPref = <K extends keyof ReaderDisplayPrefs>(
    key: K,
    value: ReaderDisplayPrefs[K]
  ) => {
    setDisplayPrefs((prev) => {
      const next = { ...prev, [key]: value };
      writeDisplayPrefs(next);
      return next;
    });
  };

  // Track active reading/listening time (seconds) while tab is visible
  const activeSecondsRef = React.useRef(0);
  React.useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        activeSecondsRef.current += 1;
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const {
    activeSentenceIndex,
    isPlaying,
    isWaitingPause,
    loopSentence,
    autoScroll,
    speed,
    pauseMode,
    speakingWord,
    pause,
    togglePlay,
    prevSentence,
    nextSentence,
    jumpToSentence,
    selectSentence,
    cycleSpeed,
    cyclePauseMode,
    toggleLoopSentence,
    setAutoScroll,
    toggleAutoScroll,
    speakWord,
  } = useStoryAudio({
    sentences: story.sentences,
    initialIndex: initialSentenceIndex,
    keepScreenAwake: settings.keepScreenAwake,
  });

  const maxIndex = Math.max(0, story.sentences.length - 1);
  const sentenceRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const settingsPopoverRef = React.useRef<HTMLDivElement | null>(null);
  const settingsButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const isProgrammaticScrollRef = React.useRef(false);

  // Close Aa display popover on outside click or Escape
  React.useEffect(() => {
    if (!settingsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        settingsPopoverRef.current?.contains(target) ||
        settingsButtonRef.current?.contains(target)
      ) {
        return;
      }
      setSettingsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSettingsOpen(false);
        settingsButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

  // Persist reading progress when activeSentenceIndex changes
  React.useEffect(() => {
    if (isDialogue) {
      updateDialogueReadingProgressLocal(story.storyId, activeSentenceIndex);
    } else {
      void updateStoryReadingProgress(story.storyId, activeSentenceIndex);
    }
  }, [isDialogue, story.storyId, activeSentenceIndex]);

  // Smooth auto-scroll active sentence into center of viewport while playing
  React.useEffect(() => {
    if (!isPlaying || !autoScroll) return;
    const node = sentenceRefs.current[activeSentenceIndex];
    if (!node) return;
    isProgrammaticScrollRef.current = true;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 650);
    return () => window.clearTimeout(timer);
  }, [activeSentenceIndex, isPlaying, autoScroll]);

  // Gracefully pause auto-scroll if user manually scrolls away while playing
  const handleUserManualScroll = React.useCallback(() => {
    if (isPlaying && autoScroll && !isProgrammaticScrollRef.current) {
      setAutoScroll(false);
    }
  }, [isPlaying, autoScroll, setAutoScroll]);

  useKeyboardShortcuts((event) => {
    if (event.key === " ") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (activeSentenceIndex > 0) prevSentence();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (activeSentenceIndex < maxIndex) nextSentence();
    } else if (event.key.toLowerCase() === "l") {
      event.preventDefault();
      toggleLoopSentence();
    }
  });

  const handleNavigate = (destination: "/reader" | "/today") => {
    pause();
    router.push(destination);
    router.refresh();
  };

  const handleTapWord = (
    event: React.MouseEvent,
    token: StoryToken,
    sentence: StorySentence
  ) => {
    event.stopPropagation();
    // Pause story playback (preserving activeSentenceIndex) and pronounce the tapped word
    selectSentence(sentence.index);
    speakWord(token.surface, 0.85);
    inspectWord({
      word: token.surface,
      sentence: sentence.italian,
      sentenceHr: getStorySentenceHr(sentence),
      sourceLabel: `${isDialogue ? "Dijalog" : "Čitač"} · ${story.title}`,
      vocabHint: {
        lemma: token.lemma,
        translationHr: getTokenMeaningHr(token),
        grammarNoteHr: token.grammarNote,
      },
    });
  };

  const selectedNormLemma = selectedToken
    ? normalizeLemma(selectedToken.token.lemma || selectedToken.token.surface)
    : "";
  const isSelectedInSrs = Boolean(
    selectedNormLemma && learningLemmas.has(selectedNormLemma)
  );

  const handleSaveTokenToSrs = async (item: {
    lemmaKey: string;
    token: StoryToken;
    contextSentence: string;
    exampleHr?: string;
  }) => {
    if (!item.lemmaKey || learningLemmas.has(item.lemmaKey)) return;
    setInspectorError(null);

    const prevLearning = new Set(learningLemmas);
    setLearningLemmas((prev) => new Set(prev).add(item.lemmaKey));

    try {
      await saveReaderTokenToSrs({
        lemma: item.lemmaKey,
        surface: item.token.surface,
        contextualMeaning: getTokenMeaningHr(item.token),
        contextSentence: item.contextSentence,
        grammarNote: item.token.grammarNote,
        exampleIt: item.contextSentence,
        exampleHr: item.exampleHr,
        sourceLabel: `Čitač · ${story.title}`,
      });
    } catch (err) {
      setLearningLemmas(prevLearning);
      throw err;
    }
  };

  const handleInspectorSaveToSrs = async () => {
    if (!selectedToken || !selectedNormLemma || isSelectedInSrs || savingSrs) {
      return;
    }
    setSavingSrs(true);
    try {
      await handleSaveTokenToSrs({
        lemmaKey: selectedNormLemma,
        token: selectedToken.token,
        contextSentence: selectedToken.sentence.italian,
        exampleHr: getStorySentenceHr(selectedToken.sentence),
      });
    } catch (err) {
      setInspectorError(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingSrs(false);
    }
  };

  const handleVocabCardSaveToSrs = async (item: StoryVocabularyItem) => {
    await handleSaveTokenToSrs(item);
  };

  const handleMarkStoryCompleted = async () => {
    if (markingComplete || isCompleted) return;
    setMarkingComplete(true);
    setCompletionError(null);
    try {
      if (isDialogue) {
        completeDialogueLocal(story.storyId, maxIndex);
        recordSkillActivity(
          "reader",
          Math.max(1, Math.round(activeSecondsRef.current / 60))
        );
        setIsCompleted(true);
      } else {
        await completeStoryAndIncrementWordsRead({
          storyId: story.storyId,
          lastSentenceIndex: maxIndex,
          wordCount,
          activeSeconds: Math.max(60, activeSecondsRef.current),
        });
        recordSkillActivity(
          "reader",
          Math.max(1, Math.round(activeSecondsRef.current / 60))
        );
        setIsCompleted(true);
      }
    } catch (err) {
      setCompletionError(
        err instanceof Error
          ? err.message
          : "Nije moguće označiti priču kao pročitanu."
      );
    } finally {
      setMarkingComplete(false);
    }
  };

  const progressPercent = Math.round(
    ((activeSentenceIndex + 1) / Math.max(1, story.sentences.length)) * 100
  );

  const fontSizeClass =
    displayPrefs.fontSize === "large"
      ? "text-[21px] sm:text-[22px]"
      : displayPrefs.fontSize === "small"
        ? "text-[16px] sm:text-[17px]"
        : "text-[18px] sm:text-[19px]";

  const typefaceClass =
    displayPrefs.typeface === "sans" ? "font-sans" : "font-serif";

  const renderInspectorBody = (ctx: SelectedTokenContext) => (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3
            lang="it"
            className="font-serif text-2xl font-semibold tracking-tight text-foreground"
          >
            {ctx.token.surface}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">
              Osnovni oblik:
            </span>{" "}
            <span lang="it">{ctx.token.lemma || ctx.token.surface}</span>
          </p>
          {ctx.token.grammarNote && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground/80">
                Gramatika:
              </span>{" "}
              {ctx.token.grammarNote}
            </p>
          )}
        </div>

        {/* Pronounce word: Normal & Slow */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => speakWord(ctx.token.surface, 0.95)}
            aria-label={`Izgovori ${ctx.token.surface} normalnom brzinom`}
            className={cn(
              "inline-flex size-11 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              speakingWord === ctx.token.surface
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary/70 text-foreground hover:bg-accent hover:text-primary"
            )}
          >
            <Volume2 aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => speakWord(ctx.token.surface, 0.65)}
            aria-label={`Izgovori ${ctx.token.surface} polako`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-secondary/70 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Polako
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-secondary/50 p-3.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Značenje u kontekstu
        </span>
        <p className="mt-1 text-base font-semibold text-foreground">
          {ctx.token.contextualMeaning}
        </p>
      </div>

      {inspectorError && (
        <p className="text-xs text-destructive" role="alert">
          {inspectorError}
        </p>
      )}

      <Button
        size="lg"
        variant={isSelectedInSrs ? "secondary" : "default"}
        disabled={isSelectedInSrs || savingSrs}
        onClick={() => void handleInspectorSaveToSrs()}
        className={cn(
          "min-h-12 w-full",
          isSelectedInSrs && "border border-primary/30 bg-accent text-primary"
        )}
      >
        {isSelectedInSrs ? (
          <>
            <BookmarkCheck aria-hidden="true" className="size-4" />
            <span>Spremljeno ✓</span>
          </>
        ) : savingSrs ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            <span>Spremanje u kartice…</span>
          </>
        ) : (
          <>
            <BookmarkPlus aria-hidden="true" className="size-4" />
            <span>Spremi riječ</span>
          </>
        )}
      </Button>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Sticky Slim Top Reading Header */}
      <header
        className="relative z-30 shrink-0 border-b border-black/10 bg-[#F8F7F4]/90 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#141413]/90"
        style={{
          paddingTop:
            "max(0.5rem, calc(env(safe-area-inset-top, 0px) + 0.35rem))",
        }}
      >
        <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => handleNavigate("/reader")}
            aria-label="Natrag na čitač"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
            <span className="hidden sm:inline">Čitač</span>
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-2 px-1">
            <h1
              lang="it"
              className="truncate font-serif text-sm font-semibold text-foreground sm:text-base"
            >
              {story.title}
            </h1>
            <Badge variant="accent" className="shrink-0">
              {story.cefrLevel}
            </Badge>
          </div>

          {/* Display Settings Popover Trigger (Aa) */}
          <div className="relative shrink-0">
            <button
              ref={settingsButtonRef}
              type="button"
              aria-expanded={settingsOpen}
              aria-haspopup="dialog"
              aria-label="Postavke prikaza teksta"
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                settingsOpen
                  ? "border-primary bg-accent text-primary"
                  : "border-border bg-card text-foreground hover:bg-secondary"
              )}
            >
              Aa
            </button>

            {settingsOpen && (
              <div
                ref={settingsPopoverRef}
                role="dialog"
                aria-label="Postavke prikaza čitača"
                className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-72 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl sm:w-80"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Postavke prikaza
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Zatvori postavke prikaza"
                    className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>

                <div className="flex flex-col gap-3.5">
                  {/* Font Size */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground">
                      Veličina slova
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary p-1">
                      {(
                        [
                          { id: "small", label: "Malo" },
                          { id: "medium", label: "Srednje" },
                          { id: "large", label: "Veliko" },
                        ] as const
                      ).map((opt) => {
                        const active = displayPrefs.fontSize === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateDisplayPref("fontSize", opt.id)}
                            className={cn(
                              "min-h-10 rounded-lg text-xs transition-all",
                              active
                                ? "bg-card font-semibold text-primary shadow-xs"
                                : "font-medium text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Typeface */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground">
                      Pismo
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary p-1">
                      {(
                        [
                          { id: "serif", label: "Klasični (Serif)" },
                          { id: "sans", label: "Moderni (Sans)" },
                        ] as const
                      ).map((opt) => {
                        const active = displayPrefs.typeface === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateDisplayPref("typeface", opt.id)}
                            className={cn(
                              "min-h-10 rounded-lg px-2 text-xs transition-all",
                              active
                                ? "bg-card font-semibold text-primary shadow-xs"
                                : "font-medium text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Translation Mode */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground">
                      Hrvatski prijevod
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary p-1">
                      {(
                        [
                          { id: "off", label: "Skriveno" },
                          { id: "tap", label: "Na dodir" },
                          { id: "parallel", label: "Usporedno" },
                        ] as const
                      ).map((opt) => {
                        const active = displayPrefs.translationMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              updateDisplayPref("translationMode", opt.id)
                            }
                            className={cn(
                              "min-h-10 rounded-lg text-xs transition-all",
                              active
                                ? "bg-card font-semibold text-primary shadow-xs"
                                : "font-medium text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Thin reading/audio progress indicator across bottom edge of header */}
        <div className="h-[2px] w-full bg-border/50">
          <div
            className="h-full bg-primary transition-[width] duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Main Scrollable Reading Canvas */}
      <div
        ref={scrollContainerRef}
        onWheel={handleUserManualScroll}
        onTouchMove={handleUserManualScroll}
        className="flex-1 overflow-y-auto overscroll-contain px-4 pt-6 sm:px-6 lg:pt-8"
        style={{
          paddingBottom:
            "calc(8.5rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          {/* Left Column: Editorial Reading Surface + Post-Reading Flow */}
          <div className="mx-auto flex w-full max-w-[65ch] flex-col gap-6 lg:mx-auto">
            {/* Editorial Story Card */}
            <article className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card px-5 py-6 shadow-[0_1px_3px_rgba(28,31,29,0.04)] sm:px-8 sm:py-8">
              {coverImage && (
                <div className="overflow-hidden rounded-xl border border-border/70 bg-secondary/35">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImage}
                    alt=""
                    className="h-36 w-full object-cover sm:h-44"
                  />
                </div>
              )}

              <header className="border-b border-border/60 pb-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <span>{story.topicTag}</span>
                  <span>·</span>
                  <span>Razina {story.cefrLevel}</span>
                  <span>·</span>
                  <span>{wordCount} riječi</span>
                </div>
                <h2
                  lang="it"
                  className="mt-2 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
                >
                  {story.title}
                </h2>
                {settingCroatian && (
                  <p className="mt-1.5 text-sm text-foreground/85">
                    {settingCroatian}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Dodirni bilo koju riječ za izgovor, značenje i spremanje u Moje riječi.
                </p>
              </header>

              {/* Sentences */}
              <div className="flex flex-col gap-3.5">
                {story.sentences.map((sentence) => {
                  const isActive = activeSentenceIndex === sentence.index;
                  const segments = segmentSentenceTokens(
                    sentence.italian,
                    sentence.tokens
                  );
                  const isPeeked = Boolean(tappedTranslations[sentence.index]);
                  const showTranslation =
                    displayPrefs.translationMode === "parallel" ||
                    (displayPrefs.translationMode === "tap" && isPeeked);

                  const speakerMeta = speakersByIndex?.[sentence.index];

                  return (
                    <div
                      key={sentence.index}
                      ref={(el) => {
                        sentenceRefs.current[sentence.index] = el;
                      }}
                      className={cn(
                        "group/sentence relative rounded-xl border-l-2 py-2.5 pl-3.5 pr-2 transition-colors sm:pl-4 sm:pr-3",
                        isActive
                          ? "border-primary bg-accent/55"
                          : "border-transparent hover:bg-secondary/40"
                      )}
                    >
                      {speakerMeta && (
                        <div className="mb-1 flex items-center gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                            {speakerMeta.speaker}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {speakerMeta.role}
                          </span>
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        <p
                          lang="it"
                          className={cn(
                            "min-w-0 flex-1 leading-[1.9] text-foreground",
                            typefaceClass,
                            fontSizeClass
                          )}
                        >
                          {segments.map((seg, sIdx) => {
                            if (seg.type === "plain") {
                              return (
                                <InteractiveItalianText
                                  key={sIdx}
                                  text={seg.text}
                                  fullSentence={sentence.italian}
                                  sentenceHr={getStorySentenceHr(sentence)}
                                  sourceLabel={`${isDialogue ? "Dijalog" : "Čitač"} · ${story.title}`}
                                />
                              );
                            }

                            const lemmaKey = normalizeLemma(
                              seg.token.lemma || seg.token.surface
                            );
                            const isInSrs = learningLemmas.has(lemmaKey);

                            return (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={(e) =>
                                  handleTapWord(e, seg.token, sentence)
                                }
                                className={cn(
                                  "inline min-h-0 min-w-0 rounded-xs px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isInSrs
                                    ? "border-b-2 border-primary/70 hover:bg-accent/70"
                                    : "hover:bg-accent/55 active:bg-accent/80"
                                )}
                              >
                                {seg.text}
                              </button>
                            );
                          })}
                        </p>

                        {/* Quiet inline sentence actions (Play from here + Peek translation) */}
                        <div className="flex shrink-0 items-center gap-0.5 pt-1 opacity-75 transition-opacity lg:opacity-0 lg:group-hover/sentence:opacity-100 lg:group-focus-within/sentence:opacity-100">
                          <button
                            type="button"
                            onClick={() => jumpToSentence(sentence.index, true)}
                            aria-label={`Slušaj od ${sentence.index + 1}. rečenice`}
                            title="Slušaj od ove rečenice"
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Play aria-hidden="true" className="size-3.5 fill-current" />
                          </button>

                          {displayPrefs.translationMode === "tap" && (
                            <button
                              type="button"
                              aria-pressed={isPeeked}
                              onClick={() =>
                                setTappedTranslations((prev) => ({
                                  ...prev,
                                  [sentence.index]: !prev[sentence.index],
                                }))
                              }
                              aria-label={
                                isPeeked
                                  ? "Sakrij hrvatski prijevod rečenice"
                                  : "Prikaži hrvatski prijevod rečenice"
                              }
                              title={
                                isPeeked ? "Sakrij prijevod" : "Prikaži prijevod"
                              }
                              className={cn(
                                "inline-flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                isPeeked
                                  ? "bg-card text-primary shadow-2xs"
                                  : "text-muted-foreground hover:bg-card hover:text-foreground"
                              )}
                            >
                              <Languages aria-hidden="true" className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {showTranslation && (
                        <p className="mt-1.5 font-sans text-sm leading-relaxed text-muted-foreground">
                          {getStorySentenceHr(sentence)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {culturalNote && (
                <div className="mt-2 rounded-2xl border border-primary/20 bg-accent/45 p-4 text-xs leading-relaxed text-foreground">
                  <p className="font-semibold text-primary">
                    Kulturna bilješka
                  </p>
                  <p className="mt-1 text-muted-foreground">{culturalNote}</p>
                </div>
              )}
            </article>

            {/* Clean Divider */}
            <div className="h-px w-full bg-border/80" role="separator" />

            {/* Mark Story as Read Completion Action */}
            <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {isCompleted
                      ? isDialogue
                        ? "Dijalog je označen kao pročitan"
                        : "Priča je označena kao pročitana"
                      : isDialogue
                        ? "Završio/la si čitanje dijaloga?"
                        : "Završio/la si čitanje priče?"}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {isCompleted
                      ? isDialogue
                        ? "Dijalog je spremljen u tvoj popis pročitanih situacija."
                        : "Pročitane riječi i vrijeme čitanja zabilježeni su u tvoj napredak."
                      : isDialogue
                        ? "Označi dijalog pročitanim kako bi pratio/la svoj napredak."
                        : "Označi priču pročitanom kako bi se zabilježila u tvoj dnevni napredak."}
                  </p>
                </div>

                <Button
                  size="lg"
                  variant={isCompleted ? "secondary" : "default"}
                  disabled={isCompleted || markingComplete}
                  onClick={() => void handleMarkStoryCompleted()}
                  className={cn(
                    "min-h-11 w-full shrink-0 sm:w-auto",
                    isCompleted && "border border-primary/30 bg-accent text-primary"
                  )}
                >
                  {isCompleted ? (
                    <>
                      <CheckCircle2 aria-hidden="true" className="size-4" />
                      <span>{isDialogue ? "Pročitano ✓" : "Priča pročitana ✓"}</span>
                    </>
                  ) : markingComplete ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      <span>Spremanje…</span>
                    </>
                  ) : (
                    <>
                      <Check aria-hidden="true" className="size-4" />
                      <span>
                        {isDialogue
                          ? "Označi dijalog kao pročitan"
                          : "Označi priču kao pročitanu"}
                      </span>
                    </>
                  )}
                </Button>
              </div>

              {completionError && (
                <p className="text-xs text-destructive" role="alert">
                  {completionError}
                </p>
              )}
            </div>

            {/* Collapsible Key Vocabulary Card */}
            <StoryVocabularyCard
              sentences={story.sentences}
              learningLemmas={learningLemmas}
              onSpeakWord={(word) => speakWord(word, 0.85)}
              onSaveToSrs={handleVocabCardSaveToSrs}
            />

            {/* Comprehension Quiz */}
            <StoryQuizCard
              questions={story.comprehensionQuestions}
              wordCount={wordCount}
              initialQuizScore={resolvedQuizScore}
              onQuizCompleted={async (quizScore) => {
                pause();
                if (isDialogue) {
                  completeDialogueLocal(story.storyId, maxIndex, quizScore);
                  recordSkillActivity(
                    "reader",
                    Math.max(1, Math.round(activeSecondsRef.current / 60))
                  );
                  setResolvedQuizScore(quizScore);
                  setIsCompleted(true);
                } else {
                  await completeStoryAndIncrementWordsRead({
                    storyId: story.storyId,
                    lastSentenceIndex: maxIndex,
                    quizScore,
                    wordCount,
                    activeSeconds: Math.max(60, activeSecondsRef.current),
                  });
                  recordSkillActivity(
                    "reader",
                    Math.max(1, Math.round(activeSecondsRef.current / 60))
                  );
                  setIsCompleted(true);
                }
              }}
              onNavigate={handleNavigate}
            />
          </div>

          {/* Right Column (Desktop lg:): Sticky Word Inspector */}
          <aside
            aria-label="Inspektor riječi"
            className="hidden lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-4"
          >
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(28,31,29,0.04)]">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Inspektor riječi
                </span>
                {selectedToken && (
                  <button
                    type="button"
                    onClick={() => setSelectedToken(null)}
                    className="min-h-0 min-w-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Zatvori
                  </button>
                )}
              </div>

              {selectedToken ? (
                <div className="mt-4">
                  {renderInspectorBody(selectedToken)}
                </div>
              ) : (
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Klikni bilo koju riječ u talijanskom tekstu za izgovor, osnovni oblik, gramatičku bilješku i spremanje u Moje riječi.
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Sticky Floating Audio Player Bar */}
      <StoryAudioBar
        activeSentenceIndex={activeSentenceIndex}
        totalSentences={story.sentences.length}
        isPlaying={isPlaying}
        isWaitingPause={isWaitingPause}
        loopSentence={loopSentence}
        autoScroll={autoScroll}
        speed={speed}
        pauseMode={pauseMode}
        onTogglePlay={togglePlay}
        onPrevSentence={prevSentence}
        onNextSentence={nextSentence}
        onCycleSpeed={cycleSpeed}
        onCyclePauseMode={cyclePauseMode}
        onToggleLoop={toggleLoopSentence}
        onToggleAutoScroll={toggleAutoScroll}
      />

      {/* Mobile Word Inspector Bottom Sheet (< lg) */}
      <Drawer
        open={!isDesktop && selectedToken !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedToken(null);
        }}
        title={selectedToken?.token.surface ?? ""}
        subtitle={
          selectedToken
            ? `${selectedToken.token.lemma || selectedToken.token.surface}`
            : undefined
        }
        className="min-h-[34dvh]"
      >
        {selectedToken && renderInspectorBody(selectedToken)}
      </Drawer>
    </div>
  );
}
