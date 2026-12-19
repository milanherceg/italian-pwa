"use client";

import * as React from "react";
import {
  DEFAULT_APP_SETTINGS,
  parseAppSettings,
  readLocalSettings,
  writeLocalSettings,
  type AppSettings,
} from "@/lib/settings";
import { invalidateGoalCaches } from "@/lib/cache/tab-cache";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";
import { setThemePreference } from "@/lib/theme";
import { setActiveWeakSpotsUserId } from "@/lib/progress/weak-spots";
import {
  enqueueOfflineMutation,
  isOfflineOrNetworkError,
} from "@/lib/offline/sync-queue";

export type SettingsSaveStatus = "idle" | "saving" | "saved" | "error";

interface SettingsContextValue {
  settings: AppSettings;
  hydrated: boolean;
  remoteHydrated: boolean;
  isAuthenticated: boolean;
  saveStatus: SettingsSaveStatus;
  updateSetting: <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) => void;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

const SettingsContext = React.createContext<SettingsContextValue>({
  settings: DEFAULT_APP_SETTINGS,
  hydrated: false,
  remoteHydrated: false,
  isAuthenticated: false,
  saveStatus: "idle",
  updateSetting: () => {},
  updateSettings: async () => {},
  resetToDefaults: async () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] =
    React.useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [hydrated, setHydrated] = React.useState(false);
  const [remoteHydrated, setRemoteHydrated] = React.useState(false);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);
  const [saveStatus, setSaveStatus] =
    React.useState<SettingsSaveStatus>("idle");

  const userIdRef = React.useRef<string | null>(null);
  const debounceRef = React.useRef<number | null>(null);
  const savedResetRef = React.useRef<number | null>(null);

  const persistToSupabase = React.useCallback(async (next: AppSettings) => {
    if (!isSupabaseConfigured()) {
      setSaveStatus("saved");
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await enqueueOfflineMutation("daily_goal_updated", "daily_goal_updated", {
        settings: next as unknown as Record<string, unknown>,
      });
      setSaveStatus("saved");
      return;
    }

    try {
      const supabase = createClient();
      const userId =
        userIdRef.current ?? (await supabase.auth.getUser()).data.user?.id;
      if (!userId) {
        setSaveStatus("error");
        return;
      }
      userIdRef.current = userId;

      const { error } = await supabase.from("app_settings").upsert(
        {
          user_id: userId,
          settings: next as unknown as Record<string, unknown>,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) {
        console.warn("[settings] Supabase sync error:", error.message);
        setSaveStatus("error");
        return;
      }
      setSaveStatus("saved");
      if (savedResetRef.current) window.clearTimeout(savedResetRef.current);
      savedResetRef.current = window.setTimeout(() => {
        setSaveStatus("idle");
      }, 2200);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        await enqueueOfflineMutation("daily_goal_updated", "daily_goal_updated", {
          settings: next as unknown as Record<string, unknown>,
        });
        setSaveStatus("saved");
        return;
      }
      setSaveStatus("error");
    }
  }, []);

  React.useEffect(() => {
    let active = true;

    // Synchronously hydrate from localStorage on client mount before any async
    // Supabase auth call so consumers never lock onto 'en' before 'hr' loads.
    const immediateLocal = readLocalSettings();
    setSettings(immediateLocal);
    setThemePreference(immediateLocal.theme);
    setHydrated(true);

    async function hydrate() {
      if (!isSupabaseConfigured()) {
        if (!active) return;
        setIsAuthenticated(true);
        setRemoteHydrated(true);
        return;
      }

      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;

        const userId = session?.user?.id ?? null;
        userIdRef.current = userId;
        setActiveWeakSpotsUserId(userId);
        setIsAuthenticated(Boolean(userId));

        if (userId) {
          const userLocal = readLocalSettings(userId);
          setSettings(userLocal);
          setThemePreference(userLocal.theme);
        }

        if (!userId) {
          setRemoteHydrated(true);
          return;
        }

        const { data } = await supabase
          .from("app_settings")
          .select("settings")
          .eq("user_id", userId)
          .maybeSingle();

        if (!active) return;
        if (data?.settings) {
          const remote = parseAppSettings(data.settings);
          setSettings(remote);
          writeLocalSettings(remote, userId);
          setThemePreference(remote.theme);
        }
        setRemoteHydrated(true);
      } catch {
        // Keep localStorage values on offline/network error
        if (active) {
          setHydrated(true);
          setRemoteHydrated(true);
        }
      }
    }

    void hydrate();

    if (!isSupabaseConfigured()) {
      return () => {
        active = false;
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
        if (savedResetRef.current) window.clearTimeout(savedResetRef.current);
      };
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void hydrate();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (savedResetRef.current) window.clearTimeout(savedResetRef.current);
    };
  }, []);

  const updateSetting = React.useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        writeLocalSettings(next, userIdRef.current);
        if (key === "theme") {
          setThemePreference(value as AppSettings["theme"]);
        }
        if (key === "dailyGoalMinutes" || key === "activeCefrLevel") {
          invalidateGoalCaches();
        }
        setSaveStatus("saving");
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(() => {
          void persistToSupabase(next);
        }, 400);
        return next;
      });
    },
    [persistToSupabase]
  );

  const updateSettings = React.useCallback(
    async (patch: Partial<AppSettings>) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      let nextSnapshot: AppSettings = DEFAULT_APP_SETTINGS;
      setSettings((prev) => {
        nextSnapshot = { ...prev, ...patch };
        writeLocalSettings(nextSnapshot, userIdRef.current);
        if (patch.theme !== undefined) {
          setThemePreference(patch.theme);
        }
        if (
          patch.dailyGoalMinutes !== undefined ||
          patch.activeCefrLevel !== undefined
        ) {
          invalidateGoalCaches();
        }
        return nextSnapshot;
      });
      setSaveStatus("saving");
      await persistToSupabase(nextSnapshot);
    },
    [persistToSupabase]
  );

  const resetToDefaults = React.useCallback(async () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const resetValues: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
    };
    setSettings(resetValues);
    writeLocalSettings(resetValues, userIdRef.current);
    setThemePreference(resetValues.theme);
    setSaveStatus("saving");
    await persistToSupabase(resetValues);
  }, [persistToSupabase]);

  const value = React.useMemo<SettingsContextValue>(
    () => ({
      settings,
      hydrated,
      remoteHydrated,
      isAuthenticated,
      saveStatus,
      updateSetting,
      updateSettings,
      resetToDefaults,
    }),
    [
      settings,
      hydrated,
      remoteHydrated,
      isAuthenticated,
      saveStatus,
      updateSetting,
      updateSettings,
      resetToDefaults,
    ]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  return React.useContext(SettingsContext);
}
