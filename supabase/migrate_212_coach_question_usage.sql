-- migrate_212_coach_question_usage.sql
--
-- Purpose:          "Ask your coach" (register D303) sends each question to a
--                   paid service that words the answer. This counts the
--                   questions, so one person has 20 a month and the whole app
--                   22,000 a month (raised from 2,000 by migrate_214). Counts only: no question, no answer and no
--                   fact is ever written here.
--                     coach_question_usage   one row per person per month
--                     coach_question_global  one row per month, no person
--                     coach_question_claim(user)            takes one use
--                     coach_question_release(user, receipt) gives it back
--                   Months are UTC.
--
--                   Both functions can be run by the service role ONLY. The
--                   edge function calls them after it has verified the
--                   person's sign-in, with the id it got from that. If the
--                   app could call them, a few thousand free accounts could
--                   use up the whole-app count without asking a question.
--
--                   Why a receipt: it finds the month the use was taken in,
--                   and it works once, so no use is ever given back twice.
-- RLS:              on for both tables, no policy, no client grant.
-- Account deletion: coach_question_usage.user_id cascades from auth.users;
--                   coach_question_global holds no person.
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-25 (founder approved). Written 2026-12-25.
-- Depends on:       nothing but auth.users.
-- Safe to re-run:   YES (IF NOT EXISTS, CREATE OR REPLACE; counts are kept).
-- Old builds:       unaffected (nothing in them reads or calls any of this).
-- Rollback:         DROP FUNCTION public.coach_question_release(uuid, uuid),
--                   public.coach_question_claim(uuid),
--                   public.coach_question_app_ceiling(); then DROP TABLE
--                   public.coach_question_usage, public.coach_question_global.
--                   The coach-question function then answers 503.
--
-- The coach's own texts (the workout note, the review's opening, why the plan
-- changed) are counted apart, 35 a month a person, in two columns added to
-- coach_question_usage (notes_used, note_receipts) and taken by
-- coach_note_claim / given back by coach_note_release. They count against the
-- same whole-app month as the questions. Rollback: DROP those two functions
-- first; the columns go with the table.
--
-- The three caps are mirrored in src/lib/askCoach/limits.js; a jest guard
-- (coachQuestion.usage.guard.test.js) keeps them equal.

CREATE TABLE IF NOT EXISTS public.coach_question_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month date NOT NULL,
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  open_receipts uuid[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (user_id, month)
);

CREATE TABLE IF NOT EXISTS public.coach_question_global (
  month date PRIMARY KEY,
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0)
);

ALTER TABLE public.coach_question_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_question_global ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.coach_question_usage FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.coach_question_global FROM PUBLIC, anon, authenticated;

-- Added for the coach's own texts. ADD COLUMN, so a table made before them gets them too.
ALTER TABLE public.coach_question_usage ADD COLUMN IF NOT EXISTS notes_used integer NOT NULL DEFAULT 0 CHECK (notes_used >= 0);
ALTER TABLE public.coach_question_usage ADD COLUMN IF NOT EXISTS note_receipts uuid[] NOT NULL DEFAULT '{}';

-- The whole app's month, in one place: both claim functions read it from here.
-- They run as their owner, so nobody else is given the right to run it.
CREATE OR REPLACE FUNCTION public.coach_question_app_ceiling()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$ SELECT 22000 $$;
REVOKE ALL ON FUNCTION public.coach_question_app_ceiling() FROM PUBLIC, anon, authenticated;

-- Returns { granted: true, remaining, receipt }
--      or { granted: false, refusal: 'cap' | 'ceiling', resets_on }.
-- Two calls at once: each UPDATE locks its row and re-reads the count, so the
-- last use is taken once. The person's row is always locked before the month's
-- row, here and in release(), so two calls cannot deadlock.
CREATE OR REPLACE FUNCTION public.coach_question_claim(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  c_per_person constant integer := 20;
  c_whole_app constant integer := public.coach_question_app_ceiling();
  v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
  v_resets text := to_char(v_month + interval '1 month', 'YYYY-MM-DD');
  v_receipt uuid := gen_random_uuid();
  v_used integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'no user' USING ERRCODE = '22004';
  END IF;

  INSERT INTO public.coach_question_usage (user_id, month)
  VALUES (_user_id, v_month) ON CONFLICT DO NOTHING;
  UPDATE public.coach_question_usage
     SET used = used + 1, open_receipts = array_append(open_receipts, v_receipt)
   WHERE user_id = _user_id AND month = v_month AND used < c_per_person
  RETURNING used INTO v_used;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('granted', false, 'refusal', 'cap', 'resets_on', v_resets);
  END IF;

  INSERT INTO public.coach_question_global (month)
  VALUES (v_month) ON CONFLICT DO NOTHING;
  UPDATE public.coach_question_global
     SET used = used + 1
   WHERE month = v_month AND used < c_whole_app;
  IF NOT FOUND THEN
    -- Both counts move or neither: the row is still locked by this call.
    UPDATE public.coach_question_usage
       SET used = used - 1, open_receipts = array_remove(open_receipts, v_receipt)
     WHERE user_id = _user_id AND month = v_month;
    RETURN jsonb_build_object('granted', false, 'refusal', 'ceiling', 'resets_on', v_resets);
  END IF;

  RETURN jsonb_build_object('granted', true, 'remaining', c_per_person - v_used, 'receipt', v_receipt);
END $$;

-- True when a use was given back. The receipt finds the month it was taken in,
-- so a call that straddles midnight on the 1st gives back the right one.
CREATE OR REPLACE FUNCTION public.coach_question_release(_user_id uuid, _receipt uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_month date;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'no user' USING ERRCODE = '22004';
  END IF;

  UPDATE public.coach_question_usage
     SET used = greatest(used - 1, 0), open_receipts = array_remove(open_receipts, _receipt)
   WHERE user_id = _user_id AND _receipt = ANY (open_receipts)
  RETURNING month INTO v_month;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.coach_question_global
     SET used = greatest(used - 1, 0)
   WHERE month = v_month;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.coach_question_claim(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.coach_question_release(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.coach_question_claim(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.coach_question_release(uuid, uuid) TO service_role;

-- The same two for the coach's own texts, on their own count and receipts.
CREATE OR REPLACE FUNCTION public.coach_note_claim(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  c_per_person constant integer := 35;
  c_whole_app constant integer := public.coach_question_app_ceiling();
  v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
  v_resets text := to_char(v_month + interval '1 month', 'YYYY-MM-DD');
  v_receipt uuid := gen_random_uuid();
  v_used integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'no user' USING ERRCODE = '22004';
  END IF;

  INSERT INTO public.coach_question_usage (user_id, month)
  VALUES (_user_id, v_month) ON CONFLICT DO NOTHING;
  UPDATE public.coach_question_usage
     SET notes_used = notes_used + 1, note_receipts = array_append(note_receipts, v_receipt)
   WHERE user_id = _user_id AND month = v_month AND notes_used < c_per_person
  RETURNING notes_used INTO v_used;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('granted', false, 'refusal', 'cap', 'resets_on', v_resets);
  END IF;

  INSERT INTO public.coach_question_global (month)
  VALUES (v_month) ON CONFLICT DO NOTHING;
  UPDATE public.coach_question_global
     SET used = used + 1
   WHERE month = v_month AND used < c_whole_app;
  IF NOT FOUND THEN
    -- Both counts move or neither: the row is still locked by this call.
    UPDATE public.coach_question_usage
       SET notes_used = notes_used - 1, note_receipts = array_remove(note_receipts, v_receipt)
     WHERE user_id = _user_id AND month = v_month;
    RETURN jsonb_build_object('granted', false, 'refusal', 'ceiling', 'resets_on', v_resets);
  END IF;

  RETURN jsonb_build_object('granted', true, 'remaining', c_per_person - v_used, 'receipt', v_receipt);
END $$;

CREATE OR REPLACE FUNCTION public.coach_note_release(_user_id uuid, _receipt uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_month date;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'no user' USING ERRCODE = '22004';
  END IF;

  UPDATE public.coach_question_usage
     SET notes_used = greatest(notes_used - 1, 0), note_receipts = array_remove(note_receipts, _receipt)
   WHERE user_id = _user_id AND _receipt = ANY (note_receipts)
  RETURNING month INTO v_month;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.coach_question_global
     SET used = greatest(used - 1, 0)
   WHERE month = v_month;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.coach_note_claim(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.coach_note_release(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.coach_note_claim(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.coach_note_release(uuid, uuid) TO service_role;
