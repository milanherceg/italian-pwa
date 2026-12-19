"use client";

import * as React from "react";
import { PlusSquare, Share } from "lucide-react";
import { ParlaLogo } from "@/components/brand/ParlaLogo";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useTranslation } from "@/lib/i18n/useTranslation";

interface IosInstallSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IosInstallSheet({ open, onOpenChange }: IosInstallSheetProps) {
  const { t, lang } = useTranslation();

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t.pwa.iosSheetTitle}
      subtitle={t.pwa.iosSheetSubtitle}
      titleLang={lang}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-3">
          <ParlaLogo variant="mark" size="md" />
          <div className="min-w-0 flex-1">
            <p className="font-brand-serif text-base font-bold tracking-tight text-foreground">
              Parla
            </p>
            <p className="text-xs text-muted-foreground">
              Pričaj talijanski od prvog dana.
            </p>
          </div>
        </div>

        <ol className="flex flex-col gap-3">
          <li className="flex items-start gap-3.5 rounded-xl border border-border/80 bg-secondary/50 p-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Share aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">
                1. {t.pwa.iosStep1Title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {t.pwa.iosStep1Description}
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3.5 rounded-xl border border-border/80 bg-secondary/50 p-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PlusSquare aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">
                2. {t.pwa.iosStep2Title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {t.pwa.iosStep2Description}
              </p>
            </div>
          </li>
        </ol>

        <Button
          type="button"
          size="lg"
          onClick={() => onOpenChange(false)}
          className="mt-1 min-h-12 w-full"
        >
          {t.pwa.iosGotIt}
        </Button>
      </div>
    </Drawer>
  );
}
