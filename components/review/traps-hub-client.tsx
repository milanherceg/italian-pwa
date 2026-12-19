"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Ear, ShieldAlert, Volume2, VolumeX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { stopItalianSpeech } from "@/lib/audio/italian-tts";
import { useSessionNoAudioMode } from "@/lib/audio/no-audio-mode";
import { cn } from "@/lib/utils";

const FalseFriendsTab = dynamic(
  () =>
    import("@/components/review/false-friends-tab").then(
      (mod) => mod.FalseFriendsTab
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
        <Card className="h-44 animate-pulse bg-card/75" />
        <Card className="h-44 animate-pulse bg-card/75" />
      </div>
    ),
  }
);

const MinimalPairsTab = dynamic(
  () =>
    import("@/components/review/minimal-pairs-tab").then(
      (mod) => mod.MinimalPairsTab
    ),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto w-full max-w-xl" aria-busy="true">
        <Card className="h-64 animate-pulse bg-card/75" />
      </div>
    ),
  }
);

export function TrapsHubClient() {
  const [activeTab, setActiveTab] = React.useState<
    "false-friends" | "minimal-pairs"
  >("false-friends");
  const [noAudioMode, setNoAudioMode] = useSessionNoAudioMode();

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/review"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3.5 text-xs font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/75"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span>Natrag na Ponavljanje</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            const next = !noAudioMode;
            if (next) stopItalianSpeech();
            setNoAudioMode(next);
          }}
          aria-pressed={noAudioMode}
          className={cn(
            "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-md transition-colors",
            noAudioMode
              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
              : "border-black/[0.08] bg-white/75 text-muted-foreground hover:text-foreground dark:border-white/[0.1] dark:bg-[#121D19]/75"
          )}
        >
          {noAudioMode ? (
            <>
              <VolumeX aria-hidden="true" className="size-3.5" />
              <span>Bez zvuka</span>
            </>
          ) : (
            <>
              <Volume2 aria-hidden="true" className="size-3.5" />
              <span>Audio uključen</span>
            </>
          )}
        </button>
      </div>

      {/* Header + Main Tabs */}
      <header className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-xs backdrop-blur-md sm:p-6 dark:border-white/[0.08] dark:bg-[#121D19]/80">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">HR ↔ IT Zamke</Badge>
          <Badge variant="secondary">Trening sluha i značenja</Badge>
        </div>
        <h1 className="mt-2.5 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Lažni prijatelji & dvostruki suglasnici
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Izbjegni najčešće zamke za hrvatske govornike i uvježbaj uho za
          razliku između jednostrukih i dvostrukih suglasnika.
        </p>

        <div
          role="tablist"
          aria-label="Odaberi vježbu zamki"
          className="mt-4 inline-flex w-full rounded-2xl border border-border/80 bg-background/80 p-1 sm:w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "false-friends"}
            onClick={() => {
              stopItalianSpeech();
              setActiveTab("false-friends");
            }}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all sm:flex-initial",
              activeTab === "false-friends"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ShieldAlert aria-hidden="true" className="size-3.5" />
            <span>Lažni prijatelji</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "minimal-pairs"}
            onClick={() => {
              stopItalianSpeech();
              setActiveTab("minimal-pairs");
            }}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all sm:flex-initial",
              activeTab === "minimal-pairs"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Ear aria-hidden="true" className="size-3.5" />
            <span>Dvostruki suglasnici</span>
          </button>
        </div>
      </header>

      {/* Active Tab Content */}
      {activeTab === "false-friends" ? (
        <FalseFriendsTab noAudioMode={noAudioMode} />
      ) : (
        <MinimalPairsTab noAudioMode={noAudioMode} />
      )}
    </div>
  );
}
