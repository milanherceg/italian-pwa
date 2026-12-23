"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  BookText,
  Check,
  ChevronDown,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Play,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import dynamic from "next/dynamic";
import {
  CHAPTER_POSTER_THEMES,
  ChapterPosterArt,
} from "@/components/path/ChapterPosterArt";
import {
  ITALIAN_MOTIF_CYCLE,
  PathBackgroundPattern,
  PathItalianMotif,
} from "@/components/path/PathItalianMotifs";
import { StoryUnitIcon } from "@/components/path/StoryUnitIcon";
import { useSettings } from "@/components/providers/SettingsProvider";

const GrammarGuideSheet = dynamic(
  () =>
    import("@/components/grammar/GrammarGuideSheet").then(
      (mod) => mod.GrammarGuideSheet
    ),
  { ssr: false }
);
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import {
  CHAPTER_STORIES,
  computeEarnedBadges,
  getModuleStoryEpisode,
} from "@/lib/curriculum/story-journey";
import {
  VOICE_MISSIONS,
  type VoiceMission,
} from "@/lib/curriculum/voice-missions";
import type { ModuleGrammarGuide } from "@/lib/grammar/types";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  getLevelCompletion,
  getNextCefrLevel,
  getPreviousCefrLevel,
  isLevelPassed,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import {
  getCurriculumModules,
  saveCurriculumModules,
} from "@/lib/offline/offline-db";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export type LessonStatus = "not_started" | "in_progress" | "completed";

export interface PathLessonItem {
  id: string;
  moduleId: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  objective: string;
  estimatedMinutes: number;
  status: LessonStatus;
  lastScore: number | null;
}

export interface PathModuleItem {
  id: string;
  cefrLevel: CefrLevel;
  orderIndex: number;
  title: string;
  grammarFocus: string;
  lexicalFocus: string;
  lessons: PathLessonItem[];
}

interface CurriculumPathClientProps {
  modules?: PathModuleItem[];
  initialLevel?: CefrLevel;
  lockedNoticeLevel?: CefrLevel | null;
  fromLessonId?: string | null;
}

const LEVEL_RANK: Record<CefrLevel, number> = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };

async function fetchPathModulesFromSupabase(): Promise<PathModuleItem[]> {
  const supabase = createClient();
  const [modulesRes, lessonsRes, progressRes] = await Promise.all([
    supabase
      .from("modules")
      .select("id, cefr_level, order_index, title, grammar_focus, lexical_focus")
      .order("order_index", { ascending: true }),
    supabase
      .from("lessons")
      .select(
        "id, module_id, cefr_level, order_index, title, objective, estimated_minutes"
      )
      .order("order_index", { ascending: true }),
    supabase.from("lesson_progress").select("lesson_id, status, last_score"),
  ]);

  if (modulesRes.error) {
    throw new Error(modulesRes.error.message);
  }

  const progressMap = new Map<
    string,
    { status: LessonStatus; lastScore: number | null }
  >();
  for (const row of progressRes.data ?? []) {
    progressMap.set(row.lesson_id, {
      status: row.status,
      lastScore: row.last_score,
    });
  }

  const lessonsByModule = new Map<string, PathModuleItem["lessons"]>();
  for (const lesson of lessonsRes.data ?? []) {
    const prog = progressMap.get(lesson.id);
    const list = lessonsByModule.get(lesson.module_id) ?? [];
    list.push({
      id: lesson.id,
      moduleId: lesson.module_id,
      cefrLevel: lesson.cefr_level,
      orderIndex: lesson.order_index,
      title: lesson.title,
      objective: lesson.objective,
      estimatedMinutes: lesson.estimated_minutes,
      status: prog?.status ?? "not_started",
      lastScore: prog?.lastScore ?? null,
    });
    lessonsByModule.set(lesson.module_id, list);
  }

  return (modulesRes.data ?? [])
    .map((mod) => {
      const modLessons = [...(lessonsByModule.get(mod.id) ?? [])].sort(
        (a, b) =>
          a.orderIndex - b.orderIndex ||
          a.id.localeCompare(b.id, undefined, { numeric: true })
      );
      return {
        id: mod.id,
        cefrLevel: mod.cefr_level,
        orderIndex: mod.order_index,
        title: mod.title,
        grammarFocus: mod.grammar_focus,
        lexicalFocus: mod.lexical_focus,
        lessons: modLessons,
      };
    })
    .sort(
      (a, b) =>
        LEVEL_RANK[a.cefrLevel] - LEVEL_RANK[b.cefrLevel] ||
        a.orderIndex - b.orderIndex ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
    );
}

function resolveInitialLevel(
  modules: PathModuleItem[],
  requestedLevel: CefrLevel | null,
  fromLessonId: string | null
): CefrLevel {
  if (requestedLevel) return requestedLevel;
  const fromModule = fromLessonId
    ? modules.find((m) => m.lessons.some((l) => l.id === fromLessonId))
    : undefined;
  const fromModuleHasIncomplete = fromModule
    ? fromModule.lessons.some((l) => l.status !== "completed")
    : false;
  const activeModule =
    (fromModuleHasIncomplete ? fromModule : undefined) ??
    modules.find((m) => m.lessons.some((l) => l.status !== "completed")) ??
    modules[0];
  return activeModule?.cefrLevel ?? "A1";
}

function getLessonTypeInfo(lesson: PathLessonItem): {
  label: string;
  icon: typeof BookOpen;
} {
  const lower = lesson.title.toLowerCase();
  if (lower.startsWith("gramatika") || lesson.orderIndex === 1) {
    return { label: "Gramatika", icon: BookOpen };
  }
  if (lower.startsWith("rječnik") || lesson.orderIndex === 2) {
    return { label: "Rječnik", icon: BookText };
  }
  if (lower.startsWith("vježba") || lesson.orderIndex === 3) {
    return { label: "Vježba", icon: Zap };
  }
  return { label: "Razgovor", icon: MessageCircle };
}

// S-curve horizontal offsets (% of container width from center) for L1..L4
const S_CURVE_OFFSETS_PX = [0, 56, 0, -56] as const;

const PATH_VOICE_MISSION_SLOTS: Record<string, string> = {
  "A1:2": "a1-espresso-roma",
  "A1:6": "a1-stazione-firenze",
  "A2:3": "a2-trattoria",
  "A2:7": "a2-checkin-appartamento",
  "B1:4": "b1-farmacia",
  "B1:8": "b1-milano-amico",
  "B2:4": "b2-volo-ritardo",
  "B2:8": "b2-aperitivo-lavoro",
  "C1:4": "c1-bologna-pregovori",
  "C1:8": "c1-napulj-debata",
};

function getMissionForUnit(
  level: CefrLevel,
  unitNumber: number
): VoiceMission | null {
  const missionId = PATH_VOICE_MISSION_SLOTS[`${level}:${unitNumber}`];
  if (!missionId) return null;
  return VOICE_MISSIONS.find((m) => m.id === missionId) ?? null;
}

export function CurriculumPathClient({
  modules: initialModules,
  initialLevel: initialLevelProp,
  lockedNoticeLevel: lockedNoticeProp = null,
  fromLessonId: fromLessonProp = null,
}: CurriculumPathClientProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabaseReady = isSupabaseConfigured();

  const lockedParam = searchParams.get("locked")?.toUpperCase();
  const levelParam = searchParams.get("level")?.toUpperCase();
  const fromLessonId =
    searchParams.get("fromLesson")?.trim() || fromLessonProp || null;
  const lockedNoticeLevel = CEFR_LEVELS.includes(lockedParam as CefrLevel)
    ? (lockedParam as CefrLevel)
    : lockedNoticeProp;
  const requestedLevel = CEFR_LEVELS.includes(levelParam as CefrLevel)
    ? (levelParam as CefrLevel)
    : (initialLevelProp ?? null);

  const [pathState, setPathState] = React.useState<{
    loading: boolean;
    error: string | null;
    modules: PathModuleItem[];
  }>(() => {
    if (initialModules && initialModules.length > 0) {
      return { loading: false, error: null, modules: initialModules };
    }
    const cached = getTabCache<PathModuleItem[]>("path");
    if (cached) {
      return { loading: false, error: null, modules: cached.data };
    }
    return { loading: supabaseReady, error: null, modules: [] };
  });

  const modules = pathState.modules;
  const [selectedLevel, setSelectedLevel] = React.useState<CefrLevel>(() =>
    resolveInitialLevel(modules, requestedLevel, fromLessonId)
  );
  const userPickedLevelRef = React.useRef(Boolean(requestedLevel));
  const [dismissedLockedNotice, setDismissedLockedNotice] =
    React.useState(false);

  const loadPath = React.useCallback(async () => {
    if (!supabaseReady) return;
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineModules = await getCurriculumModules<PathModuleItem>();
        if (offlineModules && offlineModules.length > 0) {
          setTabCache("path", offlineModules);
          setPathState({ loading: false, error: null, modules: offlineModules });
          if (!userPickedLevelRef.current) {
            setSelectedLevel(
              resolveInitialLevel(offlineModules, requestedLevel, fromLessonId)
            );
          }
          return;
        }
      }

      const fresh = await fetchPathModulesFromSupabase();
      setTabCache("path", fresh);
      void saveCurriculumModules(fresh);
      setPathState({ loading: false, error: null, modules: fresh });
      if (!userPickedLevelRef.current) {
        setSelectedLevel(resolveInitialLevel(fresh, requestedLevel, fromLessonId));
      }
    } catch (err) {
      const offlineModules = await getCurriculumModules<PathModuleItem>();
      if (offlineModules && offlineModules.length > 0) {
        setTabCache("path", offlineModules);
        setPathState({ loading: false, error: null, modules: offlineModules });
        if (!userPickedLevelRef.current) {
          setSelectedLevel(
            resolveInitialLevel(offlineModules, requestedLevel, fromLessonId)
          );
        }
        return;
      }
      setPathState((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "Nije moguće učitati module.",
      }));
    }
  }, [supabaseReady, requestedLevel, fromLessonId]);

  React.useEffect(() => {
    if (initialModules && initialModules.length > 0) {
      setTabCache("path", initialModules);
      return;
    }
    const cached = getTabCache<PathModuleItem[]>("path");
    if (cached) {
      setPathState({ loading: false, error: null, modules: cached.data });
      if (cached.isStale) {
        void loadPath();
      }
    } else {
      void loadPath();
    }

    const unsub = subscribeTabCache("path", () => {
      const latest = getTabCache<PathModuleItem[]>("path");
      if (!latest || latest.isStale) {
        void loadPath();
      }
    });
    return () => {
      unsub();
    };
  }, [initialModules, loadPath]);

  // Active Grammar Guide Sheet state (lazy-loaded module guides)
  const [guideModuleId, setGuideModuleId] = React.useState<string | null>(null);
  const [activeGuide, setActiveGuide] =
    React.useState<ModuleGrammarGuide | null>(null);

  React.useEffect(() => {
    if (!guideModuleId) {
      setActiveGuide(null);
      return;
    }
    let cancelled = false;
    void import("@/lib/grammar/module-guides").then((mod) => {
      if (!cancelled) {
        setActiveGuide(mod.getModuleGrammarGuide(guideModuleId));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [guideModuleId]);

  const [badgesExpanded, setBadgesExpanded] = React.useState(false);

  // Selected lesson & voice mission bottom sheet / modal state
  const [selectedLesson, setSelectedLesson] =
    React.useState<PathLessonItem | null>(null);
  const [selectedMission, setSelectedMission] =
    React.useState<VoiceMission | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const startSheetTitleId = React.useId();
  const missionSheetTitleId = React.useId();

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!selectedLesson && !selectedMission) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedLesson(null);
        setSelectedMission(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedLesson, selectedMission]);

  const activeNodeRef = React.useRef<HTMLButtonElement | null>(null);

  const filteredModules = React.useMemo(
    () =>
      modules
        .filter((mod) => mod.cefrLevel === selectedLevel)
        .map((mod) => ({
          ...mod,
          lessons: [...mod.lessons].sort(
            (a, b) =>
              a.orderIndex - b.orderIndex ||
              a.id.localeCompare(b.id, undefined, { numeric: true })
          ),
        }))
        .sort(
          (a, b) =>
            a.orderIndex - b.orderIndex ||
            a.id.localeCompare(b.id, undefined, { numeric: true })
        ),
    [modules, selectedLevel]
  );

  const countByLevel = React.useMemo(() => {
    const counts: Record<CefrLevel, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 };
    for (const mod of modules) {
      counts[mod.cefrLevel] += 1;
    }
    return counts;
  }, [modules]);

  const lessonCountsByLevel = React.useMemo<LevelCountsMap>(() => {
    const map: LevelCountsMap = {};
    for (const mod of modules) {
      const curr = map[mod.cefrLevel] ?? { total: 0, completed: 0 };
      curr.total += mod.lessons.length;
      curr.completed += mod.lessons.filter(
        (l) => l.status === "completed"
      ).length;
      map[mod.cefrLevel] = curr;
    }
    return map;
  }, [modules]);

  const isSelectedUnlocked = isLevelUnlocked(
    selectedLevel,
    settings,
    lessonCountsByLevel
  );
  const isSelectedPassed = isLevelPassed(
    selectedLevel,
    settings,
    lessonCountsByLevel
  );
  const prevLevel = getPreviousCefrLevel(selectedLevel);
  const nextLevel = getNextCefrLevel(selectedLevel);
  const prevCompletion = prevLevel
    ? getLevelCompletion(prevLevel, lessonCountsByLevel)
    : null;

  // Determine the single "active next lesson" in the selected level:
  // 1) If returning from a just-completed lesson, stay in that same module while it still has uncompleted lessons.
  // 2) Otherwise scan modules strictly in order (M1 -> M10) and lessons strictly in order (L1 -> L4)
  //    and select the very first uncompleted lesson.
  const activeLesson = React.useMemo<PathLessonItem | null>(() => {
    if (fromLessonId) {
      const fromModule = filteredModules.find((mod) =>
        mod.lessons.some((l) => l.id === fromLessonId)
      );
      if (fromModule) {
        const nextInSameModule = fromModule.lessons.find(
          (l) => l.status !== "completed"
        );
        if (nextInSameModule) return nextInSameModule;
      }
    }

    for (const mod of filteredModules) {
      const firstIncomplete = mod.lessons.find(
        (l) => l.status !== "completed"
      );
      if (firstIncomplete) return firstIncomplete;
    }
    return null;
  }, [filteredModules, fromLessonId]);
  const activeLessonId = activeLesson?.id ?? null;

  // Smoothly scroll to the active node once after the path renders
  React.useEffect(() => {
    if (!mounted || !activeLessonId) return;
    let rafId = 0;
    const timer = setTimeout(() => {
      rafId = window.requestAnimationFrame(() => {
        activeNodeRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
    }, 140);
    return () => {
      clearTimeout(timer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeLessonId, selectedLevel, mounted]);

  const levelStats = lessonCountsByLevel[selectedLevel] ?? {
    total: 0,
    completed: 0,
  };
  const levelPercent =
    levelStats.total > 0
      ? Math.round((levelStats.completed / levelStats.total) * 100)
      : 0;
  const levelXp = levelStats.completed * 50;
  const chapterMeta = CHAPTER_STORIES[selectedLevel];
  const chapterBadges = React.useMemo(
    () =>
      computeEarnedBadges(
        filteredModules.map((mod) => ({
          id: mod.id,
          cefrLevel: mod.cefrLevel,
          orderIndex: mod.orderIndex,
          title: mod.title,
          totalLessons: mod.lessons.length,
          completedLessons: mod.lessons.filter((l) => l.status === "completed")
            .length,
        }))
      ),
    [filteredModules]
  );

  if (pathState.error && modules.length === 0) {
    return (
      <Card className="text-sm text-destructive">
        Nije moguće učitati module: {pathState.error}
      </Card>
    );
  }

  if (pathState.loading && modules.length === 0) {
    return (
      <div className="flex flex-col gap-3.5" aria-busy="true">
        <div className="h-13 rounded-xl bg-secondary animate-pulse" />
        <Card className="h-40 animate-pulse bg-card/70" />
        <Card className="h-36 animate-pulse bg-card/70" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-12">
      {lockedNoticeLevel && !dismissedLockedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-accent/35 px-4 py-3 text-xs text-foreground"
        >
          <div className="flex items-center gap-2.5">
            <Lock
              aria-hidden="true"
              className="size-4 shrink-0 text-primary"
            />
            <span>
              {t.path.redirectLockedNotice.replace(
                "{level}",
                lockedNoticeLevel
              )}
            </span>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => setDismissedLockedNotice(true)}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Sticky Tactile CEFR Chapter Switcher Pills */}
      <div className="parla-card sticky top-[calc(3.5rem+env(safe-area-inset-top,0px)+0.5rem)] z-20 rounded-2xl bg-card p-1.5 lg:top-3">
        <div
          role="group"
          aria-label={t.path.filterAria}
          className="grid grid-cols-5 gap-1"
        >
          {CEFR_LEVELS.map((level) => {
            const isSelected = selectedLevel === level;
            const moduleCount = countByLevel[level];
            const unlocked = isLevelUnlocked(
              level,
              settings,
              lessonCountsByLevel
            );

            return (
              <button
                key={level}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedLevel(level);
                  setSelectedLesson(null);
                }}
                className={cn(
                  "flex min-h-10 items-center justify-center gap-1 rounded-xl px-1.5 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                  isSelected
                    ? "parla-pill bg-poster-ochre font-bold text-[#1C1917]"
                    : unlocked
                      ? "font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                      : "font-medium text-muted-foreground/70 hover:bg-secondary/60"
                )}
              >
                {!unlocked && (
                  <Lock
                    aria-hidden="true"
                    className="size-3 shrink-0 text-muted-foreground"
                  />
                )}
                <span>{level}</span>
                {moduleCount > 0 && unlocked && (
                  <span
                    className={cn(
                      "hidden rounded-full px-1.5 py-0.5 text-[10px] leading-none sm:inline-block",
                      isSelected
                        ? "bg-[#1C1917]/15 text-[#1C1917]"
                        : "bg-secondary text-muted-foreground"
                    )}
                  >
                    {moduleCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Locked Level Card OR Story-Driven Winding Path */}
      {!isSelectedUnlocked && prevLevel && prevCompletion ? (
        <Card className="border-border/80 bg-card/95 p-6 shadow-xs">
          <CardContent className="mx-auto flex max-w-md flex-col items-center gap-5 p-0 py-4 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border/80 bg-secondary text-muted-foreground">
              <Lock aria-hidden="true" className="size-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                {t.path.lockedTitle.replace("{level}", selectedLevel)}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t.path.lockedDescription
                  .replace("{prev}", prevLevel)
                  .replace("{level}", selectedLevel)}
              </p>
            </div>

            <div className="w-full rounded-xl border border-border/75 bg-background/70 p-4 text-left">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">
                  {t.path.prerequisiteProgressLabel.replace(
                    "{prev}",
                    prevLevel
                  )}
                </span>
                <span className="font-mono font-semibold tabular-nums text-muted-foreground">
                  {prevCompletion.completed} / {prevCompletion.total} (
                  {prevCompletion.percent}%)
                </span>
              </div>
              <Progress
                value={prevCompletion.percent}
                label={t.path.prerequisiteProgressLabel.replace(
                  "{prev}",
                  prevLevel
                )}
              />
            </div>

            <div className="flex w-full flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                onClick={() => setSelectedLevel(prevLevel)}
                className="min-h-11 flex-1 gap-2"
              >
                {t.path.continuePrevLevel.replace("{prev}", prevLevel)}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
              <Link
                href={`/exam/${prevLevel}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "min-h-11 flex-1 gap-2"
                )}
              >
                <Award aria-hidden="true" className="size-4" />
                {t.path.takePrevExam.replace("{prev}", prevLevel)}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : filteredModules.length === 0 ? (
        <Card className="bg-secondary/35 text-center">
          <CardContent className="flex flex-col items-center gap-1.5 py-8">
            <p className="text-sm font-medium text-foreground">
              {t.path.noModulesTitle.replace("{level}", selectedLevel)}
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              {t.path.noModulesDescription}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
          {/* Compact Travel-Poster Chapter Banner */}
          <section
            aria-label={chapterMeta.chapterTitle}
            className="parla-card overflow-hidden rounded-3xl bg-card"
          >
            <div className="grid grid-cols-[1fr_120px] items-stretch sm:grid-cols-[1fr_180px]">
              <div
                className={cn(
                  "flex flex-col justify-between gap-3 p-4 sm:p-5",
                  CHAPTER_POSTER_THEMES[selectedLevel].blockBgClass
                )}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1C1917] bg-[#FDF8EE] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
                      <MapPin aria-hidden="true" className="size-3" />
                      <span>{chapterMeta.destination}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1C1917] bg-poster-ochre px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
                      <Zap aria-hidden="true" className="size-3" />
                      <span>{levelXp} XP</span>
                    </span>
                  </div>

                  <h2 className="mt-2.5 font-brand-serif text-xl font-bold tracking-tight text-[#FAF5EB] sm:text-2xl">
                    {chapterMeta.chapterTitle}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#FAF5EB]/85 sm:text-sm">
                    {chapterMeta.subtitle}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#FAF5EB]/90">
                    <span>Napredak poglavlja</span>
                    <span className="font-mono tabular-nums">
                      {levelStats.completed}/{levelStats.total} ({levelPercent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full border border-[#1C1917] bg-black/25">
                    <div
                      className="h-full bg-poster-ochre transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, levelPercent))}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="relative min-h-[168px] border-l-[1.5px] border-parla-ink bg-[#FDF8EE]">
                <ChapterPosterArt
                  level={selectedLevel}
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            </div>

            {/* Compact Badges & Primary CTA Footer */}
            <div className="flex flex-col gap-3 border-t-[1.5px] border-parla-ink bg-card p-3.5 sm:p-4">
              <div className="rounded-xl border border-border bg-secondary/45 px-3 py-2">
                <button
                  type="button"
                  onClick={() => setBadgesExpanded((prev) => !prev)}
                  aria-expanded={badgesExpanded}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="inline-flex items-center gap-2">
                    <Award aria-hidden="true" className="size-4 text-primary" />
                    <span>
                      Osvojene značke:{" "}
                      <span className="font-mono tabular-nums text-primary">
                        {chapterBadges.earnedCount} / {chapterBadges.totalCount}
                      </span>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span>{badgesExpanded ? "Sakrij" : "Prikaži"}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-3.5 transition-transform duration-200",
                        badgesExpanded && "rotate-180"
                      )}
                    />
                  </span>
                </button>

                {badgesExpanded && (
                  <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                    {chapterBadges.badges.map((badge) => (
                      <div
                        key={badge.moduleId}
                        className={cn(
                          "flex min-w-[132px] shrink-0 items-center gap-2.5 rounded-xl border-[1.5px] px-2.5 py-2 text-left transition-colors",
                          badge.earned
                            ? "border-parla-ink bg-poster-sage-tint text-foreground"
                            : "border-border bg-card text-muted-foreground opacity-75"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-parla-ink",
                            badge.earned
                              ? "bg-poster-emerald text-[#FAF5EB]"
                              : "bg-secondary text-muted-foreground"
                          )}
                        >
                          <StoryUnitIcon icon={badge.icon} className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-bold">
                            Cjelina {badge.unitNumber}
                          </p>
                          <p className="truncate text-[10px] text-muted-foreground">
                            {badge.earned
                              ? "Završeno ✓"
                              : `${badge.completedLessons}/${badge.totalLessons}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeLesson && (
                <Link
                  href={`/lesson/${encodeURIComponent(activeLesson.id)}`}
                  className="parla-btn parla-cta-ochre inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 text-sm font-bold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play aria-hidden="true" className="size-4 shrink-0 fill-current" />
                  <span className="truncate">
                    {activeLesson.status === "in_progress"
                      ? `Nastavi: ${activeLesson.title}`
                      : `Započni: ${activeLesson.title}`}
                  </span>
                </Link>
              )}
            </div>
          </section>

          {/* Units & Winding S-Curve Stepping-Stone Nodes */}
          <div className="flex flex-col gap-10">
            {filteredModules.map((mod) => {
              const episode = getModuleStoryEpisode(mod.id, mod.orderIndex);
              const completedInUnit = mod.lessons.filter(
                (l) => l.status === "completed"
              ).length;
              const isUnitCompleted =
                mod.lessons.length > 0 && completedInUnit >= mod.lessons.length;
              const unitMission = getMissionForUnit(
                selectedLevel,
                episode.unitNumber
              );

              return (
                <section key={mod.id} className="flex flex-col gap-6">
                  {/* Unit Header Strip */}
                  <div
                    className={cn(
                      "parla-card rounded-2xl p-4 sm:p-5",
                      isUnitCompleted
                        ? "bg-poster-sage-tint"
                        : "bg-secondary/65"
                    )}
                  >
                    <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="parla-pill relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-poster-emerald text-[#FAF5EB]">
                          <StoryUnitIcon
                            icon={episode.icon}
                            className="size-5"
                          />
                          {isUnitCompleted && (
                            <span
                              aria-hidden="true"
                              className="absolute -bottom-1 -right-1 flex size-4.5 items-center justify-center rounded-full border-[1.5px] border-parla-ink bg-poster-ochre text-[#1C1917]"
                            >
                              <Check className="size-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                            <span>
                              Cjelina {episode.unitNumber} · {episode.location}
                            </span>
                            <span className="rounded-full border border-parla-ink bg-card px-2 py-0.5 text-[10px] font-bold text-foreground">
                              {completedInUnit}/{mod.lessons.length}
                            </span>
                            {isUnitCompleted && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-parla-ink bg-poster-emerald px-2 py-0.5 text-[10px] font-bold normal-case tracking-normal text-[#FAF5EB]">
                                <Award aria-hidden="true" className="size-3" />
                                <span>Završeno ✓</span>
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 font-brand-serif text-lg font-bold tracking-tight text-foreground sm:text-xl">
                            {mod.title}
                          </h3>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {episode.tagline}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setGuideModuleId(mod.id)}
                        className="parla-btn inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-card px-3.5 text-xs font-bold text-foreground hover:bg-poster-ochre-tint"
                      >
                        <BookOpen aria-hidden="true" className="size-4" />
                        <span>Vodič</span>
                      </button>
                    </div>
                  </div>

                  {/* Winding S-Curve Stepping-Stone Nodes */}
                  {mod.lessons.length === 0 ? (
                    <p className="text-center text-xs text-muted-foreground">
                      {t.path.noLessonsInModule}
                    </p>
                  ) : (
                    <div className="relative mx-auto flex w-full max-w-md flex-col items-center overflow-hidden rounded-3xl px-2 py-5">
                      <PathBackgroundPattern />

                      {mod.lessons.map((lesson, idx) => {
                        const offsetX =
                          S_CURVE_OFFSETS_PX[idx % S_CURVE_OFFSETS_PX.length];
                        const nextOffsetX =
                          idx < mod.lessons.length - 1
                            ? S_CURVE_OFFSETS_PX[
                                (idx + 1) % S_CURVE_OFFSETS_PX.length
                              ]
                            : null;

                        const isCompleted = lesson.status === "completed";
                        const isActive = lesson.id === activeLessonId;
                        const typeInfo = getLessonTypeInfo(lesson);
                        const LessonIcon = typeInfo.icon;

                        // Pick 1 of 8 Italian motifs and place it on the opposite side of the S-curve
                        const motifKind =
                          ITALIAN_MOTIF_CYCLE[
                            (mod.orderIndex * 3 + idx) %
                              ITALIAN_MOTIF_CYCLE.length
                          ];
                        const placeOnLeft =
                          offsetX > 0 || (offsetX === 0 && idx % 2 === 1);

                        return (
                          <div
                            key={lesson.id}
                            className="relative flex w-full flex-col items-center"
                          >
                            {/* Decorative Italian Travel-Poster Motif in Margin */}
                            <div
                              aria-hidden="true"
                              className={cn(
                                "pointer-events-none absolute top-2 z-0 flex size-14 items-center justify-center rounded-2xl border-[1.5px] border-parla-ink/25 bg-card/75 p-1.5 opacity-85 shadow-2xs select-none sm:size-16 dark:border-parla-ink/40 dark:bg-card/55 dark:opacity-80",
                                placeOnLeft
                                  ? "left-1 -rotate-6 sm:left-4"
                                  : "right-1 rotate-6 sm:right-4"
                              )}
                            >
                              <PathItalianMotif
                                kind={motifKind}
                                className="size-full"
                              />
                            </div>
                            {/* Connector SVG Curve to Next Node */}
                            {nextOffsetX !== null && (
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 200 68"
                                className="pointer-events-none absolute top-[62px] z-0 h-[68px] w-[200px] overflow-visible"
                              >
                                <path
                                  d={`M ${100 + offsetX} 0 C ${100 + offsetX} 34, ${100 + nextOffsetX} 34, ${100 + nextOffsetX} 68`}
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="4"
                                  strokeDasharray={
                                    isCompleted ? undefined : "7 7"
                                  }
                                  className={
                                    isCompleted
                                      ? "text-poster-emerald dark:text-[#40916C]"
                                      : "text-parla-ink/35"
                                  }
                                />
                              </svg>
                            )}

                            <div
                              className="relative z-10 flex flex-col items-center pb-8"
                              style={{
                                transform: `translateX(${offsetX}px)`,
                              }}
                            >
                              {/* Floating terracotta KRENI pill on active node */}
                              {isActive && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedLesson(lesson)}
                                  aria-label={`Kreni: ${lesson.title}`}
                                  className="parla-pill mb-2 inline-flex min-h-7 items-center justify-center animate-bounce rounded-full bg-poster-terracotta px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  KRENI
                                </button>
                              )}

                              <button
                                ref={isActive ? activeNodeRef : undefined}
                                data-active-node={isActive ? "true" : undefined}
                                type="button"
                                onClick={() => setSelectedLesson(lesson)}
                                aria-label={`${lesson.title} (${typeInfo.label})`}
                                className={cn(
                                  "parla-btn relative flex h-[72px] w-[72px] scroll-mt-28 scroll-mb-32 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isCompleted
                                    ? "bg-poster-emerald text-[#FAF5EB]"
                                    : isActive
                                      ? "bg-poster-ochre text-[#1C1917]"
                                      : "bg-card text-foreground hover:bg-secondary"
                                )}
                              >
                                {isActive && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute -inset-2 animate-pulse rounded-full border-2 border-poster-terracotta/55"
                                  />
                                )}
                                {isCompleted ? (
                                  <Check
                                    aria-hidden="true"
                                    className="size-8 stroke-[3]"
                                  />
                                ) : (
                                  <LessonIcon
                                    aria-hidden="true"
                                    className="size-7"
                                  />
                                )}
                              </button>

                              <span className="mt-1.5 max-w-[130px] text-center text-xs font-bold leading-tight text-foreground">
                                {typeInfo.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}

                      {unitMission && (
                        <div className="relative flex w-full flex-col items-center pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedMission(unitMission)}
                            aria-label={`Glasovna misija: ${unitMission.title}`}
                            className="parla-btn group relative flex h-[72px] w-[72px] items-center justify-center rounded-full bg-poster-terracotta text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Mic aria-hidden="true" className="size-7" />
                          </button>
                          <span className="mt-1.5 max-w-[160px] text-center text-xs font-bold leading-tight text-poster-terracotta">
                            {unitMission.title}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Chapter Boss Node: Ispit poglavlja */}
          <div className="flex flex-col items-center pt-2">
            <Link
              href={`/exam/${selectedLevel}`}
              className={cn(
                "parla-card parla-btn group flex flex-col items-center gap-3 rounded-3xl p-6 text-center",
                isSelectedPassed
                  ? "bg-poster-sage-tint"
                  : "bg-poster-ochre-tint"
              )}
            >
              <div
                className={cn(
                  "parla-pill flex size-20 items-center justify-center rounded-full transition-transform group-hover:scale-105",
                  isSelectedPassed
                    ? "bg-poster-emerald text-[#FAF5EB]"
                    : "bg-poster-ochre text-[#1C1917]"
                )}
              >
                <Trophy aria-hidden="true" className="size-9" />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <h3 className="font-serif text-xl font-semibold text-foreground">
                    Ispit poglavlja {selectedLevel}
                  </h3>
                  <Badge variant={isSelectedPassed ? "default" : "accent"}>
                    {isSelectedPassed
                      ? t.path.examPassedBadge
                      : t.path.examThresholdBadge}
                  </Badge>
                </div>
                <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                  {nextLevel
                    ? t.path.capstoneExamDescNext
                        .replace("{level}", selectedLevel)
                        .replace("{next}", nextLevel)
                    : t.path.capstoneExamDescFinal.replace(
                        "{level}",
                        selectedLevel
                      )}
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Start Lesson Bottom Sheet (mobile) / Centered Modal (desktop) via Portal */}
      {mounted &&
        selectedLesson &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={startSheetTitleId}
            className="fixed inset-0 z-[80] flex items-end justify-center md:items-center md:p-4"
          >
            {/* Soft dimmed backdrop */}
            <div
              aria-hidden="true"
              onClick={() => setSelectedLesson(null)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />

            {/* Sheet / Modal Card */}
            <div className="parla-card relative z-10 w-full max-w-lg rounded-t-3xl bg-card px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-card-foreground md:rounded-3xl md:p-6">
              {/* Mobile drag handle */}
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border md:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">
                      {getLessonTypeInfo(selectedLesson).label}
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground">
                      ~{Math.min(5, Math.max(3, selectedLesson.estimatedMinutes))}{" "}
                      min · +50 XP
                    </span>
                  </div>
                  <h4
                    id={startSheetTitleId}
                    className="mt-2 break-words font-serif text-xl font-semibold tracking-tight text-foreground"
                  >
                    {selectedLesson.title}
                  </h4>
                  <p className="mt-1 line-clamp-2 break-words text-sm leading-relaxed text-muted-foreground">
                    {selectedLesson.objective}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLesson(null)}
                  aria-label="Zatvori karticu lekcije"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedLesson.id;
                    setSelectedLesson(null);
                    router.push(`/lesson/${encodeURIComponent(targetId)}`);
                  }}
                  className="parla-btn parla-cta-ochre inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play aria-hidden="true" className="size-4 fill-current" />
                  <span>Započni lekciju</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const modId = selectedLesson.moduleId;
                    setSelectedLesson(null);
                    setGuideModuleId(modId);
                  }}
                  className="parla-btn inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-secondary px-4 text-sm font-bold text-foreground hover:bg-poster-sage-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookOpen aria-hidden="true" className="size-4" />
                  <span>Gramatički vodič</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Voice Mission Bottom Sheet (mobile) / Centered Modal (desktop) via Portal */}
      {mounted &&
        selectedMission &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={missionSheetTitleId}
            className="fixed inset-0 z-[80] flex items-end justify-center md:items-center md:p-4"
          >
            <div
              aria-hidden="true"
              onClick={() => setSelectedMission(null)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />

            <div className="parla-card relative z-10 w-full max-w-lg rounded-t-3xl bg-card px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-card-foreground md:rounded-3xl md:p-6">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border md:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">
                      Glasovna misija · {selectedMission.goals.length} cilja
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground">
                      {selectedMission.location}
                    </span>
                  </div>
                  <h4
                    id={missionSheetTitleId}
                    className="mt-2 break-words font-serif text-xl font-semibold tracking-tight text-foreground"
                  >
                    {selectedMission.title}
                  </h4>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    Sugovornik: {selectedMission.characterName} ({selectedMission.characterRole})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedMission(null)}
                  aria-label="Zatvori glasovnu misiju"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>

              <ul className="mt-4 flex flex-col gap-2 rounded-2xl border border-border/75 bg-secondary/45 p-3.5 text-xs text-foreground">
                {selectedMission.goals.map((goal, idx) => (
                  <li key={goal.id} className="flex items-start gap-2">
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                      {idx + 1}
                    </span>
                    <span>{goal.label}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedMission.id;
                    setSelectedMission(null);
                    router.push(`/review/missions/${encodeURIComponent(targetId)}`);
                  }}
                  className="parla-btn inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-poster-terracotta px-5 text-base font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Mic aria-hidden="true" className="size-4" />
                  <span>Započni razgovor</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Grammar Guide Sheet */}
      {activeGuide && (
        <GrammarGuideSheet
          open={guideModuleId !== null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setGuideModuleId(null);
          }}
          guide={activeGuide}
        />
      )}
    </div>
  );
}
