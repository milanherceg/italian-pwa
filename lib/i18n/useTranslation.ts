"use client";

import * as React from "react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { hr } from "@/lib/i18n/hr";
import type { Translations } from "@/lib/i18n/types";

export function useTranslation(): {
  t: Translations;
  lang: "hr";
  locale: "hr-HR";
  hydrated: boolean;
  isHydrated: boolean;
} {
  const { hydrated } = useSettings();
  return React.useMemo(
    () => ({
      t: hr,
      lang: "hr",
      locale: "hr-HR",
      hydrated,
      isHydrated: hydrated,
    }),
    [hydrated]
  );
}
