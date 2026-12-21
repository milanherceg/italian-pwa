"use client";

import { BarChart3 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SkillBreakdownSummary } from "@/lib/progress/skill-tracker";
import { cn } from "@/lib/utils";

function formatMinutesLabel(minutes: number): string {
  if (minutes <= 0) return "0 min";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function SkillBreakdownCard({
  breakdown,
}: {
  breakdown: SkillBreakdownSummary;
}) {
  return (
    <Card className="flex h-full flex-col border-border/80 bg-card shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 aria-hidden="true" className="size-4 text-primary" />
              <span>Raspodjela vremena po vještinama</span>
            </CardTitle>
            <CardDescription>
              Praćeno vrijeme učenja kroz pet ključnih područja jezika.
            </CardDescription>
          </div>
          {breakdown.hasAnyActivity && (
            <span className="rounded-full border border-border/75 bg-secondary/50 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-foreground">
              {formatMinutesLabel(breakdown.totalMinutes)}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="flex flex-col gap-4">
          {/* Proportional horizontal stacked bar */}
          <div
            role="img"
            aria-label="Proporcionalna raspodjela vremena učenja po vještinama"
            className="flex h-3 w-full overflow-hidden rounded-full bg-secondary"
          >
            {breakdown.hasAnyActivity &&
              breakdown.items.map((item) => {
                if (item.minutes <= 0) return null;
                const widthPct = (item.minutes / breakdown.totalMinutes) * 100;
                return (
                  <div
                    key={item.key}
                    style={{ width: `${widthPct}%` }}
                    className={cn(
                      "h-full transition-all duration-300",
                      item.colorClass
                    )}
                  />
                );
              })}
          </div>

          {/* Compact 5-skill row list */}
          <div className="flex flex-col gap-2">
            {breakdown.items.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/65 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 shrink-0 rounded-full", item.dotClass)}
                  />
                  <span className="truncate text-xs font-medium text-foreground">
                    {item.label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-foreground">
                    {formatMinutesLabel(item.minutes)}
                  </span>
                  <span className="w-9 text-right text-[11px] text-muted-foreground">
                    {breakdown.hasAnyActivity ? `${item.percent} %` : "—"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {breakdown.hasHistoricalEstimate
            ? "Povijesni podaci za lekcije, čitanje i kartice izvedeni su iz baze; nove sesije (uključujući glagole i govor) bilježe se izravno po vještini."
            : "Svaka dovršena lekcija, priča, ponavljanje kartica, vježba glagola ili govora automatski se bilježi ovdje."}
        </p>
      </CardContent>
    </Card>
  );
}
