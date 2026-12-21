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
        <div className="flex flex-col gap-3.5 sm:gap-4" aria-busy="true">
          <Card className="h-36 animate-pulse" />
          <Card className="h-52 animate-pulse" />
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            <Card className="h-28 animate-pulse" />
            <Card className="h-28 animate-pulse" />
          </div>
        </div>
      }
    >
      <TodayServerEntry />
    </Suspense>
  );
}
