import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LessonPlayer } from "@/components/lesson/lesson-player";
import { isLevelUnlocked } from "@/lib/progression";
import { loadServerProgressionContext } from "@/lib/progression-server";
import { normalizeLessonContent } from "@/lib/schemas/lesson";
import { createClient } from "@/lib/supabase/server";
import type { CefrLevel } from "@/lib/types";

export const metadata: Metadata = {
  title: "Lesson",
};

function LessonLoadingScreen() {
  return (
    <div
      className="flex h-dvh flex-col bg-background p-4"
      aria-busy="true"
      aria-label="Loading lesson"
    >
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pt-4">
        <div className="h-10 rounded-xl bg-secondary animate-pulse" />
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-1.5 rounded-full bg-secondary animate-pulse"
            />
          ))}
        </div>
        <div className="mt-4 h-44 rounded-xl bg-card border border-border/70 animate-pulse" />
        <div className="h-36 rounded-xl bg-card border border-border/70 animate-pulse" />
      </div>
    </div>
  );
}

async function LessonLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ lessonId: string }>;
}) {
  await connection();
  const { lessonId: rawParam } = await paramsPromise;
  const lessonId = decodeURIComponent(rawParam);

  const supabase = await createClient();

  const [lessonRes, progressRes, localizationRes, progression] = await Promise.all([
    supabase
      .from("lessons")
      .select("id, cefr_level, content")
      .eq("id", lessonId)
      .maybeSingle(),
    supabase
      .from("lesson_progress")
      .select("status, current_step")
      .eq("lesson_id", lessonId)
      .maybeSingle(),
    supabase
      .from("content_localizations")
      .select("content")
      .eq("entity_type", "lesson")
      .eq("entity_id", lessonId)
      .eq("lang", "hr")
      .maybeSingle(),
    loadServerProgressionContext(),
  ]);

  if (lessonRes.error || !lessonRes.data) {
    notFound();
  }

  const lessonLevel = lessonRes.data.cefr_level as CefrLevel;
  if (!isLevelUnlocked(lessonLevel, progression.settings, progression.countsByLevel)) {
    redirect(`/path?locked=${encodeURIComponent(lessonLevel)}`);
  }

  const lesson = normalizeLessonContent(lessonRes.data.content);
  let initialLocalizedLesson = null;
  if (localizationRes.data?.content) {
    try {
      initialLocalizedLesson = normalizeLessonContent(
        localizationRes.data.content
      );
    } catch {
      initialLocalizedLesson = null;
    }
  }

  const resumeStep =
    progressRes.data?.status === "in_progress"
      ? progressRes.data.current_step
      : 1;

  return (
    <LessonPlayer
      lesson={lesson}
      initialStep={resumeStep}
      initialLocalizedLesson={initialLocalizedLesson}
    />
  );
}

export default function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  return (
    <Suspense fallback={<LessonLoadingScreen />}>
      <LessonLoader paramsPromise={params} />
    </Suspense>
  );
}
