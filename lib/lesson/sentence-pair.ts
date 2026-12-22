import { splitItalianSentences } from "@/lib/audio/italian-tts";

/**
 * Common Croatian abbreviations (lowercased, without trailing dot) that must
 * NOT trigger a sentence split when followed by a period.
 */
const CROATIAN_ABBREVIATIONS = new Set([
  "npr",
  "itd",
  "sl",
  "tj",
  "tzv",
  "dr",
  "prof",
  "mr",
  "ing",
  "g",
  "gđa",
  "gđica",
  "br",
  "str",
  "ul",
  "god",
  "st",
  "min",
  "km",
  "m",
  "s",
  "sv",
  "o",
  "v",
]);

const CLOSING_PUNCTUATION_RE = /^["'”’»)\]]/;
const SINGLE_LETTER_RE = /^[A-Za-zČĆŽŠĐčćžšđ]$/;
const DIGITS_ONLY_RE = /^\d+$/;
const LOWERCASE_START_RE = /^[a-zčćžšđ]/;

function splitCroatianLineIntoSegments(line: string): string[] {
  const normalized = line.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const segments: string[] = [];
  let start = 0;
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i]!;

    const isEllipsisAscii =
      ch === "." &&
      normalized[i + 1] === "." &&
      normalized[i + 2] === ".";
    const isEllipsisUnicode = ch === "…";
    const isQuestionOrBang = ch === "?" || ch === "!";
    const isSingleDot = ch === "." && !isEllipsisAscii;

    if (!isEllipsisAscii && !isEllipsisUnicode && !isQuestionOrBang && !isSingleDot) {
      i += 1;
      continue;
    }

    let punctEnd = i;
    if (isEllipsisAscii) {
      punctEnd = i + 2;
      while (punctEnd + 1 < normalized.length && normalized[punctEnd + 1] === ".") {
        punctEnd += 1;
      }
    } else if (isQuestionOrBang) {
      while (
        punctEnd + 1 < normalized.length &&
        (normalized[punctEnd + 1] === "?" || normalized[punctEnd + 1] === "!")
      ) {
        punctEnd += 1;
      }
    }

    if (isSingleDot) {
      const prevChar = i > 0 ? normalized[i - 1]! : "";
      const nextChar = i + 1 < normalized.length ? normalized[i + 1]! : "";

      // Skip decimals (e.g. 2.50, 1.000)
      if (/\d/.test(prevChar) && /\d/.test(nextChar)) {
        i += 1;
        continue;
      }

      let afterClosing = punctEnd + 1;
      while (
        afterClosing < normalized.length &&
        CLOSING_PUNCTUATION_RE.test(normalized[afterClosing]!)
      ) {
        afterClosing += 1;
      }
      if (
        afterClosing < normalized.length &&
        !/\s/.test(normalized[afterClosing]!)
      ) {
        i += 1;
        continue;
      }

      let wordStart = i - 1;
      while (
        wordStart >= start &&
        !/[\s"'“‘«(\[/—-]/.test(normalized[wordStart]!)
      ) {
        wordStart -= 1;
      }
      const tokenBeforeDot = normalized.slice(wordStart + 1, i);
      const lowerToken = tokenBeforeDot.toLowerCase();

      // Skip Croatian abbreviations & single-letter initials
      if (
        SINGLE_LETTER_RE.test(tokenBeforeDot) ||
        CROATIAN_ABBREVIATIONS.has(lowerToken)
      ) {
        i += 1;
        continue;
      }

      // Skip Croatian ordinal numbers followed by lowercase words (e.g. "1. kat", "15. lipnja")
      if (DIGITS_ONLY_RE.test(tokenBeforeDot)) {
        let nextNonSpace = afterClosing;
        while (nextNonSpace < normalized.length && /\s/.test(normalized[nextNonSpace]!)) {
          nextNonSpace += 1;
        }
        const nextWordChar = normalized[nextNonSpace] ?? "";
        if (LOWERCASE_START_RE.test(nextWordChar)) {
          i += 1;
          continue;
        }
      }
    }

    let end = punctEnd;
    while (
      end + 1 < normalized.length &&
      CLOSING_PUNCTUATION_RE.test(normalized[end + 1]!)
    ) {
      end += 1;
    }

    const segment = normalized.slice(start, end + 1).trim();
    if (segment) {
      segments.push(segment);
    }

    i = end + 1;
    while (i < normalized.length && /\s/.test(normalized[i]!)) {
      i += 1;
    }
    start = i;
  }

  const tail = normalized.slice(start).trim();
  if (tail) {
    segments.push(tail);
  }

  return segments;
}

/**
 * Splits Croatian text into individual sentences while respecting common
 * Croatian abbreviations, decimals, and ordinal numbers.
 */
export function splitCroatianSentences(text: string): string[] {
  if (!text) return [];
  const lines = text.split(/\r?\n/);
  const result: string[] = [];
  for (const line of lines) {
    const segs = splitCroatianLineIntoSegments(line);
    for (const seg of segs) {
      result.push(seg);
    }
  }
  return result;
}

function countItalianWords(sentence: string): number {
  return sentence
    .replace(/[.,!?;:"«»()]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export interface SingleSentencePair {
  italian: string;
  croatian: string;
}

/**
 * Ensures an Italian ↔ Croatian pair represents strictly ONE sentence:
 * - If both are already 1 sentence, returns them unchanged.
 * - If both split into the exact same number of sentences (>= 2), picks ONE
 *   clean sentence pair, preferring a substantive 3–10 word Italian sentence
 *   over a 1–2 word interjection.
 * - If sentence counts differ and either has 2+ sentences, returns `null` so
 *   callers can skip this candidate for `word_bank` or fall back safely.
 */
export function extractSingleSentencePair(
  italian: string,
  croatian: string
): SingleSentencePair | null {
  const itTrimmed = italian.trim();
  const hrTrimmed = croatian.trim();
  if (!itTrimmed || !hrTrimmed) return null;

  const itParts = splitItalianSentences(itTrimmed);
  const hrParts = splitCroatianSentences(hrTrimmed);

  if (itParts.length <= 1 && hrParts.length <= 1) {
    return {
      italian: itParts[0] ?? itTrimmed,
      croatian: hrParts[0] ?? hrTrimmed,
    };
  }

  if (itParts.length !== hrParts.length) {
    return null;
  }

  // Both have >= 2 sentences with matching counts: pick the best single pair.
  let bestIdx = 0;
  let bestScore = -Infinity;

  for (let i = 0; i < itParts.length; i++) {
    const itSeg = itParts[i]!;
    const hrSeg = hrParts[i]!;
    if (!itSeg || !hrSeg) continue;

    const wordCount = countItalianWords(itSeg);
    let score: number;
    if (wordCount >= 3 && wordCount <= 10) {
      // Substantive sentence: prefer 4–8 word sentences over 3-word or 1–2-word ones
      score = 1000 + Math.min(wordCount, 8);
    } else if (wordCount > 10) {
      // Long sentence: prefer shorter among >10-word sentences
      score = 500 - wordCount;
    } else if (wordCount === 2) {
      score = 200;
    } else {
      score = 100;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return {
    italian: itParts[bestIdx]!,
    croatian: hrParts[bestIdx]!,
  };
}
