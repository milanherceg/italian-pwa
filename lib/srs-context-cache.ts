export interface SrsCardContextMeta {
  exampleIt?: string;
  exampleHr?: string;
  sourceLabel?: string;
  updatedAt: number;
}

const SRS_CONTEXT_STORAGE_KEY = "srs_card_context_v2";
const MAX_ENTRIES = 500;

function normalizeContextKey(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"«»()[\]]/g, "")
    .replace(/\s+/g, " ");
}

function readMap(): Record<string, SrsCardContextMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SRS_CONTEXT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, SrsCardContextMeta>;
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, SrsCardContextMeta>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(map);
    if (entries.length > MAX_ENTRIES) {
      entries.sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0));
      const trimmed = Object.fromEntries(entries.slice(0, MAX_ENTRIES));
      window.localStorage.setItem(
        SRS_CONTEXT_STORAGE_KEY,
        JSON.stringify(trimmed)
      );
      return;
    }
    window.localStorage.setItem(SRS_CONTEXT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function saveSrsCardContextMeta(params: {
  cardId?: string | null;
  frontItalian?: string | null;
  lemma?: string | null;
  exampleIt?: string | null;
  exampleHr?: string | null;
  sourceLabel?: string | null;
}): void {
  const exampleIt = params.exampleIt?.trim() || undefined;
  const exampleHr = params.exampleHr?.trim() || undefined;
  const sourceLabel = params.sourceLabel?.trim() || undefined;
  if (!exampleIt && !exampleHr && !sourceLabel) return;

  const map = readMap();
  const meta: SrsCardContextMeta = {
    exampleIt,
    exampleHr,
    sourceLabel,
    updatedAt: Date.now(),
  };

  const keys = [
    params.cardId ? `id:${params.cardId}` : "",
    params.frontItalian ? `w:${normalizeContextKey(params.frontItalian)}` : "",
    params.lemma ? `l:${normalizeContextKey(params.lemma)}` : "",
  ].filter(Boolean);

  for (const k of keys) {
    map[k] = { ...map[k], ...meta };
  }
  writeMap(map);
}

export function getSrsCardContextMeta(params: {
  cardId?: string | null;
  frontItalian?: string | null;
  lemma?: string | null;
}): SrsCardContextMeta | null {
  const map = readMap();
  const candidateKeys = [
    params.cardId ? `id:${params.cardId}` : "",
    params.frontItalian ? `w:${normalizeContextKey(params.frontItalian)}` : "",
    params.lemma ? `l:${normalizeContextKey(params.lemma)}` : "",
  ].filter(Boolean);

  for (const k of candidateKeys) {
    if (map[k]) return map[k]!;
  }
  return null;
}
