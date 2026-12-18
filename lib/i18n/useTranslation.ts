"use client";

import * as React from "react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { en } from "@/lib/i18n/en";
import { hr } from "@/lib/i18n/hr";
import type { Translations } from "@/lib/i18n/types";
import type { NativeLanguage } from "@/lib/settings";

export function useTranslation(): {
  t: Translations;
  lang: NativeLanguage;
  locale: "hr-HR" | "en-US";
  hydrated: boolean;
  isHydrated: boolean;
} {
  const { settings, hydrated } = useSettings();
  const lang: NativeLanguage = settings.nativeLanguage === "hr" ? "hr" : "en";
  return React.useMemo(
    () => ({
      t: lang === "hr" ? hr : en,
      lang,
      locale: lang === "hr" ? "hr-HR" : "en-US",
      hydrated,
      isHydrated: hydrated,
    }),
    [lang, hydrated]
  );
}
