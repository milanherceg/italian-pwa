"use client";

import * as React from "react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useWordInspector } from "@/components/word-inspector/GlobalWordInspector";
import type { WordVocabHint } from "@/lib/italian/word-morph-lookup";
import { cn } from "@/lib/utils";

export interface InteractiveItalianTextProps {
  text: string;
  /** Optional full sentence override when rendering a fragment */
  fullSentence?: string;
  /** Optional Croatian translation of the sentence */
  sentenceHr?: string;
  /** Optional source label for saved words (e.g. "Lekcija 1", "Priča: ...") */
  sourceLabel?: string;
  /** Optional lookup map of lowercase word -> WordVocabHint */
  vocabHints?: Record<string, WordVocabHint>;
  /** Optional callback to resolve a hint for a clicked word */
  getVocabHint?: (word: string) => WordVocabHint | undefined;
  /** Stop click propagation so parent card clicks don't fire (default: true) */
  stopPropagation?: boolean;
  className?: string;
  wordClassName?: string;
}

type TextSegment =
  | { kind: "plain"; text: string }
  | { kind: "word"; text: string };

const ELIDED_PREFIX_RE =
  /^(l['’]|un['’]|dell['’]|nell['’]|all['’]|dall['’]|sull['’]|c['’]|d['’]|m['’]|t['’]|s['’]|v['’]|n['’])([\p{L}]+)$/iu;

const TOKEN_SPLIT_RE =
  /(_{2,}|[\p{L}]+(?:['’][\p{L}]*)?|[^\p{L}_]+)/gu;

function tokenizeItalian(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const matches = text.match(TOKEN_SPLIT_RE);
  if (!matches) return [{ kind: "plain", text }];

  for (const part of matches) {
    // Blank placeholders like ___ or ____
    if (/^_{2,}$/.test(part)) {
      segments.push({ kind: "plain", text: part });
      continue;
    }

    // Pure punctuation / whitespace / numbers
    if (!/\p{L}/u.test(part)) {
      segments.push({ kind: "plain", text: part });
      continue;
    }

    // Split elided Italian forms like "l'acqua" -> "l'" + "acqua"
    const elision = part.match(ELIDED_PREFIX_RE);
    if (elision?.[1] && elision[2]) {
      segments.push({ kind: "word", text: elision[1] });
      segments.push({ kind: "word", text: elision[2] });
      continue;
    }

    segments.push({ kind: "word", text: part });
  }

  return segments;
}

export function InteractiveItalianText({
  text,
  fullSentence,
  sentenceHr,
  sourceLabel,
  vocabHints,
  getVocabHint,
  stopPropagation = true,
  className,
  wordClassName,
}: InteractiveItalianTextProps) {
  const { settings } = useSettings();
  const { inspectWord } = useWordInspector();
  const highlight = settings.highlightTappableWords;

  const segments = React.useMemo(() => tokenizeItalian(text), [text]);
  const contextSentence = fullSentence ?? text;

  const triggerInspect = (word: string) => {
    const normalized = word
      .trim()
      .toLowerCase()
      .replace(/[’‘`]/g, "'");
    const hint =
      getVocabHint?.(word) ??
      vocabHints?.[normalized] ??
      vocabHints?.[word.trim().toLowerCase()];

    inspectWord({
      word,
      sentence: contextSentence,
      sentenceHr,
      sourceLabel,
      vocabHint: hint,
    });
  };

  return (
    <span lang="it" className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === "plain") {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        return (
          <span
            key={idx}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              if (stopPropagation) e.stopPropagation();
              triggerInspect(seg.text);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (stopPropagation) e.stopPropagation();
                triggerInspect(seg.text);
              }
            }}
            className={cn(
              "cursor-pointer rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
              highlight
                ? "underline decoration-dotted underline-offset-[4px] decoration-current/25 hover:bg-emerald-500/12 active:bg-emerald-500/20"
                : "hover:bg-emerald-500/10 active:bg-emerald-500/15",
              wordClassName
            )}
          >
            {seg.text}
          </span>
        );
      })}
    </span>
  );
}

const QUOTED_ITALIAN_RE = /(['"«»])([^'"«»]{2,80})\1/g;

/**
 * Renders Croatian prose (e.g. "Zašto?" explanations) while making any quoted
 * Italian words/phrases (`'...'`, `"..."`, `«...»`) tappable via InteractiveItalianText.
 */
export function InteractiveItalianInQuotes({
  text,
  sourceLabel,
  className,
}: {
  text: string;
  sourceLabel?: string;
  className?: string;
}) {
  const parts: Array<
    | { kind: "text"; value: string }
    | { kind: "quote"; quoteChar: string; value: string }
  > = [];

  let lastIndex = 0;
  for (const match of text.matchAll(QUOTED_ITALIAN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parts.push({ kind: "text", value: text.slice(lastIndex, idx) });
    }
    const quoteChar = match[1] ?? "'";
    const inner = match[2] ?? "";
    parts.push({ kind: "quote", quoteChar, value: inner });
    lastIndex = idx + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ kind: "text", value: text.slice(lastIndex) });
  }

  return (
    <span className={className}>
      {parts.map((p, idx) => {
        if (p.kind === "text") {
          return <React.Fragment key={idx}>{p.value}</React.Fragment>;
        }
        return (
          <React.Fragment key={idx}>
            {p.quoteChar}
            <InteractiveItalianText
              text={p.value}
              fullSentence={p.value}
              sourceLabel={sourceLabel}
              className="font-medium"
            />
            {p.quoteChar}
          </React.Fragment>
        );
      })}
    </span>
  );
}
