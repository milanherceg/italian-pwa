import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/shell/page-header";
import { TodayDashboardClient } from "@/components/today/today-dashboard-client";
import { Card } from "@/components/ui/card";
import { isGeminiConfigured } from "@/lib/gemini";

export const metadata: Metadata = {
  title: "Danas",
};

async function TodayServerEntry() {
  await connection();
  const geminiReady = isGeminiConfigured();
  return <TodayDashboardClient geminiReady={geminiReady} />;
}

export default function TodayPage() {
  return (
    <>
      <PageHeader
        i18nKey="today"
        eyebrow="Dnevni plan"
        title="Današnji fokus"
        description="Miran 20-minutni slijed koji spaja gramatiku, FSRS ponavljanje i autentično čitanje na talijanskom."
        cefrBadge="A1–A2"
      />

      <Suspense
        fallback={
          <div
            className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
            aria-busy="true"
          >
            <Card className="h-56 animate-pulse bg-card/70 lg:col-span-7" />
            <Card className="h-56 animate-pulse bg-card/70 lg:col-span-5" />
            <Card className="h-44 animate-pulse bg-card/70 lg:col-span-4" />
            <Card className="h-44 animate-pulse bg-card/70 lg:col-span-4" />
            <Card className="h-44 animate-pulse bg-card/70 lg:col-span-4" />
          </div>
        }
      >
        <TodayServerEntry />
      </Suspense>
    </>
  );
}
