import { gradeItalianAnswer } from "@/lib/italian/answer-grader";

const OPEN_TASK_IMPERATIVE_RE =
  /(?:^|[.!?,]\s+|\bi\s+)(?:ljubazno\s+|kratko\s+|pristojno\s+|ukratko\s+|slobodno\s+)?(reci|pitaj|opiši|objasni|predstavi|odgovori|napiši|ispričaj|zamoli|naruči|pozdravi|zahvali)\b/i;

const META_INSTRUCTION_MARKER_RE =
  /\b(svoj[aeu]?|svoje\s+ime|svoju\s+nacionalnost|koristeći|registar|neformalno|formalno|prijatelj[au]?|recepcionar[au]?|sugovornik[au]?|konobar[au]?|domaćin[au]?|nepoznat[auo]\s+osob[au]|na\s+talijanskom|na\s+vi|u\s+koliko\s+sati|kako\s+se\s+zove|kako\s+je|odakle\s+je|je\s+li|ili\s+učenjem|pomoću)\b/i;

const ITALIAN_IMPERATIVE_START_RE =
  /^(dimmi|dimmelo|dimmi|di'|dica|chiedi|chiedigli|chiedile|descrivi|spiega|presenta|presentati|rispondi|scrivi|racconta|raccontami|ordina|saluta|ringrazia|immagina|pensa|guarda|ascolta|prendi|scusa|scusi)\b/i;

const COMMON_ITALIAN_TOKENS = new Set([
  "sono",
  "sei",
  "e",
  "siamo",
  "siete",
  "ho",
  "hai",
  "ha",
  "abbiamo",
  "hanno",
  "mi",
  "ti",
  "ci",
  "vi",
  "si",
  "lo",
  "la",
  "li",
  "le",
  "il",
  "un",
  "una",
  "uno",
  "io",
  "tu",
  "lei",
  "lui",
  "noi",
  "voi",
  "loro",
  "ciao",
  "buongiorno",
  "buonasera",
  "salve",
  "arrivederci",
  "grazie",
  "prego",
  "scusi",
  "scusa",
  "piacere",
  "vorrei",
  "posso",
  "potrei",
  "devo",
  "dovrei",
  "voglio",
  "inizio",
  "finisco",
  "lavoro",
  "studio",
  "abito",
  "vivo",
  "vengo",
  "vado",
  "faccio",
  "dico",
  "penso",
  "credo",
  "alle",
  "dalle",
  "per",
  "con",
  "di",
  "da",
  "in",
  "su",
  "tra",
  "fra",
  "che",
  "come",
  "dove",
  "quando",
  "quanto",
  "quanti",
  "perche",
  "molto",
  "bene",
  "male",
  "non",
  "si",
  "no",
  "del",
  "della",
  "dei",
  "delle",
  "al",
  "alla",
  "nel",
  "nella",
  "sul",
  "sulla",
]);

/**
 * Returns true if a Croatian string looks like an open-ended communicative
 * task instruction (e.g. "Reci u koliko sati počinješ...") rather than a
 * literal 1:1 Croatian translation of `targetItalian`.
 */
export function isOpenTaskInstructionHr(
  croatianText: string,
  targetItalian?: string
): boolean {
  const hr = croatianText.trim();
  if (!hr) return false;
  if (!OPEN_TASK_IMPERATIVE_RE.test(hr)) return false;

  if (META_INSTRUCTION_MARKER_RE.test(hr)) {
    return true;
  }

  if (targetItalian) {
    const it = targetItalian.trim();
    // "Pitaj ..." paired with an actual Italian question ("Scusi, Lei è di Roma?")
    if (/\bpitaj\b/i.test(hr) && it.endsWith("?")) {
      return true;
    }
    // If the Italian target does not start with a matching 2nd-person imperative,
    // the Croatian prompt is a meta-instruction rather than a literal translation.
    if (!ITALIAN_IMPERATIVE_START_RE.test(it)) {
      return true;
    }
    return false;
  }

  return true;
}

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export interface OpenResponseEvalResult {
  isCorrect: boolean;
  score: number;
}

/**
 * Gracefully evaluates a free-form Italian written response for `type_open`
 * fallback exercises: accepts exact/near matches via `gradeItalianAnswer`,
 * and also accepts valid alternative Italian answers containing relevant
 * target keywords or Italian grammatical structure.
 */
export function evaluateOpenItalianResponse(
  userInput: string,
  sampleAnswerIt: string,
  acceptableVariants: readonly string[] = []
): OpenResponseEvalResult {
  const trimmed = userInput.trim();
  if (!trimmed) {
    return { isCorrect: false, score: 0 };
  }

  const strict = gradeItalianAnswer(trimmed, sampleAnswerIt, {
    mode: "typing",
    acceptableVariants,
  });
  if (strict.isCorrect) {
    return { isCorrect: true, score: strict.score };
  }

  // Reject Croatian-only diacritics so typing Croatian doesn't pass
  if (/[čćžšđČĆŽŠĐ]/.test(trimmed)) {
    return { isCorrect: false, score: 0 };
  }

  const userTokens = trimmed
    .split(/[\s'’.,!?;:()«»"-]+/)
    .map(normalizeToken)
    .filter(Boolean);

  if (userTokens.length < 2) {
    return { isCorrect: false, score: strict.score };
  }

  const referenceTokens = new Set(
    [sampleAnswerIt, ...acceptableVariants]
      .join(" ")
      .split(/[\s'’.,!?;:()«»"-]+/)
      .map(normalizeToken)
      .filter((t) => t.length >= 3)
  );

  const hasReferenceOverlap = userTokens.some((t) => referenceTokens.has(t));
  const italianHits = userTokens.filter((t) => COMMON_ITALIAN_TOKENS.has(t)).length;

  if (hasReferenceOverlap || italianHits >= 2) {
    return { isCorrect: true, score: Math.max(strict.score, 85) };
  }

  return { isCorrect: false, score: strict.score };
}
