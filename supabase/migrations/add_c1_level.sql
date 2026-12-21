-- ============================================================================
-- Migration: Expand CEFR level support from A1–B2 to A1–C1
-- Safe & idempotent: inspects existing CHECK constraints on target tables and
-- widens any constraint referencing `cefr_level` or `level` to include 'C1'.
-- ============================================================================

DO $$
DECLARE
  rec RECORD;
  col_name TEXT;
BEGIN
  -- 1. If a Postgres enum type for cefr_level exists, add 'C1' idempotently
  IF EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname IN ('cefr_level', 'cefr_level_enum')
      AND t.typtype = 'e'
  ) THEN
    FOR rec IN
      SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public'
        AND t.typname IN ('cefr_level', 'cefr_level_enum')
        AND t.typtype = 'e'
    LOOP
      EXECUTE format('ALTER TYPE public.%I ADD VALUE IF NOT EXISTS ''C1''', rec.typname);
    END LOOP;
  END IF;

  -- 2. Drop any existing CHECK constraints on target tables that restrict cefr_level / level
  FOR rec IN
    SELECT
      c.conname,
      rel.relname AS table_name,
      pg_get_constraintdef(c.oid) AS condef
    FROM pg_constraint c
    JOIN pg_class rel ON rel.oid = c.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND c.contype = 'c'
      AND rel.relname IN (
        'modules',
        'lessons',
        'stories',
        'exams',
        'srs_cards',
        'user_settings',
        'app_settings'
      )
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%cefr_level%'
        OR pg_get_constraintdef(c.oid) ~* '\mlevel\M'
      )
      AND pg_get_constraintdef(c.oid) ILIKE '%B2%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I',
      rec.table_name,
      rec.conname
    );
  END LOOP;

  -- 3. Re-add clean CHECK constraints ('A1', 'A2', 'B1', 'B2', 'C1') where columns exist
  FOR rec IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN (
        'modules',
        'lessons',
        'stories',
        'exams',
        'srs_cards',
        'user_settings',
        'app_settings'
      )
      AND column_name IN ('cefr_level', 'level')
      AND data_type IN ('text', 'character varying')
  LOOP
    col_name := rec.column_name;
    EXECUTE format(
      'ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I',
      rec.table_name,
      rec.table_name || '_' || col_name || '_check'
    );
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (%I IN (''A1'', ''A2'', ''B1'', ''B2'', ''C1''))',
      rec.table_name,
      rec.table_name || '_' || col_name || '_check',
      col_name
    );
  END LOOP;
END $$;
