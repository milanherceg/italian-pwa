"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Headphones,
  Layers,
  Loader2,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { getMemoryStrength } from "@/components/review/memory-strength-dots";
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
import { formatIntervalMs, type SrsCardRow } from "@/lib/fsrs";
import {
  getTabCache,
  setTabCache,
  subscribeTabCache,
} from "@/lib/cache/tab-cache";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  getWeakSpotCount,
  subscribeWeakSpots,
} from "@/lib/progress/weak-spots";
import { seedStarterSrsDeck } from "@/lib/study-db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

type ReviewCardSummary = Pick<
  SrsCardRow,
  "id" | "card_type" | "front_italian" | "back_english" | "due" | "state" | "stability"
>;

interface DeckState {
  loading: boolean;
  error: string | null;
  cards: ReviewCardSummary[];
  dueCount: number;
  nextDueInLabel: string | null;
  snapshotMs: number;
}

export function ReviewHubClient() {
  const { t } = useTranslation();
  const supabaseReady = isSupabaseConfigured();

  const [seeding, setSeeding] = React.useState(false);
  const [weakSpotCount, setWeakSpotCount] = React.useState(0);

  React.useEffect(() => {
    setWeakSpotCount(getWeakSpotCount());
    return subscribeWeakSpots(() => {
      setWeakSpotCount(getWeakSpotCount());
    });
  }, []);

  const [deck, setDeck] = React.useState<DeckState>(() => {
    const cached = getTabCache<Omit<DeckState, "loading" | "error">>("review");
    if (cached) {
      return {
        loading: false,
        error: null,
        ...cached.data,
      };
    }
    return {
      loading: supabaseReady,
      error: null,
      cards: [],
      dueCount: 0,
      nextDueInLabel: null,
      snapshotMs: 0,
    };
  });

  const fetchFreshDeck = React.useCallback(async () => {
    if (!supabaseReady) return;

    try {
      const supabase = createClient();
      const nowMs = Date.now();

      const allCardsRes = await supabase
        .from("srs_cards")
        .select("id, card_type, front_italian, back_english, due, state, stability")
        .order("due", { ascending: true });

      if (allCardsRes.error) throw new Error(allCardsRes.error.message);

      const allRows = (allCardsRes.data ?? []) as ReviewCardSummary[];
      let exactDueCount = 0;
      let nextUpcoming: ReviewCardSummary | undefined;
      for (const r of allRows) {
        if (new Date(r.due).getTime() <= nowMs) {
          exactDueCount += 1;
        } else if (!nextUpcoming) {
          nextUpcoming = r;
        }
      }

      const nextLabel = nextUpcoming
        ? formatIntervalMs(new Date(nextUpcoming.due).getTime() - nowMs)
        : null;

      const payload = {
        cards: allRows,
        dueCount: exactDueCount,
        nextDueInLabel: nextLabel,
        snapshotMs: nowMs,
      };
      setTabCache("review", payload);

      setDeck({
        loading: false,
        error: null,
        ...payload,
      });
    } catch (err) {
      console.error("[review] Failed to fetch srs_cards:", err);
      setDeck((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "Nije moguće učitati riječi za ponavljanje.",
      }));
    }
  }, [supabaseReady]);

  React.useEffect(() => {
    const cached = getTabCache<Omit<DeckState, "loading" | "error">>("review");
    if (cached) {
      setDeck({ loading: false, error: null, ...cached.data });
      if (cached.isStale) {
        void fetchFreshDeck();
      }
    } else {
      void fetchFreshDeck();
    }

    const unsub = subscribeTabCache("review", () => {
      const latest = getTabCache<Omit<DeckState, "loading" | "error">>("review");
      if (!latest || latest.isStale) {
        void fetchFreshDeck();
      }
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const latest = getTabCache<Omit<DeckState, "loading" | "error">>("review");
        if (!latest || latest.isStale) {
          void fetchFreshDeck();
        }
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      unsub();
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchFreshDeck]);

  const handleSeedStarter = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      await seedStarterSrsDeck();
      await fetchFreshDeck();
    } catch (err) {
      setDeck((prev) => ({
        ...prev,
        error:
          err instanceof Error
            ? err.message
            : "Nije moguće dodati početni špil.",
      }));
    } finally {
      setSeeding(false);
    }
  };

  const { loading, error, cards, dueCount, nextDueInLabel } = deck;
  const smartReviewHref =
    dueCount > 0
      ? "/review/session"
      : weakSpotCount > 0
        ? "/review/weak-spots"
        : "/review/session";

  const dueWordLabel =
    dueCount === 1
      ? "1 riječ za danas"
      : dueCount >= 2 && dueCount <= 4
        ? `${dueCount} riječi za danas`
        : `${dueCount} riječi za danas`;

  const weakLabel = `${weakSpotCount} ${
    weakSpotCount === 1
      ? "slaba točka"
      : weakSpotCount >= 2 && weakSpotCount <= 4
        ? "slabe točke"
        : "slabih točaka"
  }`;

  const healthCounts = React.useMemo(() => {
    let mastered = 0;
    let learning = 0;
    let fresh = 0;
    for (const c of cards) {
      const tier = getMemoryStrength(c.state ?? 0, c.stability ?? 0).tier;
      if (tier === "mastered") mastered += 1;
      else if (tier === "learning") learning += 1;
      else fresh += 1;
    }
    const total = cards.length || 1;
    return {
      mastered,
      learning,
      fresh,
      masteredPct: (mastered / total) * 100,
      learningPct: (learning / total) * 100,
      freshPct: (fresh / total) * 100,
    };
  }, [cards]);

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Card
          role="alert"
          className="border-destructive/50 bg-destructive/5 p-3.5 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {/* 1. Ponavljanje riječi (Primary Card) */}
      <Card className="border-primary/25 bg-gradient-to-br from-emerald-500/[0.06] via-card to-card shadow-sm">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                {dueCount + weakSpotCount > 0 ? (
                  <Layers aria-hidden="true" className="size-5" />
                ) : (
                  <CheckCircle2 aria-hidden="true" className="size-5" />
                )}
              </span>
              <div>
                <CardTitle className="text-lg">Ponavljanje riječi</CardTitle>
                <p className="mt-0.5 text-xs font-semibold text-primary tabular-nums">
                  {loading
                    ? "Provjera riječi…"
                    : dueCount > 0
                      ? weakSpotCount > 0
                        ? `${dueWordLabel} · ${weakLabel}`
                        : dueWordLabel
                      : weakSpotCount > 0
                        ? `Sve za danas riješeno · ${weakLabel}`
                        : cards.length > 0
                          ? "Sve riječi za danas su na sigurnom ✓"
                          : "Tvoja zbirka riječi je spremna"}
                </p>
              </div>
            </div>
            <Badge variant={dueCount + weakSpotCount > 0 ? "default" : "secondary"}>
              {cards.length} ukupno
            </Badge>
          </div>
          <CardDescription className="pt-1">
            {dueCount > 0
              ? "Parla vraća riječi taman prije nego ih zaboraviš."
              : weakSpotCount > 0
                ? "Nema zakazanih riječi za danas, ali imaš aktivne slabe točke za brzo čišćenje."
                : cards.length > 0
                  ? nextDueInLabel
                    ? `Sljedeće ponavljanje: ${nextDueInLabel}`
                    : "Spremi nove riječi u čitaču ili lekcijama."
                  : "Dodirni riječi u Čitaču ili učitaj 5 početnih kartica za početak."}
          </CardDescription>
        </CardHeader>

        {cards.length > 0 && (
          <CardContent className="pt-0 pb-1">
            <div className="space-y-2 rounded-2xl border border-black/[0.05] bg-black/[0.02] p-3 dark:border-white/[0.06] dark:bg-white/[0.03]">
              <div
                className="flex h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
                role="img"
                aria-label={`Zdravlje vokabulara: ${healthCounts.mastered} savladano, ${healthCounts.learning} učim, ${healthCounts.fresh} novih`}
              >
                {healthCounts.mastered > 0 && (
                  <div
                    className="h-full bg-[#1B4332] transition-all duration-300 dark:bg-emerald-400"
                    style={{ width: `${healthCounts.masteredPct}%` }}
                  />
                )}
                {healthCounts.learning > 0 && (
                  <div
                    className="h-full bg-emerald-500/75 transition-all duration-300 dark:bg-emerald-500/65"
                    style={{ width: `${healthCounts.learningPct}%` }}
                  />
                )}
                {healthCounts.fresh > 0 && (
                  <div
                    className="h-full bg-amber-500/80 transition-all duration-300 dark:bg-amber-400/80"
                    style={{ width: `${healthCounts.freshPct}%` }}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#1B4332] dark:bg-emerald-400" />
                  <span>
                    Savladano <strong className="font-semibold text-foreground">{healthCounts.mastered}</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500/75 dark:bg-emerald-500/65" />
                  <span>
                    Učim <strong className="font-semibold text-foreground">{healthCounts.learning}</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500/80 dark:bg-amber-400/80" />
                  <span>
                    Nove <strong className="font-semibold text-foreground">{healthCounts.fresh}</strong>
                  </span>
                </span>
              </div>
            </div>
          </CardContent>
        )}

        <CardFooter className="flex flex-col gap-2.5">
          {dueCount > 0 || weakSpotCount > 0 ? (
            <Link href={smartReviewHref} prefetch={true} className="w-full">
              <Button size="lg" className="min-h-12 w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <Layers aria-hidden="true" className="size-4" />
                  <span>Kreni s ponavljanjem</span>
                </span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </Link>
          ) : cards.length === 0 ? (
            <Button
              onClick={() => void handleSeedStarter()}
              disabled={seeding || loading}
              size="lg"
              className="min-h-12 w-full"
            >
              {seeding ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span>{t.review.seedingStarter}</span>
                </>
              ) : (
                <>
                  <Plus aria-hidden="true" className="size-4" />
                  <span>{t.review.seedStarterButton}</span>
                </>
              )}
            </Button>
          ) : (
            <Link href="/review/session" prefetch={false} className="w-full">
              <Button variant="outline" size="lg" className="min-h-12 w-full justify-between">
                <span>Ponovi svejedno</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </Link>
          )}

          <div className="flex w-full flex-wrap items-center justify-between gap-2 pt-0.5">
            {weakSpotCount > 0 ? (
              <Link href="/review/weak-spots" prefetch={false}>
                <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-300">
                  <ShieldAlert aria-hidden="true" className="size-3.5" />
                  <span>Samo slabe točke ({weakSpotCount})</span>
                </span>
              </Link>
            ) : (
              <span />
            )}

            <Link
              href="/review/words"
              prefetch={true}
              className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary transition-opacity hover:opacity-80"
            >
              <span>Sve moje riječi ({cards.length})</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
        </CardFooter>
      </Card>

      {/* 2. Glagoli i oblici */}
      <Link
        href="/review/verbs"
        prefetch={true}
        className="group block rounded-3xl border border-black/[0.06] bg-white/92 p-5 shadow-xs transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <Dumbbell aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                Glagoli i oblici
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Glagoli, prijedlozi i zamjenice te dvostruki suglasnici
              </p>
            </div>
          </div>
          <ArrowRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          />
        </div>
      </Link>

      {/* 3. U hodu (Audio) */}
      <Link
        href="/review/hands-free"
        prefetch={true}
        className="group block rounded-3xl border border-black/[0.06] bg-white/92 p-5 shadow-xs transition-colors hover:border-primary/35 dark:border-white/[0.08] dark:bg-[#121D19]/92"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300">
              <Headphones aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                U hodu (Audio)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Hands-free Pimsleur audio trening za šetnju ili vožnju
              </p>
            </div>
          </div>
          <ArrowRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          />
        </div>
      </Link>
    </div>
  );
}
