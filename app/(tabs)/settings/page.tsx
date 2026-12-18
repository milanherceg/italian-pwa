import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SettingsClient } from "@/components/settings/settings-client";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { loadServerProgressionContext } from "@/lib/progression-server";

export const metadata: Metadata = {
  title: "Settings",
};

async function SettingsDynamicEntry() {
  await connection();
  const { countsByLevel } = await loadServerProgressionContext();
  return <SettingsClient countsByLevel={countsByLevel} />;
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        i18nKey="settings"
        eyebrow="Preferences"
        title="Settings"
        description="Customize your daily goals, FSRS retention target, Italian voices, and reading typography."
      />

      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy="true">
            <Card className="h-56 animate-pulse bg-card/75" />
            <Card className="h-56 animate-pulse bg-card/75" />
          </div>
        }
      >
        <SettingsDynamicEntry />
      </Suspense>
    </>
  );
}
