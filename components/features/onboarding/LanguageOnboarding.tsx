"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Button } from "@/components/ui/button";
import type { NativeLanguage } from "@/lib/settings";
import { cn } from "@/lib/utils";

const LANGUAGE_OPTIONS: readonly {
  code: NativeLanguage;
  label: string;
  description: string;
  badge: string;
}[] = [
  {
    code: "hr",
    label: "Hrvatski",
    description:
      "Uči talijanski uz objašnjenja, prijevode i povratne informacije na hrvatskom.",
    badge: "HR",
  },
  {
    code: "en",
    label: "English",
    description:
      "Learn Italian with explanations, translations, and feedback in English.",
    badge: "EN",
  },
] as const;

export function LanguageOnboarding() {
  const pathname = usePathname();
  const { settings, remoteHydrated, isAuthenticated, updateSettings } =
    useSettings();

  const [selected, setSelected] = React.useState<NativeLanguage>(
    settings.nativeLanguage
  );
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setSelected(settings.nativeLanguage);
  }, [settings.nativeLanguage]);

  if (
    pathname === "/login" ||
    !remoteHydrated ||
    !isAuthenticated ||
    settings.onboardingCompleted
  ) {
    return null;
  }

  const handleContinue = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateSettings({
        nativeLanguage: selected,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex min-h-dvh flex-col items-center justify-center overflow-y-auto bg-background px-5 py-8 text-foreground"
      style={{
        paddingTop: "max(2rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="flex w-full max-w-lg flex-col items-center gap-7">
        {/* Brand mark */}
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 font-serif text-2xl font-semibold italic text-primary ring-1 ring-primary/15">
            I
          </span>
          <h1
            id="onboarding-title"
            className="mt-2 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Choose your base language
            <span className="mt-1 block text-xl font-normal text-muted-foreground sm:text-2xl">
              Odaberi jezik učenja
            </span>
          </h1>
        </div>

        {/* Language cards */}
        <div
          role="radiogroup"
          aria-label="Base language / Jezik učenja"
          className="grid w-full grid-cols-1 gap-3"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const active = selected === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelected(option.code)}
                className={cn(
                  "group flex min-h-[92px] w-full items-start gap-4 rounded-2xl border p-5 text-left transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-accent/45 shadow-sm ring-1 ring-primary/25"
                    : "border-border bg-card hover:border-primary/40 hover:bg-secondary/40"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold tracking-wider transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {option.badge}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-lg font-semibold text-foreground">
                      {option.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background"
                      )}
                    >
                      {active && <Check className="size-3.5" strokeWidth={2.5} />}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Reassurance note */}
        <p className="max-w-md text-center text-xs leading-relaxed text-muted-foreground">
          You can change this anytime in Settings without losing progress.
          <span className="mt-0.5 block">
            Jezik možeš promijeniti u bilo kojem trenutku u Postavkama bez
            gubitka napretka.
          </span>
        </p>

        {/* Continue CTA */}
        <Button
          size="lg"
          disabled={saving}
          onClick={() => void handleContinue()}
          className="min-h-12 w-full max-w-xs text-base font-semibold"
        >
          {saving ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              <span>Saving… / Spremanje…</span>
            </>
          ) : (
            <span>Continue / Nastavi</span>
          )}
        </Button>
      </div>
    </div>
  );
}
