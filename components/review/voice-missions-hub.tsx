"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Mic,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  readCompletedMissionIds,
  VOICE_MISSIONS,
} from "@/lib/curriculum/voice-missions";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

type FilterLevel = "ALL" | CefrLevel;

const LEVEL_BADGE_STYLES: Record<CefrLevel, string> = {
  A1: "border-emerald-500/25 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  A2: "border-sky-500/25 bg-sky-500/12 text-sky-800 dark:text-sky-300",
  B1: "border-amber-500/25 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  B2: "border-violet-500/25 bg-violet-500/12 text-violet-800 dark:text-violet-300",
  C1: "border-rose-600/25 bg-rose-600/12 text-rose-900 dark:text-rose-300",
};

export function VoiceMissionsHub() {
  const [selectedLevel, setSelectedLevel] = React.useState<FilterLevel>("ALL");
  const [completedIds, setCompletedIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    setCompletedIds(readCompletedMissionIds());
  }, []);

  const filteredMissions = React.useMemo(() => {
    if (selectedLevel === "ALL") return VOICE_MISSIONS;
    return VOICE_MISSIONS.filter((m) => m.level === selectedLevel);
  }, [selectedLevel]);

  const completedCount = completedIds.filter((id) =>
    VOICE_MISSIONS.some((m) => m.id === id)
  ).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-6">
      {/* Top Breadcrumb & Title */}
      <div className="flex flex-col gap-3">
        <Link
          href="/review"
          className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/80"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Natrag na Ponavljanje
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Mic aria-hidden="true" className="size-3.5" />
              Snađi se u situaciji
            </div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Glasovne misije
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Ispuni 3 konkretna životna cilja u 4–6 kratkih poteza na talijanskom.
              Govori u mikrofon ili tipkaj — uz trenutni prijevod, savjet trenera i
              pomoć kad zapneš.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-black/[0.07] bg-white/85 px-3.5 py-2.5 text-xs shadow-sm dark:border-white/[0.09] dark:bg-[#121D19]/85">
            <Sparkles
              aria-hidden="true"
              className="size-4 shrink-0 text-amber-500"
            />
            <div>
              <p className="font-semibold text-foreground tabular-nums">
                {completedCount} / {VOICE_MISSIONS.length} završeno
              </p>
              <p className="text-[11px] text-muted-foreground">+60 XP po misiji</p>
            </div>
          </div>
        </div>
      </div>

      {/* CEFR Level Filter Pills */}
      <div
        role="group"
        aria-label="Filtriraj po CEFR razini"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setSelectedLevel("ALL")}
          aria-pressed={selectedLevel === "ALL"}
          className={cn(
            "min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            selectedLevel === "ALL"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-black/[0.08] bg-white/80 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-[#121D19]/80"
          )}
        >
          Sve razine ({VOICE_MISSIONS.length})
        </button>
        {CEFR_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setSelectedLevel(lvl)}
            aria-pressed={selectedLevel === lvl}
            className={cn(
              "min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selectedLevel === lvl
                ? "border-primary bg-primary text-primary-foreground"
                : "border-black/[0.08] bg-white/80 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-[#121D19]/80"
            )}
          >
            {lvl}
          </button>
        ))}
      </div>

      {/* Mission Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredMissions.map((mission) => {
          const isCompleted = completedIds.includes(mission.id);
          return (
            <Card
              key={mission.id}
              className={cn(
                "flex flex-col justify-between transition-colors",
                isCompleted
                  ? "border-emerald-500/35 bg-gradient-to-br from-card via-card to-emerald-500/[0.05]"
                  : "hover:border-primary/35"
              )}
            >
              <CardHeader className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide",
                        LEVEL_BADGE_STYLES[mission.level]
                      )}
                    >
                      {mission.level}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <UserCheck aria-hidden="true" className="size-3.5" />
                      {mission.characterName} · {mission.characterRole}
                    </span>
                  </div>

                  {isCompleted && (
                    <Badge className="gap-1 border border-emerald-500/30 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300">
                      <CheckCircle2 aria-hidden="true" className="size-3" />
                      Završeno ✓
                    </Badge>
                  )}
                </div>

                <div>
                  <CardTitle className="text-lg">{mission.title}</CardTitle>
                  <CardDescription className="mt-1 inline-flex items-center gap-1 text-xs">
                    <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                    {mission.location}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  3 cilja misije
                </p>
                <ol className="space-y-1.5 text-xs text-foreground/90">
                  {mission.goals.map((goal, idx) => (
                    <li key={goal.id} className="flex items-start gap-2">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[10px] font-bold text-primary">
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{goal.label}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>

              <CardFooter>
                <Link
                  href={`/review/missions/${encodeURIComponent(mission.id)}`}
                  className="w-full"
                >
                  <Button
                    variant={isCompleted ? "outline" : "default"}
                    size="lg"
                    className="w-full justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mic aria-hidden="true" className="size-4" />
                      {isCompleted ? "Ponovi misiju" : "Pokreni misiju"}
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
