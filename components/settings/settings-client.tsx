"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  Database,
  Download,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Palette,
  RotateCcw,
  Trash2,
  Volume2,
} from "lucide-react";
import { useSettings } from "@/components/providers/SettingsProvider";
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
import { getLocalDateString } from "@/lib/date";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { isLevelUnlocked, type LevelCountsMap } from "@/lib/progression";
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
  speakItalian,
  type TtsPlaybackRate,
} from "@/lib/tts";
import { CEFR_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "learning", label: "Learning", icon: GraduationCap },
  { id: "srs", label: "Spaced Repetition", icon: Layers },
  { id: "audio-reader", label: "Audio & Reader", icon: BookOpen },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "data", label: "Data & Storage", icon: Database },
] as const;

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
  const { t } = useTranslation();
  const { settings, saveStatus, updateSetting, resetToDefaults } = useSettings();
  const [signingOut, setSigningOut] = React.useState(false);

  const sectionItems = [
    { id: "learning", label: t.settings.sectionLearning, icon: GraduationCap },
    { id: "srs", label: t.settings.sectionFsrs, icon: Layers },
    { id: "audio-reader", label: t.settings.sectionAudioReader, icon: Volume2 },
    { id: "appearance", label: t.settings.sectionInterface, icon: Palette },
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
        err instanceof Error ? err.message : "Failed to sign out."
      );
      setSigningOut(false);
    }
  };

  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  const [exporting, setExporting] = React.useState(false);
  const [cacheCleared, setCacheCleared] = React.useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [dataError, setDataError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const loadVoices = () => {
      const list = window.speechSynthesis
        .getVoices()
        .filter((v) =>
          v.lang.toLowerCase().replace("_", "-").startsWith("it")
        );
      setVoices(list);
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, []);

  const handleTestAudio = () => {
    speakItalian("Buongiorno! Oggi impariamo l'italiano.", {
      rate: settings.defaultPlaybackSpeed as TtsPlaybackRate,
    });
  };

  const handleExportBackup = async () => {
    if (exporting) return;
    setExporting(true);
    setDataError(null);
    try {
      if (!isSupabaseConfigured()) {
        throw new Error("Supabase is not configured.");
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
        err instanceof Error ? err.message : "Failed to export backup."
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
                <div className="flex flex-col gap-2 rounded-xl border border-primary/25 bg-accent/25 p-3.5">
                  <SegmentedRow
                    label={t.settings.baseLanguageLabel}
                    description={t.settings.baseLanguageDescription}
                    value={settings.nativeLanguage}
                    options={[
                      { value: "hr", label: "Hrvatski" },
                      { value: "en", label: "English" },
                    ]}
                    onChange={(v) => updateSetting("nativeLanguage", v)}
                  />
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {t.settings.baseLanguagePreservedNote}
                  </p>
                </div>
                <SegmentedRow
                  label={t.settings.activeLevelLabel}
                  description={t.settings.activeLevelDescription}
                  value={settings.activeCefrLevel}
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
                  label={t.settings.playbackSpeedLabel}
                  description={t.settings.playbackSpeedDescription}
                  value={settings.defaultPlaybackSpeed}
                  options={PLAYBACK_SPEED_OPTIONS.map((s) => ({
                    value: s,
                    label: `${s}×`,
                  }))}
                  onChange={(v) => updateSetting("defaultPlaybackSpeed", v)}
                />

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="voice-select"
                    className="text-sm font-medium text-foreground"
                  >
                    {t.settings.voiceLabel}
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      id="voice-select"
                      value={settings.preferredVoiceURI ?? ""}
                      onChange={(e) =>
                        updateSetting(
                          "preferredVoiceURI",
                          e.target.value || null
                        )
                      }
                      className="min-h-11 flex-1 rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:text-sm"
                    >
                      <option value="">{t.settings.voiceDefault}</option>
                      {voices.map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>
                          {voice.name} ({voice.lang})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleTestAudio}
                      className="shrink-0"
                    >
                      <Volume2 aria-hidden="true" />
                      <span>{t.settings.testVoice}</span>
                    </Button>
                  </div>
                </div>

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
                  label={t.settings.winterAtmosphereLabel}
                  description={t.settings.winterAtmosphereDescription}
                  checked={settings.winterAtmosphere}
                  onChange={(v) => updateSetting("winterAtmosphere", v)}
                />
              </CardContent>
            </Card>
          </section>

          {/* 5. Data & Storage */}
          <section id="data" className="scroll-mt-8">
            <Card className="gap-5">
              <CardHeader>
                <CardTitle>{t.settings.sectionData}</CardTitle>
                <CardDescription>
                  {t.settings.dataDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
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
    </div>
  );
}
