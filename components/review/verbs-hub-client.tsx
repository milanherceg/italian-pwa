"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Dumbbell, Ear, FlaskConical } from "lucide-react";
import { VerbTrainerClient } from "@/components/review/verb-trainer-client";
import { Card } from "@/components/ui/card";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import { cn } from "@/lib/utils";

const AlchemyClient = dynamic(
  () =>
    import("@/components/review/alchemy-client").then(
      (mod) => mod.AlchemyClient
    ),
  {
    ssr: false,
    loading: () => <Card className="h-64 animate-pulse bg-card/75" />,
  }
);

const MinimalPairsTab = dynamic(
  () =>
    import("@/components/review/minimal-pairs-tab").then(
      (mod) => mod.MinimalPairsTab
    ),
  {
    ssr: false,
    loading: () => <Card className="h-64 animate-pulse bg-card/75" />,
  }
);

type VerbsHubTab = "verbs" | "alchemy" | "consonants";

export function VerbsHubClient() {
  const [activeTab, setActiveTab] = React.useState<VerbsHubTab>("verbs");
  const [noAudioMode] = useSessionNoAudioMode();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top navigation & 3-tab segmented switcher */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/review"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/35 dark:border-white/[0.1] dark:bg-[#121D19]/80"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            <span>Natrag na Vježbu</span>
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Glagoli i oblici"
          className="grid grid-cols-3 gap-1 rounded-2xl border border-border/80 bg-secondary/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "verbs"}
            onClick={() => setActiveTab("verbs")}
            className={cn(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all",
              activeTab === "verbs"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Dumbbell aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">Glagoli</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "alchemy"}
            onClick={() => setActiveTab("alchemy")}
            className={cn(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all",
              activeTab === "alchemy"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FlaskConical aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">Prijedlozi i zamjenice</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "consonants"}
            onClick={() => setActiveTab("consonants")}
            className={cn(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-all",
              activeTab === "consonants"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Ear aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">Suglasnici</span>
          </button>
        </div>
      </div>

      {activeTab === "verbs" && <VerbTrainerClient embedded />}
      {activeTab === "alchemy" && <AlchemyClient embedded />}
      {activeTab === "consonants" && <MinimalPairsTab noAudioMode={noAudioMode} />}
    </div>
  );
}
