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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
  "id" | "card_type" | "front_italian" | "back_english" | "due" | "state"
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
        .select("id, card_type, front_italian, back_english, due, state")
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
            : "Nije moguće učitati FSRS špil za ponavljanje.",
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

  const srsLabel = `${dueCount} ${
    dueCount === 1 ? "SRS kartica" : "SRS kartica"
  }`;
  const weakLabel = `${weakSpotCount} ${
    weakSpotCount === 1
      ? "slaba točka"
      : weakSpotCount >= 2 && weakSpotCount <= 4
        ? "slabe točke"
        : "slabih točaka"
  }`;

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

      {/* 1. Pametno ponavljanje (Primary Card) */}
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
                <CardTitle className="text-lg">Pametno ponavljanje</CardTitle>
                <p className="mt-0.5 text-xs font-semibold text-primary tabular-nums">
                  {loading ? "Provjera špila…" : `${srsLabel} · ${weakLabel}`}
                </p>
              </div>
            </div>
            <Badge variant={dueCount + weakSpotCount > 0 ? "default" : "secondary"}>
              {cards.length} ukupno
            </Badge>
          </div>
          <CardDescription className="pt-1">
            {dueCount > 0
              ? "Prilagodljivi FSRS raspored i tvoje nedavne pogreške na jednom mjestu."
              : weakSpotCount > 0
                ? "Nema zakazanih SRS kartica, ali imaš aktivne slabe točke za brzo čišćenje."
                : cards.length > 0
                  ? nextDueInLabel
                    ? `Sve čisto ✓ Sljedeća zakazana kartica stiže za ~${nextDueInLabel}.`
                    : "Sve čisto ✓ Sve kartice su zakazane za kasnije."
                  : "Dodirni riječi u Čitaču ili učitaj 5 početnih kartica za početak."}
          </CardDescription>
        </CardHeader>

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

          {weakSpotCount > 0 && (
            <Link href="/review/weak-spots" prefetch={false} className="self-start">
              <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-300">
                <ShieldAlert aria-hidden="true" className="size-3.5" />
                <span>Samo slabe točke ({weakSpotCount})</span>
              </span>
            </Link>
          )}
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
