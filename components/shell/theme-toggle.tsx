"use client";

import * as React from "react";
import { Monitor, Moon, Settings2, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/drawer";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  applyThemePreference,
  getStoredThemePreference,
  resolveTheme,
  setThemePreference,
  toggleResolvedTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

export function useThemeSync() {
  const [preference, setPreference] = React.useState<ThemePreference>("system");
  const [resolved, setResolved] = React.useState<ResolvedTheme>("light");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const sync = () => {
      if (!active) return;
      const pref = getStoredThemePreference();
      setPreference(pref);
      setResolved(applyThemePreference(pref));
      setMounted(true);
    };

    queueMicrotask(sync);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      const pref = getStoredThemePreference();
      if (pref === "system") {
        setResolved(applyThemePreference("system"));
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "color-scheme") {
        sync();
      }
    };

    media.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggle = React.useCallback(() => {
    const next = toggleResolvedTheme();
    setPreference(next.preference);
    setResolved(next.resolved);
  }, []);

  const choose = React.useCallback((nextPref: ThemePreference) => {
    const nextResolved = setThemePreference(nextPref);
    setPreference(nextPref);
    setResolved(nextResolved);
  }, []);

  return { preference, resolved, mounted, toggle, choose };
}

interface ThemeToggleButtonProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  compact = false,
  className,
}: ThemeToggleButtonProps) {
  const { resolved, mounted, toggle } = useThemeSync();
  const { t } = useTranslation();
  const isDark = mounted ? resolved === "dark" : false;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? t.theme.switchToLight : t.theme.switchToDark}
      title={isDark ? t.theme.switchToLight : t.theme.switchToDark}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-border/80 bg-background/70 px-3 text-xs font-medium text-foreground transition-all hover:border-primary/35 hover:bg-accent/60 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact && "w-11 justify-center px-0",
        className
      )}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-4 shrink-0 text-primary" />
      ) : (
        <Moon aria-hidden="true" className="size-4 shrink-0 text-primary" />
      )}
      {!compact && (
        <span className="truncate">
          {mounted
            ? isDark
              ? t.theme.dark
              : t.theme.light
            : t.theme.themeFallback}
        </span>
      )}
    </button>
  );
}

interface SettingsTriggerProps {
  compact?: boolean;
  cefrSummary?: string;
  className?: string;
}

export function SettingsTrigger({
  compact = false,
  cefrSummary = "A1–B2",
  className,
}: SettingsTriggerProps) {
  const [open, setOpen] = React.useState(false);
  const { preference, resolved, mounted, choose } = useThemeSync();
  const { t } = useTranslation();
  const systemResolved = mounted ? resolveTheme("system") : "light";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.nav.openSettings}
        title={t.nav.settings}
        className={cn(
          "inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-border/80 bg-background/70 px-3 text-xs font-medium text-muted-foreground transition-all hover:border-primary/35 hover:bg-accent/60 hover:text-foreground active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact && "w-11 justify-center px-0",
          className
        )}
      >
        <Settings2 aria-hidden="true" className="size-4 shrink-0" />
        {!compact && <span className="truncate">{t.nav.settings}</span>}
      </button>

      <Drawer
        open={open}
        onOpenChange={setOpen}
        title={t.theme.preferencesTitle}
        subtitle={t.theme.preferencesSubtitle}
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.theme.appearance}
            </span>
            <div
              role="group"
              aria-label={t.settings.themeLabel}
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-secondary p-1"
            >
              {(
                [
                  { id: "system", label: t.theme.system, icon: Monitor },
                  { id: "light", label: t.theme.light, icon: Sun },
                  { id: "dark", label: t.theme.dark, icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = preference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => choose(id)}
                    className={cn(
                      "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-card font-semibold text-primary shadow-xs"
                        : "font-medium text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon aria-hidden="true" className="size-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {preference === "system"
                ? `${t.theme.followingSystem} (${systemResolved === "dark" ? t.theme.dark.toLowerCase() : t.theme.light.toLowerCase()}).`
                : `${t.theme.pinnedMode}: ${resolved === "dark" ? t.theme.dark.toLowerCase() : t.theme.light.toLowerCase()}.`}
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/80 bg-background px-3.5 py-3">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {t.theme.activeTrack}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {t.theme.targetRetentionNote}
              </p>
            </div>
            <Badge variant="accent">CEFR {cefrSummary}</Badge>
          </div>
        </div>
      </Drawer>
    </>
  );
}
