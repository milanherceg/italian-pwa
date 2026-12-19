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
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const metadata: Metadata = {
  title: "Tečaj",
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
  searchParamsPromise?: Promise<{
    locked?: string;
    level?: string;
    fromLesson?: string;
  }>;
}) {
  await connection();
  const resolvedParams = searchParamsPromise ? await searchParamsPromise : {};
  const lockedParam = resolvedParams.locked?.toUpperCase();
  const levelParam = resolvedParams.level?.toUpperCase();
  const fromLessonId = resolvedParams.fromLesson?.trim() || null;
  const lockedNoticeLevel = CEFR_LEVELS.includes(lockedParam as CefrLevel)
    ? (lockedParam as CefrLevel)
    : null;
  const requestedLevel = CEFR_LEVELS.includes(levelParam as CefrLevel)
    ? (levelParam as CefrLevel)
    : null;

  if (!isSupabaseConfigured()) {
    return (
      <Card className="text-sm text-muted-foreground">
        Postavi <code className="font-mono text-foreground">.env.local</code>{" "}
        sa Supabase URL-om i ključem za učitavanje kurikuluma.
      </Card>
    );
  }

  const supabase = await createClient();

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
    supabase
      .from("lesson_progress")
      .select("lesson_id, status, last_score"),
  ]);

  if (modulesRes.error) {
    return (
      <Card className="text-sm text-destructive">
        Nije moguće učitati module: {modulesRes.error.message}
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

  const levelRank: Record<CefrLevel, number> = { A1: 0, A2: 1, B1: 2, B2: 3 };
  const modules: PathModuleItem[] = (modulesRes.data ?? [])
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
        levelRank[a.cefrLevel] - levelRank[b.cefrLevel] ||
        a.orderIndex - b.orderIndex ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
    );

  // If returning from a just-completed lesson, stay on that module's level if it still has uncompleted lessons.
  // Otherwise, select the first module in strict sequential order that has any uncompleted lesson.
  const fromModule = fromLessonId
    ? modules.find((m) => m.lessons.some((l) => l.id === fromLessonId))
    : undefined;
  const fromModuleHasIncomplete = fromModule
    ? fromModule.lessons.some((l) => l.status !== "completed")
    : false;

  const activeModule =
    (fromModuleHasIncomplete ? fromModule : undefined) ??
    modules.find((m) =>
      m.lessons.some((l) => l.status !== "completed")
    ) ??
    modules[0];

  const initialLevel: CefrLevel =
    requestedLevel ?? activeModule?.cefrLevel ?? "A1";

  return (
    <CurriculumPathClient
      modules={modules}
      initialLevel={initialLevel}
      lockedNoticeLevel={lockedNoticeLevel}
      fromLessonId={fromLessonId}
    />
  );
}

export default function PathPage({
  searchParams,
}: {
  searchParams?: Promise<{
    locked?: string;
    level?: string;
    fromLesson?: string;
  }>;
}) {
  return (
    <>
      <PageHeader
        i18nKey="path"
        eyebrow="Kurikulum"
        title="Strukturirani tečaj"
        description="Proširi modul za pregled gramatičkog fokusa i pokreni bilo koju lekciju u 5 koraka."
        cefrBadge="A1–B2"
      />

      <Suspense fallback={<PathLoadingSkeleton />}>
        <CurriculumPathData searchParamsPromise={searchParams} />
      </Suspense>
    </>
  );
}
