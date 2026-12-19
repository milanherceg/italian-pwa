export type GradingMode = "speech" | "typing" | "exact";

export interface GradeOptions {
  mode?: GradingMode;
  acceptableVariants?: readonly string[];
  /** Default: true. When false in typing mode, accents must match exactly. */
  tolerantAccents?: boolean;
}

export interface GradeResult {
  isCorrect: boolean;
  score: number;
  normalizedUser: string;
  normalizedExpected: string;
  matchedVariant: string;
  note?: string;
}

const UNITS = [
  "zero",
  "uno",
  "due",
  "tre",
  "quattro",
  "cinque",
  "sei",
  "sette",
  "otto",
  "nove",
  "dieci",
  "undici",
  "dodici",
  "tredici",
  "quattordici",
  "quindici",
  "sedici",
  "diciassette",
  "diciotto",
  "diciannove",
] as const;

const TENS = [
  "",
  "",
  "venti",
  "trenta",
  "quaranta",
  "cinquanta",
  "sessanta",
  "settanta",
  "ottanta",
  "novanta",
] as const;

const ORDINALS_M: Record<number, string> = {
  1: "primo",
  2: "secondo",
  3: "terzo",
  4: "quarto",
  5: "quinto",
  6: "sesto",
  7: "settimo",
  8: "ottavo",
  9: "nono",
  10: "decimo",
};

const ORDINALS_F: Record<number, string> = {
  1: "prima",
  2: "seconda",
  3: "terza",
  4: "quarta",
  5: "quinta",
  6: "sesta",
  7: "settima",
  8: "ottava",
  9: "nona",
  10: "decima",
};

/**
 * Converts an integer 0..9999 into standard Italian words with elision rules
 * (e.g. 21 -> ventuno, 28 -> ventotto, 1995 -> millenovecentonovantacinque).
 */
export function numberToItalianWords(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num < 20) return UNITS[num]!;

  if (num < 100) {
    const t = Math.floor(num / 10);
    const u = num % 10;
    const tenWord = TENS[t]!;
    if (u === 0) return tenWord;
    if (u === 1 || u === 8) {
      return `${tenWord.slice(0, -1)}${UNITS[u]}`;
    }
    return `${tenWord}${UNITS[u]}`;
  }

  if (num < 1000) {
    const h = Math.floor(num / 100);
    const rest = num % 100;
    const prefix = h === 1 ? "cento" : `${UNITS[h]}cento`;
    if (rest === 0) return prefix;
    const restWord = numberToItalianWords(rest);
    if (rest >= 80 && rest < 90) {
      // centottanta (standard elided form)
      return `${prefix.slice(0, -1)}${restWord}`;
    }
    return `${prefix}${restWord}`;
  }

  if (num <= 9999) {
    const th = Math.floor(num / 1000);
    const rest = num % 1000;
    const prefix = th === 1 ? "mille" : `${UNITS[th]}mila`;
    if (rest === 0) return prefix;
    return `${prefix}${numberToItalianWords(rest)}`;
  }

  return String(num);
}

/**
 * Strips instructional parentheticals such as "(informale)", "(m.)", "(f.)".
 */
export function cleanTargetForDisplay(target: string): string {
  return target
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}

/**
 * Expands parenthetical hints and slash gender/alternative forms into concrete variants.
 * E.g. "Sono stanco/stanca" -> ["Sono stanco", "Sono stanca"]
 *      "Sono stanco/a" -> ["Sono stanco", "Sono stanca"]
 */
export function expandTargetVariants(target: string): string[] {
  const cleaned = cleanTargetForDisplay(target);
  if (!cleaned) return [];

  const tokens = cleaned.split(/\s+/);
  let variants: string[] = [""];

  for (const tok of tokens) {
    if (tok.includes("/") && !/^\d+\/\d+$/.test(tok)) {
      const parts = tok.split("/").filter(Boolean);
      const expandedParts: string[] = [];
      const base = parts[0] ?? "";

      for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i]!;
        if (i === 0) {
          expandedParts.push(part);
        } else if (part.length <= 2 && base.length > part.length) {
          // e.g. stanco/a -> stanca, pronto/i -> pronti
          expandedParts.push(`${base.slice(0, -part.length)}${part}`);
        } else {
          expandedParts.push(part);
        }
      }

      const nextVariants: string[] = [];
      for (const prefix of variants) {
        for (const ep of expandedParts) {
          nextVariants.push(prefix ? `${prefix} ${ep}` : ep);
        }
      }
      variants = nextVariants;
    } else {
      variants = variants.map((prefix) => (prefix ? `${prefix} ${tok}` : tok));
    }
  }

  return Array.from(new Set(variants));
}

function stripDiacritics(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const COMPOUND_REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/\bbuon giorno\b/g, "buongiorno"],
  [/\bbuona sera\b/g, "buonasera"],
  [/\bbuona notte\b/g, "buonanotte"],
  [/\bper favore\b/g, "perfavore"],
  [/\bd'accordo\b/g, "daccordo"],
  [/\bd accordo\b/g, "daccordo"],
  [/\bva bene\b/g, "vabene"],
  [/\ba posto\b/g, "apposto"],
  [/\ba rivederci\b/g, "arrivederci"],
  [/\bsopra tutto\b/g, "soprattutto"],
  [/\bnon ostante\b/g, "nonostante"],
  [/\btutt'altro\b/g, "tuttaltro"],
  [/\bper cento\b/g, "percento"],
  [/\bcentoottanta\b/g, "centottanta"],
];

const SPEECH_HOMOPHONE_MAP: Record<string, string> = {
  ho: "o",
  hai: "ai",
  ha: "a",
  hanno: "anno",
  "l'hanno": "l'anno",
  "c'e": "ce",
  da: "da",
  si: "si",
  li: "li",
  la: "la",
  ne: "ne",
};

const SUBJECT_PRONOUNS = new Set([
  "io",
  "tu",
  "lui",
  "lei",
  "noi",
  "voi",
  "loro",
]);

function expandClockExpressions(text: string): string[] {
  const clockRegex = /\b(\d{1,2}):(\d{2})\b/;
  const match = clockRegex.exec(text);
  if (!match) return [text];

  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour24 > 23 || minute > 59) return [text];

  const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
  const nextHour12 = hour12 === 12 ? 1 : hour12 + 1;
  const nextHour24 = (hour24 + 1) % 24;

  const hourWords = new Set<string>();
  const addHourWord = (h: number) => {
    if (h === 1) hourWords.add("una");
    else hourWords.add(numberToItalianWords(h));
  };
  addHourWord(hour24);
  addHourWord(hour12);
  if (hour24 === 12) hourWords.add("mezzogiorno");
  if (hour24 === 0) hourWords.add("mezzanotte");

  const nextHourWords = new Set<string>();
  nextHourWords.add(nextHour12 === 1 ? "una" : numberToItalianWords(nextHour12));
  nextHourWords.add(nextHour24 === 1 ? "una" : numberToItalianWords(nextHour24));

  const spokenParts: string[] = [];
  for (const hw of hourWords) {
    if (minute === 0) {
      spokenParts.push(hw);
    } else if (minute === 15) {
      spokenParts.push(`${hw} e un quarto`, `${hw} e quindici`);
    } else if (minute === 30) {
      spokenParts.push(`${hw} e mezza`, `${hw} e mezzo`, `${hw} e trenta`);
    } else if (minute === 45) {
      spokenParts.push(`${hw} e quarantacinque`);
      for (const nhw of nextHourWords) {
        spokenParts.push(`${nhw} meno un quarto`);
      }
    } else {
      spokenParts.push(`${hw} e ${numberToItalianWords(minute)}`);
    }
  }

  const results: string[] = [];
  for (const sp of spokenParts) {
    const replaced = `${text.slice(0, match.index)}${sp}${text.slice(
      match.index + match[0].length
    )}`;
    // Recurse in case there is a second clock time in the same sentence
    results.push(...expandClockExpressions(replaced));
  }
  return Array.from(new Set(results));
}

function expandNumbersAndSymbols(raw: string): string[] {
  let s = raw
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/'\s+/g, "'");

  // Prices like "2,50 €" or "€ 2.50" or "2.50€"
  s = s.replace(
    /€\s*(\d+)[,.](\d{1,2})\b/g,
    (_, whole: string, cents: string) =>
      `${numberToItalianWords(Number(whole))} euro e ${numberToItalianWords(
        Number(cents)
      )}`
  );
  s = s.replace(
    /\b(\d+)[,.](\d{1,2})\s*€/g,
    (_, whole: string, cents: string) =>
      `${numberToItalianWords(Number(whole))} euro e ${numberToItalianWords(
        Number(cents)
      )}`
  );

  // Currency & symbols
  s = s.replace(/€\s*(\d+)\b/g, "$1 euro");
  s = s.replace(/(\d+)\s*€/g, "$1 euro");
  s = s.replace(/€/g, " euro ");
  s = s.replace(/(\d+)\s*%/g, "$1 percento");
  s = s.replace(/%/g, " percento ");
  s = s.replace(/(\d+)\s*°(?:\s*c\b)?/gi, (full, numStr: string) => {
    const n = Number(numStr);
    if (!full.toLowerCase().includes("c") && ORDINALS_M[n]) {
      return `${ORDINALS_M[n]!} `;
    }
    return `${numStr} gradi `;
  });
  s = s.replace(/(\d+)\s*ª/g, (_, numStr: string) => {
    const n = Number(numStr);
    return ORDINALS_F[n] ?? numStr;
  });
  s = s.replace(/&/g, " e ");

  // Common Italian abbreviations
  s = s
    .replace(/\bsig\.ra\b\.?/g, "signora")
    .replace(/\bsig\.na\b\.?/g, "signorina")
    .replace(/\bsig\.\b|\bsig\b(?=\s+[a-z])/g, "signor")
    .replace(/\bdott\.ssa\b\.?/g, "dottoressa")
    .replace(/\b(?:dott|dr)\.\b/g, "dottor")
    .replace(/\bprof\.\b/g, "professor")
    .replace(/\bs\.\b/g, "san")
    .replace(/\bkm\b/g, "chilometri")
    .replace(/\bmin\b/g, "minuti")
    .replace(/\bsec\b/g, "secondi")
    .replace(/(\d+)\s*h\b/g, "$1 ore");

  // Expand clock times first (e.g. 8:30 -> otto e mezza)
  const clockExpanded = expandClockExpressions(s);

  const allForms: string[] = [];
  for (const item of clockExpanded) {
    // Handle standalone "1" before a word (can be un/una/uno)
    if (/\b1\b/.test(item)) {
      allForms.push(
        item.replace(/\b(\d{1,4})\b/g, (_, d: string) =>
          numberToItalianWords(Number(d))
        )
      );
      allForms.push(
        item
          .replace(/\b1\b/g, "un")
          .replace(/\b(\d{1,4})\b/g, (_, d: string) =>
            numberToItalianWords(Number(d))
          )
      );
      allForms.push(
        item
          .replace(/\b1\b/g, "una")
          .replace(/\b(\d{1,4})\b/g, (_, d: string) =>
            numberToItalianWords(Number(d))
          )
      );
    } else {
      allForms.push(
        item.replace(/\b(\d{1,4})\b/g, (_, d: string) =>
          numberToItalianWords(Number(d))
        )
      );
    }
  }

  return Array.from(new Set(allForms));
}

function canonicalizeItalianText(
  text: string,
  mode: GradingMode,
  stripAccents: boolean
): string {
  let s = text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/'\s+/g, "'")
    .replace(/\bun po'\b|\bun pò\b|\bun po\b/g, "un po")
    .replace(/\bqual'è\b|\bqual'e\b|\bqual è\b/g, "qual e");

  if (stripAccents) {
    s = stripDiacritics(s);
  }

  // Compound-word canonicalization
  for (const [pattern, replacement] of COMPOUND_REPLACEMENTS) {
    s = s.replace(pattern, replacement);
  }

  // Strip punctuation (keep apostrophes inside words like l'anno, un'ora)
  s = s
    .replace(/[.,!?;:"«»()[\]{}…—–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Normalize un' + vowel -> un + vowel so "1 ora" ("un ora") matches "un'ora"
  s = s.replace(/\bun'([aeiou])/g, "un $1");

  if (mode === "speech") {
    s = s.replace(/\bce l'ho\b|\bce lho\b/g, "celo");
    s = s.replace(/\bsignore\b/g, "signor");
    const tokens = s.split(" ").map((tok) => SPEECH_HOMOPHONE_MAP[tok] ?? tok);
    s = tokens.join(" ");
  }

  return s.replace(/\s+/g, " ").trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let currPrev = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j]! + 1, currPrev + 1, prev[j - 1]! + cost);
      prev[j - 1] = currPrev;
      currPrev = val;
    }
    prev[b.length] = currPrev;
  }
  return prev[b.length]!;
}

function computeSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const aTokens = a.split(" ").filter(Boolean);
  const bTokens = b.split(" ").filter(Boolean);
  const aSet = new Set(aTokens);
  const matched = bTokens.filter((t) => aSet.has(t)).length;
  const tokenOverlap =
    Math.max(aTokens.length, bTokens.length) > 0
      ? matched / Math.max(aTokens.length, bTokens.length)
      : 0;

  const maxLen = Math.max(a.length, b.length);
  const levSim = maxLen > 0 ? 1 - levenshtein(a, b) / maxLen : 0;

  return Math.max(tokenOverlap, levSim);
}

function stripLeadingSubjectPronoun(text: string): string {
  const tokens = text.split(" ").filter(Boolean);
  if (tokens.length > 1 && SUBJECT_PRONOUNS.has(tokens[0]!)) {
    return tokens.slice(1).join(" ");
  }
  return text;
}

export function gradeItalianAnswer(
  userInput: string,
  expectedTarget: string,
  options: GradeOptions = {}
): GradeResult {
  const mode: GradingMode = options.mode ?? "typing";
  const tolerantAccents = options.tolerantAccents ?? mode !== "exact";

  const rawTargets = [
    expectedTarget,
    ...(options.acceptableVariants ?? []),
  ].filter((t) => t && t.trim().length > 0);

  const expandedTargets = Array.from(
    new Set(rawTargets.flatMap((t) => expandTargetVariants(t)))
  );

  const userExpanded = expandNumbersAndSymbols(userInput);
  const userCanonical = userExpanded.map((u) =>
    canonicalizeItalianText(u, mode, tolerantAccents)
  );

  const firstNormalizedUser = userCanonical[0] ?? "";
  let bestScore = 0;
  let bestExpectedNorm = "";
  let bestVariant = expandedTargets[0] ?? expectedTarget;

  for (const variant of expandedTargets) {
    const targetExpanded = expandNumbersAndSymbols(variant);
    const targetCanonical = targetExpanded.map((t) =>
      canonicalizeItalianText(t, mode, tolerantAccents)
    );

    for (const uNorm of userCanonical) {
      for (const tNorm of targetCanonical) {
        if (!bestExpectedNorm) bestExpectedNorm = tNorm;

        // 1. Exact canonical match
        if (uNorm === tNorm && uNorm.length > 0) {
          let note: string | undefined;
          if (mode === "typing" && tolerantAccents) {
            const strictUser = canonicalizeItalianText(userInput, mode, false);
            const strictTarget = canonicalizeItalianText(variant, mode, false);
            if (strictUser !== strictTarget && /[àèéìòù]/i.test(variant)) {
              const accentedWord = variant
                .split(/\s+/)
                .find((w) => /[àèéìòù]/i.test(w));
              if (accentedWord) {
                note = `Točno! Pazi na naglasak: ${accentedWord.replace(/[.,!?;:]/g, "")}`;
              }
            }
          }
          return {
            isCorrect: true,
            score: 100,
            normalizedUser: uNorm,
            normalizedExpected: tNorm,
            matchedVariant: variant,
            note,
          };
        }

        // 2. Speech mode: optional leading subject pronoun tolerance
        if (mode === "speech") {
          const uNoPronoun = stripLeadingSubjectPronoun(uNorm);
          const tNoPronoun = stripLeadingSubjectPronoun(tNorm);
          const uHadPronoun = uNoPronoun !== uNorm;
          const tHadPronoun = tNoPronoun !== tNorm;
          // Only strip if exactly one side omitted the pronoun (don't match "io vado" vs "tu vai")
          if (uHadPronoun !== tHadPronoun && uNoPronoun === tNoPronoun && uNoPronoun.length > 0) {
            return {
              isCorrect: true,
              score: 98,
              normalizedUser: uNorm,
              normalizedExpected: tNorm,
              matchedVariant: variant,
            };
          }
        }

        // 3. Fuzzy similarity in speech mode
        if (mode === "speech") {
          const sim = computeSimilarity(uNorm, tNorm);
          if (sim > bestScore) {
            bestScore = sim;
            bestExpectedNorm = tNorm;
            bestVariant = variant;
          }
        }
      }
    }
  }

  if (mode === "speech") {
    const wordCount = bestExpectedNorm.split(" ").filter(Boolean).length;
    const threshold = wordCount <= 2 ? 0.88 : 0.82;
    const passed = bestScore >= threshold;
    return {
      isCorrect: passed,
      score: Math.round(bestScore * 100),
      normalizedUser: firstNormalizedUser,
      normalizedExpected: bestExpectedNorm,
      matchedVariant: bestVariant,
    };
  }

  return {
    isCorrect: false,
    score: Math.round(bestScore * 100),
    normalizedUser: firstNormalizedUser,
    normalizedExpected: bestExpectedNorm,
    matchedVariant: bestVariant,
  };
}
