import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/supabase";
import { CURRICULUM_MODULES, toModuleInsertRow } from "./curriculum-catalog";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const GENERATED_DIR = path.resolve(process.cwd(), "data", "generated");

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  const moduleRows = CURRICULUM_MODULES.map(toModuleInsertRow);

  await mkdir(GENERATED_DIR, { recursive: true });
  const backupPath = path.join(GENERATED_DIR, "modules.json");
  await writeFile(
    backupPath,
    `${JSON.stringify(CURRICULUM_MODULES, null, 2)}\n`,
    "utf8"
  );
  console.log(
    `Saved local curriculum backup (${moduleRows.length} modules) -> ${path.relative(process.cwd(), backupPath)}`
  );

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  console.log(`Upserting ${moduleRows.length} modules into public.modules...`);
  const { error: upsertError } = await supabase
    .from("modules")
    .upsert(moduleRows, { onConflict: "id" });

  if (upsertError) {
    throw new Error(`Failed to upsert modules: ${upsertError.message}`);
  }

  const { data: verified, error: verifyError } = await supabase
    .from("modules")
    .select("id, cefr_level, order_index, title")
    .in(
      "id",
      moduleRows.map((m) => m.id)
    )
    .order("order_index", { ascending: true });

  if (verifyError) {
    throw new Error(`Failed to verify modules: ${verifyError.message}`);
  }

  const countsByLevel = (verified ?? []).reduce<Record<string, number>>(
    (acc, row) => {
      acc[row.cefr_level] = (acc[row.cefr_level] ?? 0) + 1;
      return acc;
    },
    {}
  );

  console.log("✓ Upserted & verified modules in Supabase:", {
    total: verified?.length ?? 0,
    byLevel: countsByLevel,
  });
}

main().catch((err) => {
  console.error(
    "\nModule seeder error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
