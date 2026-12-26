-- migrate_217_community_profile_photos.sql
--
-- Purpose:          A Community member can have a profile photo (owner ruling
--                   2026-12-25: "Add member profile photos? Yes").
--                     1. community_profiles.avatar_photo  nullable text, the
--                        file's path, '<user id>/<random id>.jpg'
--                     2. Storage bucket `community-avatars`: private, 200 KB,
--                        JPEG only
--                     3. _community_avatar_photo(owner, viewer)  the ONE rule for
--                        who sees a photo: an adult whom `_community_can_view`
--                        lets see an adult's profile (so never across a block, never a suspended
--                        member, and a followers-only member's followers only)
--                     4. community_photo_readable / community_photo_uploadable
--                        that rule, and the upload rule, for the storage policies.
--                        Both read who is asking from auth.uid() and answer
--                        false, never an error
--                     5. three policies on storage.objects, this bucket only:
--                        read by the rule above (and by a moderator, for a member
--                        who has been reported); add only inside your own folder,
--                        as an adult member in good standing, at most 5 files;
--                        delete only from your own folder (or a moderator, for a
--                        reported member). No policy allows changing a file, so
--                        a new photo is always a new path
--                     6. community_set_avatar_photo(path)  points the profile at
--                        an uploaded file of the member's own, or clears it
--                     7. every function that gives out a member's preset also
--                        gives out `avatar_photo` by the same rule, always
--                        present, null when there is none to show
--                     8. moderation: the queue carries the reported member's
--                        photo; a new action, remove_photo, clears it
--                   Parts 7 and 8 re-issue, from their latest file and with only
--                   the lines marked migrate_217 added: _community_profile_card
--                   and _community_cohort_stats (180), community_hub_summary,
--                   _community_group_message_json and community_challenge_board
--                   (191), community_moderate (160) and
--                   community_moderation_queue (165).
--                     9. one report hides a photo (lead's ruling 2026-12-25).
--                        A report on a profile that has a photo sets
--                        community_profiles.avatar_photo_review, and while it is
--                        set the one rule gives the photo to nobody, the member
--                        and any replacement included; the member's own card
--                        says so. A moderator's 'remove_photo' ends it, and so
--                        does any other decision (the photo is kept) once no
--                        report on the profile is open. Moderators still see it
--                        in the queue. community_report is re-issued from 209 with only
--                        the marked lines added; post and comment reports keep
--                        their three-reporter rule and do not touch the photo.
-- Under 18:         has no photo and is shown nobody's (lead's ruling 2026-12-25:
--                   docs/community-safety/ records "no images" for minors as a
--                   control, and it stays true). Both sides are read fresh with
--                   `_community_minor` (174), which answers "under 18" when there is
--                   no date of birth or it cannot be read. The stored is_minor is
--                   checked as well for the member. Moderators are not excepted.
-- Account deletion: the column goes with the profile row (delete_user_data and
--                   community_leave already delete it), and with it everyone
--                   else's access to the file. The database may not delete a
--                   storage file, so the app and the delete-account function
--                   remove the files. The file is unreadable by others either way.
-- Public pages:     community-public builds its own field list, so a photo is
--                   never on a page opened without an account.
-- Old app builds:   ignore the new field.
-- RLS:              community_profiles is unchanged (on, no policy, no grant).
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-26 (founder: "Apply to production").
-- Depends on:       160, 165, 174, 180, 191, 209, and Supabase Storage.
-- Safe to re-run:   YES (IF NOT EXISTS, ON CONFLICT, CREATE OR REPLACE, and
--                   DROP POLICY IF EXISTS before each CREATE POLICY).
-- Rollback:         run the eight functions again from the files named above (community_report: 209); drop
--                   the three policies and the four new functions; empty and then
--                   delete the bucket through the Storage API; the column may stay.
-- Transaction:      no explicit BEGIN/COMMIT; the runner supplies one.

-- ─── Part 1: the column ────────────────────────────────────────────────────

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NULL OR to_regclass('storage.buckets') IS NULL THEN
    RAISE EXCEPTION 'migrate_217 refused: Supabase Storage is missing';
  END IF;
END $$;

ALTER TABLE public.community_profiles ADD COLUMN IF NOT EXISTS avatar_photo text;
ALTER TABLE public.community_profiles
  ADD COLUMN IF NOT EXISTS avatar_photo_review boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.community_profiles'::regclass
                   AND conname = 'community_profiles_avatar_photo_check') THEN
    ALTER TABLE public.community_profiles ADD CONSTRAINT community_profiles_avatar_photo_check
      CHECK (avatar_photo IS NULL OR avatar_photo ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.jpg$'));
  END IF;
END $$;

-- ─── Part 2: the bucket ────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('community-avatars', 'community-avatars', false, 204800, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
   SET public = false, file_size_limit = 204800, allowed_mime_types = ARRAY['image/jpeg'];

-- ─── Part 3: who may see, add and remove a photo ───────────────────────────

CREATE OR REPLACE FUNCTION public._community_avatar_photo(_owner uuid, _viewer uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.avatar_photo
  FROM public.community_profiles p
  WHERE p.user_id = _owner AND p.avatar_photo IS NOT NULL AND p.is_minor = false
    AND NOT p.avatar_photo_review -- reported and not yet reviewed: nobody is given it
    AND NOT public._community_minor(_owner)
    AND NOT public._community_minor(_viewer)
    AND public._community_can_view(_viewer, _owner);
$$;
REVOKE ALL ON FUNCTION public._community_avatar_photo(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- A moderator reaches the files of a member who has been reported, and nobody else's.
CREATE OR REPLACE FUNCTION public.community_photo_moderated(_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.community_is_moderator()
     OR public._community_minor(auth.uid()) THEN RETURN false; END IF;
  RETURN EXISTS (SELECT 1 FROM public.community_reports r
                 WHERE r.target_owner_id::text = split_part(_name, '/', 1));
END $$;
REVOKE ALL ON FUNCTION public.community_photo_moderated(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_photo_moderated(text) TO authenticated;

-- A file is readable only while it IS the member's photo; one they replaced is not.
CREATE OR REPLACE FUNCTION public.community_photo_readable(_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.community_profiles p
    WHERE p.user_id::text = split_part(_name, '/', 1)
      AND public._community_avatar_photo(p.user_id, auth.uid()) = _name);
$$;
REVOKE ALL ON FUNCTION public.community_photo_readable(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_photo_readable(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.community_photo_uploadable(_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND _name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$')
    AND EXISTS (SELECT 1 FROM public.community_profiles p
                WHERE p.user_id = auth.uid() AND p.status = 'active' AND p.is_minor = false)
    AND NOT public._community_minor(auth.uid())
    AND (SELECT count(*) FROM storage.objects o
         WHERE o.bucket_id = 'community-avatars' AND o.name LIKE auth.uid()::text || '/%') < 5;
$$;
REVOKE ALL ON FUNCTION public.community_photo_uploadable(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_photo_uploadable(text) TO authenticated;

DROP POLICY IF EXISTS community_avatars_read ON storage.objects;
CREATE POLICY community_avatars_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'community-avatars' AND (
    split_part(name, '/', 1) = (SELECT auth.uid())::text
    OR public.community_photo_readable(name)
    OR public.community_photo_moderated(name)));

DROP POLICY IF EXISTS community_avatars_add ON storage.objects;
CREATE POLICY community_avatars_add ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'community-avatars' AND public.community_photo_uploadable(name));

DROP POLICY IF EXISTS community_avatars_remove ON storage.objects;
CREATE POLICY community_avatars_remove ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'community-avatars' AND (
    split_part(name, '/', 1) = (SELECT auth.uid())::text
    OR public.community_photo_moderated(name)));

-- ─── Part 4: setting and clearing it ───────────────────────────────────────

CREATE OR REPLACE FUNCTION public.community_set_avatar_photo(_path text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid  uuid := public._community_caller();
  v_me   public.community_profiles%ROWTYPE;
  v_path text := nullif(btrim(coalesce(_path, '')), '');
BEGIN
  -- Clearing works for a restricted member too; adding needs good standing.
  v_me := public._community_require_profile(v_uid, v_path IS NOT NULL);
  IF v_path IS NOT NULL THEN
    IF v_me.is_minor OR public._community_minor(v_uid) THEN RAISE EXCEPTION USING message = 'minor_restricted'; END IF;
    PERFORM public._community_rate_check(v_uid, 'avatar_photo', 20, 20, interval '1 day');
    IF v_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.jpg$') OR NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'community-avatars' AND o.name = v_path) THEN
      RAISE EXCEPTION USING message = 'invalid_input';
    END IF;
  END IF;
  UPDATE public.community_profiles SET avatar_photo = v_path WHERE user_id = v_uid;
  RETURN public._community_profile_card(v_uid, v_uid);
END $$;
REVOKE ALL ON FUNCTION public.community_set_avatar_photo(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_set_avatar_photo(text) TO authenticated;

-- ─── Part 5: the photo beside every preset ─────────────────────────────────

CREATE OR REPLACE FUNCTION public._community_profile_card(_uid uuid, _viewer uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  p public.community_profiles%ROWTYPE;
  v_following text;
  v_viewable boolean;
  v_show_gym boolean;
  v_show_place boolean;
  v_show_consistency boolean; -- migrate_170
BEGIN
  SELECT * INTO p FROM public.community_profiles WHERE user_id = _uid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF p.status = 'suspended' AND _viewer <> _uid THEN RETURN NULL; END IF;
  v_viewable := public._community_can_view(_viewer, _uid);
  v_show_gym   := _viewer = _uid OR coalesce(p.show_gym, true);
  v_show_place := _viewer = _uid OR coalesce(p.show_place, true);

  -- migrate_170 (blueprint section 3/21-PHASE1-SPEC.md section 5): the
  -- counters travel to ANY viewer who may see the profile, but only while
  -- the OWNER keeps sharing them, is active and is not a minor. Applies
  -- uniformly, including to the owner's own view - a restricted/suspended-
  -- from-counters state hides them from their own card too, matching how
  -- community_board's own eligibility predicate already treats these same
  -- three conditions as one gate, not two.
  v_show_consistency := v_viewable AND coalesce(p.share_consistency, false)
    AND p.status = 'active' AND p.is_minor = false;
  -- RE-ANCHORED 2026-09-22 (founder order, item 6, "safety backstop"): the
  -- client's calm/ED withhold on consistency sharing had no server-side
  -- equivalent (audit B-02); this is the one place it is enforced here.
  v_show_consistency := v_show_consistency AND NOT public._community_consistency_withheld(p.user_id);

  SELECT f.state INTO v_following
  FROM public.community_follows f
  WHERE f.follower_id = _viewer AND f.followee_id = _uid;

  RETURN jsonb_build_object(
    'user_id',         p.user_id,
    'handle',          p.handle,
    'display_name',    p.display_name,
    'avatar_preset',   p.avatar_preset,
    'avatar_photo',    public._community_avatar_photo(_uid, _viewer), -- migrate_217
    'avatar_photo_review', _viewer = _uid AND p.avatar_photo_review, -- migrate_217 told to its owner only
    'bio',             p.bio,
    'styles',          CASE WHEN v_viewable THEN to_jsonb(p.styles) ELSE '[]'::jsonb END,
    -- migrate_170: same v_viewable gate styles uses, same empty-array
    -- shape when not viewable (never null, so the client never has to
    -- special-case a missing key).
    'discipline_keys',   CASE WHEN v_viewable THEN to_jsonb(p.discipline_keys) ELSE '[]'::jsonb END,
    'discipline_labels', CASE WHEN v_viewable THEN (
      SELECT coalesce(jsonb_agg(public._community_discipline_label(k)), '[]'::jsonb)
      FROM unnest(p.discipline_keys) AS k
    ) ELSE '[]'::jsonb END,
    'goal',            CASE WHEN v_viewable THEN p.goal END,
    'setting',         CASE WHEN v_viewable THEN p.setting END,
    'area_label',      CASE WHEN v_viewable AND v_show_place THEN p.area_label END,
    'place_label',     CASE WHEN v_viewable AND v_show_place THEN p.place_label END,
    'gym_id',          CASE WHEN v_viewable AND v_show_gym THEN p.gym_id END,
    'gym_label',       CASE WHEN v_viewable AND v_show_gym THEN p.gym_label END,
    'show_gym',        CASE WHEN _viewer = _uid THEN coalesce(p.show_gym, true) END,
    'show_place',      CASE WHEN _viewer = _uid THEN coalesce(p.show_place, true) END,
    'visibility',      p.visibility,
    'follower_count',  p.follower_count,
    'following_count', p.following_count,
    'connection',      public._community_connection_state(_viewer, _uid),
    'connection_count', CASE WHEN v_viewable THEN p.connection_count END,
    'open_to_partner', CASE WHEN v_viewable THEN p.open_to_partner ELSE false END,
    'tp_days',           CASE WHEN v_viewable THEN to_jsonb(p.tp_days) END,
    'tp_time_bands',     CASE WHEN v_viewable THEN to_jsonb(p.tp_time_bands) END,
    'tp_sessions_band',  CASE WHEN v_viewable THEN p.tp_sessions_band END,
    'tp_staple_lifts',   CASE WHEN v_viewable THEN to_jsonb(p.tp_staple_lifts) END,
    'tp_experience_band', CASE WHEN v_viewable THEN p.tp_experience_band END,
    'tp_programme_key',  CASE WHEN v_viewable THEN p.tp_programme_key END,
    'tp_age_band',       CASE WHEN v_viewable THEN p.tp_age_band END,
    'age_band',          CASE WHEN v_viewable THEN p.tp_age_band END,
    'other_gym_ids',    CASE WHEN _viewer = _uid THEN to_jsonb(p.other_gym_ids) END,
    'can_connect',      public._community_can_connect(_viewer, _uid),
    -- migrate_170: the nine migrate_165 counters, gated as above. Every
    -- key is always present; the VALUE is null unless v_show_consistency.
    'c_sessions_week',        CASE WHEN v_show_consistency THEN p.c_sessions_week END,
    'c_sessions_month',       CASE WHEN v_show_consistency THEN p.c_sessions_month END,
    'c_weeks_streak',         CASE WHEN v_show_consistency THEN p.c_weeks_streak END,
    'c_planned_pct_4w',       CASE WHEN v_show_consistency THEN p.c_planned_pct_4w END,
    'c_consistent_weeks_12w', CASE WHEN v_show_consistency THEN p.c_consistent_weeks_12w END,
    'c_trained_days_week',    CASE WHEN v_show_consistency THEN to_jsonb(p.c_trained_days_week) END,
    'c_last_trained_day',     CASE WHEN v_show_consistency THEN p.c_last_trained_day END,
    'c_updated_at',           CASE WHEN v_show_consistency THEN p.c_updated_at END,
    'c_weeks_history',        CASE WHEN v_show_consistency THEN to_jsonb(p.c_weeks_history) END,
    -- migrate_172 (blueprint section 4): the PR count travels only when the
    -- owner shares consistency AND shares what they did; a count, never a
    -- lift. The key is always present, the value null otherwise.
    'c_prs_4w',               CASE WHEN v_show_consistency AND coalesce(p.share_sessions, false) THEN p.c_prs_4w END,
    'relationship',    jsonb_build_object(
      'following',   coalesce(v_following, 'none'),
      'followed_by', EXISTS (
        SELECT 1 FROM public.community_follows f2
        WHERE f2.follower_id = _uid AND f2.followee_id = _viewer
          AND f2.state = 'accepted'),
      'muted',       EXISTS (
        SELECT 1 FROM public.community_mutes m
        WHERE m.muter_id = _viewer AND m.muted_id = _uid),
      'blocked',     EXISTS (
        SELECT 1 FROM public.community_blocks b
        WHERE b.blocker_id = _viewer AND b.blocked_id = _uid)
    )
  );
END $$;
REVOKE ALL ON FUNCTION public._community_profile_card(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._community_cohort_stats(
  _uid uuid, _kind text, _key text, _today text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_member_count  int := 0;
  v_trained_count int := 0;
  v_sample        jsonb := '[]'::jsonb;
BEGIN
  -- reviewer 2026-09-10: "trained today" is consistency data, so it is only
  -- ever counted for someone actually sharing it. Correct before this line
  -- only by side effect (migrate_165 nulls every c_* column when
  -- share_consistency goes false); community_board states the predicate
  -- outright, so this states it too and a future write-path change cannot
  -- turn a silent invariant into a leak.
  SELECT count(*),
         count(*) FILTER (
           WHERE p.share_consistency = true
             AND p.c_last_trained_day IS NOT NULL AND p.c_last_trained_day = _today
             -- RE-ANCHORED 2026-09-22 (founder order, item 6, "safety
             -- backstop"): withhold "trained today" for an owner with an
             -- open ED-pattern flag, matching the client's calm/ED
             -- withhold server-side (B-02). Last in the AND (review L1):
             -- the cheap column tests run first, so the helper is called
             -- only for members who trained today.
             AND NOT public._community_consistency_withheld(p.user_id))
  INTO v_member_count, v_trained_count
  FROM public.community_profiles p
  WHERE p.status = 'active' AND p.visibility = 'public' AND p.is_minor = false
    AND p.user_id <> _uid
    AND NOT public._community_is_blocked(_uid, p.user_id)
    AND (
      (_kind = 'style'      AND _key = ANY (p.styles))
   OR (_kind = 'gym'        AND p.gym_key = _key)
   OR (_kind = 'area'       AND p.area_key = _key)
   OR (_kind = 'discipline' AND _key = ANY (p.discipline_keys))
   OR (_kind = 'age_band'   AND p.tp_age_band = _key)
    );

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'user_id', x.user_id, 'handle', x.handle,
           'display_name', x.display_name, 'avatar_preset', x.avatar_preset,
           'avatar_photo', public._community_avatar_photo(x.user_id, _uid) -- migrate_217
         ) ORDER BY x.trained_today DESC, x.user_id), '[]'::jsonb)
  INTO v_sample
  FROM (
    SELECT p.user_id, p.handle, p.display_name, p.avatar_preset,
      -- reviewer 2026-09-10: same explicit share_consistency gate as the
      -- count above - the sample ORDER BY leaks "who trained today" just as
      -- surely as the count does.
      (p.share_consistency = true
       AND p.c_last_trained_day IS NOT NULL AND p.c_last_trained_day = _today
       -- RE-ANCHORED 2026-09-22 (founder order, item 6, "safety backstop"); last in the AND (review L1).
       AND NOT public._community_consistency_withheld(p.user_id)) AS trained_today
    FROM public.community_profiles p
    WHERE p.status = 'active' AND p.visibility = 'public' AND p.is_minor = false
      AND p.user_id <> _uid
      AND NOT public._community_is_blocked(_uid, p.user_id)
      -- reviewer 2026-09-10 (lead ruling 5): a mute means "I do not want to
      -- see this person", and a sample IS seeing them - a face on the Hub.
      -- The SAMPLE therefore takes community_find_people's rule (there is no
      -- _community_is_muted helper; this is that function's own predicate,
      -- one-directional, muter -> muted). The COUNTS above are deliberately
      -- unchanged: community_dimension's roster count is blocked-only, and a
      -- cohort size that shrank because you muted someone would be wrong.
      AND NOT EXISTS (
        SELECT 1 FROM public.community_mutes mu
        WHERE mu.muter_id = _uid AND mu.muted_id = p.user_id)
      AND (
        (_kind = 'style'      AND _key = ANY (p.styles))
     OR (_kind = 'gym'        AND p.gym_key = _key)
     OR (_kind = 'area'       AND p.area_key = _key)
     OR (_kind = 'discipline' AND _key = ANY (p.discipline_keys))
     OR (_kind = 'age_band'   AND p.tp_age_band = _key)
      )
    ORDER BY trained_today DESC, p.user_id
    LIMIT 3
  ) x;

  RETURN jsonb_build_object(
    'member_count', v_member_count,
    'trained_today_count', v_trained_count,
    'sample', v_sample
  );
END $$;
REVOKE ALL ON FUNCTION public._community_cohort_stats(uuid, text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.community_hub_summary(_today text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid     uuid := public._community_caller();
  v_me      public.community_profiles%ROWTYPE;
  v_cohorts jsonb := '[]'::jsonb;
  v_groups  jsonb := '[]'::jsonb;
  v_style   text;
  v_disc    text;
  v_stats   jsonb;
  v_today   text;     -- reviewer 2026-09-10
  v_training jsonb;   -- migrate_191 (3a)
BEGIN
  -- reviewer 2026-09-10 (lead ruling 1): backwards compatibility is
  -- mandatory. Live builds on Google Play call this with no `_today` at
  -- all, so a NULL or absent value falls back to the UK-local day key
  -- rather than refusing - `to_char(timezone('Europe/London', now()),
  -- 'YYYY-MM-DD')` produces the exact zero-padded YYYY-MM-DD string
  -- src/lib/dayKey.js's localDayKey() builds, so an old client and a new
  -- one compare equal against c_last_trained_day. A value that IS supplied
  -- must still be well-formed: the caller's own local day is the only
  -- correct answer whenever the client can give it, and this fallback is
  -- never `now()::date` (server UTC), which would put a late-evening UK
  -- session on the wrong day for half the year.
  v_today := nullif(btrim(coalesce(_today, '')), '');
  IF v_today IS NULL THEN
    v_today := to_char(timezone('Europe/London', now()), 'YYYY-MM-DD');
  ELSIF v_today !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  v_me := public._community_require_profile(v_uid, false);
  PERFORM public._community_rate_check(v_uid, 'hub_summary', 120, 120, interval '1 hour');

  IF v_me.gym_key IS NOT NULL THEN
    v_stats := public._community_cohort_stats(v_uid, 'gym', v_me.gym_key, v_today);
    IF (v_stats ->> 'member_count')::int >= 1 THEN
      v_cohorts := v_cohorts || jsonb_build_object(
        'kind', 'gym', 'key', v_me.gym_key, 'label', v_me.gym_label,
        'member_count', v_stats -> 'member_count',
        'trained_today_count', v_stats -> 'trained_today_count',
        'sample', v_stats -> 'sample');
    END IF;
  END IF;

  IF v_me.area_key IS NOT NULL THEN
    v_stats := public._community_cohort_stats(v_uid, 'area', v_me.area_key, v_today);
    IF (v_stats ->> 'member_count')::int >= 1 THEN
      v_cohorts := v_cohorts || jsonb_build_object(
        'kind', 'area', 'key', v_me.area_key, 'label', v_me.area_label,
        'member_count', v_stats -> 'member_count',
        'trained_today_count', v_stats -> 'trained_today_count',
        'sample', v_stats -> 'sample');
    END IF;
  END IF;

  FOREACH v_style IN ARRAY v_me.styles LOOP
    v_stats := public._community_cohort_stats(v_uid, 'style', v_style, v_today);
    IF (v_stats ->> 'member_count')::int >= 1 THEN
      v_cohorts := v_cohorts || jsonb_build_object(
        'kind', 'style', 'key', v_style, 'label', public._community_style_label(v_style),
        'member_count', v_stats -> 'member_count',
        'trained_today_count', v_stats -> 'trained_today_count',
        'sample', v_stats -> 'sample');
    END IF;
  END LOOP;

  FOREACH v_disc IN ARRAY v_me.discipline_keys LOOP
    v_stats := public._community_cohort_stats(v_uid, 'discipline', v_disc, v_today);
    IF (v_stats ->> 'member_count')::int >= 1 THEN
      v_cohorts := v_cohorts || jsonb_build_object(
        'kind', 'discipline', 'key', v_disc, 'label', public._community_discipline_label(v_disc),
        'member_count', v_stats -> 'member_count',
        'trained_today_count', v_stats -> 'trained_today_count',
        'sample', v_stats -> 'sample');
    END IF;
  END LOOP;

  IF v_me.tp_age_band IS NOT NULL THEN
    v_stats := public._community_cohort_stats(v_uid, 'age_band', v_me.tp_age_band, v_today);
    IF (v_stats ->> 'member_count')::int >= 1 THEN
      v_cohorts := v_cohorts || jsonb_build_object(
        'kind', 'age_band', 'key', v_me.tp_age_band, 'label', v_me.tp_age_band,
        'member_count', v_stats -> 'member_count',
        'trained_today_count', v_stats -> 'trained_today_count',
        'sample', v_stats -> 'sample');
    END IF;
  END IF;

  -- reviewer 2026-09-10: three fixes to this block.
  --  1. member_count was `g.member_count`, the stored counter on
  --     community_groups, which counts EVERY member row - minors, suspended
  --     and restricted profiles included - while the two figures beside it
  --     exclude exactly those. A hub object could therefore report more
  --     members than the roster it samples, and a minor could be counted.
  --     It is now computed on the same predicate as its siblings, so
  --     trained_today_count <= member_count always holds and no minor is
  --     ever in a count (blueprint section 8, "minors never in cohorts,
  --     boards, groups or age bands").
  --  2. neither figure excluded blocked pairs, so a blocked person's face
  --     could appear in the caller's own Hub sample. Every other new query
  --     path in this migration calls _community_is_blocked; these now do.
  --  3. share_consistency stated outright on the trained-today tests, for
  --     the same reason as _community_cohort_stats above.
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', g.id, 'name', g.name, 'access', g.access,
      'member_count', (
        SELECT count(*)
        FROM public.community_group_members gm1
        JOIN public.community_profiles p1 ON p1.user_id = gm1.user_id
        WHERE gm1.group_id = g.id AND gm1.state = 'member'
          AND p1.status = 'active' AND p1.is_minor = false
          AND NOT public._community_is_blocked(v_uid, p1.user_id)
      ),
      'trained_today_count', (
        SELECT count(*)
        FROM public.community_group_members gm2
        JOIN public.community_profiles p2 ON p2.user_id = gm2.user_id
        WHERE gm2.group_id = g.id AND gm2.state = 'member'
          AND p2.status = 'active' AND p2.is_minor = false
          AND NOT public._community_is_blocked(v_uid, p2.user_id)
          AND p2.share_consistency = true
          AND p2.c_last_trained_day IS NOT NULL AND p2.c_last_trained_day = v_today
          -- RE-ANCHORED 2026-09-22 (founder order, item 6, "safety
          -- backstop"); last in the AND (review L1).
          AND NOT public._community_consistency_withheld(p2.user_id)
      ),
      'sample', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'user_id', s.user_id, 'handle', s.handle,
                 'display_name', s.display_name, 'avatar_preset', s.avatar_preset,
                 'avatar_photo', public._community_avatar_photo(s.user_id, v_uid) -- migrate_217
               ) ORDER BY s.trained_today DESC, s.user_id), '[]'::jsonb)
        FROM (
          SELECT p3.user_id, p3.handle, p3.display_name, p3.avatar_preset,
            (p3.share_consistency = true
             AND p3.c_last_trained_day IS NOT NULL AND p3.c_last_trained_day = v_today
             -- RE-ANCHORED 2026-09-22 (founder order, item 6, "safety
             -- backstop"); last in the AND (review L1).
             AND NOT public._community_consistency_withheld(p3.user_id)) AS trained_today
          FROM public.community_group_members gm3
          JOIN public.community_profiles p3 ON p3.user_id = gm3.user_id
          WHERE gm3.group_id = g.id AND gm3.state = 'member'
            AND p3.status = 'active' AND p3.is_minor = false
            AND NOT public._community_is_blocked(v_uid, p3.user_id)
          ORDER BY trained_today DESC, p3.user_id
          LIMIT 3
        ) s
      )
    ) ORDER BY g.name, g.id), '[]'::jsonb)
  INTO v_groups
  FROM public.community_group_members m
  JOIN public.community_groups g ON g.id = m.group_id
  WHERE m.user_id = v_uid AND m.state = 'member'
    AND g.status = 'active'; -- migrate_176: a closed group leaves the Hub

  -- migrate_191 (3a, marked addition): who the caller follows is training now;
  -- JSON null when the caller is withheld by the migrate_180 gate.
  v_training := public._community_training_now(v_uid, NULL);
  -- migrate_191 round 3R (S6): trained_today is a COUNT of followed people
  -- with a session today, from community_friends_trained_today's own
  -- predicate (migrate_180: gated people, blocked, non-sharing and minors
  -- excluded). No names. Skipped (stays JSON null) when the caller is withheld.
  IF v_training IS NOT NULL THEN
    v_training := v_training || jsonb_build_object(
      'trained_today', public.community_friends_trained_today(v_today));
  END IF;

  RETURN jsonb_build_object('cohorts', v_cohorts, 'groups', coalesce(v_groups, '[]'::jsonb),
    'training_now', v_training);
END $$;
REVOKE ALL ON FUNCTION public.community_hub_summary(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_hub_summary(text) TO authenticated;

CREATE OR REPLACE FUNCTION public._community_group_message_json(_m public.community_group_messages, _viewer uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'id', _m.id, 'group_id', _m.group_id, 'body', _m.body,
    'created_at', _m.created_at, 'mine', _m.author_id = _viewer,
    'author', (
      SELECT jsonb_build_object(
        'user_id', p.user_id, 'handle', p.handle,
        'display_name', p.display_name, 'avatar_preset', p.avatar_preset,
        'avatar_photo', public._community_avatar_photo(p.user_id, _viewer)) -- migrate_217
      FROM public.community_profiles p WHERE p.user_id = _m.author_id));
$$;
REVOKE ALL ON FUNCTION public._community_group_message_json(public.community_group_messages, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.community_challenge_board(_challenge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid     uuid := public._community_caller();
  v_c       public.community_group_challenges%ROWTYPE;
  v_today   date := (timezone('Europe/London', now()))::date;
  v_members jsonb;
  v_total   int;
BEGIN
  IF _challenge_id IS NULL THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;
  PERFORM public._community_require_profile(v_uid, false);

  SELECT * INTO v_c FROM public.community_group_challenges WHERE id = _challenge_id;
  IF NOT FOUND THEN RAISE EXCEPTION USING message = 'not_found'; END IF;
  IF public._community_group_role(v_c.group_id, v_uid) IS NULL THEN
    RAISE EXCEPTION USING message = 'not_found';
  END IF;

  IF public._community_consistency_withheld(v_uid) THEN
    RETURN NULL;
  END IF;

  WITH counted AS (
    SELECT p.user_id, p.handle, p.display_name, p.avatar_preset,
           (SELECT count(*) FROM public.community_challenge_entries e
            WHERE e.challenge_id = _challenge_id AND e.user_id = p.user_id)::int AS sessions
    FROM public.community_group_members gm
    JOIN public.community_profiles p ON p.user_id = gm.user_id
    WHERE gm.group_id = v_c.group_id AND gm.state = 'member'
      AND p.status = 'active' AND p.is_minor = false
      AND NOT public._community_consistency_withheld(p.user_id)
  )
  -- round 3R (S4): the group total counts every eligible member (it is a
  -- group figure and carries no identity), but the ROWS omit anyone the
  -- caller blocked, was blocked by, or muted.
  SELECT coalesce((SELECT sum(sessions) FROM counted), 0)::int,
         coalesce(jsonb_agg(jsonb_build_object(
           'user_id', user_id, 'handle', handle, 'display_name', display_name,
           'avatar_preset', avatar_preset, 'sessions', sessions,
           'avatar_photo', public._community_avatar_photo(user_id, v_uid), -- migrate_217
           'me', user_id = v_uid) ORDER BY sessions DESC, user_id), '[]'::jsonb)
  INTO v_total, v_members
  FROM (SELECT * FROM counted c0
        WHERE c0.user_id = v_uid
           OR (NOT public._community_is_blocked(v_uid, c0.user_id)
               AND NOT EXISTS (SELECT 1 FROM public.community_mutes mu
                               WHERE mu.muter_id = v_uid AND mu.muted_id = c0.user_id))
        ORDER BY sessions DESC, user_id LIMIT 100) c;

  RETURN jsonb_build_object(
    'challenge', public._community_challenge_json(v_c),
    'group_total', v_total,
    'days_remaining', greatest(0, v_c.ends_on - v_today),
    'members', v_members);
END $$;
REVOKE ALL ON FUNCTION public.community_challenge_board(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_challenge_board(uuid) TO authenticated;

-- ─── Part 6: moderation ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.community_moderate(
  _report_id uuid, _action text, _note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := public._community_caller();
  v_r   public.community_reports%ROWTYPE;
  v_new text;
BEGIN
  IF NOT public.community_is_moderator() THEN
    RAISE EXCEPTION USING message = 'not_moderator';
  END IF;
  IF _action NOT IN ('dismiss', 'hide_content', 'unhide_content', 'delete_content',
                     'restrict_account', 'unrestrict_account',
                     'suspend_account', 'unsuspend_account',
                     'remove_photo') THEN -- migrate_217
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  SELECT * INTO v_r FROM public.community_reports WHERE id = _report_id;
  IF NOT FOUND THEN RAISE EXCEPTION USING message = 'not_found'; END IF;

  IF _action IN ('hide_content', 'unhide_content', 'delete_content') THEN
    v_new := CASE WHEN _action = 'unhide_content' THEN 'visible' ELSE 'hidden' END;
    IF v_r.target_kind = 'post' THEN
      IF _action = 'delete_content' THEN
        DELETE FROM public.community_posts WHERE id = v_r.target_id;
      ELSE
        UPDATE public.community_posts SET status = v_new WHERE id = v_r.target_id;
      END IF;
    ELSIF v_r.target_kind = 'comment' THEN
      IF _action = 'delete_content' THEN
        DELETE FROM public.community_comments WHERE id = v_r.target_id;
      ELSE
        UPDATE public.community_comments SET status = v_new WHERE id = v_r.target_id;
      END IF;
    ELSIF v_r.target_kind = 'programme' THEN
      IF _action = 'delete_content' THEN
        DELETE FROM public.community_programmes WHERE id = v_r.target_id;
      ELSE
        UPDATE public.community_programmes SET status = v_new WHERE id = v_r.target_id;
      END IF;
    ELSE
      RAISE EXCEPTION USING message = 'invalid_input';
    END IF;
  ELSIF _action IN ('restrict_account', 'unrestrict_account',
                    'suspend_account', 'unsuspend_account') THEN
    IF v_r.target_owner_id IS NULL THEN RAISE EXCEPTION USING message = 'not_found'; END IF;
    UPDATE public.community_profiles SET status = CASE _action
        WHEN 'restrict_account'   THEN 'restricted'
        WHEN 'suspend_account'    THEN 'suspended'
        ELSE 'active' END
    WHERE user_id = v_r.target_owner_id;
  -- migrate_217: a report on a profile or anything a member shared covers their photo.
  ELSIF _action = 'remove_photo' THEN
    IF v_r.target_owner_id IS NULL THEN RAISE EXCEPTION USING message = 'not_found'; END IF;
    UPDATE public.community_profiles SET avatar_photo = NULL WHERE user_id = v_r.target_owner_id;
  END IF;

  UPDATE public.community_reports SET
    status      = CASE WHEN _action = 'dismiss' THEN 'dismissed' ELSE 'actioned' END,
    resolved_at = now(),
    resolved_by = v_uid,
    resolution  = _action
  WHERE id = _report_id;

  -- migrate_217 review: the review ends when the photo is removed, or when no
  -- report on the profile is left open (any other decision keeps it), so it can
  -- never stay hidden with nothing left to look at.
  IF _action = 'remove_photo'
     OR (v_r.target_kind = 'profile' AND NOT EXISTS (
       SELECT 1 FROM public.community_reports o
       WHERE o.target_kind = 'profile' AND o.target_id = v_r.target_id AND o.status = 'open')) THEN
    UPDATE public.community_profiles SET avatar_photo_review = false WHERE user_id = v_r.target_owner_id;
  END IF; -- migrate_217 review end

  -- Every moderator action is auditable, always (SD-11).
  INSERT INTO public.community_moderation_log
    (moderator_id, action, target_kind, target_id, report_id, note)
  VALUES (v_uid, _action, v_r.target_kind, v_r.target_id, _report_id,
          nullif(btrim(coalesce(_note, '')), ''));

  RETURN jsonb_build_object('ok', true);
END $$;
REVOKE ALL ON FUNCTION public.community_moderate(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_moderate(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.community_moderation_queue(
  _status text DEFAULT 'open', _cursor text DEFAULT NULL, _limit int DEFAULT 20)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid  uuid := public._community_caller();
  v_lim  int  := public._community_limit(_limit);
  v_ts   timestamptz;
  v_id   uuid;
  v_rows jsonb;
  v_lts  timestamptz;
  v_lid  uuid;
BEGIN
  IF NOT public.community_is_moderator() THEN
    RAISE EXCEPTION USING message = 'not_moderator';
  END IF;
  IF _status IS NOT NULL AND _status NOT IN ('open', 'actioned', 'dismissed') THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;
  SELECT c_ts, c_id INTO v_ts, v_id FROM public._community_cursor_parts(_cursor);

  WITH page AS (
    SELECT r.*
    FROM public.community_reports r
    WHERE (_status IS NULL OR r.status = _status)
      AND (v_ts IS NULL OR (r.created_at, r.id) < (v_ts, v_id))
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT v_lim
  )
  SELECT
    coalesce(jsonb_agg(jsonb_build_object(
        'id',          page.id,
        'target_kind', page.target_kind,
        'target_id',   page.target_id,
        'target_owner_id', page.target_owner_id,
        'target_photo', (SELECT op.avatar_photo FROM public.community_profiles op
                         WHERE op.user_id = page.target_owner_id), -- migrate_217
        'reason',      page.reason,
        'detail',      page.detail,
        'status',      page.status,
        'priority',    page.priority,
        'created_at',  page.created_at,
        'resolution',  page.resolution,
        'resolved_at', page.resolved_at,
        'report_count', (SELECT count(*) FROM public.community_reports rc
                         WHERE rc.target_kind = page.target_kind
                           AND rc.target_id = page.target_id),
        'note',        (SELECT l.note FROM public.community_moderation_log l
                        WHERE l.report_id = page.id
                        ORDER BY l.created_at DESC LIMIT 1),
        'moderator_handle', (SELECT mp.handle
                             FROM public.community_moderation_log l
                             LEFT JOIN public.community_profiles mp ON mp.user_id = l.moderator_id
                             WHERE l.report_id = page.id
                             ORDER BY l.created_at DESC LIMIT 1),
        'content',     CASE
          WHEN page.target_kind = 'post' THEN
            (SELECT jsonb_build_object('kind', p.kind, 'caption', p.caption,
                                       'status', p.status)
             FROM public.community_posts p WHERE p.id = page.target_id)
          WHEN page.target_kind = 'comment' THEN
            (SELECT jsonb_build_object('body', c.body, 'status', c.status)
             FROM public.community_comments c WHERE c.id = page.target_id)
          WHEN page.target_kind = 'programme' THEN
            (SELECT jsonb_build_object('title', g.title, 'description', g.description,
                                       'status', g.status)
             FROM public.community_programmes g WHERE g.id = page.target_id)
          WHEN page.target_kind = 'message' THEN
            (SELECT jsonb_build_object('body', left(m.body, 200), 'conversation_id', m.conversation_id)
             FROM public.community_messages m WHERE m.id = page.target_id)
          -- migrate_165 (design 60 §3): a reported group's preview is its
          -- name and blurb -- the same shape a profile report already has.
          WHEN page.target_kind = 'group' THEN
            (SELECT jsonb_build_object('name', gr.name, 'blurb', gr.blurb, 'status', gr.status)
             FROM public.community_groups gr WHERE gr.id = page.target_id)
          ELSE
            (SELECT jsonb_build_object('handle', pr.handle, 'display_name', pr.display_name,
                                       'bio', pr.bio, 'status', pr.status)
             FROM public.community_profiles pr WHERE pr.user_id = page.target_id)
        END)
      ORDER BY page.priority DESC, page.created_at DESC, page.id DESC), '[]'::jsonb),
    (array_agg(page.created_at ORDER BY page.created_at ASC, page.id ASC))[1],
    (array_agg(page.id         ORDER BY page.created_at ASC, page.id ASC))[1]
  INTO v_rows, v_lts, v_lid
  FROM page;

  RETURN jsonb_build_object(
    'reports', coalesce(v_rows, '[]'::jsonb),
    'cursor', public._community_cursor_of(v_lts, v_lid));
END $$;
REVOKE ALL ON FUNCTION public.community_moderation_queue(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_moderation_queue(text, text, integer) TO authenticated;

-- ─── Part 7: one report hides a photo ──────────────────────────────────────

CREATE OR REPLACE FUNCTION public.community_report(
  _target_kind text, _target_id uuid, _reason text, _detail text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    uuid := public._community_caller();
  v_owner  uuid;
  v_detail text;
  v_id     uuid;
BEGIN
  IF _target_kind NOT IN ('profile', 'post', 'comment', 'message', 'group', 'group_message') -- 191
     OR _target_id IS NULL THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;
  IF _reason NOT IN ('spam', 'harassment', 'impersonation',
                     'harmful_body_or_eating_content', 'inappropriate', 'other') THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.community_reports
    WHERE reporter_id = v_uid AND target_kind = _target_kind
      AND target_id = _target_id AND status = 'open'
  ) THEN
    RAISE EXCEPTION USING message = 'already_reported';
  END IF;

  PERFORM public._community_rate_check(v_uid, 'report', 20, 20);

  v_detail := nullif(btrim(coalesce(_detail, '')), '');
  IF v_detail IS NOT NULL AND length(v_detail) > 1000 THEN
    v_detail := left(v_detail, 1000);
  END IF;

  IF _target_kind = 'profile' THEN
    SELECT user_id  INTO v_owner FROM public.community_profiles   WHERE user_id = _target_id;
  ELSIF _target_kind = 'post' THEN
    SELECT author_id INTO v_owner FROM public.community_posts      WHERE id = _target_id;
  ELSIF _target_kind = 'comment' THEN
    SELECT author_id INTO v_owner FROM public.community_comments   WHERE id = _target_id;
  ELSIF _target_kind = 'group' THEN
    -- Design 60 §3: the group's owner is its creator.
    SELECT created_by INTO v_owner FROM public.community_groups WHERE id = _target_id;
  ELSIF _target_kind = 'group_message' THEN
    -- migrate_191 round 3R (S3, marked addition): the message must exist and
    -- the reporter must be a CURRENT member of its group; otherwise
    -- v_owner stays NULL and the call raises not_found below.
    SELECT gm.author_id INTO v_owner
    FROM public.community_group_messages gm
    WHERE gm.id = _target_id
      AND public._community_group_role(gm.group_id, v_uid) IS NOT NULL;
  ELSE
    SELECT m.sender_id INTO v_owner
    FROM public.community_messages m
    JOIN public.community_conversations c ON c.id = m.conversation_id
    WHERE m.id = _target_id AND (c.user_a = v_uid OR c.user_b = v_uid);
  END IF;
  IF v_owner IS NULL -- migrate_209: a group outlives its creator, so it stays reportable
     AND NOT (_target_kind = 'group' AND EXISTS (SELECT 1 FROM public.community_groups WHERE id = _target_id)) -- migrate_209
  THEN RAISE EXCEPTION USING message = 'not_found'; END IF; -- migrate_209

  INSERT INTO public.community_reports
    (reporter_id, target_kind, target_id, target_owner_id, reason, detail, priority)
  VALUES (v_uid, _target_kind, _target_id, v_owner, _reason, v_detail,
          _reason = 'harmful_body_or_eating_content')
  RETURNING id INTO v_id;

  -- migrate_217 review: one report on a profile hides its photo from everyone but
  -- moderators, at once, until a moderator keeps it or removes it.
  IF _target_kind = 'profile' THEN
    UPDATE public.community_profiles SET avatar_photo_review = true
    WHERE user_id = v_owner AND avatar_photo IS NOT NULL;
  END IF; -- migrate_217 review end

  -- migrate_160's auto-hide only knows post/comment/programme; a group is
  -- never auto-hidden (the same posture a profile already has -- suspension
  -- is a human decision), so it is deliberately not passed through.
  IF _target_kind IN ('post', 'comment') THEN
    PERFORM public._community_auto_hide(_target_kind, _target_id);
  END IF;

  RETURN jsonb_build_object('id', v_id);
END $$;
REVOKE ALL ON FUNCTION public.community_report(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_report(text, uuid, text, text) TO authenticated;

-- ─── Part 8: acceptance check (read-only) ──────────────────────────────────

DO $$
DECLARE
  f text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'community-avatars' AND public = false) THEN
    RAISE EXCEPTION 'acceptance failed: the photo bucket is missing or public';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname LIKE 'community_avatars_%' AND roles = '{authenticated}') <> 3 THEN
    RAISE EXCEPTION 'acceptance failed: the photo bucket needs exactly three policies, for signed-in people only';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass) THEN
    RAISE EXCEPTION 'acceptance failed: row security is off on storage.objects';
  END IF;
  IF has_function_privilege('authenticated', 'public._community_avatar_photo(uuid, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'acceptance failed: the photo rule takes the viewer as an argument and must not be callable by the app';
  END IF;
  FOREACH f IN ARRAY ARRAY['community_photo_readable(text)', 'community_photo_uploadable(text)',
      'community_photo_moderated(text)', 'community_set_avatar_photo(text)'] LOOP
    IF has_function_privilege('anon', 'public.' || f, 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.' || f, 'EXECUTE') THEN
      RAISE EXCEPTION 'acceptance failed: % has the wrong grant', f;
    END IF;
  END LOOP;
END $$;
