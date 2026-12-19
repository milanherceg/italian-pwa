import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InteractiveReaderClient } from "@/components/reader/interactive-reader-client";
import {
  dialogueToStoryAdapter,
  findMiniDialogue,
} from "@/lib/curriculum/mini-dialogues";
import { normalizeLemma } from "@/lib/schemas/story";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Situacijski dijalog",
};

function DialogueLoadingFallback() {
  return (
    <div
      className="flex h-dvh flex-col bg-background p-4"
      aria-busy="true"
      aria-label="Učitavanje situacijskog dijaloga"
    >
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pt-3">
        <div className="h-16 rounded-xl bg-secondary animate-pulse" />
        <div className="h-10 rounded-xl border border-border/70 bg-card animate-pulse" />
        <div className="h-80 rounded-2xl border border-border/70 bg-card animate-pulse" />
      </div>
    </div>
  );
}

async function DialogueReaderLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ dialogueId: string }>;
}) {
  await connection();
  const { dialogueId: rawDialogueId } = await paramsPromise;
  const dialogueId = decodeURIComponent(rawDialogueId);
  const dialogue = findMiniDialogue(dialogueId);

  if (!dialogue) {
    notFound();
  }

  const adapted = dialogueToStoryAdapter(dialogue);

  let knownLemmas: string[] = [];
  let learningLemmas: string[] = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const [knownRes, srsRes] = await Promise.all([
        supabase.from("known_words").select("lemma"),
        supabase.from("srs_cards").select("lemma"),
      ]);
      knownLemmas = (knownRes.data ?? [])
        .map((r) => normalizeLemma(r.lemma))
        .filter(Boolean);
      learningLemmas = (srsRes.data ?? [])
        .map((r) => (r.lemma ? normalizeLemma(r.lemma) : ""))
        .filter(Boolean);
    } catch {
      // Continue offline / without SRS highlight if Supabase fails
    }
  }

  return (
    <InteractiveReaderClient
      story={adapted.story}
      wordCount={adapted.wordCount}
      initialSentenceIndex={0}
      initialQuizScore={null}
      initialCompleted={false}
      initialKnownLemmas={knownLemmas}
      initialLearningLemmas={learningLemmas}
      isDialogue
      speakersByIndex={adapted.speakersByIndex}
      culturalNote={adapted.culturalNote}
      settingCroatian={adapted.settingCroatian}
    />
  );
}

export default function DialogueReaderPage({
  params,
}: {
  params: Promise<{ dialogueId: string }>;
}) {
  return (
    <Suspense fallback={<DialogueLoadingFallback />}>
      <DialogueReaderLoader paramsPromise={params} />
    </Suspense>
  );
}
