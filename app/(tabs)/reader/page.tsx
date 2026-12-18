import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ReaderLibraryClient } from "@/components/reader/reader-library-client";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Reader",
};

/**
 * Note: Under Next.js 16 `cacheComponents: true`, `await connection()` inside
 * `<Suspense>` paired with `cache: "no-store"` client fetching replaces legacy
 * `export const dynamic = "force-dynamic"`, guaranteeing live `% known` and
 * reading progress on every navigation without prerender errors.
 */
async function ReaderDynamicEntry() {
  await connection();
  return <ReaderLibraryClient />;
}

export default function ReaderPage() {
  return (
    <>
      <PageHeader
        i18nKey="reader"
        eyebrow="Comprehensible Input"
        title="Graded Reader"
        description="Read culturally authentic Italian stories with live vocabulary tracking, sentence audio, and tap-to-gloss lookups."
        cefrBadge="A1–B2"
      />

      <Suspense
        fallback={
          <div className="flex flex-col gap-3.5" aria-busy="true">
            <div className="h-11 rounded-full bg-secondary animate-pulse" />
            <Card className="h-36 animate-pulse bg-card/75" />
            <Card className="h-36 animate-pulse bg-card/75" />
          </div>
        }
      >
        <ReaderDynamicEntry />
      </Suspense>
    </>
  );
}
