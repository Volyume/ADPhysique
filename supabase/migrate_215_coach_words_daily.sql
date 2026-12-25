-- migrate_215_coach_words_daily.sql
--
-- Purpose:          Usage counts by day for the coach's words (register D303),
--                   so the owner can see how close the app is to the wording
--                   service's free daily allowance (10,000 Neurons, reset
--                   00:00 UTC) and to the whole app's monthly count, and can
--                   act before either runs out. Counts only: no question,
--                   answer or fact, no user id and no device id.
--                     coach_words_daily         one row per UTC day
--                     coach_words_daily_add()   adds one request's counts and
--                                               says which warning, if any,
--                                               that request set off
--                     coach_words_settings      two rows the owner's operator
--                                               sets by hand: 'alert_email'
--                                               (where warnings are emailed)
--                                               and 'kinds_off' (a comma list
--                                               from note, review, change,
--                                               question). No value is written
--                                               by this file.
--                   Columns:
--                     notes, reviews, changes, questions  requests that took
--                       a use, by kind (a use later given back still counts)
--                     shown           text returned to the app
--                     stopped_code    words that never reached the second
--                                     check: refused by the code check, off
--                                     topic, empty or declined by the model
--                     stopped_judge   stopped at the second check, including
--                                     that call failing
--                     cut_off         the words hit the output cap
--                     service_failed  the writing call failed
--                     refused_cap     the person's own monthly count was used up
--                     refused_ceiling the whole app's month was used up
--                     input_tokens, output_tokens  as the service reported them
--                     neurons_estimate  from those tokens at the model's rate.
--                                     A call that timed out reports none, so
--                                     this can be under the service's figure
--                     switched_off    refused because the kind was in
--                                     'kinds_off'; no use was taken
--                     month_warned    70 or 90 once that monthly warning went
--                   Warnings: the day's at 70% and 90% of 10,000 Neurons, the
--                   month's at 70% and 90% of coach_question_app_ceiling().
--                   Each is returned once. The day row is locked by the upsert,
--                   so two requests at once cannot both be given one.
-- RLS:              on for both tables, no policy, no client grant. The function
--                   can be run by the service role ONLY, and only it reads the
--                   settings.
-- Account deletion: nothing to do, neither table holds an app user.
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-25 (founder asked for usage monitoring that day).
-- Depends on:       migrate_212 (coach_question_global,
--                   coach_question_app_ceiling).
-- Safe to re-run:   YES (IF NOT EXISTS, CREATE OR REPLACE; counts and settings
--                   are kept). Also over the first draft of this file, which had
--                   no switched_off or settings: the column is added and the
--                   function without it dropped.
-- Old builds:       unaffected (nothing in them reads or calls any of this).
--                   The coach-question function answers the same without it.
-- Rollback:         DROP FUNCTION public.coach_words_daily_add(integer,
--                   integer, integer, integer, integer, integer, integer,
--                   integer, integer, integer, integer, integer, bigint,
--                   bigint, numeric); then DROP TABLE public.coach_words_daily,
--                   public.coach_words_settings.

CREATE TABLE IF NOT EXISTS public.coach_words_daily (
  day date PRIMARY KEY,
  notes integer NOT NULL DEFAULT 0 CHECK (notes >= 0),
  reviews integer NOT NULL DEFAULT 0 CHECK (reviews >= 0),
  changes integer NOT NULL DEFAULT 0 CHECK (changes >= 0),
  questions integer NOT NULL DEFAULT 0 CHECK (questions >= 0),
  shown integer NOT NULL DEFAULT 0 CHECK (shown >= 0),
  stopped_code integer NOT NULL DEFAULT 0 CHECK (stopped_code >= 0),
  stopped_judge integer NOT NULL DEFAULT 0 CHECK (stopped_judge >= 0),
  cut_off integer NOT NULL DEFAULT 0 CHECK (cut_off >= 0),
  service_failed integer NOT NULL DEFAULT 0 CHECK (service_failed >= 0),
  refused_cap integer NOT NULL DEFAULT 0 CHECK (refused_cap >= 0),
  refused_ceiling integer NOT NULL DEFAULT 0 CHECK (refused_ceiling >= 0),
  input_tokens bigint NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens bigint NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  neurons_estimate numeric NOT NULL DEFAULT 0 CHECK (neurons_estimate >= 0),
  month_warned smallint NOT NULL DEFAULT 0,
  switched_off integer NOT NULL DEFAULT 0 CHECK (switched_off >= 0)
);
-- ADD COLUMN, so a table made before it gets it too.
ALTER TABLE public.coach_words_daily ADD COLUMN IF NOT EXISTS switched_off integer NOT NULL DEFAULT 0 CHECK (switched_off >= 0);

CREATE TABLE IF NOT EXISTS public.coach_words_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.coach_words_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.coach_words_daily FROM PUBLIC, anon, authenticated;
ALTER TABLE public.coach_words_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.coach_words_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.coach_words_settings TO service_role;

-- The first draft's function had one count fewer.
DROP FUNCTION IF EXISTS public.coach_words_daily_add(integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, bigint, bigint, numeric);

-- Returns { day: 70 | 90 | null, month: 70 | 90 | null, day_requests,
--           day_neurons, month_used, month_ceiling }.
CREATE OR REPLACE FUNCTION public.coach_words_daily_add(
  _notes integer, _reviews integer, _changes integer, _questions integer,
  _shown integer, _stopped_code integer, _stopped_judge integer, _cut_off integer,
  _service_failed integer, _refused_cap integer, _refused_ceiling integer, _switched_off integer,
  _input_tokens bigint, _output_tokens bigint, _neurons numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  c_day_neurons constant numeric := 10000;
  c_ceiling constant integer := public.coach_question_app_ceiling();
  v_day date := (now() AT TIME ZONE 'UTC')::date;
  v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
  v_neurons numeric;
  v_requests integer;
  v_used integer;
  v_day_at integer;
  v_month_at integer;
BEGIN
  INSERT INTO public.coach_words_daily AS d (
    day, notes, reviews, changes, questions, shown, stopped_code, stopped_judge, cut_off,
    service_failed, refused_cap, refused_ceiling, switched_off, input_tokens, output_tokens, neurons_estimate
  )
  VALUES (
    v_day, _notes, _reviews, _changes, _questions, _shown, _stopped_code, _stopped_judge, _cut_off,
    _service_failed, _refused_cap, _refused_ceiling, _switched_off, _input_tokens, _output_tokens, _neurons
  )
  ON CONFLICT (day) DO UPDATE SET
    notes = d.notes + excluded.notes,
    reviews = d.reviews + excluded.reviews,
    changes = d.changes + excluded.changes,
    questions = d.questions + excluded.questions,
    shown = d.shown + excluded.shown,
    stopped_code = d.stopped_code + excluded.stopped_code,
    stopped_judge = d.stopped_judge + excluded.stopped_judge,
    cut_off = d.cut_off + excluded.cut_off,
    service_failed = d.service_failed + excluded.service_failed,
    refused_cap = d.refused_cap + excluded.refused_cap,
    refused_ceiling = d.refused_ceiling + excluded.refused_ceiling,
    switched_off = d.switched_off + excluded.switched_off,
    input_tokens = d.input_tokens + excluded.input_tokens,
    output_tokens = d.output_tokens + excluded.output_tokens,
    neurons_estimate = d.neurons_estimate + excluded.neurons_estimate
  RETURNING d.neurons_estimate, d.notes + d.reviews + d.changes + d.questions
  INTO v_neurons, v_requests;

  -- The day's figure only grows, so before and after say when a line is crossed.
  IF v_neurons >= c_day_neurons * 0.9 AND v_neurons - _neurons < c_day_neurons * 0.9 THEN
    v_day_at := 90;
  ELSIF v_neurons >= c_day_neurons * 0.7 AND v_neurons - _neurons < c_day_neurons * 0.7 THEN
    v_day_at := 70;
  END IF;

  -- The month's count can fall when a use is given back, so a flag on the day's row keeps each warning to one.
  SELECT used INTO v_used FROM public.coach_question_global WHERE month = v_month;
  v_used := coalesce(v_used, 0);
  IF v_used >= c_ceiling * 0.9 THEN
    v_month_at := 90;
  ELSIF v_used >= c_ceiling * 0.7 THEN
    v_month_at := 70;
  END IF;
  IF v_month_at IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.coach_words_daily
       WHERE day >= v_month AND day < v_month + interval '1 month' AND month_warned >= v_month_at
    ) THEN
      v_month_at := NULL;
    ELSE
      UPDATE public.coach_words_daily SET month_warned = v_month_at WHERE day = v_day;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'day', v_day_at, 'month', v_month_at, 'day_requests', v_requests, 'day_neurons', round(v_neurons),
    'month_used', v_used, 'month_ceiling', c_ceiling
  );
END $$;

REVOKE ALL ON FUNCTION public.coach_words_daily_add(integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, bigint, bigint, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.coach_words_daily_add(integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, bigint, bigint, numeric) TO service_role;
