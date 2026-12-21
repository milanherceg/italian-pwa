import { ALL_DAILY_PHRASES } from "@/lib/curriculum/daily-phrases";
import { MINI_DIALOGUES } from "@/lib/curriculum/mini-dialogues";
import type { CefrLevel } from "@/lib/types";

export type HandsFreeSource = "srs" | "daily" | "path";

export interface HandsFreeDeckItem {
  id: string;
  italian: string;
  croatian: string;
  context?: string;
  cefrLevel?: CefrLevel;
}

export interface HandsFreeSrsCard {
  id: string;
  front_italian: string;
  back_english: string;
  due: string;
  state: number;
  context_sentence?: string | null;
}

const LEVEL_RANK: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

export const HANDS_FREE_SOURCES: readonly {
  id: HandsFreeSource;
  label: string;
  description: string;
}[] = [
  {
    id: "srs",
    label: "Moje SRS kartice",
    description: "Prioritet karticama za ponavljanje (uz automatsku zamjenu ako je špil prazan)",
  },
  {
    id: "daily",
    label: "Dnevne fraze",
    description: "Korisni svakodnevni izrazi prilagođeni tvojoj CEFR razini",
  },
  {
    id: "path",
    label: "Ključne fraze iz staze",
    description: "Autentične rečenice iz dijaloga i lekcija na tvojoj razini",
  },
] as const;

export function buildHandsFreeDeck(params: {
  source: HandsFreeSource;
  activeLevel: CefrLevel;
  srsCards?: readonly HandsFreeSrsCard[];
}): { items: HandsFreeDeckItem[]; usedFallback: boolean } {
  const { source, activeLevel, srsCards = [] } = params;
  const maxRank = LEVEL_RANK[activeLevel] ?? 2;

  if (source === "srs") {
    const nowMs = Date.now();
    const sorted = [...srsCards].sort((a, b) => {
      const aDue = new Date(a.due).getTime() <= nowMs ? 0 : 1;
      const bDue = new Date(b.due).getTime() <= nowMs ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      return new Date(a.due).getTime() - new Date(b.due).getTime();
    });

    const valid = sorted
      .filter((c) => c.front_italian.trim() && c.back_english.trim())
      .slice(0, 40)
      .map((c) => ({
        id: `hf-srs-${c.id}`,
        italian: c.front_italian.trim(),
        croatian: c.back_english.trim(),
        context: c.context_sentence?.trim() || undefined,
      }));

    if (valid.length > 0) {
      return { items: valid, usedFallback: false };
    }

    // Graceful fallback to daily phrases if SRS deck is empty
    const fallback = ALL_DAILY_PHRASES.filter(
      (p) => LEVEL_RANK[p.cefrLevel] <= maxRank
    ).map((p) => ({
      id: `hf-fb-${p.id}`,
      italian: p.italian,
      croatian: p.croatian,
      context: p.usageTip,
      cefrLevel: p.cefrLevel,
    }));
    return { items: fallback, usedFallback: true };
  }

  if (source === "daily") {
    const daily = ALL_DAILY_PHRASES.filter(
      (p) => LEVEL_RANK[p.cefrLevel] <= maxRank
    ).map((p) => ({
      id: `hf-daily-${p.id}`,
      italian: p.italian,
      croatian: p.croatian,
      context: p.usageTip,
      cefrLevel: p.cefrLevel,
    }));
    return {
      items: daily.length > 0 ? daily : ALL_DAILY_PHRASES.map((p) => ({
        id: `hf-daily-${p.id}`,
        italian: p.italian,
        croatian: p.croatian,
        context: p.usageTip,
        cefrLevel: p.cefrLevel,
      })),
      usedFallback: false,
    };
  }

  // source === "path"
  const pathItems: HandsFreeDeckItem[] = [];
  for (const dlg of MINI_DIALOGUES) {
    if (LEVEL_RANK[dlg.cefrLevel] > maxRank) continue;
    for (const turn of dlg.turns) {
      if (!turn.italian.trim() || !turn.croatian.trim()) continue;
      pathItems.push({
        id: `hf-path-${dlg.dialogueId}-${turn.index}`,
        italian: turn.italian.trim(),
        croatian: turn.croatian.trim(),
        context: `${dlg.title} · ${turn.role}`,
        cefrLevel: dlg.cefrLevel,
      });
    }
  }
  return { items: pathItems.slice(0, 45), usedFallback: false };
}
