"use client";

import * as React from "react";
import { Download, Smartphone, X } from "lucide-react";
import { IosInstallSheet } from "@/components/pwa/IosInstallSheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePwaInstall } from "@/lib/hooks/usePwaInstall";
import { useTranslation } from "@/lib/i18n/useTranslation";

export function PwaInstallBanner() {
  const { t } = useTranslation();
  const {
    shouldShowBanner,
    canPromptNative,
    isIos,
    triggerNativeInstall,
    dismiss,
  } = usePwaInstall();

  const [iosSheetOpen, setIosSheetOpen] = React.useState(false);

  if (!shouldShowBanner && !iosSheetOpen) {
    return null;
  }

  const handleInstall = async () => {
    if (canPromptNative) {
      await triggerNativeInstall();
      return;
    }
    if (isIos) {
      setIosSheetOpen(true);
    }
  };

  return (
    <>
      {shouldShowBanner && (
        <Card className="border-primary/20 bg-gradient-to-r from-card via-card to-accent/35 p-4 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Smartphone aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-base font-semibold tracking-tight text-foreground">
                  {t.pwa.bannerTitle}
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {t.pwa.bannerSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label={t.pwa.laterButton}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 sm:shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={dismiss}
                className="hidden min-h-11 px-3 text-xs text-muted-foreground sm:inline-flex"
              >
                {t.pwa.laterButton}
              </Button>
              <Button
                type="button"
                size="default"
                onClick={() => void handleInstall()}
                className="min-h-11 flex-1 sm:flex-initial"
              >
                <Download aria-hidden="true" className="size-4" />
                <span>{t.pwa.installButton}</span>
              </Button>
            </div>
          </div>
        </Card>
      )}

      <IosInstallSheet open={iosSheetOpen} onOpenChange={setIosSheetOpen} />
    </>
  );
}
