import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Stamp } from "lucide-react";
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
        cefrBadge="auto"
        action={
          <Link
            href="/passport"
            prefetch={false}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
          >
            <Stamp aria-hidden="true" className="size-3.5" />
            <span>Putovnica i Karta</span>
          </Link>
        }
      />

      <Suspense fallback={<PathLoadingSkeleton />}>
        <CurriculumPathClient />
      </Suspense>
    </>
  );
}
