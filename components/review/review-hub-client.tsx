"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  Dumbbell,
  FlaskConical,
  Headphones,
  Layers,
  Loader2,
  MessageCircle,
  Mic,
  Plus,
  ShieldAlert,
  Sparkles,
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

const CARD_TYPE_LABELS: Record<SrsCardRow["card_type"], string> = {
  vocabulary: "Vokabular",
  cloze: "Dopunjavanje",
  mistake_repair: "Ispravak pogrešaka",
};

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

      {/* Glasovne misije Card */}
      <Card className="border-primary/30 bg-gradient-to-br from-card via-card to-primary/[0.08]">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="inline-flex items-center gap-2">
              <Mic aria-hidden="true" className="size-4 text-primary" />
              <span>Glasovne misije</span>
            </CardTitle>
            <Badge variant="accent">Snađi se · +60 XP</Badge>
          </div>
          <CardDescription>
            Glasovni AI roleplay u 8 stvarnih talijanskih situacija (A1–B2). Ispuni 3 cilja kroz razgovor uz pomoć, prijevod i mikrofon ili tipkovnicu.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/review/missions" prefetch={false} className="w-full">
            <Button size="lg" className="w-full justify-between">
              <span>Pokreni glasovnu misiju</span>
              <ArrowRight aria-hidden="true" />
            </Button>
          </Link>
        </CardFooter>
      </Card>

      {/* Popravi slabe točke Card */}
      <Card className="border-amber-500/25 bg-gradient-to-br from-card via-card to-amber-500/[0.06]">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="inline-flex items-center gap-2">
              <Sparkles aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-400" />
              <span>Popravi slabe točke ({weakSpotCount})</span>
            </CardTitle>
            <Badge variant={weakSpotCount > 0 ? "accent" : "secondary"}>
              {weakSpotCount > 0 ? "Čeka čišćenje" : "Sve čisto"}
            </Badge>
          </div>
          <CardDescription>
            {weakSpotCount > 0
              ? "Ciljani brzi trening za pogreške iz lekcija, glagola i SRS kartica. Dva točna odgovora zaredom brišu stavku."
              : "Trenutno nema aktivnih pogrešaka — svaka buduća pogreška iz lekcija ili ponavljanja pojavit će se ovdje."}
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/review/weak-spots" prefetch={false} className="w-full">
            <Button
              variant={weakSpotCount > 0 ? "default" : "outline"}
              size="lg"
              className="w-full justify-between"
            >
              <span>
                {weakSpotCount > 0
                  ? `Očisti slabe točke (${weakSpotCount})`
                  : "Otvori pregled slabih točaka"}
              </span>
              <ArrowRight aria-hidden="true" />
            </Button>
          </Link>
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

      {/* Alkemija prijedloga i zamjenica Card */}
      <Card className="border-emerald-600/25 bg-gradient-to-br from-card via-card to-emerald-500/[0.06]">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="inline-flex items-center gap-2">
              <FlaskConical aria-hidden="true" className="size-4 text-primary" />
              <span>Alkemija prijedloga i zamjenica</span>
            </CardTitle>
            <Badge variant="accent">A1–B2</Badge>
          </div>
          <CardDescription>
            Interaktivno spajanje prijedloga i članova (nel, alla, degli) te kombiniranih zamjenica (glielo, me ne, ce l&apos;ho) uz tablicu spajanja.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/review/alchemy" prefetch={false} className="w-full">
            <Button variant="outline" size="lg" className="w-full justify-between">
              <span>Otvori alkemiju</span>
              <ArrowRight aria-hidden="true" />
            </Button>
          </Link>
        </CardFooter>
      </Card>

      {/* Compact Entry Cards: Espresso runda & U hodu / U autu */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="flex flex-col justify-between border-amber-500/25 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <Coffee aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-400" />
                <span>Espresso runda</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                90 s · +25 XP
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Brzi sprint od 6 pitanja (vokabular, glagoli i rečenica) za očuvanje dnevnog ritma.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/review/espresso" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Pokreni sprint</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between border-sky-500/25 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <Headphones aria-hidden="true" className="size-4 text-sky-600 dark:text-sky-400" />
                <span>U hodu / U autu</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                Hands-free
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Pimsleur audio petlja s velikim tipkama za slušanje i ponavljanje naglas bez gledanja u ekran.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/review/hands-free" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Otvori player</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Compact Entry Cards: Kako se stvarno govori & Lažni prijatelji / Suglasnici */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="flex flex-col justify-between border-border/80 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <MessageCircle aria-hidden="true" className="size-4 text-primary" />
                <span>Kako se stvarno govori</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                A1–B2
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Formalno vs. svakodnevno, razgovorni fileri, WhatsApp kratice i regionalne razlike.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/review/real-italian" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Otvori izraze</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between border-border/80 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <ShieldAlert aria-hidden="true" className="size-4 text-primary" />
                <span>Lažni prijatelji & suglasnici</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                HR ↔ IT
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Česte hrvatsko-talijanske zamke i trening sluha za dvostruke suglasnike.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/review/traps" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Pokreni vježbe</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Entry Cards: Putni džep & Skener + Spremi me za… (Moji paketi) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="flex flex-col justify-between border-emerald-500/25 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <Compass aria-hidden="true" className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span>Putni džep &amp; Skener</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                Offline + AI
              </Badge>
            </div>
            <CardDescription className="text-xs">
              65 offline fraza za restoran, vlak, smještaj i ljekarnu te kamera skener jelovnika i znakova.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/travel" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Otvori putni džep</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between border-primary/25 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <Sparkles aria-hidden="true" className="size-4 text-primary" />
                <span>Spremi me za…</span>
              </CardTitle>
              <Badge variant="secondary" className="text-[11px]">
                Moji paketi
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Generiraj osobni mini-paket od 12 fraza i 4 brze vježbe za bilo koju situaciju u Italiji.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/review/custom-packs" prefetch={false} className="w-full">
              <Button variant="outline" className="w-full justify-between">
                <span>Moji paketi</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </Link>
          </CardFooter>
        </Card>
      </div>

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
