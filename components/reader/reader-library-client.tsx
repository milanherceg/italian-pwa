"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  PlayCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { ImportStoryModal } from "@/components/reader/import-story-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  extractUniqueStoryLemmas,
  normalizeLemma,
  type Story,
} from "@/lib/schemas/story";
import {
  isSupabaseConfigured,
  type Database,
} from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type StoryFilter = "ALL" | CefrLevel | "IMPORTED";
type StoryRow = Database["public"]["Tables"]["stories"]["Row"];
type StoryProgressRow = Database["public"]["Tables"]["story_progress"]["Row"];

type ReadingStatus = "unread" | "in_progress" | "finished";

interface EnrichedStoryCard {
  id: string;
  cefrLevel: CefrLevel;
  title: string;
  topicTag: string;
  register: StoryRow["register"];
  wordCount: number;
  sourceType: "classic" | "imported";
  canDelete: boolean;
  coverImage: string;
  status: ReadingStatus;
  quizScore: number | null;
  percentKnown: number;
  knownCount: number;
  learningCount: number;
  newWordsCount: number;
  totalLemmas: number;
}

const FILTER_OPTIONS: readonly { value: StoryFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  ...CEFR_LEVELS.map((level) => ({ value: level, label: level })),
  { value: "IMPORTED", label: "Imported" },
];

const STATUS_DISPLAY: Record<
  ReadingStatus,
  {
    label: "Unread" | "In Progress" | "Finished";
    variant: "secondary" | "accent" | "default";
    icon: typeof Circle;
  }
> = {
  unread: { label: "Unread", variant: "secondary", icon: Circle },
  in_progress: { label: "In Progress", variant: "accent", icon: PlayCircle },
  finished: { label: "Finished", variant: "default", icon: CheckCircle2 },
};

const LEVEL_ORDER: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
};

export function ReaderLibraryClient() {
  const { t, lang } = useTranslation();
  const supabaseReady = isSupabaseConfigured();

  const [selectedFilter, setSelectedFilter] =
    React.useState<StoryFilter>("ALL");
  const [importOpen, setImportOpen] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [library, setLibrary] = React.useState<{
    loading: boolean;
    error: string | null;
    stories: EnrichedStoryCard[];
    hrTopicTags: Record<string, string>;
  }>({
    loading: supabaseReady,
    error: null,
    stories: [],
    hrTopicTags: {},
  });
  const { loading, error, stories, hrTopicTags } = library;

  const fetchReaderLibrary = React.useCallback(async () => {
    if (!supabaseReady) return;
    await Promise.resolve();

    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      const currentUserId = authUser?.id ?? null;

      const [storiesRes, progressRes, knownRes, srsRes, locRes] =
        await Promise.all([
          supabase.from("stories").select("*").order("id", { ascending: true }),
          supabase.from("story_progress").select("*"),
          supabase.from("known_words").select("lemma"),
          supabase.from("srs_cards").select("lemma"),
          supabase
            .from("content_localizations")
            .select("entity_id, content")
            .eq("entity_type", "story")
            .eq("lang", "hr"),
        ]);

      if (storiesRes.error) throw new Error(storiesRes.error.message);
      if (progressRes.error) throw new Error(progressRes.error.message);
      if (knownRes.error) throw new Error(knownRes.error.message);
      if (srsRes.error) throw new Error(srsRes.error.message);

      const nextHrTopicTags: Record<string, string> = {};
      for (const row of locRes.data ?? []) {
        const content = row.content as { topicTag?: unknown } | null;
        if (
          content &&
          typeof content.topicTag === "string" &&
          content.topicTag.trim().length > 0
        ) {
          nextHrTopicTags[row.entity_id] = content.topicTag.trim();
        }
      }

      const progressMap = new Map<string, StoryProgressRow>();
      for (const row of progressRes.data ?? []) {
        progressMap.set(row.story_id, row);
      }

      const knownSet = new Set<string>();
      for (const row of knownRes.data ?? []) {
        const norm = normalizeLemma(row.lemma);
        if (norm) knownSet.add(norm);
      }

      const srsSet = new Set<string>();
      for (const row of srsRes.data ?? []) {
        if (row.lemma) {
          const norm = normalizeLemma(row.lemma);
          if (norm) srsSet.add(norm);
        }
      }

      const enriched: EnrichedStoryCard[] = (storiesRes.data ?? [])
        .map((row) => {
          const content = row.content as Story | null;
          const lemmas =
            content && Array.isArray(content.sentences)
              ? extractUniqueStoryLemmas(content)
              : [];

          let knownCount = 0;
          let learningCount = 0;

          for (const lemma of lemmas) {
            if (knownSet.has(lemma)) {
              knownCount += 1;
            } else if (srsSet.has(lemma)) {
              learningCount += 1;
            }
          }

          const totalLemmas = lemmas.length;
          const newWordsCount = Math.max(
            0,
            totalLemmas - knownCount - learningCount
          );
          const percentKnown =
            totalLemmas > 0
              ? Math.round((knownCount / totalLemmas) * 100)
              : 0;

          const prog = progressMap.get(row.id);
          const status: ReadingStatus = !prog
            ? "unread"
            : prog.status === "completed"
              ? "finished"
              : "in_progress";

          return {
            id: row.id,
            cefrLevel: row.cefr_level,
            title: row.title,
            topicTag: row.topic_tag,
            register: row.register,
            wordCount: row.word_count,
            sourceType: row.source_type ?? "classic",
            canDelete:
              row.source_type === "imported" &&
              Boolean(currentUserId) &&
              row.user_id === currentUserId,
            coverImage:
              row.cover_image ||
              (row.source_type === "imported"
                ? "/images/stories/imported.svg"
                : `/images/stories/${row.id}.svg`),
            status,
            quizScore: prog?.quiz_score ?? null,
            percentKnown,
            knownCount,
            learningCount,
            newWordsCount,
            totalLemmas,
          };
        })
        .sort(
          (a, b) =>
            LEVEL_ORDER[a.cefrLevel] - LEVEL_ORDER[b.cefrLevel] ||
            a.id.localeCompare(b.id)
        );

      setLibrary({
        loading: false,
        error: null,
        stories: enriched,
        hrTopicTags: nextHrTopicTags,
      });
    } catch (err) {
      console.error("[reader] Failed to fetch library:", err);
      setLibrary((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to load stories library.",
      }));
    }
  }, [supabaseReady]);

  React.useEffect(() => {
    void fetchReaderLibrary();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void fetchReaderLibrary();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchReaderLibrary]);

  const visibleStories = React.useMemo(
    () =>
      selectedFilter === "ALL"
        ? stories
        : selectedFilter === "IMPORTED"
          ? stories.filter((s) => s.sourceType === "imported")
          : stories.filter((s) => s.cefrLevel === selectedFilter),
    [stories, selectedFilter]
  );

  const handleDeleteImported = async (
    event: React.MouseEvent,
    storyId: string
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (deletingId) return;
    setDeletingId(storyId);
    try {
      const supabase = createClient();
      await supabase.from("story_progress").delete().eq("story_id", storyId);
      const { error: delError } = await supabase
        .from("stories")
        .delete()
        .eq("id", storyId);
      if (delError) throw new Error(delError.message);
      setLibrary((prev) => ({
        ...prev,
        stories: prev.stories.filter((s) => s.id !== storyId),
      }));
    } catch (err) {
      setLibrary((prev) => ({
        ...prev,
        error:
          err instanceof Error
            ? err.message
            : "Could not delete imported story.",
      }));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Horizontal CEFR Filter Chips + Import Trigger */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={t.reader.filterAria}
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedFilter === opt.value;
            const label =
              opt.value === "ALL"
                ? t.common.all
                : opt.value === "IMPORTED"
                  ? t.reader.importedFilter
                  : opt.label;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedFilter(opt.value)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border px-4 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-primary font-semibold text-primary-foreground shadow-xs"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <Button
          size="default"
          onClick={() => setImportOpen(true)}
          className="w-full shrink-0 sm:w-auto"
        >
          <Plus aria-hidden="true" />
          <span>{t.reader.importButton}</span>
        </Button>
      </div>

      <ImportStoryModal open={importOpen} onOpenChange={setImportOpen} />

      {error && (
        <Card
          role="alert"
          className="border-destructive/50 bg-destructive/5 p-3.5 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {loading ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
        >
          <Card className="h-48 animate-pulse bg-card/75" />
          <Card className="h-48 animate-pulse bg-card/75" />
          <Card className="h-48 animate-pulse bg-card/75" />
        </div>
      ) : visibleStories.length === 0 ? (
        <Card className="bg-secondary/35 text-center">
          <CardContent className="flex flex-col items-center gap-1.5 py-8">
            <BookOpen
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <p className="text-sm font-medium text-foreground">
              {selectedFilter === "ALL"
                ? "No stories seeded yet"
                : `No CEFR ${selectedFilter} stories available yet`}
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              {selectedFilter === "ALL"
                ? "Run npx tsx scripts/generate-stories.ts to populate the Graded Reader library."
                : "Select All, A1, A2, or B1 to browse the seeded Italian stories."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleStories.map((story) => {
            const statusMeta = STATUS_DISPLAY[story.status];
            const StatusIcon = statusMeta.icon;
            const statusLabel =
              story.status === "unread"
                ? t.reader.unread
                : story.status === "in_progress"
                  ? t.reader.inProgress
                  : t.reader.finished;
            const localizedTopicTag =
              lang === "hr"
                ? hrTopicTags[story.id] || story.topicTag
                : story.topicTag;
            const estMinutes = Math.max(1, Math.round(story.wordCount / 90));

            return (
              <Link
                key={story.id}
                href={`/reader/${encodeURIComponent(story.id)}`}
                prefetch={false}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="relative h-full justify-between gap-4 overflow-hidden pt-0 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
                  {/* Framed 16:9 Editorial Illustration */}
                  <div className="relative -mx-5 aspect-video overflow-hidden border-b border-border/70 bg-secondary/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={story.coverImage}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    {story.canDelete && (
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteImported(e, story.id)}
                        disabled={deletingId === story.id}
                        aria-label={`${t.reader.deleteStoryAria} ${story.title}`}
                        className="absolute right-2.5 top-2.5 inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-foreground shadow-xs backdrop-blur-sm transition-colors hover:border-destructive/50 hover:text-destructive"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    )}
                  </div>

                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        {localizedTopicTag}
                      </span>

                      <Badge
                        variant={statusMeta.variant}
                        className="inline-flex items-center gap-1"
                      >
                        <StatusIcon aria-hidden="true" className="size-3" />
                        <span>{statusLabel}</span>
                      </Badge>
                    </div>

                    <CardTitle
                      lang="it"
                      className="pt-0.5 font-serif text-xl font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
                    >
                      {story.title}
                    </CardTitle>

                    <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="accent">{story.cefrLevel}</Badge>
                      <span className="inline-flex items-center gap-1">
                        <Clock aria-hidden="true" className="size-3" />
                        {story.wordCount} {t.common.words} · ~{estMinutes}{" "}
                        {t.common.min}
                      </span>
                      <span className="capitalize">
                        ·{" "}
                        {story.register === "informal"
                          ? t.reader.registerInformal
                          : story.register === "formal"
                            ? t.reader.registerFormal
                            : t.reader.registerNeutral}
                      </span>
                      {story.quizScore !== null && (
                        <span>
                          · {t.reader.quizLabel} {story.quizScore}%
                        </span>
                      )}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-2 border-t border-border/60 pt-3.5">
                    <Progress
                      value={story.percentKnown}
                      label={`${story.title} known vocabulary percentage`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground/90">
                        {story.percentKnown}% {t.reader.knownPercent}
                      </span>
                      <span>
                        {story.learningCount > 0
                          ? `${story.learningCount} ${t.reader.learningCount} · `
                          : ""}
                        {story.newWordsCount}{" "}
                        {story.newWordsCount === 1
                          ? t.reader.newWordSingular
                          : t.reader.newWordPlural}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
