"use client";

import * as React from "react";
import {
  Check,
  CloudDownload,
  Loader2,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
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
  clearOfflineContentCache,
  getOfflineStats,
  saveCurriculumModules,
  saveKnownWordsSnapshot,
  saveLessonContent,
  saveSrsDeckSnapshot,
  saveStoryContent,
  type OfflineStats,
} from "@/lib/offline/offline-db";
import {
  flushSyncQueue,
  refreshSyncStatusCount,
  subscribeSyncStatus,
} from "@/lib/offline/sync-queue";
import { normalizeLessonContent } from "@/lib/schemas/lesson";
import { computeStoryWordCount, normalizeLemma, StorySchema } from "@/lib/schemas/story";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import type { CefrLevel } from "@/lib/types";

export function OfflineManagerCard({
  activeLevel,
}: {
  activeLevel: CefrLevel;
}) {
  const [isOnline, setIsOnline] = React.useState(true);
  const [stats, setStats] = React.useState<OfflineStats>({
    lessonsCount: 0,
    storiesCount: 0,
    srsCardsCount: 0,
    pendingSyncCount: 0,
    hasCurriculumIndex: false,
  });
  const [downloading, setDownloading] = React.useState(false);
  const [progressPct, setProgressPct] = React.useState(0);
  const [progressLabel, setProgressLabel] = React.useState<string | null>(null);
  const [syncingNow, setSyncingNow] = React.useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const reloadStats = React.useCallback(async () => {
    const next = await getOfflineStats();
    setStats(next);
  }, []);

  React.useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void reloadStats();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const unsub = subscribeSyncStatus(() => {
      void reloadStats();
    });

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      unsub();
    };
  }, [reloadStats]);

  const handlePrefetchOffline = async () => {
    if (downloading || !isOnline || !isSupabaseConfigured()) return;
    setDownloading(true);
    setProgressPct(5);
    setProgressLabel("Preuzimanje kurikuluma...");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();

      // 1. Modules & lesson summaries for /path
      const [modulesRes, allLessonSummariesRes, progressRes] = await Promise.all([
        supabase
          .from("modules")
          .select("id, cefr_level, order_index, title, grammar_focus, lexical_focus")
          .order("order_index", { ascending: true }),
        supabase
          .from("lessons")
          .select("id, module_id, cefr_level, order_index, title, objective, estimated_minutes")
          .order("order_index", { ascending: true }),
        supabase.from("lesson_progress").select("lesson_id, status, last_score"),
      ]);

      if (modulesRes.data && allLessonSummariesRes.data) {
        const progMap = new Map(
          (progressRes.data ?? []).map((p) => [p.lesson_id, p])
        );
        const byMod = new Map<string, unknown[]>();
        for (const l of allLessonSummariesRes.data) {
          const p = progMap.get(l.id);
          const arr = byMod.get(l.module_id) ?? [];
          arr.push({
            id: l.id,
            moduleId: l.module_id,
            cefrLevel: l.cefr_level,
            orderIndex: l.order_index,
            title: l.title,
            objective: l.objective,
            estimatedMinutes: l.estimated_minutes,
            status: p?.status ?? "not_started",
            lastScore: p?.last_score ?? null,
          });
          byMod.set(l.module_id, arr);
        }
        const pathModules = modulesRes.data.map((m) => ({
          id: m.id,
          cefrLevel: m.cefr_level,
          orderIndex: m.order_index,
          title: m.title,
          grammarFocus: m.grammar_focus,
          lexicalFocus: m.lexical_focus,
          lessons: byMod.get(m.id) ?? [],
        }));
        await saveCurriculumModules(pathModules);
      }

      setProgressPct(25);
      setProgressLabel(`Preuzimanje lekcija (${activeLevel})...`);

      // 2. Full lesson payloads for active CEFR level
      const { data: activeLessons, error: lessonsErr } = await supabase
        .from("lessons")
        .select("id, cefr_level, content")
        .eq("cefr_level", activeLevel);

      if (lessonsErr) throw new Error(lessonsErr.message);

      const lessonsList = activeLessons ?? [];
      for (let i = 0; i < lessonsList.length; i += 1) {
        const row = lessonsList[i]!;
        const normalized = normalizeLessonContent(row.content);
        await saveLessonContent(row.id, row.cefr_level as CefrLevel, normalized);
        if (lessonsList.length > 0) {
          setProgressPct(25 + Math.round(((i + 1) / lessonsList.length) * 30));
        }
      }

      setProgressPct(60);
      setProgressLabel("Preuzimanje priča za čitač...");

      // 3. All classic stories
      const { data: storiesRows, error: storiesErr } = await supabase
        .from("stories")
        .select("id, word_count, source_type, cover_image, content")
        .eq("source_type", "classic");

      if (storiesErr) throw new Error(storiesErr.message);

      const validStories = storiesRows ?? [];
      for (let i = 0; i < validStories.length; i += 1) {
        const row = validStories[i]!;
        const parsed = StorySchema.safeParse(row.content);
        if (parsed.success) {
          const story = parsed.data;
          const wordCount = row.word_count || computeStoryWordCount(story);
          const coverImage =
            row.cover_image || `/images/stories/${story.storyId}.svg`;
          await saveStoryContent(row.id, story, wordCount, coverImage);
        }
        if (validStories.length > 0) {
          setProgressPct(60 + Math.round(((i + 1) / validStories.length) * 20));
        }
      }

      setProgressPct(85);
      setProgressLabel("Spremanje SRS kartica...");

      // 4. Current SRS deck & known words
      const [srsRes, knownRes] = await Promise.all([
        supabase.from("srs_cards").select("*"),
        supabase.from("known_words").select("lemma"),
      ]);

      if (srsRes.data) {
        await saveSrsDeckSnapshot(srsRes.data.map((r) => ({ ...r })));
      }
      if (knownRes.data) {
        const lemmas = knownRes.data
          .map((r) => normalizeLemma(r.lemma))
          .filter(Boolean);
        await saveKnownWordsSnapshot(lemmas);
      }

      // 5. Warm primary app shells in browser cache when online
      setProgressPct(95);
      setProgressLabel("Keširanje osnovnih stranica...");
      const warmRoutes = ["/today", "/path", "/reader", "/review", "/review/session"];
      await Promise.allSettled(
        warmRoutes.map((route) => fetch(route, { credentials: "same-origin" }))
      );

      setProgressPct(100);
      await reloadStats();
      setStatusMessage(
        `Spremljeno za offline: ${lessonsList.length} lekcija (${activeLevel}), ${validStories.length} priča i ${srsRes.data?.length ?? 0} SRS kartica.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Preuzimanje za offline način nije uspjelo."
      );
    } finally {
      setDownloading(false);
      setProgressLabel(null);
    }
  };

  const handleSyncNow = async () => {
    if (syncingNow || !isOnline) return;
    setSyncingNow(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await flushSyncQueue();
      await reloadStats();
      if (result.remaining === 0) {
        setStatusMessage(`Sinkronizirano (${result.synced}) ✓`);
      } else {
        setStatusMessage(
          `Sinkronizirano ${result.synced}, preostalo ${result.remaining}.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Sinkronizacija nije uspjela."
      );
    } finally {
      setSyncingNow(false);
    }
  };

  const handleClearCache = async (forceIncludeQueue = false) => {
    if (stats.pendingSyncCount > 0 && !forceIncludeQueue && !confirmClearOpen) {
      setConfirmClearOpen(true);
      return;
    }
    await clearOfflineContentCache({ includeSyncQueue: false });
    setConfirmClearOpen(false);
    await refreshSyncStatusCount();
    await reloadStats();
    setStatusMessage("Offline keš sadržaja je očišćen.");
  };

  return (
    <section id="offline" className="scroll-mt-8">
      <Card className="gap-5">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Offline način</CardTitle>
              <CardDescription>
                Spremi lekcije, priče i SRS kartice za učenje bez interneta.
              </CardDescription>
            </div>
            <Badge
              variant={isOnline ? "accent" : "secondary"}
              className="gap-1.5"
            >
              {isOnline ? (
                <>
                  <Wifi aria-hidden="true" className="size-3.5" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff aria-hidden="true" className="size-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Offline</span>
                </>
              )}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-secondary/50 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Lekcije
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {stats.lessonsCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-secondary/50 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Priče
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {stats.storiesCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-secondary/50 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                SRS kartice
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {stats.srsCardsCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-secondary/50 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Čeka sinkronizaciju
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {stats.pendingSyncCount}
              </p>
            </div>
          </div>

          {downloading && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-border/70 bg-secondary/40 p-3">
              <div className="flex items-center justify-between text-xs font-medium text-foreground">
                <span>{progressLabel ?? "Preuzimanje..."}</span>
                <span>{progressPct}%</span>
              </div>
              <Progress value={progressPct} />
            </div>
          )}

          {statusMessage && (
            <p
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary"
            >
              <Check aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{statusMessage}</span>
            </p>
          )}

          {errorMessage && (
            <p role="alert" className="text-xs text-destructive">
              {errorMessage}
            </p>
          )}

          {confirmClearOpen && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-foreground">
              <p>
                Imaš {stats.pendingSyncCount} nesinkroniziranih promjena u redu čekanja. Čišćenje keša uklonit će samo preuzete lekcije i priče, a tvoj nesinkronizirani napredak ostat će sačuvan.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleClearCache(true)}
                >
                  Očisti keš sadržaja
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmClearOpen(false)}
                >
                  Odustani
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              onClick={() => void handlePrefetchOffline()}
              disabled={downloading || !isOnline}
              className="flex-1"
            >
              {downloading ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <CloudDownload aria-hidden="true" />
              )}
              <span>Spremi aktivnu razinu i priče za offline</span>
            </Button>

            {stats.pendingSyncCount > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleSyncNow()}
                disabled={syncingNow || !isOnline}
              >
                {syncingNow ? (
                  <Loader2 aria-hidden="true" className="animate-spin" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                <span>Sinkroniziraj sada ({stats.pendingSyncCount})</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => void handleClearCache(false)}
              disabled={downloading}
            >
              <Trash2 aria-hidden="true" />
              <span>Očisti offline keš</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
