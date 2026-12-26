-- migrate_218_community_rules_version_4.sql
--
-- Purpose:          The Community rules text changed (2026-12-25: it names the
--                   profile photo, what a report covers and what a moderator can
--                   remove), and the rules promise that any change is a new version
--                   people are asked to accept. `_community_rules_version()`
--                   returns 4. Nothing else changes: the gate that accepts one
--                   version ahead (175) and `_community_require_rules` (161) read
--                   this function.
-- Deploy order:     AFTER a build that carries COMMUNITY_RULES_VERSION = 4 is in the
--                   stores. That build works against a server still on 3 (175's gate
--                   accepts one version ahead). An older build against a server on 4
--                   is asked to update the app before it can connect or message.
-- RLS:              unchanged. The function stays closed to anon and authenticated.
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: NO. Held on 2026-12-26 by its own deploy order: apply once the
--                   build carrying rules version 4 is in both stores.
-- Depends on:       161, 175.
-- Safe to re-run:   YES (CREATE OR REPLACE). Run 218 again after any re-run of 175.
-- Rollback:         run part 2 of migrate_175 again (returns 3).
-- Transaction:      no explicit BEGIN/COMMIT; the runner supplies one.

-- ─── Part 1: the version ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._community_rules_version()
RETURNS int
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT 4;
$$;
REVOKE ALL ON FUNCTION public._community_rules_version() FROM PUBLIC, anon, authenticated;

-- ─── Part 2: acceptance check (read-only) ──────────────────────────────────

DO $$
BEGIN
  IF public._community_rules_version() IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION 'acceptance failed: the rules version is not 4';
  END IF;
  IF has_function_privilege('authenticated', 'public._community_rules_version()', 'EXECUTE') THEN
    RAISE EXCEPTION 'acceptance failed: _community_rules_version must not be callable by the app';
  END IF;
END $$;
