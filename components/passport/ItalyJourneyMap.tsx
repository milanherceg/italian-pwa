"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Award, CheckCircle2, Lock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CHAPTER_STORIES } from "@/lib/curriculum/story-journey";
import {
  getLevelCompletion,
  isLevelPassed,
  isLevelUnlocked,
  type LevelCountsMap,
} from "@/lib/progression";
import type { AppSettings } from "@/lib/settings";
import type { CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

interface HubNode {
  level: CefrLevel;
  cityLabel: string;
  regionLabel: string;
  pinX: number;
  pinY: number;
  secondaryPin?: { x: number; y: number; label: string };
}

const HUB_NODES: readonly HubNode[] = [
  {
    level: "A1",
    cityLabel: "Rim",
    regionLabel: "Lazio",
    pinX: 186,
    pinY: 214,
  },
  {
    level: "A2",
    cityLabel: "Firenca",
    regionLabel: "Toskana",
    pinX: 154,
    pinY: 148,
  },
  {
    level: "B1",
    cityLabel: "Milano",
    regionLabel: "Lombardija",
    pinX: 114,
    pinY: 74,
  },
  {
    level: "B2",
    cityLabel: "Venecija & Napulj",
    regionLabel: "Obala i jug",
    pinX: 194,
    pinY: 70,
    secondaryPin: { x: 224, y: 262, label: "Napulj" },
  },
  {
    level: "C1",
    cityLabel: "Bologna & Napulj",
    regionLabel: "Emilia i jug",
    pinX: 162,
    pinY: 108,
  },
];

interface ItalyJourneyMapProps {
  lessonCountsByLevel: LevelCountsMap;
  settings: Pick<AppSettings, "passedLevels">;
  selectedLevel: CefrLevel;
  onSelectLevel: (level: CefrLevel) => void;
}

export function ItalyJourneyMap({
  lessonCountsByLevel,
  settings,
  selectedLevel,
  onSelectLevel,
}: ItalyJourneyMapProps) {
  const activeHub =
    HUB_NODES.find((h) => h.level === selectedLevel) ?? HUB_NODES[0]!;
  const activeChapter = CHAPTER_STORIES[activeHub.level];
  const activeCompletion = getLevelCompletion(
    activeHub.level,
    lessonCountsByLevel
  );
  const activeUnlocked = isLevelUnlocked(
    activeHub.level,
    settings,
    lessonCountsByLevel
  );
  const activePassed = isLevelPassed(
    activeHub.level,
    settings,
    lessonCountsByLevel
  );

  // Determine highest unlocked or passed region for subtle highlight
  const levelStatus = React.useMemo(() => {
    const map: Record<
      CefrLevel,
      { unlocked: boolean; passed: boolean; percent: number }
    > = {
      A1: { unlocked: true, passed: false, percent: 0 },
      A2: { unlocked: false, passed: false, percent: 0 },
      B1: { unlocked: false, passed: false, percent: 0 },
      B2: { unlocked: false, passed: false, percent: 0 },
      C1: { unlocked: false, passed: false, percent: 0 },
    };
    for (const node of HUB_NODES) {
      map[node.level] = {
        unlocked: isLevelUnlocked(node.level, settings, lessonCountsByLevel),
        passed: isLevelPassed(node.level, settings, lessonCountsByLevel),
        percent: getLevelCompletion(node.level, lessonCountsByLevel).percent,
      };
    }
    return map;
  }, [lessonCountsByLevel, settings]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
      {/* Stylized Editorial SVG Map of Italy */}
      <div className="relative flex items-center justify-center rounded-2xl border border-border/80 bg-gradient-to-b from-secondary/35 via-card to-accent/25 p-4 sm:p-6 lg:col-span-6">
        <svg
          viewBox="0 0 360 430"
          role="img"
          aria-label="Karta Italije s poglavljima tečaja Parla"
          className="h-auto w-full max-w-[320px] select-none overflow-visible"
        >
          <defs>
            <filter id="pin-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Sea Compass Lines */}
          <circle
            cx="180"
            cy="215"
            r="168"
            fill="none"
            stroke="currentColor"
            strokeDasharray="2 6"
            className="text-border/70"
            strokeWidth="1"
          />

          {/* Italian Peninsula Silhouette */}
          <path
            d="M 86 58
               C 96 42, 126 36, 152 40
               C 172 34, 196 36, 212 46
               C 224 54, 218 68, 204 76
               C 192 84, 190 96, 196 112
               C 202 128, 216 144, 228 164
               C 240 184, 250 202, 266 218
               C 284 236, 304 252, 316 266
               C 322 274, 314 282, 304 278
               C 290 272, 278 264, 268 270
               C 262 274, 270 288, 276 302
               C 280 314, 272 332, 260 344
               C 250 354, 240 350, 242 336
               C 244 322, 252 308, 244 294
               C 236 280, 220 268, 206 254
               C 192 240, 176 226, 162 208
               C 150 192, 144 174, 134 156
               C 124 138, 114 122, 102 114
               C 90 106, 78 112, 72 104
               C 66 94, 76 74, 86 58 Z"
            className="fill-[#E7EFEA] stroke-[#1B4332]/40 dark:fill-[#16261F] dark:stroke-[#40916C]/50"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Subtle Regional Highlight Zones */}
          {/* North (B1/B2) */}
          <path
            d="M 88 60 C 110 42, 180 38, 206 52 C 212 64, 196 80, 184 94 C 154 98, 116 98, 88 94 Z"
            className={cn(
              "transition-opacity duration-300",
              levelStatus.B1.passed || levelStatus.B2.passed
                ? "fill-[#1B4332]/28 dark:fill-[#40916C]/30"
                : levelStatus.B1.unlocked
                  ? "fill-[#1B4332]/14 dark:fill-[#40916C]/18"
                  : "fill-stone-400/15 dark:fill-stone-500/10"
            )}
          />
          {/* Tuscany (A2) */}
          <ellipse
            cx="154"
            cy="148"
            rx="24"
            ry="22"
            className={cn(
              "transition-opacity duration-300",
              levelStatus.A2.passed
                ? "fill-[#1B4332]/30 dark:fill-[#40916C]/32"
                : levelStatus.A2.unlocked
                  ? "fill-[#1B4332]/15 dark:fill-[#40916C]/18"
                  : "fill-stone-400/15 dark:fill-stone-500/10"
            )}
          />
          {/* Lazio / Rome (A1) */}
          <ellipse
            cx="186"
            cy="214"
            rx="22"
            ry="20"
            className={cn(
              "transition-opacity duration-300",
              levelStatus.A1.passed
                ? "fill-[#1B4332]/32 dark:fill-[#40916C]/35"
                : "fill-[#1B4332]/16 dark:fill-[#40916C]/20"
            )}
          />

          {/* Sicily */}
          <path
            d="M 188 358
               C 208 352, 232 350, 242 358
               C 246 368, 236 386, 224 394
               C 212 396, 196 384, 184 374
               C 178 368, 180 360, 188 358 Z"
            className={cn(
              "stroke-[#1B4332]/40 transition-colors dark:stroke-[#40916C]/50",
              levelStatus.B2.passed
                ? "fill-[#1B4332]/30 dark:fill-[#40916C]/30"
                : "fill-[#E7EFEA] dark:fill-[#16261F]"
            )}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Sardinia */}
          <path
            d="M 74 236
               C 84 230, 96 234, 98 248
               C 100 268, 98 292, 88 304
               C 78 310, 68 300, 66 284
               C 64 266, 66 244, 74 236 Z"
            className="fill-[#E7EFEA] stroke-[#1B4332]/40 dark:fill-[#16261F] dark:stroke-[#40916C]/50"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Dotted Travel Route: A1 -> A2 -> B1 -> B2 (Venice) -> C1 (Bologna) -> B2/C1 (Naples) */}
          <path
            d="M 186 214 Q 162 184 154 148 Q 134 108 114 74 Q 154 58 194 70 Q 178 90 162 108 Q 208 184 224 262"
            fill="none"
            stroke="#D97706"
            strokeWidth="2"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Interactive Chapter Pins */}
          {HUB_NODES.map((node) => {
            const st = levelStatus[node.level];
            const isSelected = selectedLevel === node.level;

            return (
              <g key={node.level}>
                {node.secondaryPin && (
                  <g
                    onClick={() => onSelectLevel(node.level)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={node.secondaryPin.x}
                      cy={node.secondaryPin.y}
                      r={isSelected ? 6 : 4.5}
                      fill={st.passed ? "#1B4332" : "#D97706"}
                      stroke="#FAF9F6"
                      strokeWidth="1.5"
                    />
                    <text
                      x={node.secondaryPin.x + 10}
                      y={node.secondaryPin.y + 4}
                      className="fill-muted-foreground text-[10px] font-medium"
                    >
                      {node.secondaryPin.label}
                    </text>
                  </g>
                )}

                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.level} ${node.cityLabel} (${node.regionLabel})`}
                  onClick={() => onSelectLevel(node.level)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectLevel(node.level);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {isSelected && (
                    <circle
                      cx={node.pinX}
                      cy={node.pinY}
                      r="16"
                      fill="#D97706"
                      opacity="0.22"
                    />
                  )}
                  <circle
                    cx={node.pinX}
                    cy={node.pinY}
                    r={isSelected ? 9 : 7.5}
                    filter={isSelected ? "url(#pin-glow)" : undefined}
                    className={cn(
                      "transition-all",
                      st.passed
                        ? "fill-[#1B4332] dark:fill-[#40916C]"
                        : st.unlocked
                          ? "fill-[#D97706]"
                          : "fill-stone-400 dark:fill-stone-600"
                    )}
                    stroke="#FAF9F6"
                    strokeWidth="2.5"
                  />
                  {/* Level tag beside pin */}
                  <g
                    transform={`translate(${
                      node.level === "B1" ? node.pinX - 58 : node.pinX + 12
                    }, ${node.pinY - 10})`}
                  >
                    <rect
                      x="0"
                      y="0"
                      width="48"
                      height="20"
                      rx="6"
                      className={cn(
                        isSelected
                          ? "fill-primary stroke-primary"
                          : "fill-card/95 stroke-border"
                      )}
                      strokeWidth="1"
                    />
                    <text
                      x="24"
                      y="13.5"
                      textAnchor="middle"
                      className={cn(
                        "font-mono text-[10px] font-bold",
                        isSelected
                          ? "fill-primary-foreground"
                          : "fill-foreground"
                      )}
                    >
                      {node.level}
                    </text>
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Chapter Detail Card */}
      <div className="flex flex-col gap-3 lg:col-span-6">
        <div className="grid grid-cols-5 gap-1.5">
          {HUB_NODES.map((node) => {
            const st = levelStatus[node.level];
            const isSelected = selectedLevel === node.level;
            return (
              <button
                key={node.level}
                type="button"
                onClick={() => onSelectLevel(node.level)}
                className={cn(
                  "flex min-h-10 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : st.unlocked
                      ? "border-border/80 bg-card text-foreground hover:border-primary/40"
                      : "border-border/60 bg-secondary/40 text-muted-foreground"
                )}
              >
                <span className="font-mono">{node.level}</span>
                <span className="max-w-full truncate text-[10px] font-normal opacity-85">
                  {node.cityLabel.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>

        <Card className="border-border/80 bg-card shadow-xs">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="accent" className="font-mono">
                    {activeHub.level}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <MapPin aria-hidden="true" className="size-3.5 text-amber-600 dark:text-amber-400" />
                    {activeHub.cityLabel} ({activeHub.regionLabel})
                  </span>
                </div>
                <h2 className="font-serif text-xl font-bold text-foreground">
                  {activeChapter.chapterTitle}
                </h2>
              </div>

              <Badge
                variant={
                  activePassed
                    ? "default"
                    : activeUnlocked
                      ? "accent"
                      : "secondary"
                }
                className="gap-1"
              >
                {activePassed ? (
                  <>
                    <CheckCircle2 aria-hidden="true" className="size-3" />
                    <span>Pečat osvojen</span>
                  </>
                ) : activeUnlocked ? (
                  <span>Aktivno poglavlje</span>
                ) : (
                  <>
                    <Lock aria-hidden="true" className="size-3" />
                    <span>Zaključano</span>
                  </>
                )}
              </Badge>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {activeChapter.subtitle}
            </p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  Napredak poglavlja
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {activeCompletion.completed} / {activeCompletion.total} lekcija (
                  {activeCompletion.percent}%)
                </span>
              </div>
              <Progress
                value={activeCompletion.percent}
                label={`${activeHub.level}: ${activeCompletion.percent}%`}
                className="h-2.5"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {activeUnlocked ? (
                <>
                  <Link
                    href={`/path?level=${activeHub.level}`}
                    className={cn(
                      buttonVariants({ variant: "default", size: "sm" }),
                      "min-h-10 flex-1 gap-1.5"
                    )}
                  >
                    <span>Otvori lekcije</span>
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                  <Link
                    href={`/exam/${activeHub.level}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "min-h-10 gap-1.5"
                    )}
                  >
                    <Award aria-hidden="true" className="size-3.5" />
                    <span>{activePassed ? "Ponovi ispit" : "Ispit razine"}</span>
                  </Link>
                </>
              ) : (
                <div className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/35 px-3 text-xs text-muted-foreground">
                  <Lock aria-hidden="true" className="size-3.5" />
                  <span>
                    Završi prethodno poglavlje da otključaš {activeHub.cityLabel}.
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
