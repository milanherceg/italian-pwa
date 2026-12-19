import { Suspense } from "react";
import type { Metadata } from "next";
import { CurriculumPathClient } from "@/components/path/curriculum-path-client";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Tečaj",
};

function PathLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-3.5" aria-busy="true">
      <div className="h-13 rounded-xl bg-secondary animate-pulse" />
      <Card className="h-40 animate-pulse bg-card/70" />
      <Card className="h-36 animate-pulse bg-card/70" />
    </div>
  );
}

export default function PathPage() {
  return (
    <>
      <PageHeader
        i18nKey="path"
        eyebrow="Kurikulum"
        title="Strukturirani tečaj"
        description="Proširi modul za pregled gramatičkog fokusa i pokreni bilo koju lekciju u 5 koraka."
        cefrBadge="A1–B2"
      />

      <Suspense fallback={<PathLoadingSkeleton />}>
        <CurriculumPathClient />
      </Suspense>
    </>
  );
}
