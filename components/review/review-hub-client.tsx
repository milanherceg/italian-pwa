"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Layers,
  Loader2,
  Plus,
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
import { formatIntervalMs, State, type SrsCardRow } from "@/lib/fsrs";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { seedStarterSrsDeck } from "@/lib/study-db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

const CARD_TYPE_LABELS: Record<SrsCardRow["card_type"], string> = {
  vocabulary: "Vokabular",
  cloze: "Dopunjavanje",
  mistake_repair: "Ispravak pogrešaka",
};

interface DeckState {
  loading: boolean;
  error: string | null;
  cards: SrsCardRow[];
  dueCount: number;
  nextDueInLabel: string | null;
  snapshotMs: number;
}

export function ReviewHubClient() {
  const { t, lang } = useTranslation();
  const supabaseReady = isSupabaseConfigured();

  const [seeding, setSeeding] = React.useState(false);
  const [deck, setDeck] = React.useState<DeckState>({
    loading: supabaseReady,
    error: null,
    cards: [],
    dueCount: 0,
    nextDueInLabel: null,
    snapshotMs: 0,
  });

  const fetchFreshDeck = React.useCallback(async () => {
    if (!supabaseReady) return;

    try {
      const supabase = createClient();
      const now = new Date();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();

      const [allCardsRes, dueCountRes] = await Promise.all([
        supabase
          .from("srs_cards")
          .select("*")
          .order("due", { ascending: true }),
        supabase
          .from("srs_cards")
          .select("id", { count: "exact", head: true })
          .lte("due", nowIso),
      ]);

      if (allCardsRes.error) throw new Error(allCardsRes.error.message);
      if (dueCountRes.error) throw new Error(dueCountRes.error.message);

      const allRows = allCardsRes.data ?? [];
      const exactDueCount = dueCountRes.count ?? 0;

      const nextUpcoming = allRows.find(
        (r) => new Date(r.due).getTime() > nowMs
      );
      const nextLabel = nextUpcoming
        ? formatIntervalMs(new Date(nextUpcoming.due).getTime() - nowMs)
        : null;

      setDeck({
        loading: false,
        error: null,
        cards: allRows,
        dueCount: exactDueCount,
        nextDueInLabel: nextLabel,
        snapshotMs: nowMs,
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
    void fetchFreshDeck();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchFreshDeck();
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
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
          err instanceof Error ? err.message : "Nije moguće učitati početne kartice.",
      }));
    } finally {
      setSeeding(false);
    }
  };

  const { loading, error, cards, dueCount, nextDueInLabel, snapshotMs } = deck;

  const learningCount = cards.filter(
    (c) => c.state === State.Learning || c.state === State.Relearning
  ).length;
  const reviewStateCount = cards.filter((c) => c.state === State.Review).length;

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

      {/* Live FSRS Deck Counters */}
      <div className="grid grid-cols-3 gap-2.5">
        <Card className="gap-1 p-3.5 text-center">
          <span className="text-xs text-muted-foreground">{t.review.dueToday}</span>
          <span className="text-xl font-semibold text-primary">
            {loading ? "–" : dueCount}
          </span>
        </Card>
        <Card className="gap-1 p-3.5 text-center">
          <span className="text-xs text-muted-foreground">{t.review.newCards}</span>
          <span className="text-xl font-semibold text-foreground">
            {loading ? "–" : learningCount}
          </span>
        </Card>
        <Card className="gap-1 p-3.5 text-center">
          <span className="text-xs text-muted-foreground">{t.review.masteredCards}</span>
          <span className="text-xl font-semibold text-foreground">
            {loading ? "–" : reviewStateCount}
          </span>
        </Card>
      </div>

      {/* Primary Session Launch Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>
              {loading
                ? "Provjera kartica…"
                : dueCount > 0
                  ? `${dueCount} ${dueCount === 1 ? "kartica spremna" : dueCount >= 2 && dueCount <= 4 ? "kartice spremne" : "kartica spremno"} za ponavljanje`
                  : cards.length > 0
                    ? "Sve je ponovljeno · 0 na čekanju"
                    : "Tvoj FSRS špil je prazan"}
            </CardTitle>
            <Badge variant={dueCount > 0 ? "default" : "secondary"}>
              {cards.length} ukupno
            </Badge>
          </div>
          <CardDescription>
            {loading
              ? "Učitavanje FSRS rasporeda iz baze…"
              : dueCount > 0
                ? "Prilagodljivi FSRS v6 raspored s ciljem 90% dugoročnog pamćenja. Propuštene kartice ostaju u sesiji dok ih ne znaš."
                : cards.length > 0
                  ? nextDueInLabel
                    ? `Sljedeća zakazana kartica stiže za ~${nextDueInLabel}.`
                    : "Sve kartice u špilu zakazane su za kasnije."
                  : "Dodirni istaknute riječi u dijalogu ili dodaj AI kartice za ispravak u lekciji — ili učitaj 5 početnih kartica u nastavku."}
          </CardDescription>
        </CardHeader>

        <CardFooter className="flex flex-col gap-2.5">
          {dueCount > 0 ? (
            <Link href="/review/session" prefetch={false} className="w-full">
              <Button size="lg" className="w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <Layers aria-hidden="true" />
                  Započni ponavljanje ({dueCount})
                </span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          ) : cards.length === 0 ? (
            <>
              <Button
                onClick={() => void handleSeedStarter()}
                disabled={seeding || loading}
                className="w-full"
              >
                {seeding ? (
                  <>
                    <Loader2 aria-hidden="true" className="animate-spin" />
                    <span>{t.review.seedingStarter}</span>
                  </>
                ) : (
                  <>
                    <Plus aria-hidden="true" />
                    <span>{t.review.seedStarterButton}</span>
                  </>
                )}
              </Button>
              <Link href="/path" prefetch={false} className="w-full">
                <Button variant="outline" className="w-full">
                  Pregledaj lekcije na tečaju
                </Button>
              </Link>
            </>
          ) : (
            <div className="flex w-full items-center justify-between rounded-xl border border-primary/25 bg-accent/50 px-3.5 py-3 text-xs text-primary">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 aria-hidden="true" className="size-4" />
                Sve je riješeno za sada
              </span>
              {nextDueInLabel && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {nextDueInLabel}
                </span>
              )}
            </div>
          )}
        </CardFooter>
      </Card>

      {/* Focused Verb Conjugation Trainer Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-card via-card to-accent/35">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="inline-flex items-center gap-2">
              <Dumbbell aria-hidden="true" className="size-4 text-primary" />
              <span>{t.review.practiceVerbTrainer}</span>
            </CardTitle>
            <Badge variant="accent">Fokusirana vježba</Badge>
          </div>
          <CardDescription>
            Vježbaj Presente, Passato Prossimo, Imperfetto, Congiuntivo i nepravilne glagole uz brza pravila i spremanje u SRS.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/review/verbs" prefetch={false} className="w-full">
            <Button variant="outline" size="lg" className="w-full justify-between">
              <span>{t.review.openVerbTrainer}</span>
              <ArrowRight aria-hidden="true" />
            </Button>
          </Link>
        </CardFooter>
      </Card>

      {/* Upcoming / Saved Cards List */}
      {cards.length > 0 && (
        <section
          aria-labelledby="deck-preview-heading"
          className="flex flex-col gap-2.5"
        >
          <h2
            id="deck-preview-heading"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
          >
            Redoslijed špila ({cards.length})
          </h2>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {cards.slice(0, 9).map((card) => {
              const dueMs = new Date(card.due).getTime() - snapshotMs;
              const isCardDue = dueMs <= 0;

              return (
                <Card
                  key={card.id}
                  className="gap-1.5 p-4 hover:border-primary/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">
                      {CARD_TYPE_LABELS[card.card_type]}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {isCardDue ? (
                        <span className="font-semibold text-primary">
                          Sada
                        </span>
                      ) : (
                        `za ${formatIntervalMs(dueMs)}`
                      )}
                    </span>
                  </div>
                  <p
                    lang="it"
                    className="pt-1 text-sm font-semibold leading-snug text-foreground"
                  >
                    {card.front_italian}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {card.back_english}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
