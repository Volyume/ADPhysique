-- migrate_210_exercise_goals_achieved_at.sql
--
-- Purpose:          public.exercise_goals has no achieved_at, so a target
--                   marked reached on the phone came back unreached after a
--                   reinstall or on a second phone. Adds the one column. No
--                   RLS, policy, function or index change.
-- Applied locally:  YES (the local table has had achieved_at since schema v15).
-- Applied remotely: NO. Written only; the lead applies it. Apply BEFORE a
--                   build that pushes achieved_at ships: until then the whole
--                   exercise_goals upsert is rejected for the unknown column.
-- Depends on:       migrate_012.
-- Safe to re-run:   YES (ADD COLUMN IF NOT EXISTS).
-- Old builds:       unaffected (they neither send nor read the column).
-- Rollback:         leave the column in place; it is nullable and ignored.

alter table public.exercise_goals add column if not exists achieved_at timestamptz;
