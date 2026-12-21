"use client";

import * as React from "react";
import { BookmarkCheck, BookmarkPlus, Eye, EyeOff } from "lucide-react";
import { AudioButton } from "@/components/lesson/audio-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import type {
  DialogueKeyToken,
  DialogueLine,
  Lesson,
} from "@/lib/schemas/lesson";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { getDialogueLineHr, getTokenMeaningHr } from "@/lib/lesson/croatian-fields";
import { saveVocabularyCardToSrs } from "@/lib/study-db";

interface StepDialogueProps {
  dialogue: Lesson["dialogue"];
  baseDialogue?: Lesson["dialogue"];
}

interface ActiveTokenSelection {
  token: DialogueKeyToken;
  contextSentence: string;
  lineIndex: number;
}

type TextSegment =
  | { type: "plain"; text: string }
  | { type: "token"; text: string; token: DialogueKeyToken };

function segmentLineWithTokens(
  italian: string,
  tokens: readonly DialogueKeyToken[]
): TextSegment[] {
  if (tokens.length === 0) {
    return [{ type: "plain", text: italian }];
  }

  // Locate non-overlapping occurrences sorted by position (longest match first)
  const sortedTokens = [...tokens]
    .filter((t) => t.surface.trim().length > 0)
    .sort((a, b) => b.surface.length - a.surface.length);

  const matches: Array<{
    start: number;
    end: number;
    token: DialogueKeyToken;
  }> = [];

  const lowerLine = italian.toLowerCase();

  for (const token of sortedTokens) {
    const target = token.surface.toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lowerLine.length) {
      const idx = lowerLine.indexOf(target, searchFrom);
      if (idx === -1) break;
      const end = idx + target.length;
      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (!overlaps) {
        matches.push({ start: idx, end, token });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  if (matches.length === 0) {
    return [{ type: "plain", text: italian }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({
        type: "plain",
        text: italian.slice(cursor, match.start),
      });
    }
    segments.push({
      type: "token",
      text: italian.slice(match.start, match.end),
      token: match.token,
    });
    cursor = match.end;
  }

  if (cursor < italian.length) {
    segments.push({ type: "plain", text: italian.slice(cursor) });
  }

  return segments;
}

export function StepDialogue({ dialogue, baseDialogue }: StepDialogueProps) {
  const { t, lang } = useTranslation();
  const [revealedLines, setRevealedLines] = React.useState<
    Record<number, boolean>
  >({});
  const [selectedToken, setSelectedToken] =
    React.useState<ActiveTokenSelection | null>(null);
  const [savedKeys, setSavedKeys] = React.useState<Record<string, boolean>>({});
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const allRevealed =
    dialogue.lines.length > 0 &&
    dialogue.lines.every((_, idx) => Boolean(revealedLines[idx]));

  const toggleAllTranslations = () => {
    if (allRevealed) {
      setRevealedLines({});
    } else {
      const next: Record<number, boolean> = {};
      dialogue.lines.forEach((_, idx) => {
        next[idx] = true;
      });
      setRevealedLines(next);
    }
  };

  const toggleSingleLine = (idx: number) => {
    setRevealedLines((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const tokenStorageKey = selectedToken
    ? `${selectedToken.token.lemma}::${selectedToken.token.surface}`
    : "";
  const isCurrentTokenSaved = Boolean(
    tokenStorageKey && savedKeys[tokenStorageKey]
  );

  const handleSaveToken = async () => {
    if (!selectedToken || isCurrentTokenSaved || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const meaning = `${getTokenMeaningHr(selectedToken.token)} (${selectedToken.token.partOfSpeech})`;

      await saveVocabularyCardToSrs({
        lemma: selectedToken.token.lemma,
        frontItalian: selectedToken.token.surface,
        backEnglish: meaning,
        contextSentence: selectedToken.contextSentence,
        exampleIt: selectedToken.contextSentence,
        sourceLabel: "Dijalog lekcije",
      });
      setSavedKeys((prev) => ({ ...prev, [tokenStorageKey]: true }));
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Nije moguće spremiti riječ."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            Korak 2 · Dijalog u kontekstu
          </span>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
            Slušaj i istraži u kontekstu
          </h1>
        </div>
        <Badge variant="secondary" className="capitalize shrink-0 mt-1">
          {dialogue.register}
        </Badge>
      </div>

      <Card className="bg-secondary/45 p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {dialogue.setting}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <span className="text-[11px] text-muted-foreground">
            Dodirni <span className="underline decoration-primary decoration-dotted font-medium text-primary">istaknute riječi</span> za gramatiku i spremanje
          </span>
          <button
            type="button"
            onClick={toggleAllTranslations}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {allRevealed ? (
              <>
                <EyeOff aria-hidden="true" className="size-3.5" />
                Sakrij prijevode
              </>
            ) : (
              <>
                <Eye aria-hidden="true" className="size-3.5" />
                Prikaži sve prijevode
              </>
            )}
          </button>
        </div>
      </Card>

      <div className="flex flex-col gap-3">
        {dialogue.lines.map((line: DialogueLine, idx: number) => {
          const isRevealed = Boolean(revealedLines[idx]);
          const segments = segmentLineWithTokens(line.italian, line.keyTokens);

          return (
            <Card key={`${line.speaker}-${idx}`} className="p-4 gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {line.speaker}
                  </span>
                  <p
                    lang="it"
                    className="mt-1 text-base leading-relaxed text-foreground"
                  >
                    {segments.map((seg, sIdx) =>
                      seg.type === "plain" ? (
                        <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                      ) : (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => {
                            setSaveError(null);
                            setSelectedToken({
                              token: seg.token,
                              contextSentence: line.italian,
                              lineIndex: idx,
                            });
                          }}
                          className="mx-0.5 inline min-h-0 min-w-0 rounded-md bg-accent/70 px-1.5 py-0.5 font-medium text-primary underline decoration-primary/60 decoration-dotted underline-offset-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {seg.text}
                        </button>
                      )
                    )}
                  </p>
                </div>
                <AudioButton text={line.italian} className="shrink-0" />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => toggleSingleLine(idx)}
                  aria-expanded={isRevealed}
                  className="flex min-h-11 w-full items-center justify-between rounded-lg bg-secondary/55 px-3 py-2 text-left text-xs transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {isRevealed ? (
                    <span className="text-foreground">{getDialogueLineHr(line)}</span>
                  ) : (
                    <span className="font-medium text-muted-foreground">
                      Dodirni za prikaz prijevoda
                    </span>
                  )}
                </button>

                {isRevealed && line.note && (
                  <p className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">
                    <strong className="font-medium text-foreground/85">
                      Napomena:
                    </strong>{" "}
                    {line.note}
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Bottom Sheet (Drawer) for Clickable Key Tokens */}
      <Drawer
        open={selectedToken !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedToken(null);
        }}
        title={selectedToken?.token.surface ?? ""}
        subtitle={
          selectedToken
            ? `Osnovni oblik: ${selectedToken.token.lemma} · ${selectedToken.token.partOfSpeech}`
            : undefined
        }
      >
        {selectedToken && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-secondary/50 p-3.5">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Značenje u kontekstu
                </span>
                <p className="mt-0.5 text-base font-semibold text-foreground">
                  {getTokenMeaningHr(selectedToken.token)}
                </p>
              </div>
              <AudioButton
                text={selectedToken.token.surface}
                showSlowButton={false}
              />
            </div>

            {selectedToken.token.grammarNote && (
              <div className="text-xs leading-relaxed text-muted-foreground">
                <strong className="font-semibold text-foreground">
                  Gramatika i upotreba:
                </strong>{" "}
                {selectedToken.token.grammarNote}
              </div>
            )}

            <blockquote
              lang="it"
              className="rounded-lg border-l-2 border-primary/50 bg-background px-3 py-2 text-xs italic text-foreground/90"
            >
              “{selectedToken.contextSentence}”
            </blockquote>

            {saveError && (
              <p className="text-xs text-destructive" role="alert">
                {saveError}
              </p>
            )}

            <Button
              onClick={handleSaveToken}
              disabled={isCurrentTokenSaved || saving}
              variant={isCurrentTokenSaved ? "secondary" : "default"}
              className="w-full"
            >
              {isCurrentTokenSaved ? (
                <>
                  <BookmarkCheck aria-hidden="true" />
                  <span>Spremljeno ✓</span>
                </>
              ) : (
                <>
                  <BookmarkPlus aria-hidden="true" />
                  <span>{saving ? "Spremanje…" : "Spremi riječ"}</span>
                </>
              )}
            </Button>
          </div>
        )}
      </Drawer>
    </div>
  );
}
