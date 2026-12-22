-- migrate_209_community_group_creator_nullable.sql
--
-- Purpose:          community_groups.created_by was NOT NULL with ON DELETE
--                   RESTRICT (migrate_165), so anyone who had ever created a
--                   group could not delete their account (delete_user_data
--                   sets it NULL) or leave Community (community_leave deletes
--                   the profile). Part 1 drops the NOT NULL and remakes the
--                   foreign key with ON DELETE SET NULL. Part 2 re-issues
--                   community_report (migrate_191's body, only the three
--                   marked lines changed) so a group with no creator can still
--                   be reported. Part 3 adds community_profile_posts, a read
--                   of a profile's older posts, 20 at a time, with
--                   community_get_profile's own block, suspension and
--                   visibility tests (migrate_170). No RLS, policy or table
--                   change.
-- Applied locally:  NOT APPLICABLE (no local table).
-- Applied remotely: YES, 2026-12-22, on the founder's "you can run migrations
--                   as needed" (through the Supabase connector; both function
--                   texts checked against this file by checksum; verified
--                   read-only: created_by nullable, key ON DELETE SET NULL,
--                   neither function callable by anon).
-- Depends on:       migrate_165, migrate_170, migrate_191.
-- Safe to re-run:   YES (DROP NOT NULL is a no-op the second time; DROP
--                   CONSTRAINT IF EXISTS then ADD; CREATE OR REPLACE).
-- Old builds:       unaffected (no signature changed; they never call the new
--                   function).
-- Rollback:         re-apply 191's community_report; DROP FUNCTION
--                   public.community_profile_posts(uuid, uuid); restore the
--                   RESTRICT key and NOT NULL only while no row has a NULL
--                   created_by.

-- ─── Part 1: the creator link may be empty ───────────────────────────────

ALTER TABLE public.community_groups
  ALTER COLUMN created_by DROP NOT NULL;

ALTER TABLE public.community_groups
  DROP CONSTRAINT IF EXISTS community_groups_created_by_fkey;
ALTER TABLE public.community_groups
  ADD CONSTRAINT community_groups_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.community_profiles(user_id) ON DELETE SET NULL;

-- ─── Part 2: community_report ────────────────────────────────────────────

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

-- ─── Part 3: a profile's older posts ─────────────────────────────────────

CREATE OR REPLACE FUNCTION public.community_profile_posts(_uid uuid, _before_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    uuid := public._community_caller();
  v_target uuid := _uid;
  v_posts  jsonb := '[]'::jsonb;
BEGIN
  IF v_target IS NULL OR _before_id IS NULL THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;

  -- A blocked person is not told they are blocked; the profile simply is not
  -- there (SD-11, two-way invisibility).
  IF public._community_is_blocked(v_uid, v_target) THEN
    RAISE EXCEPTION USING message = 'not_found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.community_profiles
    WHERE user_id = v_target AND (status <> 'suspended' OR user_id = v_uid)
  ) THEN
    RAISE EXCEPTION USING message = 'not_found';
  END IF;

  IF public._community_can_view(v_uid, v_target) THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'post',   public._community_post_json(r),
             'author', public._community_profile_card(r.author_id, v_uid),
             'my_reaction', EXISTS (
               SELECT 1 FROM public.community_reactions rr
               WHERE rr.post_id = r.id AND rr.user_id = v_uid))
           ORDER BY r.created_at DESC, r.id DESC), '[]'::jsonb)
    INTO v_posts
    FROM (
      SELECT * FROM public.community_posts p
      WHERE p.author_id = v_target AND p.status = 'visible'
        AND (p.created_at, p.id) < (
          SELECT b.created_at, b.id FROM public.community_posts b
          WHERE b.id = _before_id AND b.author_id = v_target)
        AND (p.visibility = 'public' OR v_target = v_uid
             -- reviewer 2026-09-10 (B): the follows arm carried no
             -- visibility test, so once 'groups' existed a plain FOLLOWER
             -- saw a groups post on the author's profile without being in
             -- any named group. Scoped to 'followers' - identical in effect
             -- for the two old values, and exactly the shape the programme
             -- OR-chain fifteen lines below already uses.
             OR (p.visibility = 'followers'
                 AND EXISTS (SELECT 1 FROM public.community_follows f
                             WHERE f.follower_id = v_uid AND f.followee_id = v_target
                               AND f.state = 'accepted'))
             -- migrate_170 part B: the 'groups' branch.
             OR (p.visibility = 'groups'
                 AND EXISTS (
                   SELECT 1 FROM public.community_post_groups pg
                   JOIN public.community_group_members gm ON gm.group_id = pg.group_id
                   WHERE pg.post_id = p.id AND gm.user_id = v_uid AND gm.state = 'member')))
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT 20
    ) r;
  END IF;

  RETURN jsonb_build_object('posts', v_posts);
END $$;

REVOKE ALL ON FUNCTION public.community_profile_posts(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_profile_posts(uuid, uuid) TO authenticated;
