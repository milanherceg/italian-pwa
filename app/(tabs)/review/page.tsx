import type { Metadata } from "next";
import { ReviewHubClient } from "@/components/review/review-hub-client";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = {
  title: "Review",
};

export default function ReviewPage() {
  return (
    <>
      <PageHeader
        i18nKey="review"
        eyebrow="Spaced Repetition"
        title="FSRS Review"
        description="Adaptive memory scheduling powered by ts-fsrs targeting 90% long-term recall."
        cefrBadge="A1–B2"
      />

      <ReviewHubClient />
    </>
  );
}
