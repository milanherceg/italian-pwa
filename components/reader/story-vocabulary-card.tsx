"use client";

import * as React from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  ChevronDown,
  Volume2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  normalizeLemma,
  type StorySentence,
  type StoryToken,
} from "@/lib/schemas/story";
import { getTokenMeaningHr } from "@/lib/lesson/croatian-fields";
import { cn } from "@/lib/utils";

export interface StoryVocabularyItem {
  lemmaKey: string;
  token: StoryToken;
  contextSentence: string;
}

interface StoryVocabularyCardProps {
  sentences: readonly StorySentence[];
  learningLemmas: ReadonlySet<string>;
  onSpeakWord: (word: string) => void;
  onSaveToSrs: (item: StoryVocabularyItem) => Promise<void>;
}

export function StoryVocabularyCard({
  sentences,
  learningLemmas,
  onSpeakWord,
  onSaveToSrs,
}: StoryVocabularyCardProps) {
  const [expanded, setExpanded] = React.useState(false);
  const [savingLemma, setSavingLemma] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const items = React.useMemo<StoryVocabularyItem[]>(() => {
    const map = new Map<string, StoryVocabularyItem>();
    for (const sentence of sentences) {
      for (const token of sentence.tokens) {
        const lemmaKey = normalizeLemma(token.lemma || token.surface);
        if (!lemmaKey || map.has(lemmaKey)) continue;
        map.set(lemmaKey, {
          lemmaKey,
          token,
          contextSentence: sentence.italian,
        });
      }
    }
    return [...map.values()];
  }, [sentences]);

  if (items.length === 0) return null;

  const savedCount = items.filter((item) =>
    learningLemmas.has(item.lemmaKey)
  ).length;

  const handleSave = async (item: StoryVocabularyItem) => {
    if (learningLemmas.has(item.lemmaKey) || savingLemma) return;
    setErrorMessage(null);
    setSavingLemma(item.lemmaKey);
    try {
      await onSaveToSrs(item);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Nije moguće spremiti riječ."
      );
    } finally {
      setSavingLemma(null);
    }
  };

  return (
    <Card className="border-border/80 bg-card">
      <CardHeader className="pb-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-h-11 w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <BookMarked
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                Rječnik priče
              </span>
              <Badge variant="secondary">
                {items.length}{" "}
                {items.length === 1 ? "riječ" : "riječi"}
              </Badge>
              {savedCount > 0 && (
                <Badge variant="accent">
                  {savedCount} spremljeno
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1 text-xs">
              Ključne riječi iz priče s hrvatskim značenjem i brzim spremanjem u kartice.
            </CardDescription>
          </div>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
              expanded && "rotate-180"
            )}
          />
        </button>
      </CardHeader>

      {expanded && (
        <CardContent className="flex flex-col gap-2.5 border-t border-border/60 pt-4">
          {errorMessage && (
            <p className="text-xs text-destructive" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="divide-y divide-border/60">
            {items.map((item) => {
              const isSaved = learningLemmas.has(item.lemmaKey);
              const isSaving = savingLemma === item.lemmaKey;

              return (
                <div
                  key={item.lemmaKey}
                  className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSpeakWord(item.token.surface)}
                      aria-label={`Izgovori ${item.token.surface}`}
                      className="mt-0.5 inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Volume2 aria-hidden="true" className="size-4" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          lang="it"
                          className="font-serif text-base font-semibold text-foreground"
                        >
                          {item.token.surface}
                        </span>
                        {item.token.lemma &&
                          item.token.lemma.toLowerCase() !==
                            item.token.surface.toLowerCase() && (
                            <span
                              lang="it"
                              className="text-xs text-muted-foreground"
                            >
                              ({item.token.lemma})
                            </span>
                          )}
                        {item.token.grammarNote && (
                          <span className="text-[11px] text-muted-foreground">
                            · {item.token.grammarNote}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-foreground/90">
                        {getTokenMeaningHr(item.token)}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={isSaved ? "secondary" : "outline"}
                    disabled={isSaved || isSaving}
                    onClick={() => void handleSave(item)}
                    className={cn(
                      "min-h-11 w-full shrink-0 sm:w-auto",
                      isSaved && "border-primary/30 bg-accent/70 text-primary"
                    )}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck aria-hidden="true" className="size-4" />
                        <span>Spremljeno ✓</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus aria-hidden="true" className="size-4" />
                        <span>{isSaving ? "Spremanje…" : "Spremi riječ"}</span>
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
