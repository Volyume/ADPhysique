-- migrate_220_community_rules_version_3.sql
--
-- Purpose:          A change to the Community rules never stops anyone using
--                   Community (founder ruling 2026-12-26: no re-acceptance
--                   obstacle). `_community_rules_version()` returns 3 again, the
--                   version everyone who has joined already accepted, so nobody
--                   is asked to accept the rules a second time. The rules are
--                   still accepted once, on joining. Undoes migrate_218.
-- RLS:              unchanged. The function stays closed to anon and authenticated.
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-26 (founder ruling the same day).
-- Depends on:       175, 218.
-- Safe to re-run:   YES (CREATE OR REPLACE). Run it again after any re-run of 218.
-- Rollback:         run migrate_218 again (returns 4).
-- Transaction:      no explicit BEGIN/COMMIT; the runner supplies one.

-- ─── Part 1: the version ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._community_rules_version()
RETURNS int
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT 3;
$$;
REVOKE ALL ON FUNCTION public._community_rules_version() FROM PUBLIC, anon, authenticated;

-- ─── Part 2: acceptance check (read-only) ──────────────────────────────────

DO $$
BEGIN
  IF public._community_rules_version() IS DISTINCT FROM 3 THEN
    RAISE EXCEPTION 'acceptance failed: the rules version is not 3';
  END IF;
  IF has_function_privilege('authenticated', 'public._community_rules_version()', 'EXECUTE') THEN
    RAISE EXCEPTION 'acceptance failed: _community_rules_version must not be callable by the app';
  END IF;
END $$;
