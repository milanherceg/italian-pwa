"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { VocabGrowthSummary } from "@/lib/analytics";

const HR_MONTHS_SHORT = [
  "sij",
  "velj",
  "ožu",
  "tra",
  "svi",
  "lip",
  "srp",
  "kol",
  "ruj",
  "lis",
  "stu",
  "pro",
] as const;

function formatShortHrDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
  return `${dt.getDate()}. ${HR_MONTHS_SHORT[dt.getMonth()] ?? ""}`;
}

export function VocabularyGrowthChart({
  growth,
}: {
  growth: VocabGrowthSummary;
}) {
  const [activeIdx, setActiveIdx] = React.useState<number>(() =>
    Math.max(0, growth.points.length - 1)
  );

  React.useEffect(() => {
    setActiveIdx(Math.max(0, growth.points.length - 1));
  }, [growth.points.length]);

  const points = growth.points;
  const activePoint = points[activeIdx] ?? points[points.length - 1] ?? null;

  // Responsive SVG dimensions
  const width = 560;
  const height = 190;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    10,
    ...points.map((p) => Math.max(p.savedCount, p.masteredCount))
  );
  const yMax = Math.ceil(maxVal / 5) * 5;

  const getX = (idx: number) =>
    points.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW;

  const getY = (val: number) =>
    padTop + plotH - (Math.max(0, val) / yMax) * plotH;

  const savedCoords = points.map((p, i) => `${getX(i)},${getY(p.savedCount)}`);
  const masteredCoords = points.map(
    (p, i) => `${getX(i)},${getY(p.masteredCount)}`
  );

  const savedPolyline = savedCoords.join(" ");
  const masteredPolyline = masteredCoords.join(" ");

  const savedArea =
    points.length > 0
      ? `M ${getX(0)},${padTop + plotH} L ${savedCoords.join(" L ")} L ${getX(points.length - 1)},${padTop + plotH} Z`
      : "";

  const yTicks = [0, Math.round(yMax / 2), yMax];

  return (
    <Card className="border-border/80 bg-card shadow-xs">
      <CardHeader className="gap-3 border-b border-border/60 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="size-4 text-primary" />
              <span>Rast vokabulara</span>
            </CardTitle>
            <CardDescription>
              Kumulativni broj spremljenih SRS kartica i savladanih riječi.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#74b592] dark:bg-[#52b788]" />
              <span>Spremljeno ({growth.totalSaved})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#1B4332] dark:bg-[#2dd4bf]" />
              <span>Savladano ({growth.totalMastered})</span>
            </span>
          </div>
        </div>

        {/* Interactive point readout */}
        {activePoint && growth.hasEnoughHistory && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2 text-xs tabular-nums">
            <span className="font-semibold text-foreground">
              {formatShortHrDate(activePoint.dateStr)}
            </span>
            <span className="text-muted-foreground">
              Spremljeno:{" "}
              <strong className="text-foreground">
                {activePoint.savedCount}
              </strong>{" "}
              · Savladano:{" "}
              <strong className="text-foreground">
                {activePoint.masteredCount}
              </strong>
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-5">
        {!growth.hasEnoughHistory ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/80 bg-secondary/25 px-4 py-8 text-center">
            <TrendingUp
              aria-hidden="true"
              className="size-6 text-muted-foreground/70"
            />
            <p className="text-sm font-medium text-foreground">
              Krivulja se puni kako dodaješ nove kartice
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              Trenutno imaš {growth.totalSaved} spremljenih SRS kartica i{" "}
              {growth.totalMastered} savladanih riječi. Nakon nekoliko dana
              učenja ovdje će se prikazati tvoj dugoročni trend.
            </p>
          </div>
        ) : (
          <div className="w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label="Graf rasta vokabulara kroz tjedne"
              className="h-auto w-full overflow-visible"
            >
              {/* Horizontal gridlines & Y-axis labels */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={`yt-${tick}`}>
                    <line
                      x1={padLeft}
                      x2={width - padRight}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="3 4"
                      className="text-border/80"
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-muted-foreground font-mono text-[10px]"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Soft emerald area under Saved SRS line */}
              <path
                d={savedArea}
                className="fill-[#74b592]/15 dark:fill-[#52b788]/15"
              />

              {/* Saved SRS line */}
              <polyline
                fill="none"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={savedPolyline}
                className="stroke-[#74b592] dark:stroke-[#52b788]"
              />

              {/* Mastered Words line */}
              <polyline
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={masteredPolyline}
                className="stroke-[#1B4332] dark:stroke-[#2dd4bf]"
              />

              {/* Interactive checkpoints */}
              {points.map((pt, idx) => {
                const x = getX(idx);
                const ySaved = getY(pt.savedCount);
                const yMastered = getY(pt.masteredCount);
                const isActive = idx === activeIdx;
                const showXLabel =
                  idx === 0 ||
                  idx === points.length - 1 ||
                  idx === Math.floor(points.length / 2);

                return (
                  <g key={pt.dateStr}>
                    {isActive && (
                      <line
                        x1={x}
                        x2={x}
                        y1={padTop}
                        y2={padTop + plotH}
                        stroke="currentColor"
                        strokeWidth="1"
                        className="text-border"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={ySaved}
                      r={isActive ? 4.5 : 2.5}
                      className="fill-[#74b592] dark:fill-[#52b788]"
                    />
                    <circle
                      cx={x}
                      cy={yMastered}
                      r={isActive ? 4.5 : 2.5}
                      className="fill-[#1B4332] dark:fill-[#2dd4bf]"
                    />
                    {showXLabel && (
                      <text
                        x={x}
                        y={height - 6}
                        textAnchor={
                          idx === 0
                            ? "start"
                            : idx === points.length - 1
                              ? "end"
                              : "middle"
                        }
                        className="fill-muted-foreground text-[10px]"
                      >
                        {formatShortHrDate(pt.dateStr)}
                      </text>
                    )}
                    {/* Wide invisible tap target */}
                    <rect
                      x={x - plotW / (points.length * 2)}
                      y={padTop}
                      width={plotW / points.length}
                      height={plotH + 16}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setActiveIdx(idx)}
                      onMouseEnter={() => setActiveIdx(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
