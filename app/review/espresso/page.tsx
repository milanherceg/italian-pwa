import { Suspense } from "react";
import type { Metadata } from "next";
import { EspressoClient } from "@/components/review/espresso-client";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Espresso runda · 90 s",
};

export default function EspressoPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-8" aria-busy="true">
          <Card className="h-12 animate-pulse" />
          <Card className="h-72 animate-pulse" />
        </div>
      }
    >
      <EspressoClient />
    </Suspense>
  );
}
