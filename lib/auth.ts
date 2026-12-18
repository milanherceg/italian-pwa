import { clearUserLocalStorage } from "@/lib/settings";
import { createClient } from "@/lib/supabase/client";
import { clearTtsSessionCache } from "@/lib/tts";

export async function signOutAndCleanup(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
  clearUserLocalStorage();
  clearTtsSessionCache();
}
