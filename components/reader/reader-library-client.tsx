"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  PlayCircle,
  Plus,
  Sparkles,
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
import {
  extractUniqueStoryLemmas,
  normalizeLemma,
  type Story,
} from "@/lib/schemas/story";
import { isSupabaseConfigured, type Database } from "@/lib/supabase";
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
  excerpt: string;
  wordCount: number;
  sourceType: "classic" | "imported";
  canDelete: boolean;
  status: ReadingStatus;
  quizScore: number | null;
  percentKnown: number;
  learningCount: number;
  totalLemmas: number;
}

const FILTER_OPTIONS: readonly { value: StoryFilter; label: string }[] = [
  { value: "ALL", label: "Sve" },
  ...CEFR_LEVELS.map((level) => ({ value: level, label: level })),
  { value: "IMPORTED", label: "Moje priče" },
];

const STATUS_DISPLAY: Record<
  ReadingStatus,
  {
    label: string;
    variant: "secondary" | "accent" | "default";
    icon: typeof Sparkles;
  }
> = {
  unread: { label: "Novo", variant: "secondary", icon: Sparkles },
  in_progress: { label: "U tijeku", variant: "accent", icon: PlayCircle },
  finished: { label: "Pročitano ✓", variant: "default", icon: CheckCircle2 },
};

const LEVEL_ORDER: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
};

export function ReaderLibraryClient() {
  const supabaseReady = isSupabaseConfigured();

  const [selectedFilter, setSelectedFilter] =
    React.useState<StoryFilter>("ALL");
  const [onlyUnread, setOnlyUnread] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [library, setLibrary] = React.useState<{
    loading: boolean;
    error: string | null;
    stories: EnrichedStoryCard[];
  }>({
    loading: supabaseReady,
    error: null,
    stories: [],
  });
  const { loading, error, stories } = library;

  const fetchReaderLibrary = React.useCallback(async () => {
    if (!supabaseReady) return;
    await Promise.resolve();

    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      const currentUserId = authUser?.id ?? null;

      const [storiesRes, progressRes, knownRes, srsRes] = await Promise.all([
        supabase.from("stories").select("*").order("id", { ascending: true }),
        supabase.from("story_progress").select("*"),
        supabase.from("known_words").select("lemma"),
        supabase.from("srs_cards").select("lemma"),
      ]);

      if (storiesRes.error) throw new Error(storiesRes.error.message);
      if (progressRes.error) throw new Error(progressRes.error.message);
      if (knownRes.error) throw new Error(knownRes.error.message);
      if (srsRes.error) throw new Error(srsRes.error.message);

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
          const sentences =
            content && Array.isArray(content.sentences)
              ? content.sentences
              : [];
          const excerpt = sentences[0]?.italian?.trim() ?? "";
          const lemmas =
            sentences.length > 0 ? extractUniqueStoryLemmas({ sentences }) : [];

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
            excerpt,
            wordCount: row.word_count,
            sourceType: row.source_type ?? "classic",
            canDelete:
              row.source_type === "imported" &&
              Boolean(currentUserId) &&
              row.user_id === currentUserId,
            status,
            quizScore: prog?.quiz_score ?? null,
            percentKnown,
            learningCount,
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
      });
    } catch (err) {
      console.error("[reader] Failed to fetch library:", err);
      setLibrary((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "Nije moguće učitati zbirku priča.",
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

  const completedCount = React.useMemo(
    () => stories.filter((s) => s.status === "finished").length,
    [stories]
  );

  const visibleStories = React.useMemo(() => {
    const byCategory =
      selectedFilter === "ALL"
        ? stories
        : selectedFilter === "IMPORTED"
          ? stories.filter((s) => s.sourceType === "imported")
          : stories.filter((s) => s.cefrLevel === selectedFilter);

    return onlyUnread
      ? byCategory.filter((s) => s.status !== "finished")
      : byCategory;
  }, [stories, selectedFilter, onlyUnread]);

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
            : "Nije moguće obrisati uvezenu priču.",
      }));
    } finally {
      setDeletingId(null);
    }
  };

  const progressRatio =
    stories.length > 0
      ? Math.round((completedCount / stories.length) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Stats Strip + Prominent Import Button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground">
              Pročitano: {completedCount} / {stories.length} priča
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {progressRatio}%
            </span>
          </div>
          <Progress
            value={progressRatio}
            label="Ukupni napredak čitanja priča"
          />
        </div>

        <Button
          size="default"
          onClick={() => setImportOpen(true)}
          className="min-h-11 w-full shrink-0 sm:w-auto"
        >
          <Plus aria-hidden="true" className="size-4" />
          <span>Uvezi vlastiti tekst</span>
        </Button>
      </div>

      {/* Filter Bar: Horizontal Scrollable Pills + Unread Toggle */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filtriraj priče po CEFR razini"
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedFilter === opt.value;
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
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-pressed={onlyUnread}
          onClick={() => setOnlyUnread((prev) => !prev)}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            onlyUnread
              ? "border-primary bg-accent font-semibold text-primary"
              : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          <span>Nepročitane</span>
        </button>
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
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
          aria-busy="true"
        >
          <Card className="h-44 animate-pulse bg-card/75" />
          <Card className="h-44 animate-pulse bg-card/75" />
          <Card className="h-44 animate-pulse bg-card/75" />
          <Card className="h-44 animate-pulse bg-card/75" />
        </div>
      ) : visibleStories.length === 0 ? (
        <Card className="bg-secondary/35 text-center">
          <CardContent className="flex flex-col items-center gap-2 py-10">
            <BookOpen
              aria-hidden="true"
              className="size-6 text-muted-foreground"
            />
            <p className="text-sm font-medium text-foreground">
              {selectedFilter === "ALL" && !onlyUnread
                ? "Još nema priča u čitaču"
                : "Nema priča za odabrani filtar"}
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              {selectedFilter === "ALL" && !onlyUnread
                ? "Uvezi vlastiti talijanski tekst ili fotografiju kako bi započeo/la s čitanjem."
                : "Odaberi 'Sve' ili isključi filtar 'Nepročitane' za pregled svih priča."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleStories.map((story) => {
            const statusMeta = STATUS_DISPLAY[story.status];
            const StatusIcon = statusMeta.icon;
            const estMinutes = Math.max(1, Math.round(story.wordCount / 90));

            return (
              <Link
                key={story.id}
                href={`/reader/${encodeURIComponent(story.id)}`}
                prefetch={false}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="relative flex h-full flex-col justify-between gap-4 border-border/80 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
                  <CardHeader className="gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge variant="accent">{story.cefrLevel}</Badge>
                        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          {story.topicTag}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge
                          variant={statusMeta.variant}
                          className="inline-flex items-center gap-1"
                        >
                          <StatusIcon aria-hidden="true" className="size-3" />
                          <span>{statusMeta.label}</span>
                        </Badge>

                        {story.canDelete && (
                          <button
                            type="button"
                            onClick={(e) =>
                              void handleDeleteImported(e, story.id)
                            }
                            disabled={deletingId === story.id}
                            aria-label={`Obriši uvezenu priču ${story.title}`}
                            className="inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <CardTitle
                      lang="it"
                      className="pt-0.5 font-serif text-xl font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
                    >
                      {story.title}
                    </CardTitle>

                    {story.excerpt && (
                      <p
                        lang="it"
                        className="line-clamp-2 font-serif text-sm leading-relaxed text-muted-foreground"
                      >
                        {story.excerpt}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="flex flex-col gap-2.5 border-t border-border/60 pt-3.5">
                    <CardDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock aria-hidden="true" className="size-3.5" />
                        <span>
                          ~{estMinutes} min · {story.wordCount} riječi
                        </span>
                      </span>

                      <span className="font-medium text-foreground/85">
                        {story.quizScore !== null
                          ? `Kviz ${story.quizScore}%`
                          : story.learningCount > 0
                            ? `${story.learningCount} u SRS-u`
                            : `${story.percentKnown}% poznato`}
                      </span>
                    </CardDescription>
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
