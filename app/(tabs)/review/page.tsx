import type { Metadata } from "next";
import { ReviewHubClient } from "@/components/review/review-hub-client";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = {
  title: "Ponavljanje",
};

export default function ReviewPage() {
  return (
    <>
      <PageHeader
        i18nKey="review"
        eyebrow="Ponavljanje s razmakom"
        title="Ponavljanje riječi"
        description="Parla vraća riječi taman prije nego ih zaboraviš."
        cefrBadge="auto"
      />

      <ReviewHubClient />
    </>
  );
}
