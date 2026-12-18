import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InteractiveReaderClient } from "@/components/reader/interactive-reader-client";
import {
  computeStoryWordCount,
  normalizeLemma,
  StorySchema,
} from "@/lib/schemas/story";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Reader Story",
};

function ReaderLoadingFallback() {
  return (
    <div
      className="flex h-dvh flex-col bg-background p-4"
      aria-busy="true"
      aria-label="Loading Italian story"
    >
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pt-3">
        <div className="h-16 rounded-xl bg-secondary animate-pulse" />
        <div className="h-10 rounded-xl bg-card border border-border/70 animate-pulse" />
        <div className="h-80 rounded-2xl bg-card border border-border/70 animate-pulse" />
      </div>
    </div>
  );
}

async function StoryReaderLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ storyId: string }>;
}) {
  await connection();
  const { storyId: rawStoryId } = await paramsPromise;
  const storyId = decodeURIComponent(rawStoryId);

  const supabase = await createClient();

  const [storyRes, progressRes, knownRes, srsRes, localizationRes] =
    await Promise.all([
      supabase
        .from("stories")
        .select("id, word_count, source_type, cover_image, content")
        .eq("id", storyId)
        .maybeSingle(),
      supabase
        .from("story_progress")
        .select("last_sentence_index, quiz_score")
        .eq("story_id", storyId)
        .maybeSingle(),
      supabase.from("known_words").select("lemma"),
      supabase.from("srs_cards").select("lemma"),
      supabase
        .from("content_localizations")
        .select("content")
        .eq("entity_type", "story")
        .eq("entity_id", storyId)
        .eq("lang", "hr")
        .maybeSingle(),
    ]);

  if (storyRes.error || !storyRes.data) {
    notFound();
  }

  const parsedStory = StorySchema.safeParse(storyRes.data.content);
  if (!parsedStory.success) {
    notFound();
  }

  const story = parsedStory.data;
  const wordCount =
    storyRes.data.word_count || computeStoryWordCount(story);

  const knownLemmas = (knownRes.data ?? [])
    .map((r) => normalizeLemma(r.lemma))
    .filter(Boolean);

  const learningLemmas = (srsRes.data ?? [])
    .map((r) => (r.lemma ? normalizeLemma(r.lemma) : ""))
    .filter(Boolean);

  const coverImage =
    storyRes.data.cover_image ||
    (storyRes.data.source_type === "imported"
      ? "/images/stories/imported.svg"
      : `/images/stories/${story.storyId}.svg`);

  const parsedLocalized = localizationRes.data?.content
    ? StorySchema.safeParse(localizationRes.data.content)
    : null;
  const initialLocalizedStory = parsedLocalized?.success
    ? parsedLocalized.data
    : null;

  return (
    <InteractiveReaderClient
      story={story}
      wordCount={wordCount}
      coverImage={coverImage}
      initialSentenceIndex={progressRes.data?.last_sentence_index ?? 0}
      initialQuizScore={progressRes.data?.quiz_score ?? null}
      initialKnownLemmas={knownLemmas}
      initialLearningLemmas={learningLemmas}
      initialLocalizedStory={initialLocalizedStory}
    />
  );
}

export default function StoryReaderPage({
  params,
}: {
  params: Promise<{ storyId: string }>;
}) {
  return (
    <Suspense fallback={<ReaderLoadingFallback />}>
      <StoryReaderLoader paramsPromise={params} />
    </Suspense>
  );
}
