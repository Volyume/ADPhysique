-- migrate_207_workouts_stale_write_triggers.sql
--
-- Purpose:           Two phones on one account could overwrite a finished
--                    workout. The app pushes `workouts` and `workout_sets`
--                    with a plain upsert on (user_id, id) (src/lib/sync.js
--                    _upsertWorkout, _upsertSets) and pushes before it pulls,
--                    so a phone holding an older copy of a session that was
--                    corrected on another phone (sessionCorrection.apply)
--                    replaced the newer edit. The pull side already refuses
--                    an older cloud row (database.js insertWorkoutFromCloud);
--                    nothing guarded the push. Found by the 4.3.0 release
--                    audit (docs/release-audit-2026-12-18/LEDGER.md, F-019).
--
--                    This adds the standard refuse-stale-write trigger, the
--                    same body migrate_047 and migrate_134 put on seventeen
--                    other tables, to `workouts` and `workout_sets`:
--                      * NEW.updated_at < OLD.updated_at  -> RETURN OLD (the
--                        stale write is refused; the row keeps the newer
--                        content)
--                      * NEW.updated_at NULL              -> stamp now()
--                      * otherwise (equal or newer)       -> accept as sent
--
-- Differs from 047/134 on purpose (audited against production 19 Dec 2026,
--                    before the first apply): an UNCHANGED updated_at is
--                    accepted WITHOUT re-stamping. Three local writes change a
--                    set without moving its edit time (database.js
--                    updateWorkoutSetPostRating, the exercise id remap and the
--                    exercise name backfill). Re-stamping an equal write with
--                    the server's now() would put the cloud row ahead of the
--                    phone's own edit time, and the phone's next such write
--                    would then be refused as stale. Accepting equal writes as
--                    sent keeps today's behaviour for them exactly; only a
--                    strictly older write is refused.
--
-- Safe because:      both pushes already ship the row's own edit time, not
--                    the push time (sync.js: `updated_at: new Date(w.updatedAt
--                    ?? Date.now())` for workouts and the same for sets, F5
--                    Phase A). A build that ships no updated_at hits the NULL
--                    branch and behaves as today.
--
-- NOT covered:       a set DELETED on one phone and re-inserted by a stale
--                    phone's push. That is an INSERT, which an UPDATE trigger
--                    never sees; closing it needs tombstones on workout_sets
--                    and is a separate piece of work.
--
-- Applied locally:   n/a (cloud only).
-- Applied remotely:  YES, 2026-12-19 05:03 UTC, under the founder's "run against production"
--                    naming 202 205 206 207 (apply-named-sql run 50446589877, from
--                    main 112e89c4); verified read-only afterwards.
-- Safe to re-run:    yes (ADD COLUMN IF NOT EXISTS, CREATE OR REPLACE FUNCTION,
--                    DROP TRIGGER IF EXISTS then CREATE TRIGGER).
-- Rollback:          DROP TRIGGER IF EXISTS workouts_touch_updated_at ON workouts;
--                    DROP FUNCTION IF EXISTS _workouts_touch_updated_at();
--                    DROP TRIGGER IF EXISTS workout_sets_touch_updated_at ON workout_sets;
--                    DROP FUNCTION IF EXISTS _workout_sets_touch_updated_at();
--                    The updated_at columns stay: the sync layer reads them.
-- Order:             independent of 205 and 206.

-- ─── workouts ───

ALTER TABLE workouts
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION _workouts_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.updated_at < OLD.updated_at THEN
    RETURN OLD;
  END IF;

  IF NEW.updated_at IS NULL THEN
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS workouts_touch_updated_at
  ON workouts;
CREATE TRIGGER workouts_touch_updated_at
  BEFORE UPDATE ON workouts
  FOR EACH ROW EXECUTE FUNCTION _workouts_touch_updated_at();

-- ─── workout_sets ───

ALTER TABLE workout_sets
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION _workout_sets_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.updated_at < OLD.updated_at THEN
    RETURN OLD;
  END IF;

  IF NEW.updated_at IS NULL THEN
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS workout_sets_touch_updated_at
  ON workout_sets;
CREATE TRIGGER workout_sets_touch_updated_at
  BEFORE UPDATE ON workout_sets
  FOR EACH ROW EXECUTE FUNCTION _workout_sets_touch_updated_at();
