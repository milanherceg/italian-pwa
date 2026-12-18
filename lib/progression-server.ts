import type { LevelCountsMap } from "@/lib/progression";
import { DEFAULT_APP_SETTINGS, parseAppSettings, type AppSettings } from "@/lib/settings";
import { isSupabaseConfigured } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import type { CefrLevel } from "@/lib/types";

export async function loadServerProgressionContext(): Promise<{
  settings: AppSettings;
  countsByLevel: LevelCountsMap;
}> {
  if (!isSupabaseConfigured()) {
    return { settings: DEFAULT_APP_SETTINGS, countsByLevel: {} };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [lessonsRes, progressRes, settingsRes] = await Promise.all([
    supabase.from("lessons").select("id, cefr_level"),
    supabase.from("lesson_progress").select("lesson_id, status"),
    user
      ? supabase
          .from("app_settings")
          .select("settings")
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const completedIds = new Set(
    (progressRes.data ?? [])
      .filter((row) => row.status === "completed")
      .map((row) => row.lesson_id)
  );

  const countsByLevel: LevelCountsMap = {};
  for (const lesson of lessonsRes.data ?? []) {
    const level = lesson.cefr_level as CefrLevel;
    const current = countsByLevel[level] ?? { total: 0, completed: 0 };
    current.total += 1;
    if (completedIds.has(lesson.id)) {
      current.completed += 1;
    }
    countsByLevel[level] = current;
  }

  const settings = settingsRes.data?.settings
    ? parseAppSettings(settingsRes.data.settings)
    : DEFAULT_APP_SETTINGS;

  return { settings, countsByLevel };
}
