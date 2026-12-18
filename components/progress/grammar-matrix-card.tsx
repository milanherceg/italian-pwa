"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Map as MapIcon, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import type { GrammarMatrix, GrammarTile, MasteryStatus } from "@/lib/analytics";
import { CEFR_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export const MASTERY_STYLES: Record<
  MasteryStatus,
  { label: string; tile: string; swatch: string; badge: string }
> = {
  not_started: {
    label: "Not started",
    tile: "border-border bg-secondary text-muted-foreground",
    swatch: "border-border bg-secondary",
    badge: "border-border bg-secondary text-muted-foreground",
  },
  in_progress: {
    label: "In progress",
    tile: "border-[#b9c9dc] bg-[#dbe5f0] text-[#2f4a66] dark:border-[#2e4359] dark:bg-[#1e2c3a] dark:text-[#9fc1e3]",
    swatch: "border-[#b9c9dc] bg-[#dbe5f0] dark:border-[#2e4359] dark:bg-[#1e2c3a]",
    badge: "border-[#b9c9dc] bg-[#dbe5f0] text-[#2f4a66] dark:border-[#2e4359] dark:bg-[#1e2c3a] dark:text-[#9fc1e3]",
  },
  needs_refresh: {
    label: "Needs refresh",
    tile: "border-[#e6cf98] bg-[#f5e7c4] text-[#6f4e10] dark:border-[#594620] dark:bg-[#362b14] dark:text-[#ebd094]",
    swatch: "border-[#e6cf98] bg-[#f5e7c4] dark:border-[#594620] dark:bg-[#362b14]",
    badge: "border-[#e6cf98] bg-[#f5e7c4] text-[#6f4e10] dark:border-[#594620] dark:bg-[#362b14] dark:text-[#ebd094]",
  },
  mastered: {
    label: "Mastered",
    tile: "border-primary bg-primary text-primary-foreground",
    swatch: "border-primary bg-primary",
    badge: "border-primary bg-primary text-primary-foreground",
  },
};

const LEGEND_ORDER: MasteryStatus[] = [
  "not_started",
  "in_progress",
  "needs_refresh",
  "mastered",
];

function tileShortLabel(tile: GrammarTile): string {
  const suffix = tile.moduleId.split(".").pop();
  return suffix && suffix !== tile.moduleId
    ? suffix
    : String(tile.orderIndex).padStart(2, "0");
}

function formatPracticedDate(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getPrimaryAction(tile: GrammarTile): {
  href: string;
  label: string;
  icon: typeof BookOpen;
} {
  if (tile.repairCardCount > 0 && tile.grammarTags.length > 0) {
    const params = new URLSearchParams({
      type: "mistake_repair",
      tag: tile.grammarTags.join(","),
    });
    return {
      href: `/review/session?${params.toString()}`,
      label: "Quick Refresh",
      icon: RotateCcw,
    };
  }
  if (tile.nextLessonId) {
    return {
      href: `/lesson/${encodeURIComponent(tile.nextLessonId)}`,
      label: "Open Lesson",
      icon: BookOpen,
    };
  }
  return { href: "/path", label: "View in Path", icon: MapIcon };
}

export function GrammarMatrixCard({ matrix }: { matrix: GrammarMatrix }) {
  const [selected, setSelected] = React.useState<GrammarTile | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const handleOpenChange = React.useCallback((open: boolean) => {
    setDrawerOpen(open);
  }, []);

  const openTile = (tile: GrammarTile) => {
    setSelected(tile);
    setDrawerOpen(true);
  };

  const action = selected ? getPrimaryAction(selected) : null;
  const ActionIcon = action?.icon;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Grammar Mastery</CardTitle>
        <CardDescription>
          Each tile is a module. Tap one for details and a next step.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {CEFR_LEVELS.map((level) => {
          const tiles = matrix[level];
          return (
            <div key={level} className="flex items-start gap-3">
              <span className="mt-3 w-6 shrink-0 text-xs font-semibold text-muted-foreground">
                {level}
              </span>
              {tiles.length === 0 ? (
                <p className="flex min-h-11 flex-1 items-center rounded-lg border border-dashed border-border px-3 text-[11px] text-muted-foreground">
                  No {level} modules yet
                </p>
              ) : (
                <ul
                  aria-label={`CEFR ${level} grammar modules`}
                  className="flex flex-1 flex-wrap gap-2"
                >
                  {tiles.map((tile) => {
                    const style = MASTERY_STYLES[tile.status];
                    return (
                      <li key={tile.moduleId}>
                        <button
                          type="button"
                          onClick={() => openTile(tile)}
                          aria-label={`${tile.moduleId} ${tile.title}: ${style.label}`}
                          aria-haspopup="dialog"
                          className={cn(
                            "flex size-11 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                            style.tile
                          )}
                        >
                          {tileShortLabel(tile)}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        <ul
          aria-label="Mastery legend"
          className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-border/70 pt-3"
        >
          {LEGEND_ORDER.map((status) => (
            <li
              key={status}
              className="flex items-center gap-2 text-[11px] text-muted-foreground"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-3 shrink-0 rounded-[4px] border",
                  MASTERY_STYLES[status].swatch
                )}
              />
              {MASTERY_STYLES[status].label}
            </li>
          ))}
        </ul>
      </CardContent>

      <Drawer
        open={drawerOpen}
        onOpenChange={handleOpenChange}
        title={selected?.title ?? "Module"}
        subtitle={selected ? `${selected.moduleId} · CEFR ${selected.cefrLevel}` : undefined}
      >
        {selected && action && ActionIcon && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={MASTERY_STYLES[selected.status].badge}>
                {MASTERY_STYLES[selected.status].label}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {selected.statusReason}
              </span>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-3.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Grammar focus
              </span>
              <p className="mt-1 text-sm leading-relaxed text-foreground">
                {selected.grammarFocus}
              </p>
            </div>

            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-secondary/60 px-2 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Lessons</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                  {selected.completedLessons}/{selected.lessonCount}
                </dd>
              </div>
              <div className="rounded-lg bg-secondary/60 px-2 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Repair cards</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                  {selected.repairCardCount}
                  {selected.dueRepairCount > 0 && (
                    <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                      ({selected.dueRepairCount} due)
                    </span>
                  )}
                </dd>
              </div>
              <div className="rounded-lg bg-secondary/60 px-2 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Last practiced</dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {formatPracticedDate(selected.lastPracticedAt)}
                </dd>
              </div>
            </dl>

            <Link
              href={action.href}
              className={cn(buttonVariants({ size: "lg" }), "w-full")}
            >
              <ActionIcon aria-hidden="true" />
              <span>{action.label}</span>
            </Link>
          </div>
        )}
      </Drawer>
    </Card>
  );
}
