-- migrate_214_coach_question_app_ceiling.sql
--
-- Purpose:          Raise the whole app's monthly count for the coach's words
--                   to the figure in migrate_212 as it now stands. The first
--                   figure was sized for a paid service and would have left a
--                   thousand people with two texts each a month, against the
--                   55 a person the founder agreed (35 notes, 20 questions).
--                   The wording service is on a free daily allowance that
--                   covers about 850 texts a day; this figure stays under it,
--                   and a day that runs out is answered by the coach's own
--                   sentence, never by a charge.
-- RLS:              not applicable (one function, no table).
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-25 (founder: "You need to provide what was discussed").
-- Depends on:       migrate_212.
-- Safe to re-run:   YES (CREATE OR REPLACE).
-- Old builds:       unaffected.
-- Rollback:         re-run with the earlier figure.

CREATE OR REPLACE FUNCTION public.coach_question_app_ceiling()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$ SELECT 22000 $$;
REVOKE ALL ON FUNCTION public.coach_question_app_ceiling() FROM PUBLIC, anon, authenticated;
