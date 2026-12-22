"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Database,
  Download,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Volume2,
} from "lucide-react";
import { PinInput } from "@/components/auth/PinInput";
import { ParlaLogo } from "@/components/brand/ParlaLogo";
import { useSettings } from "@/components/providers/SettingsProvider";
import { IosInstallSheet } from "@/components/pwa/IosInstallSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { signOutAndCleanup } from "@/lib/auth";
import {
  changePin,
  extractPinUsername,
  isPinAccount,
  isValidPin,
} from "@/lib/auth/pin-auth";
import { getLocalDateString } from "@/lib/date";
import { usePwaInstall } from "@/lib/hooks/usePwaInstall";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { getActiveCefrLevel } from "@/lib/curriculum/cefr-level";
import { isLevelUnlocked, type LevelCountsMap } from "@/lib/progression";
import {
  WEEKLY_PACE_META,
  WEEKLY_PACE_OPTIONS,
  writeLocalWeeklyPace,
  type WeeklyPaceTarget,
} from "@/lib/progress/pace";
import {
  DAILY_GOAL_OPTIONS,
  DAILY_NEW_LIMIT_OPTIONS,
  DAILY_REVIEW_LIMIT_OPTIONS,
  FSRS_RETENTION_OPTIONS,
  PLAYBACK_SPEED_OPTIONS,
} from "@/lib/settings";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import {
  clearTtsSessionCache,
} from "@/lib/audio/italian-tts";
import { ItalianVoicePickerCard } from "@/components/settings/ItalianVoicePickerCard";
import { OfflineManagerCard } from "@/components/settings/OfflineManagerCard";
import { CEFR_LEVELS } from "@/lib/types";
import {
  isHapticsEnabled,
  setHapticsEnabled,
  triggerHaptic,
} from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0 flex-1">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          checked
            ? "border-primary bg-primary"
            : "border-border bg-secondary"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block size-5 rounded-full bg-white shadow-xs transition-transform",
            checked ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}

function SegmentedRow<T extends string | number>({
  label,
  description,
  value,
  options,
  onChange,
}: {
  label: string;
  description?: string;
  value: T;
  options: readonly {
    value: T;
    label: string;
    disabled?: boolean;
    icon?: React.ReactNode;
  }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <div
        role="group"
        aria-label={label}
        className="flex flex-wrap gap-1.5 rounded-xl border border-border/80 bg-secondary p-1"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              aria-pressed={active}
              disabled={opt.disabled}
              onClick={() => {
                if (!opt.disabled) onChange(opt.value);
              }}
              className={cn(
                "flex min-h-11 min-w-[4.25rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                opt.disabled
                  ? "cursor-not-allowed opacity-50 text-muted-foreground"
                  : active
                    ? "bg-card font-semibold text-primary shadow-xs active:scale-[0.98]"
                    : "font-medium text-muted-foreground hover:text-foreground active:scale-[0.98]"
              )}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SettingsClient({
  countsByLevel = {},
}: {
  countsByLevel?: LevelCountsMap;
}) {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const { settings, saveStatus, updateSetting, resetToDefaults } = useSettings();
  const pwaInstall = usePwaInstall();
  const [signingOut, setSigningOut] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [iosSheetOpen, setIosSheetOpen] = React.useState(false);
  const [hapticsEnabled, setHapticsEnabledState] = React.useState(true);

  React.useEffect(() => {
    setHapticsEnabledState(isHapticsEnabled());
  }, []);

  // Change PIN modal state
  const [changePinOpen, setChangePinOpen] = React.useState(false);
  const [newPin, setNewPin] = React.useState("");
  const [confirmNewPin, setConfirmNewPin] = React.useState("");
  const [changingPin, setChangingPin] = React.useState(false);
  const [changePinError, setChangePinError] = React.useState<string | null>(
    null
  );
  const [pinChangedSuccess, setPinChangedSuccess] = React.useState(false);

  const effectiveActiveLevel = React.useMemo(
    () =>
      getActiveCefrLevel({
        passedLevels: settings.passedLevels,
        countsByLevel,
        preferredLevel: settings.activeCefrLevel,
      }),
    [settings.passedLevels, settings.activeCefrLevel, countsByLevel]
  );

  const sectionItems = [
    { id: "learning", label: t.settings.sectionLearning, icon: GraduationCap },
    { id: "srs", label: t.settings.sectionFsrs, icon: Layers },
    { id: "audio-reader", label: t.settings.sectionAudioReader, icon: Volume2 },
    { id: "appearance", label: t.settings.sectionInterface, icon: Palette },
    { id: "offline", label: "Offline način", icon: Download },
    { id: "data", label: t.settings.sectionData, icon: Database },
  ] as const;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setDataError(null);
    try {
      await signOutAndCleanup();
      router.refresh();
      router.push("/login");
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : t.settings.signOutError
      );
      setSigningOut(false);
    }
  };

  const [neuralTtsStatus, setNeuralTtsStatus] = React.useState<{
    checked: boolean;
    configured: boolean;
    provider: string;
  }>({ checked: false, configured: false, provider: "none" });
  const [exporting, setExporting] = React.useState(false);
  const [cacheCleared, setCacheCleared] = React.useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [dataError, setDataError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/tts?status=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; provider?: string } | null) => {
        if (!active || !data) return;
        setNeuralTtsStatus({
          checked: true,
          configured: Boolean(data.configured),
          provider: data.provider ?? "none",
        });
      })
      .catch(() => {
        if (active) {
          setNeuralTtsStatus({ checked: true, configured: false, provider: "none" });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active) {
          setUserEmail(data.user?.email ?? null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const pinAccount = isPinAccount(userEmail);
  const pinUsername = extractPinUsername(userEmail);

  const handleOpenChangePin = () => {
    setNewPin("");
    setConfirmNewPin("");
    setChangePinError(null);
    setPinChangedSuccess(false);
    setChangePinOpen(true);
  };

  const handleChangePinSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (changingPin) return;

    setChangePinError(null);
    if (!isValidPin(newPin) || !isValidPin(confirmNewPin)) {
      setChangePinError(t.auth.errorIncompletePin);
      return;
    }
    if (newPin !== confirmNewPin) {
      setChangePinError(t.auth.errorPinMismatch);
      return;
    }

    setChangingPin(true);
    try {
      const result = await changePin(newPin);
      if (!result.ok) {
        setChangePinError(
          result.errorCode === "rate_limit"
            ? t.auth.errorRateLimit
            : result.errorCode === "network"
              ? t.auth.errorNetwork
              : t.auth.errorGeneric
        );
        setChangingPin(false);
        return;
      }
      setChangingPin(false);
      setChangePinOpen(false);
      setPinChangedSuccess(true);
      window.setTimeout(() => setPinChangedSuccess(false), 4000);
    } catch {
      setChangePinError(t.auth.errorGeneric);
      setChangingPin(false);
    }
  };

  const handlePwaInstallAction = async () => {
    if (pwaInstall.canPromptNative) {
      await pwaInstall.triggerNativeInstall();
      return;
    }
    if (pwaInstall.isIos) {
      setIosSheetOpen(true);
    }
  };

  const handleExportBackup = async () => {
    if (exporting) return;
    setExporting(true);
    setDataError(null);
    try {
      if (!isSupabaseConfigured()) {
        throw new Error(t.settings.supabaseMissing);
      }
      const supabase = createClient();
      const [
        srsCards,
        knownWords,
        lessonProgress,
        storyProgress,
        dailyActivity,
        appSettings,
      ] = await Promise.all([
        supabase.from("srs_cards").select("*"),
        supabase.from("known_words").select("*"),
        supabase.from("lesson_progress").select("*"),
        supabase.from("story_progress").select("*"),
        supabase.from("daily_activity").select("*"),
        supabase.from("app_settings").select("*"),
      ]);

      const payload = {
        exportedAt: new Date().toISOString(),
        srs_cards: srsCards.data ?? [],
        known_words: knownWords.data ?? [],
        lesson_progress: lessonProgress.data ?? [],
        story_progress: storyProgress.data ?? [],
        daily_activity: dailyActivity.data ?? [],
        app_settings: appSettings.data ?? [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `italian-pwa-backup-${getLocalDateString(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : t.settings.exportError
      );
    } finally {
      setExporting(false);
    }
  };

  const handleClearLocalCache = () => {
    clearTtsSessionCache();
    if (typeof window !== "undefined") {
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith("lesson-")) {
            window.localStorage.removeItem(key);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    setCacheCleared(true);
    window.setTimeout(() => setCacheCleared(false), 2200);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Live Save Indicator */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {t.settings.syncedHint}
        </span>
        <div className="h-6">
          {saveStatus === "saving" && (
            <Badge variant="secondary" className="gap-1">
              <Loader2 aria-hidden="true" className="size-3 animate-spin" />
              {t.common.saving}
            </Badge>
          )}
          {saveStatus === "saved" && (
            <Badge variant="accent" className="gap-1">
              <Check aria-hidden="true" className="size-3" />
              {t.common.saved}
            </Badge>
          )}
          {saveStatus === "error" && (
            <Badge variant="outline" className="text-destructive">
              {t.common.savedLocallyOffline}
            </Badge>
          )}
        </div>
      </div>

      {/* Desktop 2-Column Settings Layout */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        {/* Sticky Left Section Navigation (Desktop lg:) */}
        <nav
          aria-label={t.settings.navAria}
          className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:gap-1"
        >
          {sectionItems.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Icon aria-hidden="true" className="size-4 text-primary" />
              <span>{label}</span>
            </a>
          ))}
        </nav>

        {/* Right Grouped Cards */}
        <div className="flex max-w-2xl flex-col gap-6">
          {/* 1. Learning */}
          <section id="learning" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionLearning}</CardTitle>
                <CardDescription>
                  {t.settings.learningDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <SegmentedRow
                  label={t.settings.activeLevelLabel}
                  description={t.settings.activeLevelDescription}
                  value={effectiveActiveLevel}
                  options={CEFR_LEVELS.map((l) => {
                    const unlocked = isLevelUnlocked(l, settings, countsByLevel);
                    return {
                      value: l,
                      label: l,
                      disabled: !unlocked,
                      icon: !unlocked ? (
                        <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                      ) : undefined,
                    };
                  })}
                  onChange={(v) => updateSetting("activeCefrLevel", v)}
                />
                <SegmentedRow
                  label={t.settings.dailyGoalLabel}
                  description={t.settings.dailyGoalDescription}
                  value={settings.dailyGoalMinutes}
                  options={DAILY_GOAL_OPTIONS.map((m) => ({
                    value: m,
                    label: `${m} ${t.common.min}`,
                  }))}
                  onChange={(v) => updateSetting("dailyGoalMinutes", v)}
                />
                <SegmentedRow
                  label="Ritam učenja (tjedni cilj)"
                  description="Odaberi koliko dana tjedno želiš učiti. Svakih 5 aktivnih dana zaredom donosi 1 štit «Dan odmora» (maks. 2) koji automatski čuva tvoj niz."
                  value={settings.weeklyPaceTarget}
                  options={WEEKLY_PACE_OPTIONS.map((days) => ({
                    value: days,
                    label: WEEKLY_PACE_META[days].label,
                  }))}
                  onChange={(v) => {
                    const target = v as WeeklyPaceTarget;
                    writeLocalWeeklyPace(target);
                    updateSetting("weeklyPaceTarget", target);
                  }}
                />
                <SegmentedRow
                  label={t.settings.drillModeLabel}
                  description={t.settings.drillModeDescription}
                  value={settings.defaultDrillMode}
                  options={[
                    { value: "tap", label: t.settings.drillModeTap },
                    { value: "type", label: t.settings.drillModeType },
                  ]}
                  onChange={(v) => updateSetting("defaultDrillMode", v)}
                />
                <SegmentedRow
                  label={t.settings.accentGradingLabel}
                  description={t.settings.accentGradingDescription}
                  value={settings.accentGrading}
                  options={[
                    { value: "tolerant", label: t.settings.accentTolerant },
                    { value: "strict", label: t.settings.accentStrict },
                  ]}
                  onChange={(v) => updateSetting("accentGrading", v)}
                />
              </CardContent>
            </Card>
          </section>

          {/* 2. Spaced Repetition */}
          <section id="srs" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionFsrs}</CardTitle>
                <CardDescription>
                  {t.settings.fsrsDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <SegmentedRow
                  label={t.settings.retentionLabel}
                  description={t.settings.retentionDescription}
                  value={settings.fsrsRetention}
                  options={FSRS_RETENTION_OPTIONS.map((r) => ({
                    value: r,
                    label: `${Math.round(r * 100)}%`,
                  }))}
                  onChange={(v) => updateSetting("fsrsRetention", v)}
                />
                <SegmentedRow
                  label={t.settings.dailyNewLabel}
                  description={t.settings.dailyNewDescription}
                  value={settings.dailyNewCardLimit}
                  options={DAILY_NEW_LIMIT_OPTIONS.map((n) => ({
                    value: n,
                    label: n === 999 ? t.settings.unlimited : String(n),
                  }))}
                  onChange={(v) => updateSetting("dailyNewCardLimit", v)}
                />
                <SegmentedRow
                  label={t.settings.dailyReviewLabel}
                  description={t.settings.dailyReviewDescription}
                  value={settings.dailyReviewLimit}
                  options={DAILY_REVIEW_LIMIT_OPTIONS.map((n) => ({
                    value: n,
                    label: n === 999 ? t.settings.unlimited : String(n),
                  }))}
                  onChange={(v) => updateSetting("dailyReviewLimit", v)}
                />
                <ToggleSwitch
                  label={t.settings.autoPlayAudioLabel}
                  description={t.settings.autoPlayAudioDescription}
                  checked={settings.autoPlayReviewAudio}
                  onChange={(v) => updateSetting("autoPlayReviewAudio", v)}
                />
              </CardContent>
            </Card>
          </section>

          {/* 3. Audio & Reader */}
          <section id="audio-reader" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionAudioReader}</CardTitle>
                <CardDescription>
                  {t.settings.audioReaderDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <SegmentedRow
                  label="Izvor glasa (TTS)"
                  description={
                    neuralTtsStatus.checked && !neuralTtsStatus.configured
                      ? "Prirodni neuralni glas na poslužitelju još nije konfiguriran — aplikacija će automatski koristiti glas uređaja."
                      : "Odaberi između besplatnog glasa uređaja i keširanog prirodnog audio zapisa."
                  }
                  value={settings.audioEngine}
                  options={[
                    { value: "device", label: "Glas uređaja (besplatno)" },
                    { value: "neural", label: "Prirodni glas (keširani audio)" },
                  ]}
                  onChange={(v) => updateSetting("audioEngine", v)}
                />

                <SegmentedRow
                  label={t.settings.playbackSpeedLabel}
                  description={t.settings.playbackSpeedDescription}
                  value={settings.defaultPlaybackSpeed}
                  options={PLAYBACK_SPEED_OPTIONS.map((s) => ({
                    value: s,
                    label: `${s}×`,
                  }))}
                  onChange={(v) => updateSetting("defaultPlaybackSpeed", v)}
                />

                <ItalianVoicePickerCard />

                <SegmentedRow
                  label={t.settings.translationModeLabel}
                  description={t.settings.translationModeDescription}
                  value={settings.readerTranslationMode}
                  options={[
                    { value: "off", label: t.reader.modeOff },
                    { value: "tap", label: t.reader.modeTap },
                    { value: "parallel", label: t.reader.modeParallel },
                  ]}
                  onChange={(v) => updateSetting("readerTranslationMode", v)}
                />

                <SegmentedRow
                  label={t.settings.fontSizeLabel}
                  description={t.settings.fontSizeDescription}
                  value={settings.readerFontSize}
                  options={[
                    { value: "normal", label: `${t.settings.fontNormal} (18px)` },
                    { value: "large", label: `${t.settings.fontLarge} (20px)` },
                    { value: "xl", label: `${t.settings.fontXl} (22px)` },
                  ]}
                  onChange={(v) => updateSetting("readerFontSize", v)}
                />

                <ToggleSwitch
                  label={t.settings.keepAwakeLabel}
                  description={t.settings.keepAwakeDescription}
                  checked={settings.keepScreenAwake}
                  onChange={(v) => updateSetting("keepScreenAwake", v)}
                />
              </CardContent>
            </Card>
          </section>

          {/* 4. Appearance */}
          <section id="appearance" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionInterface}</CardTitle>
                <CardDescription>
                  {t.settings.interfaceDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <SegmentedRow
                  label={t.settings.themeLabel}
                  description={t.settings.themeDescription}
                  value={settings.theme}
                  options={[
                    { value: "system", label: t.theme.system },
                    { value: "light", label: t.theme.light },
                    { value: "dark", label: t.theme.dark },
                  ]}
                  onChange={(v) => updateSetting("theme", v)}
                />

                <ToggleSwitch
                  label={t.settings.keyboardHintsLabel}
                  description={t.settings.keyboardHintsDescription}
                  checked={settings.showKeyboardHints}
                  onChange={(v) => updateSetting("showKeyboardHints", v)}
                />

                <ToggleSwitch
                  label="Naglasi klikabilne talijanske riječi"
                  description="Prikazuje suptilnu točkastu crtu ispod talijanskih riječi koje možeš dodirnuti za prijevod i gramatičku analizu."
                  checked={settings.highlightTappableWords}
                  onChange={(v) => updateSetting("highlightTappableWords", v)}
                />

                <ToggleSwitch
                  label={t.settings.winterAtmosphereLabel}
                  description={t.settings.winterAtmosphereDescription}
                  checked={settings.winterAtmosphere}
                  onChange={(v) => updateSetting("winterAtmosphere", v)}
                />

                <ToggleSwitch
                  label="Vibracija / Haptika"
                  description="Blagi taktilni odziv pri točnim odgovorima, pločicama i završetku lekcije (podrška ovisi o uređaju i pregledniku)."
                  checked={hapticsEnabled}
                  onChange={(v) => {
                    setHapticsEnabled(v);
                    setHapticsEnabledState(v);
                    if (v) triggerHaptic("tap");
                  }}
                />

                {/* PWA Install Row */}
                <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Smartphone aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-medium text-foreground">
                        {t.pwa.settingsInstallLabel}
                      </span>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {pwaInstall.isInstalled || pwaInstall.canInstall
                          ? t.pwa.settingsInstallDescription
                          : t.pwa.settingsDesktopHint}
                      </p>
                    </div>
                  </div>
                  {pwaInstall.isInstalled ? (
                    <Badge variant="accent" className="self-start sm:self-center">
                      {t.pwa.settingsInstalledBadge}
                    </Badge>
                  ) : pwaInstall.canInstall ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handlePwaInstallAction()}
                      className="min-h-11 shrink-0"
                    >
                      <Download aria-hidden="true" className="size-4" />
                      <span>{t.pwa.settingsInstallAction}</span>
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </section>

          {/* 5. Offline Manager */}
          <OfflineManagerCard activeLevel={effectiveActiveLevel} />

          {/* Discreet Travel Mode Row */}
          <section aria-label="Putni način" className="scroll-mt-8">
            <Link
              href="/travel"
              prefetch={false}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-xs transition-colors hover:border-primary/35"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700 dark:text-amber-300">
                  <Compass aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    Putni način (Fraze i skener jelovnika)
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Brze fraze za putovanje u Italiju i AI skener jelovnika
                  </p>
                </div>
              </div>
              <ArrowRight
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </section>

          {/* 6. Data & Storage */}
          <section id="data" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionData}</CardTitle>
                <CardDescription>
                  {t.settings.dataDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {userEmail && (
                  <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-secondary/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {pinAccount && pinUsername ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {t.auth.profileLabel}: {pinUsername}
                            </span>
                            <Badge variant="accent" className="gap-1 text-[11px]">
                              <ShieldCheck
                                aria-hidden="true"
                                className="size-3"
                              />
                              <span>{t.auth.pinSyncBadge}</span>
                            </Badge>
                          </div>
                          {pinChangedSuccess && (
                            <p
                              role="status"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary"
                            >
                              <Check aria-hidden="true" className="size-3.5" />
                              <span>{t.auth.pinChangedSuccess}</span>
                            </p>
                          )}
                        </>
                      ) : (
                        <span className="text-sm font-medium text-foreground">
                          {userEmail}
                        </span>
                      )}
                    </div>

                    {pinAccount && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleOpenChangePin}
                        className="min-h-11 shrink-0"
                      >
                        <KeyRound aria-hidden="true" className="size-4" />
                        <span>{t.auth.changePinButton}</span>
                      </Button>
                    )}
                  </div>
                )}

                {dataError && (
                  <p className="text-xs text-destructive" role="alert">
                    {dataError}
                  </p>
                )}

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    variant="outline"
                    onClick={() => void handleExportBackup()}
                    disabled={exporting}
                    className="flex-1"
                  >
                    {exporting ? (
                      <Loader2 aria-hidden="true" className="animate-spin" />
                    ) : (
                      <Download aria-hidden="true" />
                    )}
                    <span>{t.settings.exportBackup}</span>
                  </Button>

                  <Button
                    variant="outline"
                    onClick={handleClearLocalCache}
                    className="flex-1"
                  >
                    <Trash2 aria-hidden="true" />
                    <span>
                      {cacheCleared
                        ? t.settings.cacheCleared
                        : t.settings.clearCache}
                    </span>
                  </Button>
                </div>

                <Button
                  variant="ghost"
                  onClick={() => setResetConfirmOpen(true)}
                  className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>{t.settings.resetDefaults}</span>
                </Button>

                <div className="border-t border-border/60 pt-3">
                  <Button
                    variant="outline"
                    onClick={() => void handleSignOut()}
                    disabled={signingOut}
                    className="w-full justify-start text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                  >
                    {signingOut ? (
                      <Loader2 aria-hidden="true" className="animate-spin" />
                    ) : (
                      <LogOut aria-hidden="true" />
                    )}
                    <span>
                      {signingOut ? t.settings.signingOut : t.settings.signOut}
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* 7. About Parla */}
          <section id="about" className="scroll-mt-8">
            <Card className="border-border/75 bg-card/70 p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <ParlaLogo variant="mark" size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ParlaLogo variant="wordmark" size="sm" />
                      <Badge variant="accent" className="text-[10px]">
                        CEFR A1–B2
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Pričaj talijanski od prvog dana. Interaktivni tečaj talijanskog jezika za govornike hrvatskog.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </section>
        </div>
      </div>

      {/* Reset Confirmation Drawer */}
      <Drawer
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        title={t.settings.resetDrawerTitle}
        subtitle={t.settings.resetDrawerSubtitle}
      >
        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            onClick={() => {
              void resetToDefaults();
              setResetConfirmOpen(false);
            }}
            className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {t.settings.confirmReset}
          </Button>
          <Button
            variant="outline"
            onClick={() => setResetConfirmOpen(false)}
            className="w-full"
          >
            {t.common.cancel}
          </Button>
        </div>
      </Drawer>

      {/* Change PIN Drawer */}
      <Drawer
        open={changePinOpen}
        onOpenChange={setChangePinOpen}
        title={t.auth.changePinTitle}
        subtitle={t.auth.changePinSubtitle}
        titleLang={lang}
      >
        <form
          onSubmit={handleChangePinSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          {changePinError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{changePinError}</span>
            </div>
          )}

          <PinInput
            id="settings-new-pin"
            value={newPin}
            onChange={(val) => {
              setNewPin(val);
              if (changePinError) setChangePinError(null);
            }}
            label={t.auth.newPinLabel}
            showPinLabel={t.auth.showPin}
            hidePinLabel={t.auth.hidePin}
            digitAriaTemplate={t.auth.pinDigitAria}
            autoComplete="new-password"
            disabled={changingPin}
          />

          <PinInput
            id="settings-confirm-new-pin"
            value={confirmNewPin}
            onChange={(val) => {
              setConfirmNewPin(val);
              if (changePinError) setChangePinError(null);
            }}
            label={t.auth.confirmNewPinLabel}
            showPinLabel={t.auth.showPin}
            hidePinLabel={t.auth.hidePin}
            digitAriaTemplate={t.auth.pinDigitAria}
            autoComplete="new-password"
            disabled={changingPin}
          />

          <div className="mt-1 flex flex-col gap-2.5">
            <Button
              type="submit"
              size="lg"
              disabled={changingPin}
              className="min-h-12 w-full"
            >
              {changingPin ? (
                <>
                  <Loader2 aria-hidden="true" className="animate-spin" />
                  <span>{t.auth.savingNewPinButton}</span>
                </>
              ) : (
                <span>{t.auth.saveNewPinButton}</span>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setChangePinOpen(false)}
              disabled={changingPin}
              className="min-h-11 w-full"
            >
              {t.common.cancel}
            </Button>
          </div>
        </form>
      </Drawer>

      <IosInstallSheet open={iosSheetOpen} onOpenChange={setIosSheetOpen} />
    </div>
  );
}
