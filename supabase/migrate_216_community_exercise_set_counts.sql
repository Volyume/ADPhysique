-- migrate_216_community_exercise_set_counts.sql
--
-- Purpose:          A workout post can say how many working sets each exercise
--                   had (owner ruling 2026-12-25, amends CR-05: "Workout posts
--                   ... set counts per exercise ... Yes"). A session payload may
--                   carry one new key, 'exerciseSets': one { id, sets } per name
--                   in 'exercises', in the same order. `sets` is a whole number;
--                   `id` is the built-in library's exercise id, or null for a
--                   person's own exercise. Never a weight, reps or body figure.
--                     1. _community_exercise_sets_ok(jsonb)  new helper: true when
--                        the key is absent, or has exactly that shape
--                     2. _community_payload_keys(text)  migrate_178's body with
--                        the one key added to 'session'
--                     3. community_create_post  migrate_187's body with one
--                        marked check after the forbidden-keys check
--                     4. community_discover_posts (160) and community_feed (190):
--                        the Everyone scope also gives the caller their own
--                        posts, so someone whose workouts post to followers does
--                        not open a blank feed. Nobody else sees anything new
-- Existing posts:   untouched. A post without the key reads exactly as before.
-- Old app builds:   send no such key, so nothing changes for them. They read a new
--                   post by its names. A new build talking to a server without this
--                   file is refused once and sends the post again without counts.
-- RLS:              not applicable (no table, column or policy).
-- Applied locally:  not applicable (no table on the phone).
-- Applied remotely: YES, 2026-12-26 (founder: "Apply to production").
-- Depends on:       160, 178 (payload keys), 187 (community_create_post), 190.
-- Safe to re-run:   YES (CREATE OR REPLACE and repeated grants; the check at the
--                   end only reads).
-- Rollback:         run 178's _community_payload_keys, 187's community_create_post,
--                   160's community_discover_posts and 190's community_feed again. Posts already made keep the key,
--                   which is harmless.
-- Transaction:      no explicit BEGIN/COMMIT; the runner supplies one.

-- ─── Part 1: the shape check ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._community_exercise_sets_ok(_payload jsonb)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sets jsonb := _payload -> 'exerciseSets';
  v_item jsonb;
BEGIN
  IF v_sets IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(v_sets) <> 'array' OR jsonb_typeof(_payload -> 'exercises') IS DISTINCT FROM 'array' THEN
    RETURN false;
  END IF;
  IF jsonb_array_length(v_sets) > 8 OR jsonb_array_length(v_sets) <> jsonb_array_length(_payload -> 'exercises') THEN
    RETURN false;
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_sets) LOOP
    IF jsonb_typeof(v_item) <> 'object' OR (v_item - 'id' - 'sets') <> '{}'::jsonb THEN RETURN false; END IF;
    IF jsonb_typeof(v_item -> 'sets') IS DISTINCT FROM 'number' OR (v_item ->> 'sets') !~ '^[0-9]{1,3}$' THEN RETURN false; END IF;
    IF jsonb_typeof(v_item -> 'id') IS DISTINCT FROM 'null'
       AND (jsonb_typeof(v_item -> 'id') IS DISTINCT FROM 'string'
            OR (v_item ->> 'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
      RETURN false;
    END IF;
  END LOOP;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public._community_exercise_sets_ok(jsonb) FROM PUBLIC, anon, authenticated;

-- ─── Part 2: the session allow-list, migrate_178's body plus one key ───────

CREATE OR REPLACE FUNCTION public._community_payload_keys(_kind text)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE _kind
    WHEN 'pr' THEN ARRAY[
      'exerciseName', 'weight', 'reps', 'units', 'previousBest', 'date']
    WHEN 'session' THEN ARRAY[
      'sessionName', 'workingSets', 'duration', 'tonnage', 'exerciseCount',
      'exercises', 'prCount', 'topSet', 'intensityTier', 'units', 'planName',
      'date', 'exerciseSets'] -- migrate_216
    WHEN 'block' THEN ARRAY[
      'planName', 'weeks', 'sessions', 'sessionsPerWeek', 'completedAt',
      'lifts']
    WHEN 'milestone' THEN ARRAY[
      'eyebrow', 'title', 'heroValue', 'heroUnit', 'caption', 'stats']
    WHEN 'programme' THEN ARRAY[
      'id', 'title', 'style_key', 'days_per_week', 'exercise_count']
    WHEN 'note' THEN ARRAY[]::text[] -- migrate_178: no payload; the caption IS the post
    ELSE NULL
  END::text[];
$$;
REVOKE ALL ON FUNCTION public._community_payload_keys(text) FROM PUBLIC, anon, authenticated;

-- ─── Part 3: community_create_post, migrate_187's body plus one check ──────

CREATE OR REPLACE FUNCTION public.community_create_post(
  _kind text, _payload jsonb, _caption text DEFAULT NULL,
  _programme_id uuid DEFAULT NULL, _visibility text DEFAULT 'public',
  _auto boolean DEFAULT false, _client_ref text DEFAULT NULL,
  _group_ids uuid[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid     uuid := public._community_caller();
  v_allowed text[];
  v_key     text;
  v_caption text;
  v_vis     text;
  v_id      uuid;
  v_client_ref text; -- migrate_170 part B
  v_group_ids  uuid[]; -- migrate_170 part B
  v_gid        uuid; -- migrate_170 part B
  v_inserted   boolean; -- migrate_170 part B
  v_share_sessions    boolean; -- reviewer 2026-09-10 (B)
  v_sessions_audience text;    -- reviewer 2026-09-10 (B)
  v_auto_vis          text;    -- reviewer 2026-09-10 (B)
  v_day_start         timestamptz; -- lead ruling 2026-09-10 (B)
BEGIN
  PERFORM public._community_require_profile(v_uid, true);

  v_allowed := public._community_payload_keys(_kind);
  IF v_allowed IS NULL THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;
  IF _payload IS NULL OR jsonb_typeof(_payload) <> 'object' THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;
  IF octet_length(_payload::text) > 16384 THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  FOR v_key IN SELECT key FROM jsonb_each(_payload) LOOP
    IF NOT (v_key = ANY (v_allowed)) THEN
      RAISE EXCEPTION USING message = 'invalid_input';
    END IF;
  END LOOP;
  PERFORM public._community_forbidden_keys(_payload);
  -- migrate_216: set counts per exercise are counts and library ids, nothing else.
  IF NOT public._community_exercise_sets_ok(_payload) THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;

  -- migrate_178 P1 (lead ruling, Opus adversarial review, founder order
  -- 2026-09-22): a payload STRING VALUE (a session name, plan name,
  -- exercise name, milestone title) reached every feed and public page
  -- with no blocked-terms check at all until now -- only the caption
  -- ever had one. Same helper, same list as the caption's own check, so
  -- the two can never disagree. Placed after the allow-list and
  -- forbidden-key checks (the payload is now known well-formed and
  -- PII-free) and before the caption rule.
  IF public._community_payload_has_blocked_term(_payload) THEN
    RAISE EXCEPTION USING message = 'content_not_allowed';
  END IF;

  v_caption := nullif(btrim(coalesce(_caption, '')), '');
  IF v_caption IS NOT NULL THEN
    v_caption := public._community_clean_text(v_caption);
    IF length(v_caption) > 280 THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;
  END IF;

  -- migrate_178 (founder order 2026-09-22 item 5, A-05): a 'note' carries
  -- no payload at all, so its caption IS the whole post; every other
  -- kind's caption stays optional, exactly as before. Checked AFTER
  -- cleaning, so a blocked-term caption still raises content_not_allowed
  -- first, never masked as invalid_input.
  --
  -- F8 (Opus adversarial review, founder order 2026-09-22): emptiness is
  -- now tested with a whitespace CLASS, not v_caption's own NULL-ness.
  -- btrim (used above, and inside _community_clean_text) strips only
  -- the ASCII space character, so a caption made only of a non-breaking
  -- space (U+00A0) or a zero-width space (U+200B) survived as non-NULL
  -- and would have passed as a real note. Alternation, not a bracket
  -- class: _community_fold's own '\s+' (migrate_160 line 712) already
  -- proves this engine accepts \s standalone, kept unambiguous here by
  -- never mixing \s with other characters inside one [...] class.
  -- Lead review 2026-09-23: the no-break space (U+00A0) and the zero-width
  -- space (U+200B) are spelt chr(160) and chr(8203) so the rule is visible
  -- in the file, never two invisible bytes an editor could drop.
  IF _kind = 'note' AND (v_caption IS NULL OR v_caption ~ ('^(\s|' || chr(160) || '|' || chr(8203) || ')*$')) THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  -- migrate_178 F6 (Opus adversarial review, founder order 2026-09-22):
  -- a note is a person's own words, never a machine-generated ambient
  -- item -- CommunityComposeScreen.js never sets _auto for kind 'note'.
  -- Placed with the note rule immediately above; refuses a caller who
  -- tries anyway rather than silently accepting it.
  IF _kind = 'note' AND coalesce(_auto, false) THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  -- migrate_170 part B (phase3 spec section 3): visibility gains 'groups'.
  v_vis := coalesce(nullif(btrim(coalesce(_visibility, '')), ''), 'public');
  -- migrate_187 (founder report 2026-09-27): the app's automatic posts send
  -- the sharing setting's own word for a public post, 'everyone'. Read it
  -- as 'public', the reading the automatic-post rule below already gives
  -- the setting, so the builds already in people's hands post.
  IF v_vis = 'everyone' THEN v_vis := 'public'; END IF;
  IF v_vis NOT IN ('public', 'followers', 'groups') THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  IF _programme_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.community_programmes WHERE id = _programme_id) THEN
    RAISE EXCEPTION USING message = 'not_found';
  END IF;

  -- migrate_170 part B (phase3 spec section 2): client_ref, trimmed to a
  -- sane bound. NULL stays NULL (an ordinary manual post never carries
  -- one), so the partial unique index above never applies to it.
  v_client_ref := nullif(btrim(coalesce(_client_ref, '')), '');
  IF v_client_ref IS NOT NULL AND length(v_client_ref) > 120 THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  -- migrate_170 part B (phase3 spec sections 3 and 6): a 'groups' post must
  -- name at least one group (never zero - that would be a post nobody but
  -- its own author could ever see), the caller must currently belong to
  -- every group named, and a minor is refused outright with its own error
  -- rather than silently stripped - the same "refuse, never erase" posture
  -- community_upsert_profile's discipline_keys check already set for this
  -- file (reviewer 2026-09-10, part A). Minors cannot be group members at
  -- all (community_group_join/_create already refuse them), so this is
  -- belt and braces, not the only thing standing in a minor's way.
  v_group_ids := NULL;
  IF _group_ids IS NOT NULL AND array_length(_group_ids, 1) > 0 THEN
    IF v_vis <> 'groups' THEN
      RAISE EXCEPTION USING message = 'invalid_input';
    END IF;
    IF public._community_caller_is_minor(v_uid) THEN
      RAISE EXCEPTION USING message = 'minor_restricted';
    END IF;
    SELECT array_agg(DISTINCT g) INTO v_group_ids FROM unnest(_group_ids) AS g;
    IF array_length(v_group_ids, 1) > 20 THEN
      RAISE EXCEPTION USING message = 'invalid_input';
    END IF;
    FOREACH v_gid IN ARRAY v_group_ids LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.community_group_members m
        WHERE m.group_id = v_gid AND m.user_id = v_uid AND m.state = 'member'
      ) THEN
        RAISE EXCEPTION USING message = 'not_allowed';
      END IF;
    END LOOP;
  ELSIF v_vis = 'groups' THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  -- reviewer 2026-09-10 (B): CONSENT, checked on the server, not only in
  -- the client that sets _auto. An ambient item is Article 9 training data
  -- published on an express toggle (blueprint section 8, tightening R3), so
  -- "share_sessions is on" must be a fact this function establishes for
  -- itself: a stale build, a replayed offline queue flushed after the
  -- toggle went off, or any caller holding a session JWT could otherwise
  -- publish auto items the owner never consented to. The audience is
  -- enforced with it - an auto item may never be WIDER than the audience
  -- the owner chose ('public' only under 'everyone', 'groups' only under
  -- 'groups'), while 'followers' stays permitted under every audience
  -- because it is this product's consent floor: the value a minor is
  -- forced to, and the value a queued item narrows to when the owner's
  -- choice moved on. A minor therefore can never reach 'public' or
  -- 'groups' here at all, since sessions_audience is forced to 'followers'
  -- for them on write (B2 above); the explicit minor line below is belt
  -- and braces on top of that, never the only thing standing in the way.
  IF coalesce(_auto, false) THEN
    SELECT p.share_sessions, p.sessions_audience
      INTO v_share_sessions, v_sessions_audience
    FROM public.community_profiles p WHERE p.user_id = v_uid;
    IF NOT coalesce(v_share_sessions, false) THEN
      RAISE EXCEPTION USING message = 'not_allowed';
    END IF;
    v_auto_vis := CASE coalesce(v_sessions_audience, 'followers')
                    WHEN 'everyone' THEN 'public'
                    WHEN 'groups'   THEN 'groups'
                    ELSE 'followers' END;
    IF v_vis <> 'followers' AND v_vis <> v_auto_vis THEN
      RAISE EXCEPTION USING message = 'not_allowed';
    END IF;
    IF v_vis <> 'followers' AND public._community_caller_is_minor(v_uid) THEN
      RAISE EXCEPTION USING message = 'minor_restricted';
    END IF;
  END IF;

  -- reviewer 2026-09-10 (B): resolve an already-flushed client_ref BEFORE
  -- the rate rail. The ON CONFLICT below made the WRITE idempotent, but the
  -- rail is spent before it is ever reached, so the contract's "safe to
  -- retry an offline-queued flush any number of times" was false: three
  -- retries of one pending item exhaust a new member's whole day of three
  -- and the queue can then never drain. A ref this author has already
  -- posted is not a new post and must not cost one. The ON CONFLICT clause
  -- stays as the race-safe backstop for two flushes landing at once.
  IF v_client_ref IS NOT NULL THEN
    SELECT p.id INTO v_id FROM public.community_posts p
    WHERE p.author_id = v_uid AND p.client_ref = v_client_ref;
    IF FOUND THEN
      RETURN jsonb_build_object('id', v_id);
    END IF;
  END IF;

  -- The rate check runs LAST, after every validation: a rejected post must
  -- not spend one of the day's three.
  --
  -- Lead ruling 2026-09-10 (B): an ambient item does NOT spend the manual
  -- post rail. One workout makes at most four items (a session plus up to
  -- three PR moments), so the manual rail's 3-a-day for an account under a
  -- week old made the feature unusable on a new member's first PR-heavy
  -- session. `post_auto` is its own action, 12 a day (three workouts at
  -- four items), flat for new and established accounts alike; the manual
  -- `post` rail is untouched, and neither can eat the other. The window is
  -- a real UK-local day rather than the helper's default rolling 24 hours:
  -- the interval passed is exactly "how long since UK-local midnight", so
  -- _community_rate_check counts only today's own items and the allowance
  -- resets at midnight the way a person expects it to.
  IF coalesce(_auto, false) THEN
    v_day_start := date_trunc('day', timezone('Europe/London', now())) AT TIME ZONE 'Europe/London';
    PERFORM public._community_rate_check(v_uid, 'post_auto', 12, 12, now() - v_day_start);
  ELSE
    PERFORM public._community_rate_check(v_uid, 'post', 3, 10);
  END IF;

  -- migrate_170 part B: idempotent on (author_id, client_ref) when a
  -- client_ref is supplied - a retried flush of the same pending ambient
  -- item returns the row that already exists rather than duplicating it
  -- (phase3 spec section 2). "DO UPDATE SET id = id" is a deliberate
  -- no-op: it exists only so ON CONFLICT has something to update, which is
  -- what makes RETURNING fire for the conflicting row; nothing about the
  -- existing row actually changes. xmax = 0 is the standard way to tell a
  -- fresh INSERT apart from an UPDATE that hit that no-op path.
  INSERT INTO public.community_posts (
    author_id, kind, payload, caption, programme_id, visibility, auto, client_ref)
  VALUES (
    v_uid, _kind, _payload, v_caption, _programme_id, v_vis,
    coalesce(_auto, false), v_client_ref)
  ON CONFLICT (author_id, client_ref) WHERE client_ref IS NOT NULL
  DO UPDATE SET id = community_posts.id
  RETURNING id, (xmax = 0) INTO v_id, v_inserted;

  -- Only a genuinely NEW row gets its group audience written; a conflict
  -- hit returns the row exactly as it already stood.
  IF v_inserted AND v_group_ids IS NOT NULL THEN
    FOREACH v_gid IN ARRAY v_group_ids LOOP
      INSERT INTO public.community_post_groups (post_id, group_id)
      VALUES (v_id, v_gid) ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('id', v_id);
END $$;
REVOKE ALL ON FUNCTION public.community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[]) TO authenticated;

-- ─── Part 4: the Everyone feed includes your own posts ─────────────────────
-- A new member's feed opens on Everyone, which gave out public posts only, so
-- someone whose workouts post to followers saw an empty feed just after sharing.
-- Your own posts are now in it, for you alone. Nobody else's view changes.
-- Both bodies are 160's and 190's with only the marked lines added.

CREATE OR REPLACE FUNCTION public.community_discover_posts(
  _cursor text DEFAULT NULL, _limit int DEFAULT 20)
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
  SELECT c_ts, c_id INTO v_ts, v_id FROM public._community_cursor_parts(_cursor);

  WITH page AS (
    SELECT r AS rec, r.created_at AS created_at, r.id AS id, r.author_id AS author_id
    FROM public.community_posts r
    JOIN public.community_profiles p ON p.user_id = r.author_id
    WHERE r.status = 'visible'
      AND ((r.author_id = v_uid AND p.status <> 'suspended') OR (true -- migrate_218 own posts
      AND r.visibility = 'public'
      AND p.status = 'active'
      AND p.visibility = 'public'
      AND p.is_minor = false
      )) -- migrate_218
      AND NOT public._community_is_blocked(v_uid, r.author_id)
      AND NOT EXISTS (
        SELECT 1 FROM public.community_mutes m
        WHERE m.muter_id = v_uid AND m.muted_id = r.author_id)
      AND (v_ts IS NULL OR (r.created_at, r.id) < (v_ts, v_id))
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT v_lim
  )
  SELECT
    coalesce(jsonb_agg(jsonb_build_object(
        'post',   public._community_post_json(page.rec),
        'author', public._community_profile_card(page.author_id, v_uid),
        'my_reaction', EXISTS (
          SELECT 1 FROM public.community_reactions rr
          WHERE rr.post_id = page.id AND rr.user_id = v_uid))
      ORDER BY page.created_at DESC, page.id DESC), '[]'::jsonb),
    (array_agg(page.created_at ORDER BY page.created_at ASC, page.id ASC))[1],
    (array_agg(page.id         ORDER BY page.created_at ASC, page.id ASC))[1]
  INTO v_rows, v_lts, v_lid
  FROM page;

  RETURN jsonb_build_object(
    'posts', coalesce(v_rows, '[]'::jsonb),
    'cursor', public._community_cursor_of(v_lts, v_lid));
END $$;
REVOKE ALL ON FUNCTION public.community_discover_posts(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_discover_posts(text, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.community_feed(
  _cursor text DEFAULT NULL, _limit int DEFAULT 20,
  _scope text DEFAULT 'following', _sort text DEFAULT 'newest')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   uuid := public._community_caller();
  v_lim   int  := public._community_limit(_limit);
  v_scope text := coalesce(_scope, 'following');
  v_sort  text := coalesce(_sort, 'newest');
  v_gym   uuid;
  v_ts    timestamptz;
  v_id    uuid;
  v_n     int;
  v_rows  jsonb;
  v_lts   timestamptz;
  v_lid   uuid;
  v_ln    int;
  v_cursor text;
BEGIN
  IF v_scope NOT IN ('following', 'gym', 'groups', 'everyone')
     OR v_sort NOT IN ('newest', 'respected') THEN
    RAISE EXCEPTION USING message = 'invalid_input';
  END IF;

  -- 'everyone' is community_discover_posts' body, which never needed a
  -- Community profile (SD-04); every other scope is the Following feed's
  -- gate, unchanged.
  IF v_scope <> 'everyone' THEN
    PERFORM public._community_require_profile(v_uid, false);
  END IF;

  IF v_sort = 'respected' THEN
    SELECT c_n, c_ts, c_id INTO v_n, v_ts, v_id FROM public._community_cursor_parts3(_cursor);
  ELSE
    SELECT c_ts, c_id INTO v_ts, v_id FROM public._community_cursor_parts(_cursor);
  END IF;

  IF v_scope = 'gym' THEN
    SELECT me.gym_id INTO v_gym
    FROM public.community_profiles me WHERE me.user_id = v_uid;
  END IF;

  WITH page AS (
    SELECT r AS rec, r.created_at AS created_at, r.id AS id,
           r.author_id AS author_id, r.reaction_count AS rc,
           (CASE WHEN v_sort = 'respected' THEN r.reaction_count ELSE 0 END) AS sort_n
    FROM public.community_posts r
    WHERE r.status = 'visible'
      AND (
        -- following: today's WHERE (migrate_170 B8), unchanged.
        (v_scope = 'following'
          AND (
            r.author_id = v_uid
            OR EXISTS (
              SELECT 1 FROM public.community_follows f
              WHERE f.follower_id = v_uid AND f.followee_id = r.author_id
                AND f.state = 'accepted')
          )
          AND (
            r.visibility <> 'groups'
            OR r.author_id = v_uid
            OR EXISTS (
              SELECT 1 FROM public.community_post_groups pg
              JOIN public.community_group_members gm ON gm.group_id = pg.group_id
              WHERE pg.post_id = r.id AND gm.user_id = v_uid AND gm.state = 'member')
          ))
        -- gym: same gym_id (main or other) as the caller, show_gym on, plus own.
        OR (v_scope = 'gym'
          AND (
            r.author_id = v_uid
            OR (
              v_gym IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM public.community_profiles gp
                WHERE gp.user_id = r.author_id
                  AND (gp.gym_id = v_gym OR v_gym = ANY (gp.other_gym_ids))
                  AND gp.show_gym = true
                  AND gp.is_minor = false)
            )
          )
          AND (
            r.author_id = v_uid
            OR EXISTS (
              SELECT 1 FROM public.community_profiles ap2
              WHERE ap2.user_id = r.author_id AND ap2.status = 'active'
                AND (ap2.visibility = 'public' OR EXISTS (
                  SELECT 1 FROM public.community_follows f2
                  WHERE f2.follower_id = v_uid AND f2.followee_id = r.author_id
                    AND f2.state = 'accepted')))
          )
          AND (
            r.author_id = v_uid
            OR r.visibility = 'public'
            OR (r.visibility = 'followers' AND EXISTS (
              SELECT 1 FROM public.community_follows f
              WHERE f.follower_id = v_uid AND f.followee_id = r.author_id
                AND f.state = 'accepted'))
            OR (r.visibility = 'groups' AND EXISTS (
              SELECT 1 FROM public.community_post_groups pg
              JOIN public.community_group_members gm ON gm.group_id = pg.group_id
              WHERE pg.post_id = r.id AND gm.user_id = v_uid AND gm.state = 'member'))
          ))
        -- groups: author and caller are both 'member' of one group.
        OR (v_scope = 'groups'
          AND (
            r.author_id = v_uid
            OR EXISTS (
              SELECT 1 FROM public.community_group_members mine
              JOIN public.community_group_members theirs ON theirs.group_id = mine.group_id
              WHERE mine.user_id = v_uid AND mine.state = 'member'
                AND theirs.user_id = r.author_id AND theirs.state = 'member')
          )
          AND (
            r.author_id = v_uid
            OR EXISTS (
              SELECT 1 FROM public.community_profiles ap2
              WHERE ap2.user_id = r.author_id AND ap2.status = 'active'
                AND (ap2.visibility = 'public' OR EXISTS (
                  SELECT 1 FROM public.community_follows f2
                  WHERE f2.follower_id = v_uid AND f2.followee_id = r.author_id
                    AND f2.state = 'accepted')))
          )
          AND (
            r.author_id = v_uid
            OR r.visibility = 'public'
            OR (r.visibility = 'followers' AND EXISTS (
              SELECT 1 FROM public.community_follows f
              WHERE f.follower_id = v_uid AND f.followee_id = r.author_id
                AND f.state = 'accepted'))
            OR (r.visibility = 'groups' AND EXISTS (
              SELECT 1 FROM public.community_post_groups pg
              JOIN public.community_group_members gm ON gm.group_id = pg.group_id
              WHERE pg.post_id = r.id AND gm.user_id = v_uid AND gm.state = 'member'))
          ))
        -- everyone: community_discover_posts' predicate (migrate_160 2687).
        OR (v_scope = 'everyone' AND r.author_id = v_uid) -- migrate_218 own posts
        OR (v_scope = 'everyone'
          AND r.visibility = 'public'
          AND EXISTS (
            SELECT 1 FROM public.community_profiles dp
            WHERE dp.user_id = r.author_id
              AND dp.status = 'active'
              AND dp.visibility = 'public'
              AND dp.is_minor = false)
          )
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.community_mutes m
        WHERE m.muter_id = v_uid AND m.muted_id = r.author_id)
      AND NOT public._community_is_blocked(v_uid, r.author_id)
      -- SD-11: a suspended profile is invisible everywhere.
      AND EXISTS (
        SELECT 1 FROM public.community_profiles ap
        WHERE ap.user_id = r.author_id AND ap.status <> 'suspended')
      AND (
        CASE WHEN v_sort = 'respected'
          THEN r.created_at >= now() - interval '14 days'
               AND (v_ts IS NULL
                    OR (r.reaction_count, r.created_at, r.id) < (v_n, v_ts, v_id))
          ELSE (v_ts IS NULL OR (r.created_at, r.id) < (v_ts, v_id))
        END)
    ORDER BY (CASE WHEN v_sort = 'respected' THEN r.reaction_count ELSE 0 END) DESC,
             r.created_at DESC, r.id DESC
    LIMIT v_lim
  )
  SELECT
    coalesce(jsonb_agg(jsonb_build_object(
        'post',   public._community_post_json(page.rec),
        'author', public._community_profile_card(page.author_id, v_uid),
        'my_reaction', EXISTS (
          SELECT 1 FROM public.community_reactions rr
          WHERE rr.post_id = page.id AND rr.user_id = v_uid))
      ORDER BY page.sort_n DESC, page.created_at DESC, page.id DESC), '[]'::jsonb),
    (array_agg(page.created_at ORDER BY page.sort_n ASC, page.created_at ASC, page.id ASC))[1],
    (array_agg(page.id         ORDER BY page.sort_n ASC, page.created_at ASC, page.id ASC))[1],
    (array_agg(page.rc         ORDER BY page.sort_n ASC, page.created_at ASC, page.id ASC))[1]
  INTO v_rows, v_lts, v_lid, v_ln
  FROM page;

  IF v_sort = 'respected' THEN
    v_cursor := CASE
      WHEN v_lts IS NULL OR v_lid IS NULL THEN NULL
      ELSE v_ln::text || '|'
           || to_char(v_lts AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.USOF')
           || '|' || v_lid::text
    END;
  ELSE
    v_cursor := public._community_cursor_of(v_lts, v_lid);
  END IF;

  RETURN jsonb_build_object(
    'posts', coalesce(v_rows, '[]'::jsonb),
    'cursor', v_cursor);
END $$;
REVOKE ALL ON FUNCTION public.community_feed(text, int, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_feed(text, int, text, text) TO authenticated;

-- ─── Part 5: acceptance check (read-only) ──────────────────────────────────

DO $$
BEGIN
  IF NOT ('exerciseSets' = ANY (public._community_payload_keys('session'))) THEN
    RAISE EXCEPTION 'acceptance failed: a session post cannot carry exerciseSets';
  END IF;
  IF NOT public._community_exercise_sets_ok('{"exercises":["Row"]}')
     OR NOT public._community_exercise_sets_ok('{"exercises":["Row"],"exerciseSets":[{"id":null,"sets":3}]}')
     OR public._community_exercise_sets_ok('{"exercises":["Row"],"exerciseSets":[{"id":null,"sets":3,"weight":60}]}')
     OR public._community_exercise_sets_ok('{"exercises":["Row"],"exerciseSets":[]}') THEN
    RAISE EXCEPTION 'acceptance failed: the set count shape check is wrong';
  END IF;
  IF position('public._community_exercise_sets_ok(_payload)' IN
              pg_get_functiondef('public.community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[])'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'acceptance failed: community_create_post does not check the set counts';
  END IF;
  IF has_function_privilege('anon', 'public.community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[])', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[])', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public._community_exercise_sets_ok(jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public._community_payload_keys(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'acceptance failed: a migrate_216 function has the wrong grant';
  END IF;
END $$;
