import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoiceMissionPlayer } from "@/components/review/voice-mission-player";
import {
  getVoiceMissionById,
  VOICE_MISSIONS,
} from "@/lib/curriculum/voice-missions";

export function generateStaticParams() {
  return VOICE_MISSIONS.map((m) => ({ missionId: m.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ missionId: string }>;
}): Promise<Metadata> {
  const { missionId } = await params;
  const mission = getVoiceMissionById(decodeURIComponent(missionId));
  return {
    title: mission
      ? `${mission.title} · Glasovna misija`
      : "Glasovna misija",
  };
}

function MissionLoadingFallback() {
  return (
    <div
      className="mx-auto flex h-dvh w-full max-w-2xl flex-col gap-4 p-4"
      aria-busy="true"
      aria-label="Učitavanje glasovne misije"
    >
      <div className="h-14 rounded-2xl bg-secondary animate-pulse" />
      <div className="h-24 rounded-2xl bg-secondary animate-pulse" />
      <div className="flex-1 rounded-2xl bg-secondary/50 animate-pulse" />
    </div>
  );
}

async function MissionLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ missionId: string }>;
}) {
  const { missionId } = await paramsPromise;
  const mission = getVoiceMissionById(decodeURIComponent(missionId));
  if (!mission) {
    notFound();
  }
  return <VoiceMissionPlayer mission={mission} />;
}

export default function VoiceMissionPlayerPage({
  params,
}: {
  params: Promise<{ missionId: string }>;
}) {
  return (
    <Suspense fallback={<MissionLoadingFallback />}>
      <MissionLoader paramsPromise={params} />
    </Suspense>
  );
}
