import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LevelExamClient } from "@/components/exam/level-exam-client";
import { isLevelUnlocked } from "@/lib/progression";
import { loadServerProgressionContext } from "@/lib/progression-server";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const metadata: Metadata = {
  title: "Završni ispit razine",
};

function ExamLoadingScreen() {
  return (
    <div
      className="flex h-dvh flex-col bg-background p-4"
      aria-busy="true"
      aria-label="Učitavanje ispita"
    >
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pt-4">
        <div className="h-10 rounded-xl bg-secondary animate-pulse" />
        <div className="h-2 rounded-full bg-secondary animate-pulse" />
        <div className="mt-4 h-56 rounded-2xl border border-border/70 bg-card animate-pulse" />
      </div>
    </div>
  );
}

async function ExamLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ level: string }>;
}) {
  await connection();
  const { level: rawLevel } = await paramsPromise;
  const level = decodeURIComponent(rawLevel).toUpperCase() as CefrLevel;

  if (!CEFR_LEVELS.includes(level)) {
    notFound();
  }

  const { settings, countsByLevel } = await loadServerProgressionContext();
  if (!isLevelUnlocked(level, settings, countsByLevel)) {
    redirect(`/path?locked=${encodeURIComponent(level)}`);
  }

  return <LevelExamClient level={level} />;
}

export default function ExamPage({
  params,
}: {
  params: Promise<{ level: string }>;
}) {
  return (
    <Suspense fallback={<ExamLoadingScreen />}>
      <ExamLoader paramsPromise={params} />
    </Suspense>
  );
}
