import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PassportClient } from "@/components/passport/passport-client";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Putovnica s pečatima",
};

async function PassportDynamicEntry() {
  await connection();
  return <PassportClient />;
}

export default function PassportPage() {
  return (
    <Suspense
      fallback={
        <div
          className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8"
          aria-busy="true"
        >
          <div className="h-10 w-36 rounded-full bg-secondary animate-pulse" />
          <Card className="h-36 animate-pulse bg-card/75" />
          <Card className="h-80 animate-pulse bg-card/75" />
        </div>
      }
    >
      <PassportDynamicEntry />
    </Suspense>
  );
}
