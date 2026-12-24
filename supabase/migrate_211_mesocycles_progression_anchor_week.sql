-- migrate_211_mesocycles_progression_anchor_week.sql
--
-- Purpose:          public.mesocycles has no progression_anchor_week, so the
--                   week a plan's progression is anchored to lived on one
--                   phone only. After a reinstall or on a second phone the
--                   next workout could differ. Adds the one column. No RLS,
--                   policy, function or index change.
-- Applied locally:  YES (the local table has had the column since the
--                   database.js migration that adds it).
-- Applied remotely: YES, 2026-12-24, on the founder's phrase "run against
--                   production" given that day for this column.
-- Depends on:       the mesocycles table (schema.sql).
-- Safe to re-run:   YES (ADD COLUMN IF NOT EXISTS).
-- Old builds:       unaffected (they neither send nor read the column).
-- Rollback:         leave the column in place; it is nullable and ignored.

alter table public.mesocycles add column if not exists progression_anchor_week integer;
