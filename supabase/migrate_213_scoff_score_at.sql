-- migrate_213_scoff_score_at.sql
--
-- Purpose:           A concerning Wellbeing check score could be lost between
--                    two phones: a phone still holding an old 0 or 1 that
--                    then edited a height sent a newer row, and an app
--                    version from before this sends an empty score. This
--                    records when the check was answered and makes the cloud
--                    row keep the answer that stands, whatever the version of
--                    the phone that writes.
--                      * user_body_profile.scoff_score_at: when the check was
--                        last answered. NULL means not known (every score
--                        saved before this).
--                      * a BEFORE INSERT OR UPDATE trigger with the app's own
--                        rule (src/lib/scoffScoreRaise.js, laterAnswer):
--                          both have a time: the later answer wins, and the
--                            same time goes to the higher score;
--                          only one has a time: it wins when it is later than
--                            the last edit (updated_at) of the row without one;
--                          otherwise the higher score wins;
--                          no score never replaces a score.
--                    It changes scoff_score and scoff_score_at only and never
--                    refuses a write: the rest of the row goes through.
--                      * a write older than the row is still left out
--                        (migrate_134), except for an answer in it that
--                        stands: the row keeps every other column and takes
--                        that score and its time. The row's edit time becomes
--                        now, so phones on an older version take it too.
--                        Where the row has no score, an older 0 or 1 without a
--                        time is not taken, as in the app.
--                      * _user_body_profile_touch_updated_at (migrate_134,
--                        used by this table alone) is defined again with one
--                        line added: a write that changes nothing no longer
--                        moves the edit time, which made an old score without
--                        a time look later than a real new answer. RE-RUNNING
--                        134 TAKES THAT LINE OUT: run this again after it.
--
-- Accepted:          once this is live, a person on the released 4.7.1 build
--                    who really does the check again and scores lower keeps the
--                    higher score in the cloud until they update the app and
--                    do the check again. That build sends no time, so its
--                    answer cannot be told from an old copy. This is the
--                    protective direction.
--
-- Times it does not believe: one more than 10 minutes ahead of the server (a
--                    phone with a wrong clock; AHEAD_ALLOWED_MINUTES in
--                    scoffScoreRaise.js is the same), and one that comes with a different
--                    score but is the stored time to the microsecond. An
--                    upsert that does not name the column arrives carrying
--                    the stored time, so that is how an older app version's
--                    answer looks. Both count as no time.
-- Rights:            SECURITY INVOKER (the default) and it reads no table, so
--                    it needs nothing beyond the writer's own. Own-row RLS on
--                    the table covers the new column.
-- Account deletion:  unaffected. Deleting the row fires nothing here.
-- Applied locally:   n/a (cloud only). The phone's own column is in
--                    database.js SCHEMA_MIGRATIONS.
-- Applied remotely:  YES, 2026-12-25, on the founder's approval of that day,
--                    after two independent reviews on the local stack.
-- Safe to re-run:    YES (ADD COLUMN IF NOT EXISTS, CREATE OR REPLACE
--                    FUNCTION, DROP TRIGGER IF EXISTS then CREATE TRIGGER). No
--                    stored row is changed.
-- App dependency:    MUST BE LIVE BEFORE ANY BUILD THAT CARRIES THE APP CODE
--                    (the profile push names scoff_score_at, src/lib/sync.js
--                    _pushUserBodyProfile). A cloud without the column refuses
--                    the row; the app sends it once more without the time, so
--                    nothing is blocked, but no time is kept and nothing here
--                    protects the score.
-- Rollback:          DROP TRIGGER IF EXISTS user_body_profile_keep_scoff_score ON public.user_body_profile;
--                    DROP FUNCTION IF EXISTS public._user_body_profile_keep_scoff_score();
--                    then the _user_body_profile_touch_updated_at function
--                    from migrate_134 again, as it is there.
--                    Leave the column: a build that sends it needs it.

ALTER TABLE public.user_body_profile
  ADD COLUMN IF NOT EXISTS scoff_score_at timestamptz;

CREATE OR REPLACE FUNCTION public._user_body_profile_keep_scoff_score()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  score integer;
  answered timestamptz;
BEGIN
  IF NEW.scoff_score IS NULL OR NEW.scoff_score_at > now() + interval '10 minutes' THEN
    NEW.scoff_score_at := NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;

  IF NEW.scoff_score <> OLD.scoff_score AND NEW.scoff_score_at = OLD.scoff_score_at THEN
    NEW.scoff_score_at := NULL;
  END IF;

  IF OLD.scoff_score IS NULL THEN
    IF NEW.updated_at < OLD.updated_at AND NEW.scoff_score < 2 AND NEW.scoff_score_at IS NULL THEN
      RETURN NEW;
    END IF;
  ELSIF NEW.scoff_score IS NULL
    OR (NEW.scoff_score < OLD.scoff_score
        AND (NEW.scoff_score_at > COALESCE(OLD.scoff_score_at, OLD.updated_at)) IS NOT TRUE)
    OR (NEW.scoff_score > OLD.scoff_score
        AND OLD.scoff_score_at > COALESCE(NEW.scoff_score_at, NEW.updated_at)) THEN
    NEW.scoff_score := OLD.scoff_score;
    NEW.scoff_score_at := OLD.scoff_score_at;
  ELSIF NEW.scoff_score = OLD.scoff_score THEN
    NEW.scoff_score_at := GREATEST(NEW.scoff_score_at, OLD.scoff_score_at);
  END IF;

  -- user_body_profile_touch_updated_at runs next (triggers go by name) and puts OLD back for an older write.
  IF NEW.updated_at < OLD.updated_at
    AND (NEW.scoff_score, NEW.scoff_score_at) IS DISTINCT FROM (OLD.scoff_score, OLD.scoff_score_at)
    -- The same score without a time here may be a later answer: an older time would make it easier to lower.
    AND (NEW.scoff_score = OLD.scoff_score AND OLD.scoff_score_at IS NULL) IS NOT TRUE THEN
    score := NEW.scoff_score;
    answered := NEW.scoff_score_at;
    NEW := OLD;
    NEW.scoff_score := score;
    NEW.scoff_score_at := answered;
  END IF;

  RETURN NEW;
END $$;

-- As in migrate_134, with the first IF added.
CREATE OR REPLACE FUNCTION public._user_body_profile_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW IS NOT DISTINCT FROM OLD THEN
    RETURN NEW;
  END IF;

  IF NEW.updated_at < OLD.updated_at THEN
    RETURN OLD;
  END IF;

  IF NEW.updated_at IS NULL OR NEW.updated_at = OLD.updated_at THEN
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS user_body_profile_keep_scoff_score
  ON public.user_body_profile;
CREATE TRIGGER user_body_profile_keep_scoff_score
  BEFORE INSERT OR UPDATE ON public.user_body_profile
  FOR EACH ROW EXECUTE FUNCTION public._user_body_profile_keep_scoff_score();
