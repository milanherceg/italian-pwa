"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  Lock,
  MapPin,
  Sparkles,
  Stamp,
  Volume2,
  X,
} from "lucide-react";
import { CultureClient } from "@/components/culture/culture-client";
import { ItalyJourneyMap } from "@/components/passport/ItalyJourneyMap";
import {
  PassportStamp,
  type PassportStampData,
} from "@/components/passport/PassportStamp";
import { useSettings } from "@/components/providers/SettingsProvider";
import { InteractiveItalianText } from "@/components/word-inspector/InteractiveItalianText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { speakItalian, stopItalianSpeech } from "@/lib/audio/italian-tts";
import { getActiveCefrLevel } from "@/lib/curriculum/cefr-level";
import {
  computeEarnedBadges,
  type UnitBadgeInput,
} from "@/lib/curriculum/story-journey";
import {
  getLevelCompletion,
  isLevelPassed,
  type LevelCountsMap,
} from "@/lib/progression";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PassportSnapshot {
  lessonCountsByLevel: LevelCountsMap;
  units: UnitBadgeInput[];
  totalCompletedLessons: number;
  totalSrsCards: number;
  completedStoriesCount: number;
}

const EMPTY_SNAPSHOT: PassportSnapshot = {
  lessonCountsByLevel: {},
  units: [],
  totalCompletedLessons: 0,
  totalSrsCards: 0,
  completedStoriesCount: 0,
};

const CHAPTER_STAMP_META: Record<
  CefrLevel,
  {
    stampTitle: string;
    subtitle: string;
    code: string;
    tiltDeg: number;
    shape: "circle" | "oval";
    inkColor: "emerald" | "terracotta" | "navy";
    culturalNoteHr: string;
    phrases: readonly { italian: string; croatian: string }[];
  }
> = {
  A1: {
    stampTitle: "Timbro di Roma",
    subtitle: "Poglavlje A1 · Lazio",
    code: "IT · ROMA · A1",
    tiltDeg: -5,
    shape: "circle",
    inkColor: "terracotta",
    culturalNoteHr:
      "U Rimu jutro počinje brzim espressom za šankom ('al banco') i pozdravom 'Buongiorno!' koji otvara svaka vrata u četvrti Trastevere.",
    phrases: [
      {
        italian: "Un caffè al banco, per favore.",
        croatian: "Jednu kavu za šankom, molim.",
      },
      {
        italian: "Scusi, dov'è la stazione della metro?",
        croatian: "Oprostite, gdje je stanica podzemne?",
      },
      {
        italian: "Che bella giornata a Roma!",
        croatian: "Kakav lijep dan u Rimu!",
      },
    ],
  },
  A2: {
    stampTitle: "Timbro di Firenze",
    subtitle: "Poglavlje A2 · Toskana",
    code: "IT · FIRENZE · A2",
    tiltDeg: 4,
    shape: "oval",
    inkColor: "emerald",
    culturalNoteHr:
      "Firenca i Toskana spajaju renesansne trgove s opuštenim ritmom tržnica i večernje 'passeggiate' uz rijeku Arno.",
    phrases: [
      {
        italian: "Vorrei due etti di prosciutto toscano.",
        croatian: "Htio bih dvadeset deka toskanskog pršuta.",
      },
      {
        italian: "A che ora parte il prossimo treno per Siena?",
        croatian: "U koliko sati polazi sljedeći vlak za Sienu?",
      },
      {
        italian: "Questo posto è davvero incantevole.",
        croatian: "Ovo mjesto je uistinu čarobno.",
      },
    ],
  },
  B1: {
    stampTitle: "Timbro di Milano",
    subtitle: "Poglavlje B1 · Lombardija",
    code: "IT · MILANO · B1",
    tiltDeg: -3,
    shape: "circle",
    inkColor: "navy",
    culturalNoteHr:
      "Milano živi u brzom poslovnom tempu danju, a navečer se seli u kvart Navigli na 'aperitivo' uz neformalne razgovore s prijateljima.",
    phrases: [
      {
        italian: "Ci troviamo alle sette per un aperitivo?",
        croatian: "Nađemo li se u sedam na aperitivu?",
      },
      {
        italian: "Secondo me, questa proposta funziona bene.",
        croatian: "Po mom mišljenju, ovaj prijedlog dobro funkcionira.",
      },
      {
        italian: "Nonostante il traffico, sono arrivato in orario.",
        croatian: "Unatoč gužvi, stigao sam na vrijeme.",
      },
    ],
  },
  B2: {
    stampTitle: "Italia Senza Filtri",
    subtitle: "Poglavlje B2 · Venecija i Napulj",
    code: "IT · VENEZIA · NAPOLI",
    tiltDeg: 5,
    shape: "oval",
    inkColor: "terracotta",
    culturalNoteHr:
      "Od tihe lagune Venecije do živahnih uličica Napulja, razina B2 donosi nijanse, humor, idiome i prirodno snalaženje bez zadrške.",
    phrases: [
      {
        italian: "Magari avessimo più tempo per restare qui!",
        croatian: "Kad bismo barem imali više vremena da ostanemo ovdje!",
      },
      {
        italian: "Non me la sento di rischiare senza un piano.",
        croatian: "Ne da mi se riskirati bez plana.",
      },
      {
        italian: "Alla fine, tutto si è risolto per il meglio.",
        croatian: "Na kraju se sve riješilo na najbolji način.",
      },
    ],
  },
  C1: {
    stampTitle: "Timbro di Maestria",
    subtitle: "Poglavlje C1 · Bologna i Napulj",
    code: "IT · BOLOGNA · C1",
    tiltDeg: -4,
    shape: "circle",
    inkColor: "terracotta",
    culturalNoteHr:
      "Pod arkadama Bologne i u živim raspravama Napulja talijanski postaje alat za finu ironiju, diplomaciju, književnost i potpun izričaj.",
    phrases: [
      {
        italian: "Ciononostante, ritengo che la proposta vada rivista.",
        croatian: "Unatoč tome, smatram da prijedlog treba revidirati.",
      },
      {
        italian: "Qualora avessi voluto farlo, me ne sarei accorto prima.",
        croatian: "Da sam to htio učiniti, bio bih to ranije primijetio.",
      },
      {
        italian: "Alla fin fine, siamo riusciti a venirne a capo.",
        croatian: "Na kraju krajeva, uspjeli smo tome stati na kraj.",
      },
    ],
  },
};

export function PassportClient() {
  const { settings } = useSettings();
  const supabaseReady = isSupabaseConfigured();

  const [snapshot, setSnapshot] =
    React.useState<PassportSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = React.useState(supabaseReady);
  const [activeTab, setActiveTab] = React.useState<"map" | "culture">("map");
  const activeLevel = React.useMemo(
    () =>
      getActiveCefrLevel({
        passedLevels: settings.passedLevels,
        countsByLevel: snapshot.lessonCountsByLevel,
        preferredLevel: settings.activeCefrLevel,
      }),
    [settings.passedLevels, settings.activeCefrLevel, snapshot.lessonCountsByLevel]
  );
  const [selectedLevel, setSelectedLevel] = React.useState<CefrLevel>("A1");
  const [activeStamp, setActiveStamp] =
    React.useState<PassportStampData | null>(null);
  const [speakingPhrase, setSpeakingPhrase] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    return () => {
      stopItalianSpeech();
    };
  }, []);

  React.useEffect(() => {
    if (!supabaseReady) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const [modulesRes, lessonsRes, progressRes, srsRes, storiesRes] =
          await Promise.all([
            supabase
              .from("modules")
              .select("id, cefr_level, order_index, title")
              .order("order_index", { ascending: true }),
            supabase
              .from("lessons")
              .select("id, module_id, cefr_level"),
            supabase
              .from("lesson_progress")
              .select("lesson_id, status"),
            supabase
              .from("srs_cards")
              .select("id", { count: "exact", head: true }),
            supabase
              .from("story_progress")
              .select("story_id, status"),
          ]);

        if (cancelled) return;

        const completedLessonIds = new Set(
          (progressRes.data ?? [])
            .filter((r) => r.status === "completed")
            .map((r) => r.lesson_id as string)
        );

        const lessonCountsByLevel: LevelCountsMap = {};
        const unitLessonMap = new Map<
          string,
          { total: number; completed: number }
        >();

        for (const lesson of lessonsRes.data ?? []) {
          const lvl = lesson.cefr_level as CefrLevel;
          if (!lessonCountsByLevel[lvl]) {
            lessonCountsByLevel[lvl] = { total: 0, completed: 0 };
          }
          lessonCountsByLevel[lvl]!.total += 1;
          const isDone = completedLessonIds.has(lesson.id as string);
          if (isDone) {
            lessonCountsByLevel[lvl]!.completed += 1;
          }

          const modId = lesson.module_id as string;
          const entry = unitLessonMap.get(modId) ?? { total: 0, completed: 0 };
          entry.total += 1;
          if (isDone) entry.completed += 1;
          unitLessonMap.set(modId, entry);
        }

        const units: UnitBadgeInput[] = (modulesRes.data ?? []).map((mod) => {
          const counts = unitLessonMap.get(mod.id as string) ?? {
            total: 0,
            completed: 0,
          };
          return {
            id: mod.id as string,
            cefrLevel: mod.cefr_level as CefrLevel,
            orderIndex: Number(mod.order_index ?? 1),
            title: mod.title as string,
            totalLessons: counts.total,
            completedLessons: counts.completed,
          };
        });

        const completedStoriesCount = (storiesRes.data ?? []).filter(
          (s) => s.status === "completed"
        ).length;

        setSnapshot({
          lessonCountsByLevel,
          units,
          totalCompletedLessons: completedLessonIds.size,
          totalSrsCards: srsRes.count ?? 0,
          completedStoriesCount,
        });
      } catch (err) {
        console.error("[passport] Failed to load progress:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [supabaseReady]);

  const badgesSummary = React.useMemo(
    () => computeEarnedBadges(snapshot.units),
    [snapshot.units]
  );

  const chapterStamps: PassportStampData[] = React.useMemo(() => {
    return CEFR_LEVELS.map((level) => {
      const meta = CHAPTER_STAMP_META[level];
      const completion = getLevelCompletion(level, snapshot.lessonCountsByLevel);
      const passed = isLevelPassed(
        level,
        settings,
        snapshot.lessonCountsByLevel
      );
      return {
        id: `chapter-${level}`,
        kind: "chapter",
        stampTitle: meta.stampTitle,
        subtitle: meta.subtitle,
        code: meta.code,
        tiltDeg: meta.tiltDeg,
        shape: meta.shape,
        inkColor: meta.inkColor,
        unlocked: passed,
        progressLabel: `${completion.completed}/${completion.total}`,
        unlockRequirementHr: `Položi ispit razine ${level} ili završi ≥85% lekcija u poglavlju ${level}.`,
        culturalNoteHr: meta.culturalNoteHr,
        phrases: meta.phrases,
      };
    });
  }, [settings, snapshot.lessonCountsByLevel]);

  const milestoneStamps: PassportStampData[] = React.useMemo(
    () => [
      {
        id: "milestone-primo-espresso",
        kind: "milestone",
        stampTitle: "Primo Espresso",
        subtitle: "Prva lekcija",
        code: "MILESTONE · 01",
        tiltDeg: -4,
        shape: "circle",
        inkColor: "terracotta",
        unlocked: snapshot.totalCompletedLessons >= 1,
        progressLabel: `${Math.min(snapshot.totalCompletedLessons, 1)}/1`,
        unlockRequirementHr: "Završi svoju prvu lekciju na stazi.",
        culturalNoteHr:
          "Svako putovanje talijanskim počinje prvim espressom i prvom riječi izgovorenom naglas.",
        phrases: [
          { italian: "Buongiorno!", croatian: "Dobro jutro / Dobar dan!" },
          { italian: "Piacere di conoscerti.", croatian: "Drago mi je upoznati te." },
          { italian: "Cominciamo!", croatian: "Počnimo!" },
        ],
      },
      {
        id: "milestone-poliglotta",
        kind: "milestone",
        stampTitle: "Poliglotta",
        subtitle: "50 kartica",
        code: "RIJEČI · 50",
        tiltDeg: 3,
        shape: "oval",
        inkColor: "emerald",
        unlocked: snapshot.totalSrsCards >= 50,
        progressLabel: `${Math.min(snapshot.totalSrsCards, 50)}/50`,
        unlockRequirementHr: "Spremi barem 50 riječi za ponavljanje.",
        culturalNoteHr:
          "Ponavljanje u pravom trenutku pretvara pasivno prepoznavanje u aktivni refleks u razgovoru.",
        phrases: [
          { italian: "Mi ricordo perfettamente!", croatian: "Savršeno se sjećam!" },
          { italian: "Ripetere giova.", croatian: "Ponavljanje koristi." },
          { italian: "Parlo sempre meglio.", croatian: "Govorim sve bolje." },
        ],
      },
      {
        id: "milestone-cantastorie",
        kind: "milestone",
        stampTitle: "Cantastorie",
        subtitle: "5 priča pročitano",
        code: "ČITAČ · 05",
        tiltDeg: -2,
        shape: "circle",
        inkColor: "navy",
        unlocked: snapshot.completedStoriesCount >= 5,
        progressLabel: `${Math.min(snapshot.completedStoriesCount, 5)}/5`,
        unlockRequirementHr: "Pročitaj do kraja 5 priča u Čitaču.",
        culturalNoteHr:
          "Kroz priče učiš ritam rečenica, idiome i prirodni red riječi bez suhog bubanja.",
        phrases: [
          { italian: "C'era una volta...", croatian: "Bila jednom..." },
          { italian: "Che bella storia!", croatian: "Kakva lijepa priča!" },
          { italian: "Leggere apre la mente.", croatian: "Čitanje otvara um." },
        ],
      },
    ],
    [
      snapshot.completedStoriesCount,
      snapshot.totalCompletedLessons,
      snapshot.totalSrsCards,
    ]
  );

  const unitStamps: PassportStampData[] = React.useMemo(() => {
    return badgesSummary.badges.slice(0, 12).map((badge, idx) => ({
      id: `unit-${badge.moduleId}`,
      kind: "unit",
      stampTitle: `${badge.cefrLevel} · Cj. ${badge.unitNumber}`,
      subtitle: badge.location,
      code: `UNIT · ${badge.cefrLevel}`,
      tiltDeg: idx % 2 === 0 ? -3 : 4,
      shape: idx % 3 === 0 ? "oval" : "circle",
      inkColor:
        badge.cefrLevel === "A1"
          ? "terracotta"
          : badge.cefrLevel === "A2"
            ? "emerald"
            : "navy",
      unlocked: badge.earned,
      progressLabel: `${badge.completedLessons}/${badge.totalLessons}`,
      unlockRequirementHr: `Završi sve lekcije u cjelini "${badge.title}".`,
      culturalNoteHr: `Pečat postaje tvoj kad završiš cjelinu ${badge.unitNumber} (${badge.location}) na razini ${badge.cefrLevel}.`,
      phrases: CHAPTER_STAMP_META[badge.cefrLevel].phrases,
    }));
  }, [badgesSummary.badges]);

  const unlockedCount =
    chapterStamps.filter((s) => s.unlocked).length +
    milestoneStamps.filter((s) => s.unlocked).length +
    unitStamps.filter((s) => s.unlocked).length;

  const totalStamps =
    chapterStamps.length + milestoneStamps.length + unitStamps.length;

  const handleSpeak = React.useCallback(
    (text: string) => {
      setSpeakingPhrase(text);
      speakItalian(text, {
        rate: settings.defaultPlaybackSpeed ?? 0.9,
        onEnd: () => setSpeakingPhrase((prev) => (prev === text ? null : prev)),
        onError: () =>
          setSpeakingPhrase((prev) => (prev === text ? null : prev)),
      });
    },
    [settings.defaultPlaybackSpeed]
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href="/path"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3.5 text-xs font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-accent dark:border-white/[0.1] dark:bg-[#121D19]/75"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span>Natrag na Putovanje</span>
        </Link>

        <Link
          href="/progress"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600/15 dark:text-emerald-300"
        >
          <BarChart3 aria-hidden="true" className="size-3.5" />
          <span>Napredak</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>

      {/* Editorial Passport Header */}
      <header className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-accent/35 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="accent" className="gap-1">
              <Stamp aria-hidden="true" className="size-3" />
              <span>Parla Putovnica</span>
            </Badge>
            <Badge variant="secondary" className="font-mono">
              {loading ? "Učitavanje…" : `${unlockedCount} / ${totalStamps} pečata`}
            </Badge>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            REPUBBLICA ITALIANA · CEFR {activeLevel}
          </span>
        </div>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Putovanje kroz Italiju &amp; Putovnica s pečatima
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Prati svoj put od Rima i Firence do Milana, Venecije i Napulja. Dodirni
          bilo koji pečat za kulturnu bilješku i ključne talijanske fraze.
        </p>
      </header>

      {/* 2-Tab Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Sekcije putovnice"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border/80 bg-secondary/70 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "map"}
          onClick={() => setActiveTab("map")}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all",
            activeTab === "map"
              ? "bg-card text-primary shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <MapPin aria-hidden="true" className="size-4" />
          <span>Karta i Pečati</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "culture"}
          onClick={() => setActiveTab("culture")}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all",
            activeTab === "culture"
              ? "bg-card text-primary shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Sparkles aria-hidden="true" className="size-4" />
          <span>Razglednice i Geste</span>
        </button>
      </div>

      {activeTab === "culture" ? (
        <CultureClient embedded />
      ) : (
        <>
      {/* Interactive SVG Map of Italy */}
      <section aria-label="Karta Italije">
        <ItalyJourneyMap
          lessonCountsByLevel={snapshot.lessonCountsByLevel}
          settings={settings}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
        />
      </section>

      {/* 4 Major Chapter Passport Stamps */}
      <Card className="border-border/80 bg-card shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 font-serif text-xl">
                <Award aria-hidden="true" className="size-5 text-primary" />
                <span>Glavni pečati poglavlja (Timbri)</span>
              </CardTitle>
              <CardDescription>
                Otključavaju se polaganjem ispita razine ili završetkom poglavlja.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {chapterStamps.map((stamp) => (
              <PassportStamp
                key={stamp.id}
                stamp={stamp}
                onSelect={setActiveStamp}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Milestone & Unit Stamps */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 bg-card shadow-xs lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Compass aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-400" />
              <span>Putni miljokazi</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Posebni pečati za prve korake, vokabular i čitanje priča.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {milestoneStamps.map((stamp) => (
                <PassportStamp
                  key={stamp.id}
                  stamp={stamp}
                  onSelect={setActiveStamp}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card shadow-xs lg:col-span-7">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">Pečati cjelina</CardTitle>
                <CardDescription className="text-xs">
                  Svaka završena cjelina na stazi ostavlja svoj pečat u putovnici.
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-mono text-xs">
                {badgesSummary.earnedCount} / {badgesSummary.totalCount}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {unitStamps.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                Pečati cjelina pojavit će se čim se učitaju moduli tečaja.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {unitStamps.map((stamp) => (
                  <PassportStamp
                    key={stamp.id}
                    stamp={stamp}
                    onSelect={setActiveStamp}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
        </>
      )}

      {/* Stamp Detail Modal */}
      {activeStamp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stamp-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setActiveStamp(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {activeStamp.code}
                </span>
                <h2
                  id="stamp-modal-title"
                  className="font-serif text-2xl font-bold text-foreground"
                >
                  {activeStamp.stampTitle}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {activeStamp.subtitle}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setActiveStamp(null)}
                aria-label="Zatvori detalje pečata"
                className="rounded-full"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                  activeStamp.unlocked
                    ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                    : "border-border bg-secondary/45 text-muted-foreground"
                )}
              >
                {activeStamp.unlocked ? (
                  <>
                    <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                    <span>Pečat otisnut u tvojoj Parla putovnici!</span>
                  </>
                ) : (
                  <>
                    <Lock aria-hidden="true" className="size-4 shrink-0" />
                    <span>
                      Napredak: <strong>{activeStamp.progressLabel}</strong> ·{" "}
                      {activeStamp.unlockRequirementHr}
                    </span>
                  </>
                )}
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground">
                {activeStamp.culturalNoteHr}
              </p>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  3 karakteristične talijanske fraze
                </h3>
                <div className="flex flex-col gap-2">
                  {activeStamp.phrases.map((phrase) => (
                    <div
                      key={phrase.italian}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-background/70 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          lang="it"
                          className="font-serif text-sm font-semibold text-foreground"
                        >
                          <InteractiveItalianText
                            text={phrase.italian}
                            sentenceHr={phrase.croatian}
                            sourceLabel={`Putovnica · ${activeStamp.stampTitle}`}
                          />
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {phrase.croatian}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleSpeak(phrase.italian)}
                        aria-label={`Poslušaj: ${phrase.italian}`}
                        className={cn(
                          "size-9 shrink-0 rounded-full",
                          speakingPhrase === phrase.italian &&
                            "border-primary text-primary"
                        )}
                      >
                        <Volume2 aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
