import { Suspense } from "react";
import type { Metadata } from "next";
import {
  ReviewSessionClient,
  type ReviewSessionFilter,
} from "@/components/review/review-session-client";

export const metadata: Metadata = {
  title: "Sesija ponavljanja",
};

const CARD_TYPES = ["vocabulary", "cloze", "mistake_repair"] as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Supports targeted sessions such as
 * `/review/session?type=mistake_repair&tag=imperfetto,essere_vs_avere`
 * (used by `Quick Refresh` on the `/progress` Grammar Mastery Matrix).
 */
async function ReviewSessionEntry({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawType = first(params.type);
  const rawTags = first(params.tag);

  const filter: ReviewSessionFilter = {
    cardType: CARD_TYPES.find((type) => type === rawType) ?? null,
    grammarTags: rawTags
      ? rawTags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : [],
  };

  return <ReviewSessionClient filter={filter} />;
}

export default function ReviewSessionPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<div className="h-dvh bg-background" aria-busy="true" />}>
      <ReviewSessionEntry searchParams={searchParams} />
    </Suspense>
  );
}
