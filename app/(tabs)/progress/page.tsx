import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ProgressAnalyticsClient } from "@/components/progress/progress-analytics-client";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Learning Analytics",
};

/**
 * Always-fresh analytics. Under Next.js 16 `cacheComponents: true`, the legacy
 * `export const dynamic = "force-dynamic"` segment config is not allowed;
 * `await connection()` inside `<Suspense>` is the documented replacement and
 * excludes this subtree from prerendering. Rows are then fetched client-side
 * with `cache: "no-store"` on mount and whenever the tab regains focus.
 */
async function ProgressDynamicEntry() {
  await connection();
  return <ProgressAnalyticsClient />;
}

export default function ProgressPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy="true">
          <div className="h-14 rounded-xl bg-secondary animate-pulse" />
          <Card className="h-64 animate-pulse bg-card/75" />
          <Card className="h-28 animate-pulse bg-card/75" />
        </div>
      }
    >
      <ProgressDynamicEntry />
    </Suspense>
  );
}
