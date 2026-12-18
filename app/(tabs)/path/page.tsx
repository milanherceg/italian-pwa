import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  CurriculumPathClient,
  type LessonStatus,
  type PathModuleItem,
} from "@/components/path/curriculum-path-client";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import {
  LocalizedModuleOverlaySchema,
  type LocalizedModuleOverlay,
} from "@/lib/schemas/localize";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const metadata: Metadata = {
  title: "Path",
};

function PathLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-3.5" aria-busy="true">
      <div className="h-13 rounded-xl bg-secondary animate-pulse" />
      <Card className="h-40 animate-pulse bg-card/70" />
      <Card className="h-36 animate-pulse bg-card/70" />
    </div>
  );
}

async function CurriculumPathData({
  searchParamsPromise,
}: {
  searchParamsPromise?: Promise<{ locked?: string; level?: string }>;
}) {
  await connection();
  const resolvedParams = searchParamsPromise ? await searchParamsPromise : {};
  const lockedParam = resolvedParams.locked?.toUpperCase();
  const levelParam = resolvedParams.level?.toUpperCase();
  const lockedNoticeLevel = CEFR_LEVELS.includes(lockedParam as CefrLevel)
    ? (lockedParam as CefrLevel)
    : null;
  const requestedLevel = CEFR_LEVELS.includes(levelParam as CefrLevel)
    ? (levelParam as CefrLevel)
    : null;

  if (!isSupabaseConfigured()) {
    return (
      <Card className="text-sm text-muted-foreground">
        Configure <code className="font-mono text-foreground">.env.local</code>{" "}
        with your Supabase URL and key to load the live curriculum.
      </Card>
    );
  }

  const supabase = await createClient();

  const [modulesRes, lessonsRes, progressRes, localizationsRes] =
    await Promise.all([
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
      supabase
        .from("lesson_progress")
        .select("lesson_id, status, last_score"),
      supabase
        .from("content_localizations")
        .select("entity_id, content")
        .eq("entity_type", "module")
        .eq("lang", "hr"),
    ]);

  if (modulesRes.error) {
    return (
      <Card className="text-sm text-destructive">
        Unable to load modules: {modulesRes.error.message}
      </Card>
    );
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

  const modules: PathModuleItem[] = (modulesRes.data ?? []).map((mod) => ({
    id: mod.id,
    cefrLevel: mod.cefr_level,
    orderIndex: mod.order_index,
    title: mod.title,
    grammarFocus: mod.grammar_focus,
    lexicalFocus: mod.lexical_focus,
    lessons: lessonsByModule.get(mod.id) ?? [],
  }));

  // Default to the first CEFR level that has an in-progress or uncompleted lesson
  const activeModule =
    modules.find((m) =>
      m.lessons.some((l) => l.status === "in_progress")
    ) ??
    modules.find((m) =>
      m.lessons.some((l) => l.status !== "completed")
    ) ??
    modules[0];

  const initialLevel: CefrLevel =
    requestedLevel ?? activeModule?.cefrLevel ?? "A1";

  const initialHrOverlays: Record<string, LocalizedModuleOverlay> = {};
  for (const row of localizationsRes.data ?? []) {
    const valid = LocalizedModuleOverlaySchema.safeParse(row.content);
    if (valid.success) {
      initialHrOverlays[row.entity_id] = valid.data;
    }
  }

  return (
    <CurriculumPathClient
      modules={modules}
      initialLevel={initialLevel}
      lockedNoticeLevel={lockedNoticeLevel}
      initialHrOverlays={initialHrOverlays}
    />
  );
}

export default function PathPage({
  searchParams,
}: {
  searchParams?: Promise<{ locked?: string; level?: string }>;
}) {
  return (
    <>
      <PageHeader
        i18nKey="path"
        eyebrow="Curriculum"
        title="Structured Path"
        description="Expand a module to inspect its grammar focus and launch any 5-step lesson."
        cefrBadge="A1–B2"
      />

      <Suspense fallback={<PathLoadingSkeleton />}>
        <CurriculumPathData searchParamsPromise={searchParams} />
      </Suspense>
    </>
  );
}
