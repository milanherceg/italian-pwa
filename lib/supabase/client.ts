import { createBrowserClient } from "@supabase/ssr";
import { readSupabaseEnv, type Database } from "@/lib/supabase";

export function createClient() {
  const { url, anonKey } = readSupabaseEnv();

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.local.example to .env.local and add your Supabase credentials."
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
