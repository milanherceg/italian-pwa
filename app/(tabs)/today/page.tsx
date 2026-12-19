import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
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
    <Suspense
      fallback={
        <div className="flex flex-col gap-5" aria-busy="true">
          <Card className="h-44 animate-pulse" />
          <Card className="h-56 animate-pulse" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card className="h-40 animate-pulse" />
            <Card className="h-40 animate-pulse" />
          </div>
        </div>
      }
    >
      <TodayServerEntry />
    </Suspense>
  );
}
