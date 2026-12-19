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
        title="FSRS ponavljanje"
        description="Prilagodljivi raspored pamćenja temeljen na ts-fsrs algoritmu za dugoročno zadržavanje znanja."
        cefrBadge="A1–B2"
      />

      <ReviewHubClient />
    </>
  );
}
