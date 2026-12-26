# Supabase migrations — application + verification guide

> **Migration tracking is mandatory** per `CLAUDE.md` § 2 INVIOLABLE
> CONSTRAINTS, "Database schema" (the older citation to a
> "Permanent engineering rules Rule 6" section was dangling: `CLAUDE.md`
> has sections 1-4 plus DETAILED RULES, and no Rule 6). This document is
> the authoritative tracker for: migration number, purpose, applied
> locally, applied remotely, safe to re-run, rollback notes, and
> app-code dependencies. Keep this file current when adding any
> migration; an undocumented migration is not considered complete.

This is the playbook for applying the pending migrations and
proving each one landed. Run them in numeric order in the Supabase
Dashboard SQL Editor. Every migration is additive and idempotent
unless the file header says otherwise.

> **OPERATING MODEL CHANGE (founder, 2026-07-10): cloud migrations are now
> CLAUDE-RUN.** The founder connected a Supabase connector to the Claude
> session and switched application from founder-run to Claude-run. The
> production safety gate is unchanged: nothing is applied to EU-Dublin
> without the founder's exact phrase "run against production" in that
> session, given AFTER Claude has presented the audited apply list. Each
> apply is followed by a read-only re-verification of every object the
> batch should have created. On 2026-07-10, under this model, **migrations
> 101-116 were applied to EU-Dublin and verified** (17/17 object checks
> green; the prior founder-run state had stopped after 100/102's DDL, and
> the deployed telemetry allow-list predated 101). 049 and 059 were both
> excluded from that batch. **059 has since been applied** (see the
> 2026-08-10 status block and the 059 row below); **only 049 is still
> HELD**, and it stays excluded from every batch until the founder
> unholds it.
>
> **2026-08-09: migrate_131 (mesocycles.block_ledger jsonb) applied to
> EU-Dublin and verified** under the founder's staged order ("1. Let
> both adversarial reviews finish … 5. Only then run migrate_131 against
> production. 6. Verify production migration/schema"), after the four
> preconditions were re-verified in-session (both adversarial reviews
> remediated; lint + full suite green on main; strain→deload
> monotonicity executed around the MEV floor; mixed-muscle e2e
> regression green). Verification: column present (jsonb, nullable, no
> default), 11 mesocycle rows untouched (0 ledgers), migration ledger
> ordered after migrate_129/130 (both already applied 2026-08-08).
> Additive + idempotent; rollback `DROP COLUMN block_ledger`.

## CURRENT STATUS (re-derived 2026-08-10)

This is the authoritative applied-vs-pending statement for the repository.
It replaces the old pointer to `docs/CURRENT_STATUS.md` § 3, which has
carried a SUPERSEDED/CLOSED banner since 2026-07-10: a current locked
contract must not delegate its authority to a superseded audit.

- **Files in this folder: 132** (`ls supabase/migrate_*.sql | wc -l`).
  Numbering runs 001-135 with 011, 026, 082 and 083 never used and two
  files sharing the number 085 (`migrate_085_food_quality_telemetry.sql`
  and `migrate_085_notification_preferences_checkin_missed.sql`).
- **Applied to EU-Dublin production: 001-048, 050-071 and 073-131** (072 is
  the one exception below, deliberately never applied). The full sweep
  of 2026-07-27 (`docs/TASKBOARD.md`, "CLOSED (2026-07-27) - FULL
  migration sweep") checked every object each migration creates against
  the live schema and found zero missing, plus the constraint-only cases
  separately. 129 and 130 followed on the founder's 2026-08-06 GO and
  131 on 2026-08-09.
- **HELD: 049 only.** `migrate_049_drop_peak_week_plans.sql` is
  destructive and its client-side prerequisites have not landed. It must
  not be applied. See its own header and the row below.
- **156-157 APPLIED 2026-09-04** (founder's exact phrase, Claude-run via
  MCP, project `sujrylzzxcqxxfygptns`). Pre-apply audit: the live
  `record_engine_telemetry` carried migration 104's 87 names; 156 was
  checked locally to keep all 87 and add 18, and to cover every
  non-deferred client catalogue event. Post-apply verification read-only:
  - **156** all 18 new names present in the live function definition,
    EXECUTE still granted to `authenticated`, ledger 20260904082129.
  - **157** `cron.job` holds zero rows named `cascade-advance-due-users`
    (job 3, `*/15 * * * *`, had been live); `cascade_advance_due_users()`
    remains defined; ledger 20260904082135.
  - **Applied to EU-Dublin production is now 001-048, 050-071, 073-154,
    156-157.** 155 is PENDING (below: the client prerequisite is now met in
    source, pending a shipped build). 049 HELD.
    150 RETIRED.
- **155 BLOCKED on a client fix (found 2026-09-04 during the batch
  audit; APPLIED 2026-09-26, record above).** The new INSERT policy requires `sent_on` to equal the
  database's UTC date. The deployed `partner-cheer` Edge Function stamps
  UTC, but the app's own fallback insert (`src/lib/partners/service.js`,
  `insertCheerDirectly`, used when the function call fails) stamps
  `todayLocalKey()`, the LOCAL date. Around UTC midnight that fallback
  would be rejected and `normaliseCheerInsertError` would map the RLS
  rejection to "partner not active". The client fallback must stamp the
  UTC date and that build must be in users' hands before 155 runs.
  **155 update (2026-09-06, Community campaign):** the blocking client
  fallback (`insertCheerDirectly`) has now BEEN DELETED. The whole Partners
  surface was retired under SD-03
  (`docs/social-discovery-2026-09-06/40-DECISIONS.md`,
  `docs/social-discovery-2026-09-06/30-BLUEPRINT.md` section 9) on this
  branch: `src/lib/partners/` is gone, including `service.js` and its
  `insertCheerDirectly` fallback, so nothing in the client can write a
  `partner_cheers` row at all, let alone stamp a local date. The only
  writer left is the deployed `partner-cheer` Edge Function, which already
  stamps the UTC date (pinned by
  `src/lib/__tests__/partnerCheerRateBoundary.guard.test.js`).
  So 155 is unblocked ONCE a build WITHOUT Partners is in users' hands.
  Until that build ships, an older binary still on a user's phone carries
  the local-date fallback, and applying 155 before then would give those
  users the "partner not active" mapping around UTC midnight. 155 is still
  NOT APPLIED, and stays that way until the founder authorises it.
- **160 APPLIED 2026-09-07 (Community).** (Heading corrected 2026-09-11 under hostile review OJ-REV-SQL-2 F4: the table row and the 170 apply record, which verified the live objects, were already right; the body below is the pre-apply description.)
  `migrate_160_community.sql` is the complete Community schema (SD-01 to
  SD-16, blueprint section 3): fourteen `community_*` tables, all with RLS
  enabled and NO policy for anon or authenticated and all privileges revoked
  from both, plus 41 SECURITY DEFINER RPCs (`search_path = public, pg_temp`,
  EXECUTE revoked from PUBLIC and anon, granted to authenticated) which are
  the only ingress and egress (SD-14). It also widens the `consent_log`
  CHECK with `community_visibility`, widens the
  `notification_preferences` category CHECK with `community_follow` and
  `community_activity`, seeds `community_moderators` with the marketing
  admin address, and re-issues `delete_user_data()` IN FULL (migrate_154's
  body plus the Community deletes). Nothing has been applied: it waits for
  the founder's exact phrase "run against production" for the batch that
  carries it. Verification after any future apply: the acceptance check at
  the end of the file (14 tables, `rls_enabled = t`, `policy_count = 0` on
  every one; 72 functions, all `security_definer = t` with the search_path
  in `settings`; `authenticated_can_execute = t` for exactly the 41
  `community_*` RPCs and `f` for every `_community_*` helper).
- **161 APPLIED 2026-09-07 (Community connections and messaging).** (Heading corrected 2026-09-11, as 160.)
  `migrate_161_community_connections.sql` extends 160 with the
  discovery campaign's server half (`docs/social-discovery-2026-09-06/
  70-DISCOVERY-BLUEPRINT.md` section 11; SD-20 to SD-32): thirteen additive
  columns on `community_profiles` (`connect_from`, `open_to_partner`,
  `partner_prefs`, `show_programmes`, `connection_count` and the eight
  `tp_*` training-profile bands), three new tables
  (`community_connections`, `community_conversations`,
  `community_messages`) with RLS enabled, NO policy and all privileges
  revoked from anon and authenticated, and 23 SECURITY DEFINER RPCs
  (`search_path = public, pg_temp`, revoked from PUBLIC and anon, granted
  to authenticated) as the only ingress and egress. It widens three
  CHECKs, keeping every existing value: `community_activity.kind`
  (`connect_request`, `connect_accepted`), `community_reports.target_kind`
  (`message`) and `notification_preferences.category`
  (`community_message`, so the recipient's message toggle can be stored at
  all). It re-issues `_community_profile_card`, `community_get_me`,
  `community_upsert_profile`, `community_block`, `community_unfollow`,
  `community_leave` and `delete_user_data()` IN FULL. The Community rules
  move to version 2 (`docs/community-safety/COMMUNITY-RULES.md`):
  `_community_rules_version()` is the single definition, a new profile must
  accept 2, an existing profile re-accepts by sending
  `accept_rules_version` alone, and `community_connect`,
  `community_send_message` and `community_update_training_profile` raise
  `rules_outdated` until it does. It DEPENDS ON 160 and must never run
  before it; nothing has been applied, and it waits for the founder's exact
  phrase "run against production" for the batch that carries it.
  Verified twice (fresh and re-run) against a throwaway PostgreSQL 16 with
  160 applied and stubs for `auth`, `consent_log`,
  `notification_preferences`, `user_body_profile` and `partnerships`:
  idempotent, 3 tables with RLS on and zero policies, every function
  SECURITY DEFINER with the search_path pinned, `authenticated` executing
  exactly the `community_*` RPCs and no helper. Verification after any
  future apply: the acceptance check at the end of the file (3 tables,
  `rls_enabled = t`, `policy_count = 0`; the 13 columns; the 3 widened
  CHECKs carrying their new values; the function privilege table).
- **162 APPLIED 2026-09-07 (UK gym directory).** (Heading corrected 2026-09-11, as 160.)
  Seed data lives OUTSIDE the migration: the pipeline's `seed-sql.mjs`
  writes `supabase/seed_gyms_v1/` as chunked idempotent files (brands,
  postcode sectors, venues, sources; at most 1,000 rows each; GD-24),
  applied AFTER 162 on the same founder phrase, sectors before venues
  because `gyms_submit` validates a postcode against
  `gym_postcode_sectors` and refuses an unseeded sector as
  `invalid_postcode` (lead ruling 2026-09-07: correct until seeded, so
  the seed is a precondition of the add-a-gym flow, not of the build).
  `migrate_162_gym_directory.sql` ships the UK gym master database
  (founder brief 2026-09-06, `docs/gym-database-2026-09-06/
  20-BLUEPRINT.md`, GD-01 to GD-17) as infrastructure under Community
  (GD-01), schema only, no venue rows: seven new tables --
  `gym_brands`, `gym_venues` and `gym_postcode_sectors` are
  `global_read_only` (RLS on, exactly one SELECT policy for
  `authenticated`, the same disposition `exercises`/`foods` carry);
  `gym_venue_sources`, `gym_venue_history`, `gym_submissions` and
  `gym_reports` are `rpc_only` (RLS on, no policy, all privileges
  revoked from anon and authenticated). Two additive
  `community_profiles` columns (`gym_id`, `other_gym_ids`, capped at
  3) plus a trigger that derives `gym_key`/`gym_label` from `gym_id`
  the moment it is set (GD-14), so `community_gym_summary` and Find
  people's 'gym' mode need no change to find its members. Eleven new
  SECURITY DEFINER RPCs (`search_path = public, pg_temp`, revoked from
  PUBLIC and anon, granted to authenticated only): five reads
  (`gyms_search`, `gyms_near`, `gyms_in_place`, `gyms_get`,
  `gyms_suggest`), three write-throughs (`gyms_submit`,
  `gyms_confirm_submission`, `gyms_report`), two moderator actions
  (`gyms_review_submission`, `gyms_review_report`, both writing
  `gym_venue_history`) and `community_set_gyms`.
  `community_gym_summary` and `community_gym_suggest` (both declared
  in migrate_161) are RE-ISSUED here, CREATE OR REPLACE, so a
  `gym:<uuid>` key resolves its label and venue fields from
  `gym_venues` while the legacy `<area fold>:<gym fold>` free-text key
  keeps its exact 161 path; `community_gym_suggest` keeps its exact
  signature and delegates its matching to `gyms_suggest`.
  `delete_user_data()` is re-issued IN FULL a third time to anonymise
  `gym_submissions.submitter_id` and `gym_reports.reporter_id` (the
  submission/report content survives, the same posture
  `community_reports.reporter_id` already has). It DEPENDS ON 160 and
  161 and must never run before them; nothing has been applied, and it
  waits for the founder's exact phrase "run against production" for
  the batch that carries it. Verified twice (fresh and re-run) against
  a throwaway PostgreSQL 16 with 160 and 161 applied and stubs for
  `auth`, `consent_log`, `notification_preferences`,
  `user_body_profile` and `partnerships`: idempotent, 7 tables with the
  disposition-exact RLS/policy counts (1 for the three
  `global_read_only` tables, 0 for the four `rpc_only` ones), every
  function SECURITY DEFINER with the search_path pinned,
  `authenticated` executing exactly the eleven client RPCs and no
  helper. A full functional smoke test (search by token and by brand
  alias, near, in-place, get, suggest, submit with a duplicate hit,
  confirm-by-a-second-distinct-user flipping the venue open, two
  distinct reports flipping `needs_review`, a moderator resolving the
  report, `community_set_gyms` round-tripping through the sync
  trigger, `community_gym_summary` resolving a `gym:<uuid>` key with
  venue fields, `community_gym_suggest` delegating to `gyms_suggest`,
  a non-moderator refused on the review RPC, and `delete_user_data`
  anonymising `submitter_id`) passed end to end. Verification after any
  future apply: the acceptance check at the end of the file (7 tables,
  `rls_enabled = t` with the disposition-exact `policy_count`; the 2
  columns; the function privilege table).
- **163 APPLIED 2026-09-07 (Community place + finder).** (Heading corrected 2026-09-11, as 160.)
  `migrate_163_community_place_and_finder.sql` (community product audit
  2026-09-07, `docs/community-product-audit-2026-09-07/
  30-IMPLEMENTATION.md` section 1.1, `20-JUDGEMENT.md` section 7). Five
  additive `community_profiles` columns (`place_key`, `place_label`,
  `place_lat`, `place_lng`, `place_kind`, capped to `('outward','town')`)
  plus an index. Two new SECURITY DEFINER RPCs granted to `authenticated`
  only: `gyms_place_centroid` (resolves a postcode or town to its public
  centroid without searching) and `community_set_place` (stores a chosen
  place, always at outward/town coarseness, never a device coordinate).
  `gyms_search` and `community_find_people` are DROPped and re-created
  with a new trailing parameter each (`_radius_m`, `_filters`) -- a
  different argument count is a different signature to Postgres, so the
  DROP-by-name pattern already used in `migrate_114_food_entry_weight_
  state.sql`/`migrate_116_food_library_pull_micros.sql` is reused rather
  than risking a stale duplicate overload. `gyms_search` also gains a
  server-resolved postcode centroid + radius union, an
  `operator_unconfirmed` field/tie-break, region/local-authority/country
  fields, and (`09-gym-journey-tests.md` Finding S1) a leftover-token
  fuzzy sort key so a brand+town typo is not silently excluded by the
  40-candidate cap. `gyms_near` gains the same `operator_unconfirmed`
  tie-break, an 80,468 m (50 mile) radius clamp and a `truncated` flag.
  `gyms_get`/`gyms_in_place` gain region/local-authority/country.
  `gyms_submit` is re-issued with a stripped-Jaccard duplicate check
  (Finding D2, measured 53.0%/94.7% miss rates on the real catalogue for
  the two thresholds) that strips the candidate's own brand-alias words,
  the outward code and the literal "uk" from both sides before comparing,
  closing the tokenizer asymmetry between the pipeline's `tokens` column
  and a fresh submission's tokens. `community_set_gyms` and
  `community_upsert_profile` are re-issued to backfill a missing place
  from the caller's main gym's town (never overwriting an explicit
  choice). `_community_profile_card` is re-issued (adds `place_label`,
  `age_band`, `can_connect`). `community_find_people` gains combinable
  hard filters (scope, place band, partner-only, days, time bands,
  styles, goal, experience band, age band), a keyset cursor over
  (score, last_active_at, user_id), a 1,000-row scan cap with
  `count`/`count_truncated`, muted/connect-from exclusions and the SD-28
  fallback for a thin first page. `community_suggested_people` gains the
  same muted exclusion. `community_report` accepts
  `target_kind = 'message'` (the sender is the owner; either party to the
  conversation may report; a closed conversation's messages stay
  reportable). `gyms_submit`'s duplicate check also gains the GD-06 brand
  signal (`_gyms_name_brand_id`): the submitted name's own brand, matched
  against a candidate sharing that brand AND the same postcode unit, or
  that brand AND the same sector within 150 m of a candidate's REAL
  (non-sector-fallback) coordinate, is a merge regardless of the stripped-
  Jaccard score (GD-06's own "brand 3 + postcode-unit 2 = 5, merge >= 5").
  `community_moderation_queue` is re-issued (previously untouched since
  160) to add a `'message'` content-preview branch -- the first 200
  characters of the reported message plus its conversation id, so a
  moderator sees what was actually reported instead of falling into the
  profile-lookup ELSE branch with a message id. `delete_user_data()`
  needs no re-issue -- every new column lives on `community_profiles`,
  already deleted whole-row, and no new table is created. DEPENDS ON 160,
  161 and 162. Rollback: drop the five columns and the new/re-issued
  functions this file names (see the file header), then re-apply 160
  (`community_suggested_people`/`community_report`/`community_moderation_
  queue`, never touched by 161 or 162) and 162 (everything else this file
  re-issues) to restore their pre-163 function bodies (CREATE OR REPLACE
  means the LATEST definition wins until a later file replaces it again
  -- there is no automatic revert). Not yet
  verified against a live database in this lane (no Supabase access from
  this build lane); verification after any future apply is the acceptance
  check at the end of the file (the 5 columns; the function privilege
  table for every `gyms_*`/`_gyms_*` name and the re-issued
  `community_*`/`_community_*` names) plus the guard tests in
  `src/__tests__/migrate163.rpcOnly.guard.test.js`.
- **164 APPLIED 2026-09-07 (Community final gap closure).** (Heading corrected 2026-09-11, as 160.)
  `migrate_164_community_gap_closure.sql` (community product audit
  2026-09-07, `docs/community-product-audit-2026-09-07/40-GAP-CLOSURE.md`
  section 1 decision table and section 2). Programme-social retirement:
  EXECUTE revoked from PUBLIC, anon AND authenticated on all nine
  programme RPCs (`community_publish_programme`,
  `community_unpublish_programme`, `community_discover_programmes`,
  `community_search_programmes`, `community_get_programme`,
  `community_record_programme_use`, `community_programme_people`,
  `community_set_show_programmes`, `community_my_programmes`); the
  fourteen `community_programmes`/`community_programme_uses` etc. tables
  are NOT dropped (they hold no rows). `community_find_people`,
  `community_suggested_people`, `community_dimension`, `community_comment`
  and `community_report` re-issued without the programme signal, tiles or
  target kind (`community_dimension` keeps `programme` a valid `_kind` but
  always renders the empty page). Two additive `community_profiles`
  columns (`show_gym`, `show_place`, both default true) plus
  `community_set_show_gym`/`community_set_show_place`;
  `_community_profile_card` and `community_find_people` re-issued so a
  hidden gym/place is never surfaced or used as a match signal for anyone
  but the owner. `community_search_people` re-issued: case-folded
  SUBSTRING display-name match (was word-prefix), up to 40 candidates.
  `community_list_followers(_cursor, _limit)` added, a self-only wrapper
  over the existing `community_list_follows`. `community_my_status()`
  added: `{status, reason_class, since}` for the caller only.
  `community_messages` gains `ref_payload jsonb`; its `ref_kind` CHECK
  widens to add `'session'`. `community_send_message` DROPped and
  re-created with a new trailing `_ref_payload jsonb` parameter, accepting
  a validated `{day, time_band, gym_id}` session proposal.
  `community_respond_session(_message_id, _accept)` added: party-checked,
  once only, recorded on the same message's `ref_payload`.
  `_community_message_json` re-issued to render a session ref plus the
  gym's display name from `gym_venues`. `notification_preferences` gains
  `quiet_start`, `quiet_end` (minutes from midnight) and `tz`, stored on
  one sentinel row per user (`category = 'quiet_hours'`, added to that
  table's category CHECK); `community_set_quiet_hours(_start, _end, _tz)`
  added. `supabase/functions/community-notify/index.ts` and
  `supabase/functions/community-public/index.ts` updated alongside this
  migration (removes the `programme_used` notification kind and the
  `programme` public-page kind; holds a push for a projected quiet
  window). DEPENDS ON 160, 161, 162 and 163. Rollback: see the file
  header. Not yet verified against a live database in this lane (no
  Supabase access from this build lane); verification after any future
  apply is the acceptance check at the end of the file plus the guard
  tests in `src/__tests__/migrate164.rpcOnly.guard.test.js`.
- **165 APPLIED 2026-09-07 (Community boards, consistency counters and
  groups).** (Heading corrected 2026-09-11, as 160.) `migrate_165_community_boards_groups.sql`
  (community product audit 2026-09-07, `docs/community-product-audit-
  2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md` sections 1-3 and 6,
  `40-GAP-CLOSURE.md` sections 4-5). Nine additive `community_profiles`
  columns: eight device-computed consistency counters
  (`c_sessions_week`, `c_sessions_month`, `c_weeks_streak`,
  `c_planned_pct_4w`, `c_consistent_weeks_12w`, `c_trained_days_week`,
  `c_last_trained_day`, `c_updated_at`) plus `share_consistency boolean
  default false`. `community_update_training_profile` re-issued to
  accept the counters only when `share_consistency` is sent true, nulling
  every counter and the toggle otherwise; a minor never gets one stored.
  `community_board(_scope, _scope_key, _window, _cursor, _limit, _today)`
  added: four scopes (gym/following/group/everyone), three windows
  (week/month/consistency), ranked over the whole eligible set so an
  off-page caller's own rank is correct, keyset paged, rate rail 120 per
  hour like `community_find_people`. Three new tables, `community_groups`,
  `community_group_members`, `community_group_invites`, all RLS-enabled
  with NO anon/authenticated policy and ALL privileges revoked from both
  (SD-14); sixteen new RPCs (`community_group_create/_update/_close/_join/
  _leave/_invite/_invite_link/_accept_invite/_approve/_remove/_promote/
  _list_mine/_get/_members/_search`, `community_group_feed`); minors
  refused everywhere a group is joined, created or administered; the last
  admin cannot leave or be removed without promoting a successor. Widens
  `community_activity.kind` (`group_request`, `group_accepted`,
  `group_invited`, riding the existing `community_follow` notification
  category) and `community_reports.target_kind` (`group`).
  `community_report` and `community_moderation_queue` re-issued (group
  owner = creator; preview = name + blurb). `delete_user_data()` re-issued
  in full (latest body carried forward from migrate_162) with two-sided
  group deletes and the promote-or-close rule.
  `supabase/functions/community-notify/index.ts` updated to prove and
  push the three group kinds from the membership/invite row. DEPENDS ON
  160, 161, 162, 163 and 164. Rollback: see the file header. Not yet
  verified against a live database in this lane (no Supabase access from
  this build lane); verification after any future apply is the acceptance
  check at the end of the file plus the guard tests in
  `src/__tests__/migrate165.rpcOnly.guard.test.js`.
- **198 WRITTEN, NOT APPLIED (2026-10-17, member email).** `migrate_198_member_email.sql` is in the folder and NOT in production; it needs the founder's exact phrase "run against production 198". Until then the two edge functions `member-email-admin` and `member-email-public` must not be deployed (every call would fail on the missing tables). Read-only checks made while writing it (2026-10-17): `_community_consistency_withheld(uuid)` is owned by postgres with EXECUTE for postgres and service_role only, so the new SECURITY DEFINER functions (owned by postgres) can call it; `marketing_email_optout` has only its primary key on `user_id` (no constraint blocks the unsubscribe insert); `marketing_admins` holds lower-case emails; pgcrypto lives in `extensions`. The only secret the founder sets is `RESEND_API_KEY`.
- **199 WRITTEN, NOT APPLIED (2026-10-17, member email v2).** `migrate_199_member_email_v2.sql` is in the folder and NOT in production; it needs 198 applied first and the founder's exact phrase "run against production 199". Until then `member-email-runner` and `member-email-webhook` must not be deployed, and the v2 actions of `member-email-admin` and `member-email-public` fail on the missing objects. Read-only checks made while writing it (2026-10-17): pg_cron 1.6.4 installed; pg_net available, not installed (199 installs it); `workouts.started_at` is timestamp without time zone in a UTC session; `users_profile` is keyed by `id`; `community_profiles.status` is active, restricted or suspended; storage holds only `exercise-demos` and `marketing-assets`, and the only storage policy is marketing-assets' authenticated list. The migration generates `runner_secret` itself; the founder sets `RESEND_WEBHOOK_SECRET` and adds the webhook URL in Resend. Proved on a local PostgreSQL 16 harness (stubs for pg_cron, pg_net and storage): 198 then 199 applied, 199 applied again, the acceptance block passed both times, the secrets and an edited setting unchanged by the re-run, one cron job whose command holds no secret.
- **200 APPLIED 2026-10-20 03:55:09 UTC (growth telemetry).** Founder phrase "run against production 200 201"; `apply-named-sql.yml` run 13 from main 807661b2; tracked in `claude_schema_migrations`; verified read-only. GROWTH_TELEMETRY is on from build 3.2.0. Proved on a local PostgreSQL 16 harness: applied twice, 145 catalogue rows, the views and the purge run. It adds the event catalogue, a 4 KB payload cap on `record_engine_telemetry`, the batch RPC, `app_releases`, a six-month purge by server receipt time (pg_cron `engine-telemetry-purge`), service-role-only views and `telemetry_weekly_digest(weeks)`.
- **203 APPLIED 2026-10-21 02:46:54 UTC (free for life on completion).** Founder phrase "run against production 203"; `apply-named-sql.yml` run 14 from main 40507ed; tracked in `claude_schema_migrations`. Checked first, read-only: 201 applied, no 203 row, 0 challenges, 0 grants, no grant function. Verified read-only afterwards: `gym_challenge_join` no longer writes `free_for_life_grants`; `gym_challenge_grant_free_for_life(uuid)` is SECURITY DEFINER on `public, pg_temp`, executable by service_role only (not anon, not authenticated); `gym_challenge_close` calls it after freezing scores; 0 grants. Free for life is now written at close for non-withdrawn, non-minor entrants with a final score of 50 or more.
- **201 APPLIED 2026-10-20 03:55:14 UTC (gym challenge).** Founder phrase "run against production 200 201"; `apply-named-sql.yml` run 13 from main 807661b2; tracked in `claude_schema_migrations`; verified read-only. No challenge exists until the founder creates one. Proved on a local PostgreSQL 16 harness (`docs/gym-challenge-2026-10-19/sql-test`, stubs for pg_cron and the Community helpers): applied twice, then a scripted month with every scoring, safety, minor, withdrawal, close and draw case checked against hand-worked values. Founder operations: section "Gym challenge operations" below. 
- **194 AND 195 APPLIED 2026-10-16, 21:01:33 and 21:05:44 UTC (founder, verbatim: "run against production 194 195", given again after the files were revised by the Wave 4 review; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`; 049 stays HELD).** Checked first, read-only: the latest tracking row was 193, no row for 194 or 195, neither `food_entries.note` nor `custom_foods.portions_json` existed, one `food_sync_push` (md5 of its definition `277d01b400a122f6276183b6ee096a1c`), and the scratch table `public.claude_apply_scratch` was still present. Each file was split locally at line boundaries into pieces of at most 5,000 bytes with a manifest of per-piece md5s: 194 (md5 `e5de88b4bbec78d3f388439b9374239e`, 13,415 bytes) as three, 195 (md5 `67a85178162e8855b8970f80febaff7f`, 22,802 bytes) as five; each piece was inserted as `convert_from(decode(<base64>), 'UTF8')` with its md5 and byte length returned by the same statement and matched first time; each file's DO block re-checked the piece count, the whole-file md5 and length and the absence of a tracking row before `EXECUTE`, and inserted the tracking row in the same transaction. 194 first, verified, then 195 (whose own guard requires 194). Verified read-only afterwards: `food_entries.note` text, nullable, no default; `custom_foods.portions_json` jsonb, nullable; one `food_sync_push`, SECURITY DEFINER, `search_path=public`, executable by authenticated and not by anon; its body carries 194's note handling, 195's portions, custom_foods `updated` and `deleted`, the tombstone condition `WHERE custom_foods.deleted_at IS NULL`, and the food_entries update as a plain UPDATE; no rows changed (17 food entries, 0 custom foods, none with a note or portions). The scratch table `public.claude_apply_scratch` was DROPPED at 21:06 UTC. `FOOD_ENTRY_NOTE_PUSH` and `CUSTOM_FOOD_PORTIONS_PUSH` are turned on in this landing (the guards re-pinned); builds before 2.18.0 push neither key and are unaffected.
- **192 AND 193 APPLIED 2026-10-15, 15:37:42 and 15:37:46 UTC (founder, verbatim in one message: "run against production 192." then "against production 193."; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`; 049 stays HELD).** Checked first, read-only: no tracking row for either existed (the latest was 191), the `community_posts` status CHECK was the two-value one, `record_engine_telemetry` did not list `structure_refused`, no post was withheld and no flag was open, and the scratch table `public.claude_apply_scratch` was still present from the 189 to 191 batch (25 rows). 192 (md5 `a083de429d8bc93cab62c757a57bf44c`, 11,409 bytes) ran as two chunks (5,974 and 5,435 bytes); 193 (md5 `e877bf22dcbf007bb826443af9dc74f3`, 5,804 bytes) as one. Each chunk was inserted as `convert_from(decode(<base64>), 'UTF8')` with its md5 and byte length returned by the same statement and matched first time; each file's DO block re-checked the chunk count and the whole-file md5 and length before `EXECUTE` and inserted the tracking row in `claude_schema_migrations` in the same transaction; both files' acceptance blocks ran inside the apply. Verified read-only afterwards: the CHECK is `status = ANY ('visible','hidden','withheld')`; `_community_apply_flag_withhold(uuid)` is SECURITY DEFINER on `public, pg_temp`, executable by neither anon nor authenticated; `ed_flag_push` is SECURITY DEFINER, executable by authenticated and not anon, and its live body calls the helper (md5 moved from `8a6b97dc585591162d8d7b5efb1c6468` to `4b9132634b83b1e35edb0991300bdd7a`); `record_engine_telemetry` lists `structure_refused`, executable by authenticated and not anon; zero posts withheld and zero open flags (the one-off DO block had nothing to do); sweep of the 183 functions named `community_*`, `_community_*`, `ed_flag_push` and `record_engine_telemetry`: none missing SECURITY DEFINER or the pinned `search_path`, none executable by anon. The scratch table was again NOT dropped: the connector timed out on `DROP TABLE IF EXISTS public.claude_apply_scratch;` (a statement it holds for confirmation in this non-interactive session); it holds only already-applied SQL text (28 rows), RLS on, no client grants, to be dropped at the next interactive apply. `STRUCTURE_REFUSED_TELEMETRY` is turned on in this landing. With 192 live, a flag raised by any device on a build carrying the ED-flag push withholds that person's automatic posts server-side and a clear restores them.
- **189, 190 and 191 APPLIED 2026-10-08, 10:40:23, 10:45:59 and 11:16:42 UTC (founder: "Deploy all and run all migrations remaining against production", 2026-10-08; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`; 049 stays HELD by the earlier founder order).** Checked first, read-only: no tracking row for any of the three existed (the latest was 188), `workout_sets.entry_typed` did not exist, `community_feed` had only its migrate_170 two-argument signature, and no scratch table was left over. 189 (md5 `721101238d32e6655f0d17b2299fe0f5`, 6,598 bytes) ran as two chunks; 190 (md5 `7915a13dab4d2139b20514d09a438be4`, 22,132 bytes) as four; 191 (md5 `46e31818ef08b26fd159efe37efe58e2`, 78,096 bytes) as fourteen, chunk 12 of it assembled from five pieces after the connector twice stored it three bytes short at a box-drawing run (corrected in place with a `regexp_replace` to the file's exact run of 57 and re-verified). Every chunk was inserted into `public.claude_apply_scratch` (RLS on, every privilege revoked from PUBLIC, anon and authenticated) as `convert_from(decode(<base64>), 'UTF8')` and its md5 and length read back against the local file; each file's DO block re-checked the chunk count and the whole-file md5 before `EXECUTE`, inserted the tracking row in `claude_schema_migrations` in the same transaction, and 191's own acceptance block passed inside that apply. Verified read-only afterwards: 189, `workout_sets.entry_typed` is `boolean`, nullable, no default (ENTRY_TYPED_PUSH flipped on in this landing, `src/lib/sync/featureFlags.js`, guard re-pinned); 190, exactly one `community_feed(text, integer, text, text)` signature, executable by authenticated and not by anon; 191, the three new tables (`community_presence`, `community_group_messages`, `community_challenges`) with RLS on, four new columns, `community_group_message_recipients` executable by service_role and not by authenticated, `community_me` carries `show_training_now` and the hub `training_now`; sweep of 194 functions named `community_*` or `_community_*`: none missing SECURITY DEFINER or the pinned `search_path`, none executable by anon. The scratch table `public.claude_apply_scratch` was NOT dropped: the connector refuses a DROP (and a DELETE) in this non-interactive session as a statement needing confirmation; it holds only the already-applied SQL text, RLS on, no client grants, and is to be dropped at the next interactive apply (`DROP TABLE IF EXISTS public.claude_apply_scratch;`).
  - **Edge function `community-notify` deployed as version 5, 2026-10-08 11:23:10 UTC** (`verify_jwt` true, entrypoint `functions/community-notify/index.ts` plus `functions/_shared/boundedJson.ts`, through the connector's deploy tool, under the same founder order). Adds the `group_message` server fan-out (needs 191, applied first) and `kind`, `post_id` and `group_id` in the push data. The live source was fetched back and compared to the repo files: IDENTICAL (md5 `f0686502807e58f48d7e04335bdc46ac` / 49,332 bytes and `ea41797722cdef271342818c0e0d7ba2` / 1,764 bytes).
  - **Edge function `community-public` deployed as version 4, 2026-10-08 11:25:37 UTC** (`verify_jwt` false as before, entrypoint `index.ts`). Per-item link previews (Stage 3, 3f). Version 3, deployed 11:24:12 UTC, carried the file's one non-ASCII rule line one character short and was replaced two minutes later by version 4 with the line at the file's exact length; the fetched-back source was compared to the repo line by line (an md5 could not be taken because the connector returned the 13,577-byte source inline rather than as a file).
- **188 APPLIED 2026-10-05 11:14:30 UTC (founder: "run against production: 188", 2026-10-05; Claude-run through the Supabase connector, project `sujrylzzxcqxxfygptns`).** Checked first, read-only: `public.programmes` existed, `plan_facts` did not, no tracking row for 188 existed (the latest was 187) and no scratch table was left over. The file's only statement that changes anything, `ALTER TABLE public.programmes ADD COLUMN IF NOT EXISTS plan_facts jsonb;`, ran verbatim inside one DO block with the tracking row in `claude_schema_migrations`, one transaction (the file is two lines of SQL, so the chunked scratch-table path for long files was not needed). Verified read-only: `programmes.plan_facts` is `jsonb`, nullable, no default; no row carries facts (no backfill, as the file says). The app's push of the column (`PLAN_FACTS_PUSH`, src/lib/sync/featureFlags.js) is turned on in the landing after this apply.
- **187 APPLIED 2026-09-27 15:59:47 UTC (founder: "run against production: 187", 2026-09-27; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`).** Checked first, read-only: the live `community_create_post` body was still 178's (md5 `b191d7b339bf4e9b25d55c65902e5c91`, 11,821 characters), no scratch table was left over and no tracking row for 187 existed. Three chunks (5,999 / 5,998 / 5,478 bytes; md5 `614bb17382af3e789a7db0ca14eb6557`, `7506b9c3bbaa7cb68b433d0fba50ad41`, `1cd51c21bcd1cdbee39f9d8431425384`) inserted into the scratch table `public.claude_apply_scratch` (RLS on, every privilege revoked from PUBLIC, anon and authenticated) as `convert_from(decode(<base64>), 'UTF8')`, each md5 and length read back and matched first time; one DO block re-assembled them, re-checked the chunk count and the whole file `1c411bfc117a7d7f3cf1f885a6300342` / 17,475 bytes, executed it and inserted the tracking row in the same transaction; the file's acceptance block passed; scratch table dropped 16:00:00 UTC. Verified read-only: the live body is md5 `2f575d71774655d4675a5f4521f6e5fb` / 12,167 characters, exactly the file's function body; the `everyone` reading sits before the visibility check; the automatic-post rule (`WHEN 'everyone' THEN 'public'`) and the minor rule are unchanged; one signature, `community_create_post(text, jsonb, text, uuid, text, boolean, text, uuid[])`, SECURITY DEFINER, VOLATILE, `search_path=public, pg_temp`, executable by authenticated and not by anon. Sweep: 175 functions named `community_*`, `_community_*`, `gyms_*` or `ed_flag_push` in `public` (unchanged); none missing SECURITY DEFINER or the pinned `search_path`; none executable by anon. The Community rules half of the same report is not a server change: the accepted rules version is the person's consent record and is never changed on their behalf (one of the two profiles is behind, the founder's own; it is accepted on the phone).
- **155 APPLIED 2026-09-26 (founder: "run against production: 155", after confirming the build without Partners has long been in users' hands; Claude-run through the Supabase connector under the checksum protocol).** One chunk, `eea54781f8821d5580419262f1a7b90e` / 1,350 bytes, verified in the scratch table and again inside the executing DO block; the file's own `BEGIN;` and `COMMIT;` lines were removed inside that block before EXECUTE (a DO block is already one transaction and cannot run transaction commands); tracking row inserted; scratch table dropped. Verified read-only: policy "Sender writes own cheers" on `partner_cheers` is INSERT for authenticated with `sent_on = ((now() AT TIME ZONE 'UTC'))::date`, the sender check and the active-partnership check. Only 049 remains HELD.
- **186 APPLIED 2026-09-26 18:44:15 UTC (founder: "Run all against production", 2026-09-26; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`).** Four chunks (5,971 / 5,986 / 5,963 / 2,823 bytes) inserted into the scratch table `public.claude_apply_scratch` (RLS on, every privilege revoked from PUBLIC, anon and authenticated) as `convert_from(decode(<base64>), 'UTF8')`, each md5 and length read back and matched; the whole file `3557de002033efb8add321bbe3db1267` / 20,743 bytes re-checked inside the executing DO block before EXECUTE; the file's acceptance block passed; tracking row inserted; scratch table dropped. Verified read-only: the new-profile `share_sessions` fallback is off (`v_share_sessions := false;` in the live body), `community_upsert_profile(jsonb, boolean)` executable by authenticated and not by anon. "All" meant 186: 155 still waits for a build without Partners in users' hands (the founder is told to say when it is live), and 049 stays HELD (it drops a live table).
- **184 AND 185 APPLIED 2026-09-26, 13:49 and 13:50 UTC (founder phrase "run against production" given 2026-09-26, with "Make the decisions that bring the absolute best product for end users"; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`).** Order run: 184, then 185, as both files require. Method as the 176 to 183 batch: each file split locally at line boundaries into chunks of at most 6,000 bytes with a manifest of per-chunk md5s; each chunk inserted into a scratch table `public.claude_apply_scratch` (RLS on, every privilege revoked from PUBLIC, anon and authenticated; created for this batch and DROPPED at the end, 13:51 UTC) as a dollar-quoted literal, the long box-drawing rule lines rebuilt with `repeat()` so no count could drift, and its md5 and byte length read back and compared to the manifest before going on (every chunk matched first time); then one `DO` block re-assembled the chunks in order, compared the whole file's md5 and byte length to the manifest inside the block and only then executed it; then the tracking row in `claude_schema_migrations` (columns `filename`, `applied_at`); then read-only verification. Both acceptance blocks passed.
  - **Pre-apply read (read-only, 13:45 UTC):** `share_sessions` default `false`, `sessions_audience` default `'followers'`; two profiles, exactly the two the 185 header records (`alland` off/followers, `allan` on/followers, both adults by the stored flag and a fresh `_community_minor`); neither 184 change live; no scratch table present.
  - **184** 13:49:56 UTC, five chunks, whole file `d8389c40349001b8c304c8ca843550fd` / 27,476 bytes. Verified: `share_sessions` default `true` and `sessions_audience` still `'followers'` (the narrow backstop, on purpose); `community_upsert_profile(jsonb, boolean)` the only overload, carrying the ON fallback, the minor-aware audience fallback and the kept minor refusal of `'everyone'`; `community_get_me()` returns `share_sessions` and `sessions_audience`; both SECURITY DEFINER, VOLATILE, `search_path=public, pg_temp`, executable by authenticated and not by anon.
  - **185** 13:50:46 UTC, one chunk, whole file `49898f45b38fbd2c945e23e558056801` / 5,723 bytes. Verified: `alland` and `allan` both on/everyone, neither a minor; no pre-default profile left off; no minor wider than followers.
  - **Sweep after the batch:** 175 functions named `community_*`, `_community_*`, `gyms_*` or `ed_flag_push` in `public` (the same count as after 183); none missing SECURITY DEFINER or the pinned `search_path=public, pg_temp`; none executable by anon. `claude_schema_migrations` carries rows 184 and 185.
- **176 TO 183 APPLIED 2026-09-24, 14:04 to 15:33 UTC (founder phrase "run against production: 176, 177, 178, 179, 180, 181, 182, 183" given 2026-09-24, with "for all questions, take the action that brings the best product"; Claude-run through the Supabase connector under the checksum protocol, project `sujrylzzxcqxxfygptns`).** Order run: 179, 176, 177, 178, 180, 181, 182, 183 (176 before 180, as Part 0 of both files requires; 179 first and alone). Method, per file: the file split into 6,000-byte chunks locally with a manifest of per-chunk md5s; each chunk inserted into a scratch table `public.claude_apply_scratch` (RLS on, every privilege revoked from PUBLIC, anon and authenticated; created for this batch and DROPPED at the end, 15:35 UTC) as `convert_from(decode(<base64>), 'UTF8')`, its md5 and byte length read back and compared to the manifest before going on; then one `DO` block re-assembled the chunks in order, compared the whole file's md5 and byte length to the manifest inside the block and only then executed it; then the tracking row in `claude_schema_migrations`; then read-only verification. Every acceptance block (each file ends in one that raises on failure) passed.
  - **179** 14:04:25 UTC, one chunk `e5c5bceaa83268594870af742a1f1a94` / 3,607 bytes. Verified: RLS enabled on `claude_schema_migrations` and `claude_seed_files`, no anon or authenticated grants on either.
  - **176** 14:14:14 UTC, four chunks, whole file `d3310ad2e14c2888f6adc118b07fd75a` / 20,326 bytes. Verified: the three marked changes live in the three functions, each executable by authenticated and not by anon.
  - **177** 14:33:10 UTC, three chunks, whole file `0399fd9f69f4e4a146ad2f335c17993a` / 16,577 bytes. Verified: `community_respect_all` returns the `recipients` key and `community_group_join` the `admin_ids` key.
  - **178** 14:33:13 UTC, six chunks, whole file `1d88be8baec6219a9ff10397d6abdce9` / 30,396 bytes. Verified: `community_posts_kind_check` carries `'note'`, `_community_payload_keys` has the note branch, `community_create_post` calls `_community_payload_has_blocked_term`, which no client role can execute.
  - **180** 15:13:22 UTC, fifteen chunks, whole file `91cf47e9d27eea4a19ed414ae6a83d7a` / 84,502 bytes. Part 0 passed because 176 was already live. Verified: `_community_ed_flag_open`, `_community_calm_mode_on` and `_community_consistency_withheld` present, STABLE, SECURITY DEFINER on the pinned search_path, executable by no client role; the live bodies of all six readers call `_community_consistency_withheld`; `community_update_training_profile` calls `_community_ed_flag_open(v_uid)`; the five client RPCs executable by authenticated and not by anon; open ED-pattern flags in the cloud table at apply: 0.
  - **181** 15:23:26 UTC, three chunks, whole file `9ac736c2e337acbdc88dfd08541e29c6` / 13,982 bytes. Chunk 2 was first inserted with one extra box-drawing character in a rule line (a transcription miscount: 6,003 bytes for 6,000), caught by the per-chunk md5 check, corrected in place with one targeted UPDATE and re-verified against the manifest before the whole-file check; nothing executed until every chunk matched. Verified: `gyms_pending_submissions` and `gyms_pending_reports` present, STABLE, SECURITY DEFINER on the pinned search_path, gated on `community_is_moderator()`, executable by authenticated and not by anon.
  - **182** 15:30:13 UTC, three chunks, whole file `ebc724923b8155be65c84363024d4523` / 16,177 bytes. Verified: `ed_flag_push(uuid, timestamptz, timestamptz, text)` present, VOLATILE, SECURITY DEFINER on the pinned search_path, executable by authenticated and not by anon, its body scoped `WHERE user_id = v_uid AND id = _id`, `FOR UPDATE`, `ON CONFLICT (user_id, id) DO NOTHING`, no signals parameter; the only policy left on `ed_pattern_flags` is "Users can read own ed_pattern_flags"; anon and authenticated cannot INSERT, UPDATE or DELETE the table and authenticated can still SELECT it (the pull); open flags at apply: 0. The ED arm of 180 and both edge functions' ED gates go live the moment a device on a build carrying the push raises a flag; no such build has shipped yet.
  - **183** 15:33:13 UTC, two chunks, whole file `2b51f2c589f75a856fa6c69e7d27eccf` / 7,657 bytes. Verified: `community_dimensions_me(text)`, `gyms_in_place(text, integer)` and `community_gym_suggest(text, text)` executable by neither anon nor authenticated; `gyms_near(double precision, double precision, integer, integer)` still executable by authenticated.
  - **Sweep after the batch:** 175 functions named `community_*`, `_community_*`, `gyms_*` or `ed_flag_push` in `public`; none missing SECURITY DEFINER or the pinned `search_path=public, pg_temp`; none executable by anon. `claude_schema_migrations` carries rows 176 to 183.
  - **Edge function `community-notify` redeployed as version 4, 2026-09-24 15:38 UTC** (`verify_jwt` true, entrypoint `functions/community-notify/index.ts` plus `functions/_shared/boundedJson.ts`, through the connector's deploy tool). Version 3 (2026-09-11) lacked two landed changes: the note-Respect push copy (item 5, F10, `55937478`) and the `group_accepted` proof's `joined_at` recency bound (item 9, R-02, `c10b85f0`). The live source was fetched back after the deploy and compared to the repo files (md5 `94a4f00574f4add915b7d9ea76108e6c` / 41,693 bytes and `ea41797722cdef271342818c0e0d7ba2` / 1,764 bytes): IDENTICAL, both md5s matched and a line diff was clean (the transcription of the fetched source was made from the connector's returned copy, not from the repo, so the check is independent).
- **172 APPLIED 2026-09-11 13:00 UTC (Community: `community_profiles.c_prs_4w`, the "3 PRs in 4 weeks" strip figure; same batch and phrase as 171; two chunks verified md5 `5e03402c31b63a88888bb7b3051dd530` / 10,738 and `e8ab0b83ee1ae9156c5656bbf6077ef6` / 11,202 bytes, whole file `3e178b883448cd2f43f86b8ad09e0571` / 21,940 re-checked inside the executing DO block; acceptance block passed; verified read-only: the column present, both re-issued functions carry `c_prs_4w`, the training-profile RPC VOLATILE and executable by authenticated, the card helper executable by no client role).** Written 2026-09-11 from the fresh-eyes review of phases 0 to 3 (finding F8: blueprint section 4 required the PR count on the progress strip when the person shares what they did, and neither the schema nor the client ever built it). One additive smallint column; `community_update_training_profile` and `_community_profile_card` RE-ISSUED IN FULL, carried forward byte-for-byte from migrate_165 (lines 298-517) and migrate_170 (lines 765-866) with only the marked lines added, proved by `src/__tests__/migrate172.rpcOnly.guard.test.js`; the count is accepted under the counters' share_consistency gate (clamped 0..200, minors and non-active callers never) and exposed only when the owner shares consistency AND shares what they did. A count, never a lift. Client half (device counter, publish, strip cell) lands after the apply. Rollback: see the file header.
- **177 APPLIED 2026-09-24 14:33 UTC (written 2026-09-22; founder order 2026-09-22, item 1, "wire the pushes": two Community actions could not notify because the server never told the client who to notify -- STOP comments recorded in `src/lib/community/respect.js` and above `joinGroup` in `src/lib/community/groups.js`). Applied under the founder's phrase of 2026-09-24, Claude-run through the connector under the checksum protocol: three chunks verified, whole file `0399fd9f69f4e4a146ad2f335c17993a` / 16,577 bytes re-checked inside the executing DO block; verified read-only: `community_respect_all` returns the `recipients` key and `community_group_join` the `admin_ids` key (apply record below).** Two functions re-issued byte-for-byte with the marked changes only (guard-proved by `src/__tests__/migrate177.guard.test.js`): `community_respect_all(text, text, text)` from migrate_170 lines 3744-3888 now returns `{given, recipients: [{user_id, post_id}]}`, exactly the recipients it gave a brand-new reaction to on this call (never an already-respected one, never the caller); `community_group_join(uuid)` from migrate_165 lines 933-979 now returns `{state, admin_ids}` on the 'requested' branch only (the group's current admins, the same set the pre-existing PERFORM already notifies in-app), `{state}` alone on 'member'. No table changes, no signature or grant changes. Client half (same landing): `respectAll`/`joinGroup` notify `reaction`/`group_request` for each recipient/admin id, tolerating an older server that omits the new keys. Rollback: re-issue both from 170 and 165 (file header).
- **178 APPLIED 2026-09-24 14:33 UTC (written 2026-09-22; Community: a first post without a
  workout, founder order 2026-09-22 item 5; audit evidence
  `docs/audit/community-audit-2026-09-22/A-adoption-visibility-look-copy.md`
  finding A-05: every post kind is generated from logged training data, so
  a curious new joiner with no session logged yet could post nothing).
  Applied under the founder's phrase of 2026-09-24, Claude-run through the
  connector under the checksum protocol: six chunks verified, whole file
  `1d88be8baec6219a9ff10397d6abdce9` / 30,396 bytes re-checked inside the
  executing DO block; verified read-only: the kind CHECK carries 'note',
  `_community_payload_keys` has the note branch, `community_create_post`
  calls the blocked-term helper, which no client role can execute (apply
  record below).** Adds a
  short free-text post kind, `'note'`: no payload keys at all, the existing
  `caption` field (cleaned and capped at 280, same as every other kind) is
  the whole post. `community_posts_kind_check` widened to add `'note'`,
  keeping `'pr', 'session', 'block', 'milestone', 'programme'`.
  `_community_payload_keys(text)` (migrate_160 lines 652-675) re-issued
  byte-for-byte with one marked addition: `'note'` returns an empty
  `text[]`, never NULL (NULL is what the create path reads as an unknown
  kind). `community_create_post` (last defined migrate_170 lines
  2981-3185) re-issued byte-for-byte with one marked addition: a `'note'`
  post must carry a non-empty caption, checked AFTER cleaning so a
  blocked-term caption still raises `content_not_allowed` first, never
  masked as `invalid_input`. Confirmed unchanged, so NOT touched by this
  file: `_community_clean_text` already runs on every kind's caption
  unconditionally (migrate_170 line 3027), so the blocked-terms check
  already covers a note; `community_feed`, `community_discover_posts`,
  `community_dimension_recent` and `community_group_feed` filter on
  visibility, author status, block/mute and group membership only, never
  on `kind`, so a visible note reaches every list a visible post of any
  other kind reaches; `_community_post_json` (migrate_160, never
  re-issued) names `kind`/`payload`/`caption` generically for every kind.
  No table is created or dropped. Guard: `src/__tests__/migrate178.guard.
  test.js`. Rollback: drop and re-add `community_posts_kind_check` without
  `'note'`; re-issue `_community_payload_keys` from migrate_160 lines
  652-675 and `community_create_post` from migrate_170 lines 2981-3185
  (file header).
- **176 APPLIED 2026-09-24 14:14 UTC (written 2026-09-13; Community early days, CR-16 / D162; found by the two-account production proof of 2026-09-13: the admin's Hub still listed "Volt Gym crew" after `community_group_close`). Applied under the founder's phrase of 2026-09-24, BEFORE 180 as both files require, Claude-run through the connector under the checksum protocol: four chunks verified, whole file `d3310ad2e14c2888f6adc118b07fd75a` / 20,326 bytes re-checked inside the executing DO block; verified read-only: all three marked changes live, the three RPCs executable by authenticated and not by anon (apply record below).** Three functions re-issued byte-for-byte with one marked change each (guard-proved by `src/__tests__/migrate176.rpcOnly.guard.test.js`): `community_hub_summary(text)` from migrate_170 lines 1550-1705 keeps `g.status = 'active'` (a closed group leaves the Hub's GROUPS section); `community_group_list_mine()` from migrate_165 lines 1212-1233 keeps active groups only (a closed group leaves "My groups" and the Join screen's groups check); `community_group_accept_invite(uuid, uuid)` from migrate_165 lines 1146-1208 re-reads the group after the member count is incremented, so the card it returns carries the count after the join (the client reloads the page anyway, so nothing rendered wrong). No table changes. Rollback: re-issue the three from 170 and 165 (file header).
- **175 APPLIED 2026-09-12 15:05 UTC (Community: the rules gate tolerates an older client, D160; founder order 2026-09-12 "just finish everything so it is ready when I build", completing the batch the phrase of 2026-09-11 authorised; hostile-reviewed by Opus, OJ-REV-SQL-3: APPLY, its two hardening notes taken; Claude-run through the connector under the checksum protocol: two chunks verified md5 `6255e96d70bee59436d97d293cb9bcd3` / 12,864 and `1e173672e927a734b8bfde4132f0e36c` / 12,372 bytes, whole file `334c3fe7a8fcd6623f1fa4c1b9eb0f74` / 25,236 re-checked inside the executing DO block; acceptance block passed; verified read-only: rules version 3 live again, the two-argument signature only, VOLATILE, executable by authenticated and not by anon, the tolerant gate and the published-notice bound each present exactly twice in the live body and the exact-equality gate absent, the act-level gate intact, all community functions SECURITY DEFINER on the pinned search_path and none anon-executable; `claude_schema_migrations` row inserted and the scratch table dropped).** `community_upsert_profile(jsonb, boolean)` re-issued byte-for-byte from migrate_170 lines 2597-2902 with four marked changes (guard-proved): the two exact-equality `accept_rules_version` gates become the range 1 to the server's version plus one, the version RECORDED is bounded to the one the server has published (hostile review OJ-REV-SQL-3 F5: a consent row must be evidence of a notice that existed; a build one version ahead is accepted, recorded at the current version, and re-accepts once when its migration lands), and the create path stores that version in the profile row and the consent log. An old build keeps its profile, hub, gyms and boards and is asked for the current rules by `_community_require_rules` (unchanged) on connect, message and training-profile share; a build one version ahead of a not-yet-applied migration is accepted rather than refused on every write. Part 2 restores `_community_rules_version()` to 3 in the same transaction (the 174 part 2 stopgap rollback of 14:33 UTC is undone by this file). Client half (same landing): the rules screen shows an "update Volyume" line instead of an accept button when the server's version is ahead of the text the build carries (`rulesTextBehindServer`). Guard: `src/__tests__/migrate175.rpcOnly.guard.test.js`. Rollback: re-issue the upsert from 170 and the version from 174 or 161 (file header).
- **173 APPLIED 2026-09-11 22:34 UTC (Community at onboarding, CR-15 / D158 / D159: `community_handle_suggestion(_hint)`, the server-side handle suggestion the onboarding step and the Join screen pre-fill; founder phrase "run against production" given 2026-09-11 for the 173 + 174 batch; Claude-run through the connector under the checksum protocol, SECOND in the batch after 174: two chunks verified md5 `3e2ef5b4168934df44b819b7f604a757` / 11,107 and `0c979c6500729e35826d0b05c948aaa5` / 9,241 bytes, whole file `7010e656ae202a9b27e710c06772a636` / 20,348 re-checked inside the executing DO block; acceptance block passed; verified read-only: the one `(text)` signature and no zero-argument overload, VOLATILE, executable by authenticated and not by anon, both helpers IMMUTABLE and executable by no client role, the sanitiser cases right, all 157 `community_*`/`_community_*` functions SECURITY DEFINER on the pinned search_path and none anon-executable; `claude_schema_migrations` rows for 174 and 173 inserted 22:34:25 UTC and the scratch table dropped).** Written 2026-09-11 from `docs/communities-revamp-2026-09-10/25-ONBOARDING-COMMUNITY-SPEC.md` section 4.1; amended the same day under D159 Q2 (the founder delegated the data-minimisation question on the "best app" criterion): the person's own name first (the `_hint` the onboarding step passes, the name typed at step 2; then `users_profile.first_name`; then the sign-in provider's given name), the sign-in address only as a last resort and only its LEADING LETTERS up to the first separator or digit (never the full local part), then `athlete`; collisions `_2`..`_99` then four random digits, at most 120 tries. Three functions, no table changes: `_community_handle_suggest_reserved()` (the client's 80 reserved words, byte-for-byte, no client grant), `_community_handle_base(text)` (the pure sanitiser, no client grant), and the RPC (VOLATILE for its rate rail, 30 an hour; an existing member gets their own handle back before the rail; the sign-in record is read only when the name sources gave nothing and the address never leaves the function). Runs AFTER 174 in the batch (F1 above). `_community_handle_reserved()` is deliberately NOT widened (the upsert re-validates the merged handle on every save). Hostile-reviewed (Opus) twice: the first review's four FIX FIRST items landed; the amended derivation reviewed before apply. Guard: `src/__tests__/migrate173.rpcOnly.guard.test.js`. Rollback: three DROP FUNCTIONs (file header).
- **174 APPLIED 2026-09-11 22:34 UTC; PART 2 ROLLED BACK TO `SELECT 2` AS A STOPGAP 2026-09-12 14:33 UTC (the Community builds on the founder's own devices, iOS 2.0.0+65 and Android 3573 to 3575, send rules version 2; the store apps carry Community only from the next published build and the upsert's gate is exact equality, so every profile create and edit from them was refused while the server said 3; no profile write reached the server in the window; the durable fix is migration 175, which makes the gate tolerant of an older client and restores 3 in the same transaction, APPLIED 15:05 UTC the same day, version 3 live again; founder order 2026-09-12 "just finish everything so it is ready when I build ... decisions ... make them in what brings the best product") (Community, D159 Q3 and Q4, same batch and phrase as 173; ran FIRST in the batch, before 173, one chunk verified md5 `0e2c53a320838b910941c9b9ed17b384` / 9,129 bytes re-checked inside the executing DO block, acceptance block passed, verified read-only: rules version 3, an unknown account reads as a minor, `_community_minor` STABLE and `_community_rules_version` IMMUTABLE on the pinned search_path, no existing member flagged (one member, with a cloud date of birth); the order mattered: the client on main sends rules version 3 on every profile write and `community_upsert_profile` requires exact equality, so until 174 is applied every Community profile create and edit fails `invalid_input`, 173's onboarding join included; hostile review OJ-REV-SQL-2 F1).** Part 1: `_community_minor(uuid)` re-issued from migrate_160 with its three fail-open returns turned to TRUE, so an absent, blank or unparseable date of birth reads as a minor until the date arrives (followers-only, out of discovery, cohorts, boards and groups); recomputed on every `community_upsert_profile`; verified before writing through a read-only count that every existing member has a cloud date of birth, so nobody changes state on apply; the client half pushes the body profile row before every profile write and forces it before the onboarding join (`pushUserBodyProfileNow`, `ensureBodyProfilePushed`). Part 2: `_community_rules_version()` returns 3, matching the client's `COMMUNITY_RULES_VERSION` and the version-3 rules text, so a member who accepted version 2 re-accepts once through the existing `rules_outdated` path. Guard: `src/__tests__/migrate174.rpcOnly.guard.test.js`. Rollback: re-issue both functions from 160 and 161 (file header).
- **171 APPLIED 2026-09-11 13:00 UTC (Community: `community_friends_trained_today(_today)`, the count-only RPC for the home-screen widget's "N friends trained today" line; founder phrase "run against production" given 2026-09-11; Claude-run through the Supabase connector under the checksum protocol: one chunk verified md5 `f114ac17c2885e67602fd490347a6958` / 7,997 bytes, executed inside a DO block that re-checks the checksum before EXECUTE; acceptance block passed; verified read-only: present, STABLE, SECURITY DEFINER with the pinned search_path, executable by authenticated and not by anon; every community function still pinned, every community table still RLS-on with no client grant). The client switched to it the same day.** Written 2026-09-11 from the phase 4 fresh-eyes review (finding 9): the client derived one integer by loading up to fifty profile cards through `community_board`'s `following` scope; this RPC returns the integer and nothing else, computed with exactly the board's `following` eligibility (active, adult, sharing consistency, counters inside fourteen days, not blocked either way, an accepted follow, `c_last_trained_day = _today`), the caller's own row excluded, capped at 999. STABLE (no rate-rail write, no DML), SECURITY DEFINER on the pinned search_path, EXECUTE to authenticated only; `_today` follows 170's contract. Guard: `src/__tests__/migrate171.rpcOnly.guard.test.js`. The client keeps its board path until this is live, then switches (one landing). Rollback: DROP FUNCTION.
- **170 APPLIED 2026-09-10 (Community connection, parts A, A2 and B in one file; founder phrase "Run against production" given 17:58 UTC; applied Claude-run through the Supabase MCP connection, project `sujrylzzxcqxxfygptns`).** `apply-named-sql.yml` run #11 (main `ec4d241`) had FAILED at 17:59:18Z with HTTP 401 Unauthorized from the Management API before any statement (the repo secret `SUPABASE_ACCESS_TOKEN` is no longer accepted; runs #5 to #10 on 2026-09-07 used it). The founder then said "You have the connector", and the lead applied the file through the MCP `execute_sql` path under a checksum protocol: a scratch table `public.claude_apply_scratch(seq, part, body)` (RLS on, all privileges revoked from PUBLIC, anon and authenticated) received the file in twelve dollar-quoted chunks (six for part A, one for A2, five for B); every chunk was verified by `md5(body)` and `octet_length(body)` against the local file (`sed -n 'a,bp' | md5sum`) and four chunks that stored one byte short at an empty boundary line were corrected and re-verified; each part's concatenation was verified against the whole-part checksum (A2 `cd0391dde5641eab8bee3cbd1eebeb9c` / 11,913 bytes; B `c5112e417f90ef703946aae38373ec74` / 91,829 bytes) and then executed atomically in one `DO $$ BEGIN EXECUTE (SELECT string_agg(body, '' ORDER BY seq) ...) END $$` statement, so a failure anywhere in a part rolls the whole part back. Part A executed first (its acceptance block passed), then A2, then B (its acceptance block passed) at about 19:04 UTC; `claude_schema_migrations` row inserted 19:05:22 UTC; the scratch table was dropped 19:06:16 UTC. Verified read-only afterwards, all true: `community_dimension_recent` (one overload); `community_respect_all(text, text, text)` and `community_post_set_note(uuid, text)` present and executable by authenticated; `community_upsert_profile(jsonb, boolean)` and the eight-argument `community_create_post` present with the old one-argument and five-argument overloads GONE; `community_post_groups` and `community_notify_daily` present. Sweep over every `community_*` / `_community_*` function (154) and `delete_user_data`: all SECURITY DEFINER with a pinned `search_path`; none executable by anon; the migrate_170 writers (`community_upsert_profile`, `community_create_post`, `community_post_set_note`, `community_respect_all`, `community_hub_summary`, `community_dimension_recent`, `community_dimensions_me`) are VOLATILE (migrate_167's lesson), `_community_can_view_post` STABLE and `_community_connect_reasons_list` IMMUTABLE; 22 `community_*` tables, every one with RLS on and none granted to anon or authenticated. Two PRE-EXISTING observations, not changed by 170 (no statement in 170 names them): `_community_rate_check(uuid, text, integer, integer, interval)` is executable by authenticated (granted explicitly by migrate_166 and re-issued by migrate_167); the nine `community_*programme*` RPCs are not executable by authenticated (the retired programme-sharing surface). `supabase/functions/community-notify` redeployed as version 3 through the MCP `deploy_edge_function` path at 2026-09-11 05:19 UTC with `verify_jwt` true (as before), entrypoint `functions/community-notify/index.ts` plus `functions/_shared/boundedJson.ts`; the deployed source was fetched back and diffed against the repo file: identical (md5 `9405c1a0260e37563a6c6ea244246b59`). This function now collapses `reaction` pushes to one per recipient per UK-local day through `community_notify_daily`. FOUNDER RULING 2026-09-11 (standing): the repo's Supabase token is NOT rotated and is never asked for again. Cloud migrations and edge-function deploys run through the Claude session's Supabase connector (MCP), under the same production phrase and the checksum protocol recorded in the `supabase/README.md` 170 status block; `apply-named-sql.yml` and `deploy-functions.yml` are not the route.
  What 170 carries (communities revamp 2026-09-10; `docs/communities-revamp-2026-09-10/20-BLUEPRINT.md` sections 3, 4, 7, 8; `21-PHASE1-SPEC.md` section 5; `23-PHASE3-SPEC.md`; contract at `22-MIGRATION-170A-CONTRACT.md`). Part A: `community_profiles.discipline_keys` (15-key taxonomy, max 3) plus its validating/labelling helpers; `_community_profile_card` gains discipline fields and the nine migrate_165 consistency counters (gated on the owner's `share_consistency`/`status`/`is_minor`); `community_dimension` and `community_dimensions_me` (DROPped and re-created with a new `_today` param, NULL falling back to the UK-local day) gain `discipline`/`age_band` cohorts with member/trained-today counts and a sample, via new helper `_community_cohort_stats`; `community_board` gains scopes `area`/`style`/`discipline`/`age_band`; new `community_hub_summary(_today)` returns cohorts and groups in one call; `community_find_people` (DROPped and re-created) gains a hard `_discipline` filter. Part A2: `community_dimension_recent` (a cohort's recent stories) and group count alignment. Part B: `share_sessions` / `sessions_audience` / `c_planned_per_week` on `community_profiles`, `auto` / `client_ref` on `community_posts` with the `(author, client_ref)` unique index, the `'groups'` visibility with the new RPC-only table `community_post_groups`, `community_post_set_note`, `community_respect_all` (rate-railed, blocked and muted pairs excluded server-side), Together figures on `community_group_get`, the daily digest table `community_notify_daily`, `same_discipline` replacing `same_programme` in the connect reasons, and `delete_user_data()` re-issued naming both new tables. DEPENDS ON 160-165, 167, 169. Rollback: see the file header.
- **132-136 APPLIED 2026-08-12** (founder order, Claude-run, project
  `sujrylzzxcqxxfygptns`, eu-west-1). Every object verified read-only
  after the apply:
  - **132** `planned_muscle_volume` gained `mev, mav, mrv` (integer) and
    `source` (text). Verified present.
  - **133** no-op in practice: production held **0**
    `@volyume_privacy_prefs` rows in `user_prefs` before the DELETE ran.
    The client-side exclusion (P0-2) had already stopped the leak, and
    nothing had accumulated. 0 rows after.
  - **134** all nine target tables now carry a `touch_updated_at` trigger
    (`mesocycles, mesocycle_weeks, coach_outputs, nutrition_targets,
    user_body_profile, programmes, routines, routine_exercises,
    planned_muscle_volume`), joining the eight guarded since 047.
  - **135** the DELETE was a no-op (0 duplicate week groups). The real
    work was step 2: all 4 `coach_outputs` rows now carry the
    deterministic `co_<week_start>_<user_id>` id (0 non-deterministic
    ids), 4 rows before and after — nothing lost. **See the defect note
    on step 3 below.**
  - **136** all three tables created with RLS enabled and one
    "Users manage own …" policy each; `delete_user_data()` re-created and
    confirmed to cover all three. Posture is identical to the existing
    `weekly_checkins_v2` (RLS on, one policy, the default `anon` grants
    that RLS blocks), so no new exposure. migrate_130's revoke survived:
    `delete_user_data` ACL is `postgres, authenticated, service_role`
    only — no `anon`, no `PUBLIC` — because `CREATE OR REPLACE` preserves
    an existing ACL.
- **DEFECT FOUND IN 135 (2026-08-12, recorded not fixed).** Step 3 is
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_outputs_user_week`, but
  production already had a **non-unique** index of that exact name
  (`(user_id, week_start DESC)`). `IF NOT EXISTS` matches by NAME, so the
  statement was a **silent no-op** and created no unique index. It did no
  harm here — `coach_outputs_user_id_week_start_key UNIQUE (user_id,
  week_start)` has enforced the invariant since table creation
  (`setup_complete.sql`), which is also why the DELETE found nothing — but
  on any environment lacking that constraint the file would silently fail
  to create the structure it exists to create. The name collision must be
  resolved before this file is trusted on a fresh project.
- **059 IS APPLIED.** Every "059 is drafted / pending / held" line that
  survives further down this file is stale and is corrected in place. The
  live CHECK on `food_entries.meal_slot` carries the `meal_[0-9]+`
  pattern, and the client has written numbered slots since
  `src/lib/food/mealSlots.js`, `mealPlanAssembler.js` and
  `MealNamesScreen.js` shipped; were 059 unapplied, every diary push would
  fail the old fixed-list CHECK.
- **137 IS AUTHORISED AND STILL PENDING (2026-08-14).** The founder gave the
  exact phrase. It was not executed because the Supabase MCP server was not
  attached to that session's runtime. The connector was installed,
  authenticated AND fully permitted (all 29 tools set to Always in the
  founder's connector settings) - the server simply dropped part-way
  through a long session and does not re-attach mid-session, so nothing in
  it could reach EU-Dublin: no connector tools, no Supabase CLI on the box,
  no connection string.

  Two distinct layers, and confusing them wasted a round trip:
  `ListConnectors` reports `enabledInChat`, which reads like a per-chat
  SETTING but reflects the runtime LOAD state; `ListMcpResourcesTool` is
  the honest check - it listed only the `github` and Spotify servers.
  **The fix is a fresh session**, not a settings change.
  **The deploy-migrations workflow is not a substitute.** It applies every file absent from
  `claude_schema_migrations`, and that tracking table has never been
  populated by the connector-run and SQL-Editor-run applies that actually
  put 060-136 into production - so dispatching it would attempt to re-run
  roughly seventy-six migrations against the live database, with no way to
  verify production truth first. The founder authorised one migration, not
  that. It waits for a session with the Supabase server actually attached,
  where the apply can be followed by the read-only verification this playbook
  requires: a column check on `exercise_swaps.scope` expecting one row,
  type `text`, nullable `YES`.
- **Client impact while it waits:** none that loses data. The push tolerates
  the column's absence (the row still carries every other field), and the
  NEGATIVE reading counts only `scope = 'programme'`, so an unknown scope
  can never cost a user an exercise. What is deferred is cross-device
  fidelity of the session-versus-programme distinction, not the local
  behaviour.
- **138 IS AUTHORISED AND STILL PENDING (2026-08-14).** `migrate_138_food_swaps.sql`,
  the cloud half of the Campaign 17A job 3 food-intent layer (one new table,
  `food_swaps`, local schema v77). The founder authorised it in the 17A
  closeout: "run migrate_138_food_swaps.sql against production".

  **NOT EXECUTED. The exact blocker, checked once and not retried:** this
  session has no route to EU-Dublin at all. Three checks, all negative:
  `ListMcpResourcesTool` lists only the `github` and Spotify servers (no
  Supabase MCP server attached); a tool search for Supabase/SQL/migration
  tooling returns nothing; and while `psql` is on the box, no connection
  string exists in the environment (no `SUPABASE_*`, no `DATABASE_URL`, no
  `supabase` CLI). There is nothing to authenticate with and nothing to
  connect to.

  Same cause as 137 and the same fix: **a session with the Supabase server
  actually attached**, where the apply can be followed by the read-only
  verification this playbook requires. Apply 137 and 138 in the SAME batch.
  Verification for 138: the table exists, RLS is enabled, one
  "Users manage own food_swaps" policy is present, and `scope` is `text`,
  `NOT NULL`.
  **Client impact while it waits:** none that loses data. The table is
  device-local until it runs; the push finds no remote table, the slice is
  skipped and retries every sync, and a second device simply has no
  remembered food replacements - exactly the behaviour before the feature
  existed. Verification after the apply: the table exists with RLS enabled
  and one "Users manage own food_swaps" policy, and `scope` is `text`,
  `NOT NULL`.

- **2026-08-18 BATCH (Claude-run, founder phrase "run against production",
  project `sujrylzzxcqxxfygptns`): 142 and 143 APPLIED AND VERIFIED, and
  the 137-141 ledger corrected against the LIVE schema.**
  - **Pre-apply verification falsified the two stale pending bullets
    above**: a single read-only information_schema sweep found
    `exercise_swaps.scope` (137), the `food_swaps` table (138),
    `routine_exercises.selection_reason` (139), `session_resolutions`
    (140) and `effective_maintenance_memos` (141) ALL present in
    production. Those objects were applied at some point after the
    2026-08-14 session wrote the bullets; the who/when is not resolvable
    from the repository, so the fact of liveness is recorded here from
    direct schema verification and the stale rows in the tracker below
    are corrected in place. The 137/138 bullets above are kept for
    history of the 2026-08-14 operator incident.
  - **142** `exercise_intent.expires_at` added. Verified: present,
    `timestamp with time zone`, nullable YES. Applied BEFORE any build
    carrying the PATTERN_AVOID push shipped, per its header's order note.
  - **143** `exercises.load_semantics` + `custom_exercises.load_semantics`
    added with the four-value CHECK on each. Verified: both columns
    present (`text`, nullable YES) and both named constraints present in
    `pg_constraint`.
  - Both applied via the Supabase MCP `apply_migration` path (recorded in
    the project's migration history as `migrate_142_exercise_intent_expiry`
    and `migrate_143_load_semantics`).
- **2026-09-05 BATCH (Claude-run, founder phrase "run against production"
  given in chat after the closure named the batch, project
  `sujrylzzxcqxxfygptns`, via the Supabase MCP `apply_migration` path):
  158 and 159 APPLIED AND VERIFIED.** Pre-apply read-only sweep confirmed
  `routine_exercises.group_kind`, `routine_exercises.round_rest_seconds`
  and `workout_sets.evidence_class` did not exist and that the parent
  columns (`superset_group_id`, `rest_seconds`, `set_type`) did.
  Post-apply verification, all green: the three columns (text, integer,
  text; all nullable), both CHECK constraints
  (`routine_exercises_group_kind_check`: null | 'superset' | 'circuit';
  `workout_sets_evidence_class_check`: null | 'circuit' | 'ballistic' |
  'circuit_ballistic'), and the two ledger rows in
  `supabase_migrations.schema_migrations` (versions 20260905123313 and
  20260905123316). No data rewritten; every existing row is NULL, the
  pre-migration meaning. `CIRCUIT_SYNC_COLUMNS_ENABLED` flipped to true
  in the same landing so the client pushes the columns from the next
  build; older builds keep omitting them and the pull tolerates either.
  155 remains PENDING on its client prerequisite; 049 HELD.

- **2026-08-21 BATCH (Claude-run, founder phrase "run against production",
  project `sujrylzzxcqxxfygptns`, via the Supabase MCP `apply_migration`
  path): 145, 146, 147, 148, 149 and 151 APPLIED AND VERIFIED.**
  Pre-apply read-only sweep confirmed none of the batch's objects
  existed and that `consent_log` held only `health_data` values against
  exactly the four-value CHECK 147 widens. Post-apply verification, all
  green: `capability_constraints` (18 columns incl. 149's
  `effective_choice`, RLS on, owner policy, refuse-stale trigger, both
  indexes), `session_constraint_effects` (7 columns, RLS, policy,
  unique (user_id, workout_id)), consent CHECK now five values,
  `users_profile` capability consent columns, `record_capability_consent`
  present, eleven demand columns on BOTH `exercises` and
  `custom_exercises` (148 + 151), `exercise_swaps.cause`, and
  `delete_user_data()` recreated WITH its migrate_130 ACL preserved
  (postgres/authenticated/service_role only).
  - **ACL completion found and fixed during verification:** the freshly
    created `record_capability_consent` carried default PUBLIC/anon
    EXECUTE (the function self-guards on auth.uid, but the standing
    migrate_130 posture says no anon call right). Revoked + re-granted
    to authenticated/service_role as
    `migrate_147_capability_consent_acl_revoke`; final ACL verified
    identical to `record_health_consent`. The revoke is appended to the
    147 file so fresh environments match.
  - **150 was deliberately SKIPPED (retired, never to be run - Q4/GC-D12):**
    verified negatively that `record_engine_telemetry` contains no
    capability event names.
  - **144 ledger gap RESOLVED - it IS APPLIED:** both App Review demo
    accounts carry exactly the file's password hashes (updated_at
    2026-08-19/20), so the one-time data migration ran. The gap note
    below is superseded by this finding.
  - **NOTHING IS NOW PENDING for production except 049 (HELD forever
    unless the founder unholds it).** The client's capability sync,
    custom-exercise demand pushes and consent RPC go live server-side
    from this batch.
- **072 was never applied and never will be.** Its content was delivered
  by `migrate_118_workouts_recipes_sync_schema_fix.sql` on 2026-07-11; the
  file is kept for history only (its own header says so).

Per-migration detail lives in two tables below: the original apply-order and
verification playbook covers 037-071, and the rebuilt tracker
("Migrations 072-135") covers everything after it.

## Application order and verification playbook (migrations 037-071)

> This table is the apply-order and verification playbook for every
> migration from 037 to 071; a row appearing here does not by itself mean
> the migration is still unapplied. Migrations
> 037-048, 050-058 are applied (the 048, 050-055, 058 set was applied by the
> founder on 2026-06-01); 049 remains held (destructive, client cleanup
> outstanding); 059 (numbered meal slots) is APPLIED and its
> `meal_[0-9]+` CHECK is live; and **060-067 were APPLIED by the founder on
> 2026-06-06** (060 morning-weights reconcile / SYNC-6, 061 search_path pinning /
> HP-1, 062 delete-fallback erasure gap / HP-3, 063 engagement telemetry / LB-8,
> 064 cardio_log table, 065 trial 21→14 days, 066 users_profile.billing_period,
> 067 client-pro self-grant fix / subscriptions audit C-1); **068 (tier-RPC
> GUC bypass) and 069 (auth.users FK cascade) were APPLIED by the founder on
> 2026-06-07** (068 still needs its verification query run to confirm the tier
> RPCs no longer throw). Only **049 remains held**.
> **070 (protect trial/entitlement columns from client writes / trial-subscription
audit C-1) and 071 (trial ledger / delete-and-restart abuse guard) were APPLIED by the
founder on 2026-06-08**, closing the trial extend/reset and delete-and-restart holes.
Apply any future migration in numeric order in the SQL Editor.

| # | File | What it adds | Verification query |
|---|---|---|---|
| 037 | `migrate_037_lifecycle_sync_telemetry.sql` | Extends `record_engine_telemetry` allow-list with `app_cold_start`, `app_foregrounded`, `app_backgrounded`, `sync_run`. | See § Verify allow-list extension |
| 038 | `migrate_038_payments_cascade_telemetry.sql` | Adds `cascade_state_transition`, `purchase_initiated`, `purchase_completed`, `purchase_failed`, `subscription_cancelled`, `restore_purchases_attempted`. | Same |
| 039 | `migrate_039_account_deletions_log.sql` | Creates `account_deletions_log` table + `record_account_deletion_started` / `record_account_deletion_completed` RPCs. Service-role only. | See § Verify account_deletions_log |
| 040 | `migrate_040_notification_telemetry.sql` | Adds `notification_sent`, `notification_tapped`, `notification_failed` to the allow-list. | See § Verify allow-list extension |
| 041 | `migrate_041_consent_withdrawal_telemetry.sql` | Adds `article9_consent_withdrawn` to the allow-list. | Same |
| 042 | `migrate_042_upgrade_tier_for_user.sql` | Service-role-only `upgrade_tier_for_user(_user_id, ...)` RPC for the Play Billing RTDN webhook. | See § Verify upgrade_tier_for_user |
| 043 | `migrate_043_sync_conflict_telemetry.sql` | Adds `sync_conflict_resolved` to the allow-list. Fires from `src/lib/sync/conflict.js`. | See § Verify allow-list extension |
| 044 | `migrate_044_notification_preferences.sql` | Creates `notification_preferences(user_id, category, enabled, time_pref)` with RLS + updated_at trigger. Backs NOTIFICATIONS_LOCKED.md lines 117-119. | See § Verify notification_preferences |
| 045 | `migrate_045_users_profile_column_updates_at.sql` | Adds `column_updates_at jsonb` to `users_profile` + safe-merge trigger so the per-column merge conflict strategy can decide field-by-field which side wrote a profile field most recently. Backs SYNC_REGISTRY profiles.merge contract. | See § Verify users_profile.column_updates_at |
| 046 | `migrate_046_recipe_ingredients_soft_delete.sql` | Adds `updated_at` + `deleted_at` columns to `recipe_ingredients`, plus a BEFORE UPDATE touch trigger and a partial index over live rows. Required for the registry's softDelete:true + LWW contract on recipe_ingredients; without it the per-table push raises PGRST204 on every sync. | See § Verify recipe_ingredients soft-delete |
| 047 | `migrate_047_body_metrics_weekly_checkins_lww.sql` | Adds `updated_at` to both `body_metrics` and `weekly_checkins_v2` (+ touch triggers refusing stale writes), plus `deleted_at` and a partial live index to `body_metrics`. Closes the locked LWW + soft-delete gaps for `body_composition_log` and `weekly_checkins_v2` registry entries. | See § Verify body_metrics + weekly_checkins_v2 LWW |
| 048 | `migrate_048_food_preferences_kind.sql` | Adds `kind text NOT NULL DEFAULT 'fav'` + a CHECK constraint to `food_favourites` so the same table holds both "user likes this" (fav) and "user excluded this" (dislike). Backs the food-dislike feature added 2026-05-27. Old AAB sends rows without `kind`; DEFAULT covers them. | See § Verify food_favourites.kind |
| 050 | `migrate_050_weekly_checkins_cardio_adherence.sql` | Adds nullable `cardio_adherence text` to `weekly_checkins_v2`. Applied; column retained. **Historical: cardio logging and the coach's cardio prescription were removed from the product on 2026-08-10 (D92-1/D95).** The check-in asks no cardio question and the save deliberately omits the key so stored answers are preserved (D95 H5). The column now holds history only; do not drop it. Additive + nullable. | See § Verify weekly_checkins_v2.cardio_adherence |
| 051 | `migrate_051_food_frequents.sql` | Creates `food_frequents` cache table (RLS read-own) + `refresh_food_frequents()` nightly pg_cron worker (top-20 foods over 30 days, all users) + `food_frequents_pull()` RPC the client calls. Backs the Frequents search tab (GAP row 28). Fully additive: the frozen AAB never references it, and it sits outside the food_sync_pull/push cycle, so existing sync is untouched. Requires `pg_cron` (already enabled by migration 031). | See § Verify food_frequents |
| 052 | `migrate_052_daily_water_reconcile.sql` | **Apply ASAP: fixes the live "Sync error" badge.** The live `daily_water` table is missing `entry_date` (drifted from migrate_015), so `food_sync_push` throws 42703 and fails the whole food push + the entire sync run. This recreates `daily_water` to the canonical shape, but only when `entry_date` is missing (no-op + safe to re-run otherwise). No data loss: daily_water never synced successfully, so the cloud table is empty; clients re-push local water on next sync. | See § Verify daily_water reconcile |
| 053 | `migrate_053_device_push_tokens.sql` | Creates `device_push_tokens(user_id, expo_push_token, platform, ...)` with composite PK + RLS + touch trigger. Backs the Expo remote-push pipeline (NOTIFICATIONS_LOCKED.md provider stack). The client registers its token after sign-in; the `send-push` Edge Function reads rows (service role) to fan out; the Play Billing RTDN webhook calls it on payment failure. Fully additive; the frozen AAB has no writer for this table. **Also requires `extra.eas.projectId` in app.json before any token can be obtained (see founder-action queue).** | See § Verify device_push_tokens |
| 054 | `migrate_054_workout_sets_unilateral.sql` | Adds nullable `left_reps` + `right_reps` to `workout_sets` for per-side (unilateral) logging (GAP row 20). `actual_reps` holds the lower side, so volume/PR/progression are unchanged; the new columns are a display record. Additive; the frozen AAB sends the old column set and reads `actual_reps` as before. Apply before the next AAB ships (same ordering rule as every additive workout_sets column). | See § Verify workout_sets unilateral |
| 055 | `migrate_055_diet_preference.sql` | Adds `diet_preference text DEFAULT 'omnivore'` to `users_profile`. Backs the curated meal-suggestion feature: the user's diet layer (omnivore/vegetarian/vegan) filters the curated meal library in the Suggested food-search tab. Joins the migration-045 per-column merge set (no trigger change; the jsonb merge handles the new key). Additive + defaulted; the frozen AAB neither writes nor reads it. Apply before the next AAB ships. | See § Verify users_profile.diet_preference |
| 056 | `migrate_056_daily_steps.sql` | Creates `daily_steps(user_id, entry_date, steps, source, updated_at)` with composite PK + RLS + a BEFORE UPDATE touch trigger (last-write-wins), same per-day shape as `daily_water`. The activity store for the cardio/steps audit: the manual step log writes here and the coach's step target checks against it. Bidirectional sync via the `daily_steps` registry entry + `src/lib/sync/tables/dailySteps.js`. `user_id` FK is ON DELETE CASCADE so account deletion clears it; `delete_user_data` is not rewritten here (fold a `daily_steps` DELETE in at its next revision). Fully additive: the frozen AAB has no writer. Safe to apply any time. | See § Verify daily_steps |
| 057 | `migrate_057_meal_slots_periworkout.sql` | Relaxes the `food_entries.meal_slot` CHECK (set by migration 015) to also allow `'preworkout'` and `'postworkout'`, backing the new Pre-workout and Post-workout diary sections and the curated peri-workout meals. Purely additive: the four original slots still pass, so nothing stored changes and the frozen AAB (which only sends the original four) keeps syncing. Local SQLite `meal_slot` has no CHECK, so logging works before this is applied; only cloud sync of the new slots needs it. Apply before a build that writes the new slots reaches production sync. | See § Verify peri-workout meal slots |
| 058 | `migrate_058_weekly_checkins_steps_avg.sql` | Adds nullable `steps_avg integer` to `weekly_checkins_v2`. The persistent home for the week's average steps the Precision Coach reads as a secondary signal: the check-in saves the auto average when 4+ days of `daily_steps` are registered, otherwise the user's typed average. Additive + nullable, mirrors migration 050; the frozen AAB omits it (left NULL). The per-table weekly-checkins push ships `steps_avg`, so without the column that push is rejected. | See § Verify weekly_checkins_v2.steps_avg |
| 059 | `migrate_059_meal_slots_numbered.sql` | **Numbered meal slots. APPLIED** (verified 2026-07-27: the live CHECK carries the `meal_[0-9]+` pattern). Replaces the fixed `food_entries.meal_slot` CHECK (six legacy values, set by 015 + 057) with a pattern CHECK allowing `meal_[0-9]+` plus the legacy values, backing the flexible "Meal 1..N" diary model (founder direction 2026-06-01). Purely additive: the six legacy values still match, so the frozen AAB keeps syncing; a `meal_N` row synced down to the old build is just not displayed, no crash. Apply before a client that writes `meal_N` slots reaches production sync, otherwise those pushes fail the old CHECK (caught per-table, row stays local, wider run still succeeds). | `SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname LIKE '%meal_slot%';` shows the `meal_[0-9]+` pattern. |
| 060 | `migrate_060_morning_weights_updated_at.sql` | **SYNC-6. Applied 2026-06-06 (founder).** Adds `updated_at timestamptz NOT NULL DEFAULT now()` + a BEFORE UPDATE touch trigger to `morning_weights` (mirrors 047; no `deleted_at`, the table is hard-delete). The cloud table never had `updated_at`, so the client pull's `.gte('updated_at', cursor)` watermark could never advance and the local applier's `INSERT OR IGNORE` never updated an existing row: a weight edited on another device never reconciled. The client commit switches `insertMorningWeightFromCloud` to a last-write-wins upsert. Additive: the frozen AAB pushes without `updated_at` (DEFAULT + trigger fill it) and its pull starts working rather than breaking. `_pushMorningWeights` does NOT send `updated_at`; the trigger manages it. Apply before a build that relies on cross-device weight reconcile. | `SELECT column_name FROM information_schema.columns WHERE table_name='morning_weights' AND column_name='updated_at';` returns 1 row; `SELECT tgname FROM pg_trigger WHERE tgname='morning_weights_touch_updated_at';` returns 1 row. |
| 061 | `migrate_061_pin_securitydefiner_search_path.sql` | **HP-1. Applied 2026-06-06 (founder).** Pins `search_path = public` on the last three SECURITY DEFINER functions that never set it: `recompute_daily_intake_rollup(uuid, date)` (migration 015), `clear_goal_lock()` (017), `record_health_consent(boolean, text, text)` (019). Every other SECURITY DEFINER function already pins it. Uses `ALTER FUNCTION ... SET search_path`, so bodies and signatures are unchanged and the RPC contract is identical: the app and the frozen AAB are unaffected. Safe to apply any time; idempotent. | `SELECT proname, proconfig FROM pg_proc WHERE proname IN ('recompute_daily_intake_rollup','clear_goal_lock','record_health_consent');` returns 3 rows, each `proconfig` containing `search_path=public`. |
| 063 | `migrate_063_engagement_telemetry_events.sql` | **LB-8. Applied 2026-06-06 (founder).** Adds `workout_started`, `workout_completed`, `plan_activated` to the `record_engine_telemetry` allow-list (the core activation/retention loop the dashboards were missing). Reproduces the migration 043 list verbatim plus the three names; payloads carry counts/flags only and flow through the LB-9 opt-out gate. Apply before a build that emits them reaches production sync; until then those three pushes are rejected and retried, nothing else affected. Idempotent. | `SELECT pg_get_functiondef('record_engine_telemetry(text,jsonb,timestamptz)'::regprocedure)` contains `workout_started`, `workout_completed` and `plan_activated`. |
| 064 | `migrate_064_cardio_log.sql` | **Applied 2026-06-06 (founder). Table RETAINED, feature RETIRED.** Created the `cardio_log` table (one row per logged cardio session, PK `(user_id, id)`, soft delete + LWW, RLS own-rows, BEFORE UPDATE touch trigger). **Historical: cardio logging was removed from the product on 2026-08-10 (D92-1/D95, commit `3e8ab0c6`)** - the screens, routes, Settings toggle, activity library and passive Health import are gone and no local writer remains. Sync is now **pull-only**, not bidirectional (`direction: 'pull_only'` in `src/lib/sync/registry.js`; push handler removed, D95 H1), retained so existing cloud history is never stranded by a sign-out local wipe. No product surface reads the rows. Do not drop the table: it holds real user history. The old "apply 064 to turn on cardio cloud sync" instruction and the PGRST205 benign-skip note are both spent (the table exists). Separately, the LOCAL SQLite `cardio_log` schema was first added in the middle of `SCHEMA_MIGRATIONS` instead of appended, so existing installs never created the table; a corrective trailing migration (database.js, 2026-06-03) now creates it on next launch. | `SELECT to_regclass('public.cardio_log');` is non-null; `SELECT tgname FROM pg_trigger WHERE tgname='cardio_log_touch_updated_at';` returns 1 row; an own-row insert succeeds and a cross-user insert is rejected by RLS. |
| 065 | `migrate_065_trial_14_days.sql` | **Trial 21→14 days. Applied 2026-06-06 (founder).** `CREATE OR REPLACE start_cascade` with the in-app cardless reverse-trial window changed from `interval '21 days'` to `interval '14 days'` (founder direction 2026-06-06: 14 cardless days + a 7-day Play intro free trial = 21 days free total). Only the interval changes; signature, return keys and the `tier_history` insert are identical to migration 033. The `cascade_advance_due_users` worker is unchanged (it expires on `pro_trial_ends_at <= now()`, so a 14-day window auto-expires at day 14). Safe during beta: `PRO_BETA_ACTIVE` masks trial_state, so no one loses Pro on the current build. The frozen AAB reads `pro_trial_ends_at` with no hardcoded 21-day break (its paywall string still shows "21 days", cosmetic only). Idempotent; safe to re-run. Rollback = re-apply 033's body. Apply alongside the real Play Billing path + the Play Console 7-day offer. | `SELECT pg_get_functiondef('start_cascade()'::regprocedure)` contains `interval '14 days'` and not `interval '21 days'`. |
| 066 | `migrate_066_users_profile_billing_period.sql` | **Billing period. Applied 2026-06-06 (founder).** Adds nullable `billing_period text` to `users_profile` so the Subscription screen shows the right price for monthly vs annual subscribers (flat pricing, 2026-06-06). The Play RTDN webhook (`play-billing-rtdn`) sets it from the purchased product id (`pro_monthly`→'monthly', `pro_annual`→'annual') via a service-role PATCH; not guarded by the `protect_users_profile_tier` trigger (that guards `tier` only). Client reads it via `refreshTierFromCloud`→`store.billingPeriod`→SubscriptionScreen; NULL shows the monthly price, so the frozen AAB and pre-webhook rows are fine. Additive, idempotent (`ADD COLUMN IF NOT EXISTS`). **Redeploy the play-billing-rtdn edge function after applying so it writes the column.** Rollback = `DROP COLUMN billing_period`. | `SELECT column_name FROM information_schema.columns WHERE table_name='users_profile' AND column_name='billing_period';` returns 1 row. |
| 067 | `migrate_067_upgrade_tier_block_client_pro.sql` | **C-1 self-grant fix. Applied 2026-06-06 (founder).** `CREATE OR REPLACE upgrade_tier` (the authenticated function) so it may only downgrade toward `free`: it now raises on `_target_tier <> 'free'` and on `_reason IN ('user_paid','admin')`. Closes the hole where any signed-in caller could grant itself `paid_pro` with a fabricated `_payment_ref` and no receipt check. Real Pro grants come only from the Google Play RTDN via the service-role `upgrade_tier_for_user` (042) after Play API verification; the trial grant is `start_cascade` (both unchanged). Body is migration 033's verbatim plus the guard. Ships WITH the client change (paid purchase = optimistic local unlock reconciled by the RTDN-written tier: `cascade.payAt` + `store.setOptimisticPaid`). Frozen-AAB safe (it never calls `upgrade_tier('pro')`). Idempotent; safe to re-run. Rollback = re-apply 033's `upgrade_tier`. **Apply alongside deploying play-billing-rtdn, or new purchases won't grant Pro server-side.** | `SELECT upgrade_tier('pro','user_paid',NULL,'x');` raises; `SELECT upgrade_tier('free','user_skip','t',NULL);` succeeds with `tier=free`. |
| 069 | `migrate_069_auth_user_fk_cascade.sql` | **Auth-user FK cascade (account deletion). APPLIED 2026-06-07 (founder).** Deleting a user failed with "Database error deleting user" in the dashboard, and the in-app delete left the auth row behind whenever `delete_user_data` missed a table the account had rows in. Root cause: `users_profile.id` and ~25 other public tables reference `auth.users(id)` with NO `ON DELETE` action (defaults to NO ACTION / RESTRICT), so Postgres refuses to delete the auth row while any child row exists. This migration converts every public FK to `auth.users` that is NO ACTION or RESTRICT to `ON DELETE CASCADE` via a dynamic `DO` block; FKs with `ON DELETE SET NULL` (e.g. `ed_pattern_flags.set_by`) are left alone. After this, deleting the auth user cascades all child rows automatically, so deletion works from the dashboard, the admin API and the Edge Function, and a missing table in `delete_user_data` can never strand an account again. Idempotent (skips FKs already CASCADE); safe to re-run. Rollback = recreate the specific constraints without CASCADE (not advised). No app-code or RLS change. | Verification query in the migration footer must return ZERO rows; then deleting a stuck user from Authentication -> Users succeeds. |
| 068 | `migrate_068_tier_trigger_guc_bypass.sql` | **Tier RPC GUC bypass. APPLIED 2026-06-07 (founder), verification query still to run.** Sentry (prod, 2026-06-06): `permission denied to set parameter "session_replication_role"`. `start_cascade`, `upgrade_tier`, `upgrade_tier_for_user` and `cascade_advance_due_users` all toggled `session_replication_role` (a superuser-only parameter) to bypass the `users_profile_protect_tier` trigger while writing `tier`. On hosted Supabase the function owner is not a superuser, so every one threw and aborted: the 14-day Pro trial never started, so a user tapping "Go Pro" never became Pro and the app routed them to the free first-run screen. This migration makes the trigger also allow a tier change when a transaction-local custom GUC `app.allow_tier_change='on'` is set (dotted-namespace GUCs need no special role), and re-creates all four functions to set that flag instead of `session_replication_role`. Bodies reproduced verbatim from 065/067/042/033 with only the two `set_config` lines swapped; signatures, return shapes, grants and transition logic unchanged. Client direct tier writes are still blocked (a client cannot set the GUC). Idempotent (`CREATE OR REPLACE`); safe to re-run. Rollback = re-apply 065/067/042/033 + setup_complete.sql's trigger (restores the broken state, so only roll back if 068 is wrong). No new app-code dependency; the frozen AAB calls `start_cascade` too and benefits. | As an authenticated user with `trial_state='unstarted'`: `SELECT start_cascade();` returns `tier='pro'` and `SELECT tier,trial_state FROM users_profile WHERE id=auth.uid();` shows `pro`/`pro_trial_active`. Then `UPDATE users_profile SET tier='pro' WHERE id=auth.uid();` followed by a re-select must STILL show `free` (client write blocked). |
| 070 | `migrate_070_protect_trial_columns.sql` | **Protect trial columns (audit C-1). Applied 2026-06-08 (founder).** `CREATE OR REPLACE protect_users_profile_tier` so the trigger also reverts client writes to `trial_state`, `trial_started_at`, `pro_trial_ends_at`, `complete_trial_ends_at`, `locked_in_price_tier` (previously only `tier` was guarded), and clamps a client INSERT to a clean unstarted free state. Closes the hole where a user could PATCH their own `pro_trial_ends_at`/`trial_state` via PostgREST for unlimited free Pro (RLS is FOR ALL own-row, migrate_005; the prior security audit only checked `tier`). Uses the same `app.allow_tier_change` GUC bypass as 068, so the trusted RPCs (start_cascade / upgrade_tier / upgrade_tier_for_user / cascade_advance_due_users) are unaffected, and service role bypasses. Frozen-AAB safe: the shipped client never writes these columns. Idempotent (`CREATE OR REPLACE`); rollback = re-apply 068's trigger body. | As an authenticated user with `trial_state='pro_trial_active'`: `UPDATE users_profile SET pro_trial_ends_at = now() + interval '999 days' WHERE id=auth.uid();` then re-select shows the ORIGINAL end (write reverted); `UPDATE users_profile SET trial_state='unstarted' WHERE id=auth.uid();` then re-select still shows `pro_trial_active`. `SELECT start_cascade();` from a genuinely unstarted account still returns `pro`. |
| 071 | `migrate_071_trial_ledger.sql` | **Trial ledger: stop delete-and-restart trial abuse. Applied 2026-06-08 (founder).** The 14-day cardless trial was anchored to `users_profile.trial_state` (keyed by `auth.uid()`), which account-delete wipes, so a delete + re-signup (even same email) got a fresh 14-day trial with no guard. Adds `private.trial_ledger` (a salted SHA-256 of the email, no user_id, in the `private` schema so it is not exposed via PostgREST, and NOT in `delete_user_data`'s list, so it deliberately survives deletion) plus `private.trial_salt` (one per-deployment random salt) and `private.email_trial_hash()`. `CREATE OR REPLACE start_cascade()` reproduces the 068 body (the **GUC** `app.allow_tier_change` bypass, NOT `session_replication_role`) and adds: for an `unstarted` account, hash the email; if it is in the ledger, move straight to `cascade_expired`/`free` (no second trial); otherwise grant the 14 days and record the hash. Privacy: hash retention after deletion is a documented legitimate-interest (fraud-prevention) exception to "delete wipes everything" (IDENTITY doc §E + privacy policy updated). Idempotent (`IF NOT EXISTS` + `CREATE OR REPLACE`; salt is `ON CONFLICT DO NOTHING` so it is generated once). Rollback = re-apply 068's `start_cascade` and drop the private objects (re-opens the abuse). | Fresh account: `SELECT start_cascade();` -> `pro_trial_active` and `private.trial_ledger` gains one row. Then delete + re-signup with the same email and run to Article 9: `SELECT start_cascade();` -> `already_trialled=true`, `trial_state='cascade_expired'`, `tier='free'` (no new 14 days). |
| 062 | `migrate_062_delete_user_data_post025_tables.sql` | **HP-3. Applied 2026-06-06 (founder).** Extends the `delete_user_data` fallback RPC (last completed in migration 025) to the five user-scoped tables added since: `tier_history` (030), `notification_preferences` (044), `food_frequents` (051), `device_push_tokens` (053), `daily_steps` (056). The primary delete path (Edge Function -> `auth.admin.deleteUser` -> ON DELETE CASCADE) already wiped these; the gap was only the fallback used when the Edge Function is un-deployed. `account_deletions_log` is deliberately NOT wiped (it is the surviving deletion audit trail). Reproduces the 025 body verbatim plus the new section; every delete stays wrapped in `EXCEPTION WHEN undefined_table`. Identical signature, so old builds and the frozen AAB keep working. Safe to apply any time; idempotent. | `SELECT pg_get_functiondef('delete_user_data()'::regprocedure)` contains `tier_history`, `notification_preferences`, `food_frequents`, `device_push_tokens` and `daily_steps`, and still contains `account_deletions_log` nowhere. |

> Migration 049 (`migrate_049_drop_peak_week_plans.sql`) is **drafted and HELD** - do NOT apply. It drops `peak_week_plans`, which is still live product state: `getActivePeakWeekPlan` is read by `src/screens/ProGoalSetupScreen.js` and `src/screens/CoachOutputScreen.js` (the B4 contest countdown), and the push and pull paths in `src/lib/sync.js` still carry the table. Applying it would break sync and remove a shipped surface. See the migration's own header for the full client-side prerequisite list.

> Migration 051 is independent of 049/050 and safe to apply any time. Until it's applied, the Frequents tab simply shows its empty state (the `food_frequents_pull` RPC call fails quietly and the cache stays empty); nothing else is affected.

## Migrations 072-135

Rebuilt 2026-08-10: every migration after 071 was previously undocumented
here, so a reader of the authoritative tracker could not learn that
unapplied migrations exist at all. Status below is taken from each file's
own header, cross-checked against the 2026-07-27 production sweep recorded
in `docs/TASKBOARD.md`. Verification queries live in the migration files
themselves; add a row here whenever a migration is added.

| # | File | What it adds | Applied to production |
|---|---|---|---|
| 072 | `migrate_072_workouts_readiness_columns.sql` | `workouts.sleep_quality` + `energy_score` (COMP-008 pre-workout readiness). | **NEVER APPLIED, SUPERSEDED.** Its content shipped inside 118 on 2026-07-11. Kept for history; do not run. |
| 073 | `migrate_073_session_adjustment_telemetry.sql` | Telemetry allow-list: `session_adjustment_shown`, `session_adjustment_reverted` (COMP-015). | YES (2026-07-27 sweep) |
| 074 | `migrate_074_methodology_telemetry.sql` | Telemetry allow-list: `methodology_opened` (COMP-006). | YES (2026-07-27 sweep) |
| 075 | `migrate_075_recap_telemetry.sql` | Telemetry allow-list: `recap_opened` (COMP-005). | YES (2026-07-27 sweep) |
| 076 | `migrate_076_first_session_choice_telemetry.sql` | Telemetry allow-list: `first_session_choice` (COMP-013). | YES (2026-07-27 sweep) |
| 077 | `migrate_077_chart_window_telemetry.sql` | Telemetry allow-list: `chart_window_changed` (COMP-019). | YES (2026-07-27 sweep) |
| 078 | `migrate_078_streak_telemetry.sql` | Telemetry allow-list: `streak_week_resolved`, `streak_milestone_reached`, `streak_paused` (COMP-018). | YES (2026-07-27 sweep) |
| 079 | `migrate_079_cancel_reason_telemetry.sql` | Telemetry allow-list: `cancel_reason_captured` (COMP-025-A, enum values only). | YES (2026-07-27 sweep) |
| 080 | `migrate_080_step_tdee_telemetry.sql` | Telemetry allow-list: `step_tdee_modifier_evaluated` (COMP-026). | YES (2026-07-27 sweep) |
| 081 | `migrate_081_training_partners.sql` | The four training-partner tables (`partnerships`, week signals, cheers, invites) with RLS (NEW-002). | YES (2026-07-27 sweep) |
| 084 | `migrate_084_watch_telemetry.sql` | Telemetry allow-list: the four Apple Watch events (COMP-020). | YES (2026-07-27 sweep) |
| 085a | `migrate_085_food_quality_telemetry.sql` | Telemetry allow-list: `meal_plan_assembled`, `food_promote_failed`, `ocr_low_confidence_saved`, `food_sanity_check_failed`. | YES (2026-07-27 sweep) |
| 085b | `migrate_085_notification_preferences_checkin_missed.sql` | Widens the `notification_preferences` category CHECK to admit `checkin_missed` (OPP-C03). Superseded in scope by 125. | YES (2026-07-27 sweep) |
| 086 | `migrate_086_meal_plans.sql` | `meal_plans` cloud mirror (epoch-ms timestamps, `plan_json` jsonb). | YES (2026-07-27 sweep) |
| 087 | `migrate_087_cardio_log_ext_id.sql` | `cardio_log.ext_id` + partial unique index for passive import de-duplication. Historical: cardio logging was removed from the product 2026-08-10 (D92-1/D95); the table and column are retained, unread by any writer. | YES (2026-07-27 sweep) |
| 088 | `migrate_088_drop_debug_log_open_insert.sql` | Drops the open INSERT policy on `debug_log_uploads` (audit F-013). | YES (2026-07-27 sweep) |
| 089 | `migrate_089_plan_folders.sql` | `plan_folders` table + RLS + `programmes.folder_id` (free feature, never Pro-gated). | YES (2026-07-27 sweep) |
| 090 | `migrate_090_food_delete_tombstones.sql` | `deleted_at` tombstones on `food_favourites` + `daily_water`, and the bulk pull/push RPCs taught to carry them. | YES (2026-07-27 sweep) |
| 091 | `migrate_091_exercise_type.sql` | `exercises.exercise_type` + `custom_exercises.exercise_type` with a five-value CHECK; `weight_reps` stays the default. | YES (2026-07-27 sweep) |
| 092 | `migrate_092_partner_end_purge.sql` | `end_partnership(_pair_id)` so unpair actually deletes the pair's shared signals and cheers (the in-app promise / GDPR). | YES (2026-07-27 sweep) |
| 093 | `migrate_093_landmark_telemetry.sql` | Telemetry allow-list: `tonnage_milestone_reached`, `perfect_month_reached`. | YES (2026-07-27 sweep) |
| 094 | `migrate_094_users_profile_sex.sql` | `users_profile.sex` (nullable + CHECK) so biological sex survives a cloud restore alongside the rest of the profile. | YES (2026-07-27 sweep) |
| 095 | `migrate_095_trial_resume_within_window.sql` | `start_cascade` resumes an unspent trial inside its original 14-day window after account deletion. | YES (2026-07-27 sweep) |
| 096 | `migrate_096_delete_user_data_completeness2.sql` | Extends the `delete_user_data` fallback RPC to every table added since 062 (Article 17 completeness). | YES (2026-07-27 sweep) |
| 097 | `migrate_097_deletion_log_anonymise.sql` | Replaces plaintext `account_deletions_log.user_email` with a salted hash (Article 5(1)(e)). | YES (2026-07-27 sweep) |
| 098 | `migrate_098_deletion_sweeper.sql` | Server-side deletion sweeper that finishes a deletion the Edge Function could not complete. | YES (2026-07-27 sweep) |
| 099 | `migrate_099_funnel_telemetry.sql` | Telemetry allow-list: the activation-funnel events (`onboarding_step_completed`, the three firsts, `trial_lapse_day1_return`). | YES (2026-07-27 sweep) |
| 100 | `migrate_100_partner_shared_blocks.sql` | `partner_shared_blocks` (one shared block per pair) + RLS + LWW trigger + purge-path extension. | YES (2026-07-27 sweep) |
| 101 | `migrate_101_longest_run_pb_telemetry.sql` | Telemetry allow-list: `longest_run_pb_reached`. | YES 2026-07-10 (Claude-run, founder-authorised) |
| 102 | `migrate_102_partner_safety_consent.sql` | Partner STEP A: `partner_sharing` consent type + notice version, single-mint invites, and the rest of the safety foundation. | YES 2026-07-10 |
| 103 | `migrate_103_feature_locked_telemetry.sql` | Telemetry allow-list: `feature_locked_viewed` (the Pro lock view half of the funnel). | YES 2026-07-10 |
| 104 | `migrate_104_photo_prompt_telemetry.sql` | Telemetry allow-list: `photo_prompt_shown`, `photo_prompt_accepted`. | YES 2026-07-10 |
| 105 | `migrate_105_partner_weekly_intention.sql` | Partner D5-A: the mutual weekly session aim (a small integer per member per week). | YES 2026-07-10 |
| 106 | `migrate_106_partner_cheer_kind.sql` | Partner D5-B1: the acknowledgement enum column on `partner_cheers`. | YES 2026-07-10 |
| 107 | `migrate_107_partner_win_cards.sql` | Consent-gated partner win cards (no raw sets, food, coach notes, metrics or images). | YES 2026-07-10 |
| 108 | `migrate_108_founder_pro_ledger.sql` | Private founder Pro ledger so founder test accounts stay Pro across delete/re-signup. | YES 2026-07-10 |
| 109 | `migrate_109_micronutrient_columns.sql` | The 27 UK-NRV micronutrient columns on `foods` + `custom_foods` (MN-1). | YES 2026-07-10 |
| 110 | `migrate_110_perday_target_offsets.sql` | `perday_target_offsets` cloud mirror for the per-day-of-week calorie offsets (L05-PDT1). | YES 2026-07-10 |
| 111 | `migrate_111_nutrition_targets_goal_protein.sql` | `nutrition_targets.goal` + `protein_approach` (L05-NT1). | YES 2026-07-10 |
| 112 | `migrate_112_allergen_excludes.sql` | `users_profile.allergen_excludes` so an FSA allergen set survives a device change. | YES 2026-07-10 |
| 113 | `migrate_113_routine_position.sql` | `routines.position` for day-level plan reordering. | YES 2026-07-10 |
| 114 | `migrate_114_food_entry_weight_state.sql` | `food_entries.weight_state` (`as_weighed`/`raw`/`cooked`), a stored label with no conversion. | YES 2026-07-10 |
| 115 | `migrate_115_food_entry_eaten_at.sql` | `food_entries.eaten_at`, the optional editable time eaten (D22). | YES 2026-07-10 |
| 116 | `migrate_116_food_library_pull_micros.sql` | Re-issues `food_library_pull` to select the micronutrient columns 109 added. | YES 2026-07-10 |
| 117 | `migrate_117_telemetry_view_grants.sql` | Revokes anon/authenticated SELECT on `engine_telemetry_daily` (security-advisor ERROR). | YES 2026-07-11 |
| 118 | `migrate_118_workouts_recipes_sync_schema_fix.sql` | Four cloud/client drift fixes, including 072's `workouts.energy_score` + `sleep_quality` and the recipes/saved_meals sync shape. | YES 2026-07-11 |
| 119 | `migrate_119_lock_direct_client_writes.sql` | Closes four trust-boundary holes where a permissive RLS write policy let `authenticated` bypass a SECURITY DEFINER RPC (Codex adversarial audit). | YES - first run 2026-07-12 outside the runner, re-applied through it 2026-07-27 |
| 120 | `migrate_120_marketing_waitlist.sql` | `marketing_waitlist` (public, GDPR-consented signups). Renumbered from a historical 119. | YES 2026-07-12 |
| 121 | `migrate_121_marketing_hq_tables.sql` | `marketing_admins` + the four Marketing HQ tables. Renumbered from a historical 120. | YES 2026-07-12 |
| 122 | `migrate_122_marketing_admins_self_read.sql` | Own-row read policy on `marketing_admins`. Renumbered from a historical 121. | YES 2026-07-12 |
| 123 | `migrate_123_retention_email_loop.sql` | The four retention-email tables (log, opt-out, survey responses, schedule). Renumbered from a historical 122. | YES 2026-07-12 |
| 124 | `migrate_124_marketing_email_optout_anon_insert.sql` | Anon INSERT-only policy on `marketing_email_optout` so the public unsubscribe page works. | YES 2026-07-12 |
| 125 | `migrate_125_notification_preferences_category_full_enum.sql` | Widens the `notification_preferences` category CHECK to the full 23-value client enum (Sentry VOLYUME-20/21/22). | YES 2026-07-27 (founder: "Yes run 119 and 125 against production") |
| 126 | `migrate_126_scan_calibration_events.sql` | `scan_calibration_events`, anonymous by construction, client INSERT only (D81). | YES 2026-07-13 |
| 127 | `migrate_127_scan_calibration_vision_debug.sql` | Founder-account-only diagnostic columns on `scan_calibration_events` (D83). | YES 2026-07-13 |
| 128 | `migrate_128_apple_review_accounts.sql` | Seeds the two App Review sign-in accounts (Pro + Free). | YES 2026-07-27 |
| 129 | `migrate_129_mesocycles_deload_week.sql` | `mesocycles.deload_week` so the user's real deload placement can sync. | YES (file header: 2026-08-06, founder GO) |
| 130 | `migrate_130_revoke_anon_execute_security_definer.sql` | Revokes anon EXECUTE on 34 SECURITY DEFINER functions; authenticated and service_role keep theirs. | YES (file header: 2026-08-06, founder GO) |
| 131 | `migrate_131_mesocycles_block_ledger.sql` | `mesocycles.block_ledger` jsonb (adaptive mesocycle Stage 6). | YES 2026-08-09, verified |
| 132 | `migrate_132_planned_muscle_volume_provenance.sql` | Landmark bounds + seed provenance on `planned_muscle_volume` (Campaign 1 P0-1). | **YES - applied 2026-08-12, verified** (row corrected 2026-08-18 against the CURRENT STATUS block, which is the authority) |
| 133 | `migrate_133_delete_privacy_pref_rows.sql` | Deletes `@volyume_privacy_prefs` rows that should never have been transmitted (Campaign 1 P0-2). | **YES - applied 2026-08-12** (no-op: 0 rows; row corrected 2026-08-18 against the CURRENT STATUS block) |
| 134 | `migrate_134_stale_write_triggers.sql` | Refuse-stale-write triggers on the nine unguarded coaching-state tables (Campaign 1 P0-8). | **YES - applied 2026-08-12, verified** (row corrected 2026-08-18 against the CURRENT STATUS block) |
| 135 | `migrate_135_coach_outputs_week_unique.sql` | De-duplicates `coach_outputs` per user-week, then a unique index (Campaign 1 review finding 10). | **YES - applied 2026-08-12** (step 3 silent no-op, see the DEFECT note in the CURRENT STATUS block; row corrected 2026-08-18) |
| 136 | `migrate_136_exercise_intent.sql` | `exercise_intent`, `exercise_swaps`, `exercise_slot_defaults` - the cloud half of the Campaign 9 exercise-intent layer (local schema v73). Must land BEFORE a build carrying their sync push ships. | **YES - applied 2026-08-12, verified** (this row said "awaiting the phrase" until 2026-08-14; corrected against the CURRENT STATUS block above, which is the authority) |
| 137 | `migrate_137_exercise_swap_scope.sql` | `exercise_swaps.scope` ('session' \| 'programme'), so a temporary in-workout substitution is distinguishable from a permanent programme replacement. Campaign 16 quality law 1. NULL means the row predates the column; the client's NEGATIVE reading counts only 'programme', so an unknown row can never cost a user an exercise. Local schema v75. | **YES - LIVE, verified 2026-08-18** (`exercise_swaps.scope` present, text, nullable, checked directly against production during the 142/143 batch; the exact apply date/session is not resolvable from the repository - see the 2026-08-18 batch note above). |
| 138 | `migrate_138_food_swaps.sql` | `food_swaps` - the cloud half of the Campaign 17A job 3 food-intent layer (local schema v77). `scope` is `just_this_time` or `persistent`, NOT NULL: a one-off swap ("no chicken in the house tonight") must never teach food dislike, while a standing replacement ("use turkey from now on") legitimately steers future plans. Ship order does not matter; until it runs the table is device-local. | **YES - LIVE, verified 2026-08-18** (`food_swaps` table present in production, checked directly during the 142/143 batch; apply date/session not resolvable from the repository). |
| 139 | `migrate_139_routine_exercises_selection_reason.sql` | Adds nullable `routine_exercises.selection_reason` so Campaign 16 selector provenance survives cloud backup and fresh-device restore. Client push retries without the optional column until it exists. | **YES - LIVE, verified 2026-08-18** (`routine_exercises.selection_reason` present in production, checked directly during the 142/143 batch). |
| 140 | `migrate_140_session_resolutions.sql` | Campaign 18 explicit `SKIPPED_BY_USER` / `ENDED_EARLY` session resolutions, owner/parent RLS, and deterministic refuse-stale conflict trigger. Renumbered from a colliding draft named 137; local schema counterpart is live. | **YES - LIVE, verified 2026-08-18** (`session_resolutions` table present in production, checked directly during the 142/143 batch). 049 is unrelated and remains HELD. |
| 141 | `migrate_141_effective_maintenance_memos.sql` | Campaign 19 effective-maintenance memo + revalidation marker (cloud half of local v80/v81). | **YES - LIVE, verified 2026-08-18** (`effective_maintenance_memos` table present in production, checked directly during the 142/143 batch). |
| 142 | `migrate_142_exercise_intent_expiry.sql` | `exercise_intent.expires_at` (timestamptz) - the D107-2 PATTERN_AVOID day-bound duration (local `expires_at_ms`, schema counterpart live). Must land BEFORE a build carrying the PATTERN_AVOID push ships. | **YES - applied 2026-08-18, verified** (Claude-run on the founder phrase; column present, timestamptz, nullable). |
| 143 | `migrate_143_load_semantics.sql` | `exercises.load_semantics` + `custom_exercises.load_semantics` (text, four-value CHECK) - the D107-2 weight-meaning axis (total / per_hand / assisted / added_bodyweight). | **YES - applied 2026-08-18, verified** (Claude-run, same batch as 142; both columns and both named CHECKs present). |
| 145 | `migrate_145_capability_constraints.sql` | `capability_constraints` - the CC26 capability lane's cloud table (role baseline/episode, source, rule_kind, laterality, interval fields, supersession lifecycle), refuse-stale trigger, owner RLS, and `delete_user_data()` recreated with the capability deletes (Art 9 erasure reach). Local schema counterpart is live (CC26). | **YES - APPLIED 2026-08-21** (founder phrase, MCP apply; verified: table/RLS/policy/trigger/indexes). |
| 146 | `migrate_146_session_constraint_effects.sql` | `session_constraint_effects` - per-workout constraint-effect provenance (one row per workout, effects JSON), refuse-stale trigger, owner RLS. Inert until CC27+ writes effects. | **YES - APPLIED 2026-08-21** (same batch; verified incl. unique (user_id, workout_id)). |
| 147 | `migrate_147_capability_consent.sql` | Widens the `consent_log` CHECK with `capability_data`, adds `users_profile.capability_data_consent`/`_at`, and `record_capability_consent()` RPC (granular Art 9 consent for the capability lane, separate from healthConsent). | **YES - APPLIED 2026-08-21** (same batch; CHECK widened to five values; RPC present; ACL aligned to record_health_consent via migrate_147_capability_consent_acl_revoke). |
| 148 | `migrate_148_exercise_demands.sql` | CC27 demand ontology: ten nullable demand columns on `exercises` + `custom_exercises` (position/floor/overhead/grip/unilateral/bilateral upper+lower/axial/impact/balance; NULL = UNKNOWN, CAP-8). Until it runs, custom-exercise pushes fail soft (the migrate_143 tolerated mode) and local derivation stays authoritative via the pull applier's COALESCE. | **YES - APPLIED 2026-08-21** (same batch; ten columns verified on both tables). |
| 149 | `migrate_149_swap_cause_effective_choice.sql` | CC29: `exercise_swaps.cause` (eligibility-derived 'constraint' provenance, CAP-13) + `capability_constraints.effective_choice` (the section 14 Apply/Decline standing choice). Both nullable additive; pushes fail soft until applied. | **YES - APPLIED 2026-08-21** (same batch; both columns verified). |
| 150 | `migrate_150_capability_telemetry.sql` | **RETIRED, NEVER TO BE RUN** (founder no-outside-party law + Q4 ruling, 2026-08-21): even content-free capability events land per-user, so their presence could reveal capability-lane use. Client emission and catalogue entries removed the same day; the file is now a no-op kept for numbering. | **RETIRED UNAPPLIED - exclude from every batch.** The capability run set is 145-149 and 151. |
| 151 | `migrate_151_weight_bearing_hands.sql` | Gap-closure Phase C: eleventh demand column `weight_bearing_hands` (boolean, NULL = unknown) on `exercises` + `custom_exercises` - the push-up class loads extended wrists while reading grip-free, so wrist/hand restrictions were inexpressible. Movement metadata only, no user data. Until it runs, custom pushes carrying the field fail soft per the migrate_143 tolerated mode. | **YES - APPLIED 2026-08-21** (same batch; column verified on both tables). |
| 152 | `migrate_152_capability_adaptation_mode.sql` | CC33 D112 R8 (section 25, audit T2-26): `capability_constraints.adaptation_mode` ('hold' \| 'propose'; NULL = propose) - the per-episode "just hold my plan" choice. Additive nullable; the push includes the field only when a pushed row carries it. | **YES - APPLIED 2026-08-28** (founder authorisation given as an explicit named confirmation of "Apply migrate_152 to the production database" in chat, recorded here as the phrase-gate equivalent; MCP apply; verified: column text/nullable with its CHECK present via information_schema). |
| 155 | `migrate_155_partner_cheer_server_date.sql` | Replaces the partner-cheer INSERT policy so `sent_on` must be the database's UTC date. Closes arbitrary-date daily-rate bypass; deploy with the matching `partner-cheer` Edge Function change. | **APPLIED 2026-09-26** (founder phrase "run against production: 155"; see the status block). |
| 156 | `migrate_156_activation_funnel_telemetry.sql` | Replaces `record_engine_telemetry` with the complete allow-list: migration 104's 87 names plus the 18 activation and programme funnel events the client emits (first_workout_started, first_weigh_in, checkin_started, first_checkin_completed, coach_result_viewed, coach_recommendation_accepted/declined, notification_permission_requested, setup_started, first_home_landed, plan_preview_shown/confirmed/dismissed, block_decision, library_plan_previewed, manual_plan_started, manual_plan_saved, plan_replaced). Create-or-replace, idempotent. Rollback: re-apply 104. | **YES - APPLIED 2026-09-04** (exact phrase; MCP; verified as above). |
| 157 | `migrate_157_pause_cascade_cron.sql` | Unschedules the `cascade-advance-due-users` pg_cron job (migration 031) on the fully-free product; the function stays defined, nothing else touched. Rollback: one `cron.schedule` statement (see file header). | **YES - APPLIED 2026-09-04** (exact phrase; MCP; verified: zero matching cron rows, function still defined). |
| 158 | `migrate_158_routine_exercise_groups.sql` | Exercise library expansion EL-9: two nullable columns on `routine_exercises` (`group_kind` 'circuit'\|null=superset, `round_rest_seconds`) for the circuit model. Client push omits both while `CIRCUIT_SYNC_COLUMNS_ENABLED` (src/lib/sync/featureFlags.js) is false; pull reads both via `?? null`. | **APPLIED AND VERIFIED 2026-09-05** (Claude-run batch below). |
| 159 | `migrate_159_workout_set_evidence_class.sql` | Exercise library expansion EL-7: nullable `workout_sets.evidence_class` (null=conventional \| 'circuit' \| 'ballistic' \| 'circuit_ballistic'), stamped by the live screen, never user-chosen. Client push omits it while `CIRCUIT_SYNC_COLUMNS_ENABLED` is false; pull reads it via `?? null`. | **APPLIED AND VERIFIED 2026-09-05** (Claude-run batch below); flag flipped ON in the same landing. |
| 160 | `migrate_160_community.sql` | Community (Social / Community / Discovery campaign, `docs/social-discovery-2026-09-06/30-BLUEPRINT.md` section 3). Fourteen `community_*` tables (profiles, follows, blocks, mutes, programmes + uses, posts, reactions, comments, reports, moderators, moderation log, activity, rate events), all RLS-enabled with NO anon/authenticated policy and ALL privileges revoked from both; 41 SECURITY DEFINER RPCs pinned to `search_path = public, pg_temp` as the only ingress and egress (SD-14). Widens the `consent_log` CHECK (`community_visibility`) and the `notification_preferences` category CHECK (`community_follow`, `community_activity`); seeds `community_moderators`; re-issues `delete_user_data()` in full with two-sided Community deletes. Rollback: drop the fourteen tables and the `community_*` / `_community_*` functions, re-apply migrate_154, re-narrow both CHECKs (see the file header). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 161 | `migrate_161_community_connections.sql` | Community connections, messaging, the shared training profile and the discovery surfaces (Discovery campaign, `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md` section 11; SD-20 to SD-32). Thirteen additive `community_profiles` columns (`connect_from`, `open_to_partner`, `partner_prefs`, `show_programmes`, `connection_count`, eight `tp_*` bands); three new tables (`community_connections`, `community_conversations`, `community_messages`), all RLS-enabled with NO anon/authenticated policy and ALL privileges revoked from both; 23 SECURITY DEFINER RPCs pinned to `search_path = public, pg_temp` as the only ingress and egress (SD-14). Widens the `community_activity.kind` CHECK (`connect_request`, `connect_accepted`), the `community_reports.target_kind` CHECK (`message`) and the `notification_preferences.category` CHECK (`community_message`). Moves the Community rules to version 2 with a re-consent path and the new `rules_outdated` refusal. Re-issues `_community_profile_card`, `community_get_me`, `community_upsert_profile`, `community_block`, `community_unfollow`, `community_leave` and `delete_user_data()` in full, the last with two-sided deletes for the three new tables. DEPENDS ON 160. Rollback: drop the three tables and the thirteen columns, drop the `community_*` / `_community_*` functions this file creates, re-apply migrate_160, re-narrow the three CHECKs (see the file header). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 162 | `migrate_162_gym_directory.sql` | The UK gym master database (founder brief 2026-09-06, `docs/gym-database-2026-09-06/20-BLUEPRINT.md`, GD-01 to GD-17), schema only, no venue rows. Seven new tables: `gym_brands`/`gym_venues`/`gym_postcode_sectors` (`global_read_only`, RLS on, one SELECT policy for `authenticated`) and `gym_venue_sources`/`gym_venue_history`/`gym_submissions`/`gym_reports` (`rpc_only`, RLS on, no policy, all privileges revoked from anon/authenticated). Two additive `community_profiles` columns (`gym_id`, `other_gym_ids`, capped at 3) plus a trigger deriving `gym_key`/`gym_label` from `gym_id`. Eleven new SECURITY DEFINER RPCs pinned to `search_path = public, pg_temp`, granted to `authenticated` only: `gyms_search`, `gyms_near`, `gyms_in_place`, `gyms_get`, `gyms_suggest`, `gyms_submit`, `gyms_confirm_submission`, `gyms_report`, `gyms_review_submission`, `gyms_review_report`, `community_set_gyms`. Re-issues `community_gym_summary` (resolves `gym:<uuid>` keys from `gym_venues`, keeps the legacy free-text path), `community_gym_suggest` (delegates to `gyms_suggest`, same signature) and `delete_user_data()` in full (anonymises `gym_submissions.submitter_id`/`gym_reports.reporter_id`). DEPENDS ON 160 and 161. Rollback: drop the seven tables and the two columns, drop the `gyms_*`/`_gyms_*` functions and `_community_gym_key_sync`, re-apply migrate_161 to restore `community_gym_summary`/`community_gym_suggest`/`delete_user_data()` to their 161 bodies (see the file header). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 163 | `migrate_163_community_place_and_finder.sql` | Community place + finder (community product audit 2026-09-07, `docs/community-product-audit-2026-09-07/30-IMPLEMENTATION.md` section 1.1). Five additive `community_profiles` columns (`place_key`, `place_label`, `place_lat`, `place_lng`, `place_kind`, capped `('outward','town')`) plus an index. Two new SECURITY DEFINER RPCs granted to `authenticated` only: `gyms_place_centroid`, `community_set_place`. `gyms_search`/`community_find_people` DROPped-and-recreated with a new trailing parameter each (`_radius_m`, `_filters`); `gyms_search` also gains a postcode centroid + radius union, `operator_unconfirmed`, region/local-authority/country and a Finding-S1 fuzzy sort key; `gyms_near` gains `operator_unconfirmed`, an 80,468 m radius clamp and `truncated`; `gyms_get`/`gyms_in_place` gain region/local-authority/country; `gyms_submit` gets a stripped-Jaccard duplicate check (Finding D2) plus the GD-06 brand signal (same brand + same postcode unit, or same brand + same sector within 150 m of a real coordinate, is a merge regardless of Jaccard). `community_set_gyms`/`community_upsert_profile` re-issued to backfill place from the main gym's town; `_community_profile_card` re-issued (`place_label`, `age_band`, `can_connect`); `community_find_people` gains combinable `_filters`, keyset paging, a 1,000-row scan cap and the SD-28 fallback; `community_suggested_people` re-issued for the mute exclusion; `community_report` accepts `target_kind = 'message'`; `community_moderation_queue` re-issued with a message content preview (first 200 characters + conversation id). DEPENDS ON 160, 161 and 162. Rollback: drop the five columns and the new/re-issued functions, re-apply 160 (community_suggested_people/community_report/community_moderation_queue) and 162 (everything else) to restore their pre-163 bodies (see the file header). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 164 | `migrate_164_community_gap_closure.sql` | Final competitive gap closure (community product audit 2026-09-07, `docs/community-product-audit-2026-09-07/40-GAP-CLOSURE.md`). Retires the shared-programme layer's nine RPCs (EXECUTE revoked from everyone; tables stay, hold no rows); re-issues `community_find_people`/`community_suggested_people`/`community_dimension`/`community_comment`/`community_report` without the programme signal. Two additive `community_profiles` columns (`show_gym`, `show_place`) plus their setters, enforced in `_community_profile_card` and `community_find_people`. `community_search_people` re-issued (substring name match, 40-candidate cap). `community_list_followers` and `community_my_status` added. `community_messages` gains `ref_payload`; `community_send_message` DROPped-and-recreated with a session-suggestion payload; `community_respond_session` added. `notification_preferences` gains a quiet-hours sentinel row (`quiet_start`/`quiet_end`/`tz`) plus `community_set_quiet_hours`. DEPENDS ON 160, 161, 162 and 163. Rollback: see the file header. | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 165 | `migrate_165_community_boards_groups.sql` | Community boards, consistency counters and groups (community product audit 2026-09-07, `docs/community-product-audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md` sections 1-3 and 6, `40-GAP-CLOSURE.md` sections 4-5). Nine additive `community_profiles` columns (eight `c_*` consistency counters plus `share_consistency`); `community_update_training_profile` re-issued to accept the counters only when `share_consistency` is true. `community_board` added (four scopes, three windows, keyset paged, ranked over the whole eligible set). Three new tables (`community_groups`, `community_group_members`, `community_group_invites`), RLS on with no policy, all privileges revoked from anon/authenticated; sixteen new group RPCs plus `community_group_feed`; minors refused everywhere; last-admin-cannot-leave rule. Widens `community_activity.kind` (three group kinds, riding the `community_follow` category) and `community_reports.target_kind` (`group`); `community_report`/`community_moderation_queue` re-issued for group reports. `delete_user_data()` re-issued in full with two-sided group deletes and the promote-or-close rule. `supabase/functions/community-notify/index.ts` updated for the three group notification kinds. DEPENDS ON 160, 161, 162, 163 and 164. Rollback: see the file header. | **APPLIED 2026-09-07** (`apply-named-sql.yml`, Management API path, batch with 160-163 or 164-165 as applicable). |
| 166 | `migrate_166_community_rate_check_hotfix.sql` | **SUPERSEDED BY 167 — DIAGNOSIS WAS WRONG.** Guarded `_community_rate_check`'s opportunistic-prune DELETE with an exception handler on the theory (Sentry VOLYUME-37, Postgres 25006) that some app-side connections were landing read-only (a "pooler/routing condition"). That was an inference stated as fact, and it was incorrect: applied to production 2026-09-07, it made no measurable difference — Sentry recorded the identical error on the very next call, now on the mandatory INSERT a few lines below the guarded DELETE. See 167 for the real cause and fix. | **APPLIED 2026-09-07** (`apply-named-sql.yml`, run #7) — **functionally superseded by 167**, which reverts this migration's exception guard once the real cause is fixed. |
| 167 | `migrate_167_gyms_stable_volatility_fix.sql` | **REAL ROOT-CAUSE FIX for VOLYUME-37.** Read via `pg_get_functiondef` against the live database (not inferred): `gyms_search`, `gyms_near`, `gyms_in_place`, `gyms_get` and `gyms_place_centroid` (all re-issued by 163) are declared STABLE. PostgREST forces a hard READ ONLY transaction for any RPC call to a STABLE/IMMUTABLE function regardless of HTTP verb; all five call `_community_rate_check`, which writes (DELETE + INSERT). Every call to any of the five was therefore guaranteed to fail on the write, deterministically, not intermittently — matching both founder reports (no results within any radius with location on, and a plain name search failing with no location at all; both paths call these functions). No other Community RPC calling `_community_rate_check` is STABLE. Fix: re-issues the five functions with bodies unchanged and STABLE removed (now VOLATILE); reverts 166's exception guard on `_community_rate_check` back to a plain, unguarded DELETE, since the real cause is fixed and swallowing errors was never a cure. DEPENDS ON 160, 162, 163. Rollback: re-apply 163's versions of the five functions and 166's guarded rate-check (not recommended, restores the incident). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, run #8). Verified against production: all five functions `provolatile = 'v'`, `_community_rate_check` carries no exception guard. Verified against Sentry (`search_events`, `errors` dataset, 1h window): the last "read-only transaction" event is 16:52:47Z, before this deploy (17:12:57Z) — zero new occurrences since. |
| 168 | `migrate_168_gym_finder_relevance_and_order_fix.sql` | Two pre-existing gym-finder defects, surfaced by founder device testing the moment 167 made the finder reachable again (not part of VOLYUME-37, not caused by 166/167). (1) `gyms_near` ordered `operator_unconfirmed ASC, distance_m ASC` — verification status BEFORE distance, so a confirmed venue miles away sorted ahead of a closer unconfirmed one on a screen whose entire point is "nearest first" (device report: Anytime Fitness Southport 4.2mi listed above Formby Hall Golf Resort 0.4mi). Fixed: distance is now the primary key, verification the tie-break. (2) `gyms_search`'s token-overlap match qualifies a venue on ANY shared token with no distinction between a distinguishing word and a generic venue-type word; confirmed directly against production, "volt gym" matched 4,075 of ~10,600 open venues on "gym" alone, swamping the 4 real Volt-named venues within the 40-row cap. Fixed: a fixed generic-word list (gym, fitness, club, centre, leisure, studio, health, academy, training, sports, bare stopwords) is stripped from the tokens used to qualify a match, falling back to the full set only when every typed token is generic; confirmed the fix drops "volt gym"'s candidate count to the correct 4. A third, client-only defect in the same investigation (`src/components/community/GymPicker.js`: the near-list was unconditionally merged into text-search results, so a typed name like "volt" alone still showed a page of unrelated nearby venues ahead of the real matches) is a JS fix, not a migration — see the commit for that file. DEPENDS ON 160, 162, 163, 167. Rollback: re-apply 167's versions of `gyms_search`/`gyms_near` (not recommended, restores both defects). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, run #9). Verified against production: `gyms_near` carries the distance-first ORDER BY; `gyms_search` carries the generic-word list; re-ran the "volt" match-count check directly against live `gym_venues` — 4 matches (correct), down from the pre-fix 4,075 for "volt gym". |
| 169 | `migrate_169_community_board_x_alias_fix.sql` | `community_board` (165, the "My gym"/"Following"/"Everyone"/group consistency board) has failed on EVERY call since it was deployed — a pure SQL syntax defect, not caused by anything today, invisible to the JS unit suite (no local Postgres in CI for SECURITY DEFINER functions). Founder device report ("Could not load this board"); Sentry VOLYUME-37 changed error under the same grouping to Postgres 42P01 "missing FROM-clause entry for table \"x\"", first seen the day 165 shipped. Root cause read off the live function: all three ranking CTEs wrote `SELECT x.*, ... FROM (SELECT unnest(v_items) AS x) u` — `x` is the column alias from `unnest`, not a table alias (the derived table itself is `u`), so `x.*` asks Postgres to expand a table that does not exist. Every other Community function using this identical keyset-paging idiom (160-164) correctly writes `SELECT u.x`/`SELECT t.x`; this was a one-off copy-paste slip isolated to `community_board`, confirmed by grepping every `unnest(v_items) AS x` site in the repo. Fix: `SELECT x.*,` → `SELECT u.x,` in all three CTEs, verified to run correctly against a fabricated `v_items` array before writing this migration. No other change to the function. DEPENDS ON 165. Rollback: re-apply 165's version of `community_board` (not recommended, restores the 100%-failure defect). | **APPLIED 2026-09-07** (`apply-named-sql.yml`, run #10). Verified against production: the function definition no longer contains `SELECT x.*,` and now contains `SELECT u.x,`. Verified against Sentry (`search_events`, errors dataset, 1h window): the 3 "missing FROM-clause" events found are all timestamped 17:42Z, before this deploy (18:03:43Z) — zero new occurrences since. |
| 170 | `migrate_170_community_connection.sql` | Communities revamp part A (`docs/communities-revamp-2026-09-10/20-BLUEPRINT.md`; contract `22-MIGRATION-170A-CONTRACT.md`): `discipline_keys` taxonomy (15 keys, max 3) with validating/labelling helpers; `_community_profile_card` gains discipline fields and the nine migrate_165 consistency counters, gated on the owner's `share_consistency`/`status`/`is_minor`; `community_dimension`/`community_dimensions_me` (the latter DROPped and re-created with a required `_today`) gain `discipline`/`age_band` cohorts with member/trained-today counts and a sample, via new helper `_community_cohort_stats`; `community_board` gains scopes `area`/`style`/`discipline`/`age_band`; new `community_hub_summary(_today)`; `community_find_people` (DROPped and re-created) gains a hard `_discipline` filter. No new table; `delete_user_data()` unchanged. DEPENDS ON 160, 161, 162, 163, 164, 165, 167, 169. Parts A2 (`community_dimension_recent`, group count alignment) and B (ambient sharing with server-side consent, group audiences, notes, Together, Respect everyone, the daily Respect digest table, connect reasons) are in the SAME file. Rollback: see the file header. | **APPLIED 2026-09-10** (founder phrase; Claude-run through the Supabase MCP connection after workflow run #11 failed HTTP 401 on the repo token; checksum-verified chunks, each part executed atomically; both acceptance blocks passed; verified read-only afterwards - see the status block above). |
| 171 | `migrate_171_community_friends_trained_today.sql` | One count-only RPC `community_friends_trained_today(_today)` for the home-screen widget's friends line (communities revamp phase 4, CR-14; fresh-eyes review finding 9, data minimisation): returns the number of people the caller follows who trained on `_today`, with exactly `community_board`'s `following` eligibility and the caller excluded, capped at 999; STABLE and read-only; SECURITY DEFINER, pinned search_path, EXECUTE to authenticated only. DEPENDS ON 160, 165, 170. Rollback: DROP FUNCTION (the client's board path is unaffected). | **APPLIED 2026-09-11** (founder phrase; connector; checksum protocol; acceptance passed; verified read-only, see the status block). |
| 172 | `migrate_172_community_pr_count.sql` | Adds `community_profiles.c_prs_4w` (smallint, PRs in the last 28 days, clamped 0..200) and re-issues `community_update_training_profile` (accepts it under the share_consistency gate) and `_community_profile_card` (exposes it only when the owner shares consistency AND shares what they did) in full, carried forward byte-for-byte from 165 and 170 with only the marked lines added (guard-proved). The blueprint's "3 PRs in 4 weeks" strip figure (section 4, CR-05), never built until the 2026-09-11 review. A count, never a lift. DEPENDS ON 165, 170. Rollback: see the file header. | **APPLIED 2026-09-11** (same batch as 171; acceptance passed; verified read-only, see the status block). |
| 173 | `migrate_173_community_handle_suggestion.sql` | Community at onboarding (CR-15, D158, D159): `community_handle_suggestion(_hint)` proposes a free handle for the caller, the person's own name first (the onboarding hint, the profile first name, the provider's given name), the leading letters of the sign-in address only as a last resort (never the full local part, never returned), then `athlete`, with a bounded collision walk; two pure helpers (the sanitiser and the client's reserved-word list as an exclusion list, no client grants). VOLATILE (rate rail 30 an hour), SECURITY DEFINER, pinned search_path, EXECUTE to authenticated only. No table changes. DEPENDS ON 001, 160, 170. Rollback: three DROP FUNCTIONs (file header). | **APPLIED 2026-09-11 22:34 UTC** (connector; checksum protocol; second in the batch, after 174; verified). |
| 174 | `migrate_174_community_minor_closed_rules_v3.sql` | D159: `_community_minor(uuid)` fails closed (an unknown date of birth reads as a minor until it arrives; recomputed on every profile write; the client pushes the body profile row first) and `_community_rules_version()` returns 3 (the version-3 rules text is re-accepted once through the existing `rules_outdated` path). Two CREATE OR REPLACE FUNCTIONs, no table or grant changes. DEPENDS ON 160, 161, 170. Rollback: re-issue both from 160 and 161. | **APPLIED 2026-09-11 22:34 UTC** (connector; checksum protocol; first in the batch, before 173; verified). Part 2 rolled back to `SELECT 2` as a stopgap 2026-09-12 14:33 UTC; restored by 175. |
| 175 | `migrate_175_community_rules_gate_tolerant.sql` | D160: the rules gate in `community_upsert_profile` tolerates an older client (the version accepted is stored; the acts that need the current text stay gated by `_community_require_rules`) and a client one version ahead; `_community_rules_version()` back to 3 in the same transaction. Re-issue of 170's function with four marked changes, guard-proved. DEPENDS ON 160, 161, 170, 174. Rollback: re-issue from 170 and 174/161 (file header). | **APPLIED 2026-09-12 15:05 UTC** (founder order; connector; checksum protocol; verified). |
| 176 | `migrate_176_community_closed_groups_out_of_lists.sql` | CR-16 / D162: a closed group leaves the Hub's GROUPS section and "My groups" (`community_hub_summary`, `community_group_list_mine` keep `g.status = 'active'`), and an accepted invite returns the count after the join (`community_group_accept_invite` re-reads the group). Three CREATE OR REPLACE FUNCTIONs re-issued byte-for-byte with one marked change each, guard-proved; no table or grant changes beyond the re-stated pairs. DEPENDS ON 160, 165, 170. APPLY ORDER: 176 BEFORE 180 (2026-09-23: Part 0 added, a read-only pre-flight that refuses to re-run once migrate_180's ED gate is live in `community_hub_summary`; re-apply 180 instead, whose body carries this change). Rollback: re-issue from 170 and 165 (file header). | **APPLIED 2026-09-24 14:14 UTC** (written 2026-09-13; founder phrase given 2026-09-24; apply record in the status block). |
| 177 | `migrate_177_community_notify_recipients.sql` | Founder order 2026-09-22, item 1 ("wire the pushes"): `community_respect_all(text, text, text)` returns `{given, recipients: [{user_id, post_id}]}` (exactly the recipients given a brand-new reaction this call, never an already-respected one, never the caller) and `community_group_join(uuid)` returns `{state, admin_ids}` on the 'requested' branch only (the group's current admins), `{state}` alone on 'member'. Two CREATE OR REPLACE FUNCTIONs re-issued byte-for-byte with the marked changes only, guard-proved; no table, signature or grant changes. DEPENDS ON 160, 165, 170. Rollback: re-issue from 170 and 165 (file header). | **APPLIED 2026-09-24 14:33 UTC** (written 2026-09-22; founder phrase given 2026-09-24; apply record in the status block). |
| 178 | `migrate_178_community_note_posts.sql` | Founder order 2026-09-22, item 5 ("a first post without a workout"; audit A-05): a short free-text post kind, `'note'`, no payload keys at all, the existing `caption` field is the whole post. `community_posts_kind_check` widened to add `'note'`, keeping all five existing values. `_community_payload_keys(text)` re-issued from 160 with one marked addition (`'note'` returns an empty `text[]`, never NULL). `community_create_post` re-issued from 170 with one marked addition (a `'note'` post requires a non-empty caption, checked after cleaning). No table changes. DEPENDS ON 160, 170. Rollback: re-issue from 160 and 170 (file header). | **APPLIED 2026-09-24 14:33 UTC** (written 2026-09-22; founder phrase given 2026-09-24; apply record in the status block). |
| 179 | `migrate_179_tooling_tables_rls.sql` | Proposals item 11 (the founder's Supabase advisor email of 19 Sep 2026, `rls_disabled_in_public`): RLS enabled on the two migration-tooling ledgers `claude_schema_migrations` and `claude_seed_files`, all privileges revoked from PUBLIC, anon and authenticated. No policies (every writer is the service role or the Management API, which bypass RLS), no data touched, `IF EXISTS` throughout. DEPENDS ON nothing; safe to apply alone and first. Rollback: DISABLE ROW LEVEL SECURITY on both (file header). | **APPLIED 2026-09-24 14:04 UTC** (written 2026-09-23; founder phrase given 2026-09-24; apply record in the status block). |
| 180 | `migrate_180_community_consistency_server_gate.sql` | Founder order 2026-09-22, item 6 ("safety backstop"; audit B-02/Question 5): the calm/ED withhold on consistency sharing was enforced client-only. New helper `_community_ed_flag_open(uuid)` (fail-closed true on a null id or any error) covers the open ED-pattern flag; the calm arm reads the guarded synced pref (fact (b), file header; the mirror carries the newest edit any of the person's devices pushed). **The ED arm was DORMANT until D92-11 (Opus review 2026-09-23, H1, lead-verified): nothing wrote the cloud `ed_pattern_flags` table (the engine raises flags into device SQLite only; the sync registry has the table pull-only; no migration or edge function inserts it), so this gate, like the two edge functions' existing ED gates, withheld nothing for an engine-raised flag. FOUNDER DECISION B (2026-09-23, register D196) answers D92-11: migration 182 adds the raise-only, forward-only `ed_flag_push` write path and the client pushes on raise, clear and every sync cycle, so once 182 is applied and a device on that build raises a flag, this arm is live. The same decision adds the CALM-MODE ARM here: `_community_calm_mode_on(uuid)` reads the guarded synced pref (`user_prefs` `@volyume_wellbeing_mode` = 'calm'), and every reader now calls `_community_consistency_withheld(uuid)` = open ED flag OR calm mode, read-side only (the stored `share_consistency` is forced off by the ED flag alone, so a lagging calm mirror can never pin a stored preference off). Audit B-02 closes with 180 + 182 + the client push together.** The acceptance block probes all three helpers (NULL true, no-row false, open-row true, the OR composes; all three STABLE; the withheld helper's live body compared exactly; the calm arm probed against real pref rows in both directions when any exist, review L8) and prints the open-flag count. Six readers re-issued byte-for-byte with the marked change (`_community_profile_card`, `community_board`, `_community_cohort_stats`, `community_hub_summary`, `community_group_get`, `community_friends_trained_today`); `community_update_training_profile` re-issued to store `share_consistency = false` when the caller's flag is open, response shape unchanged. No table changes. LEAD RULING 2026-09-23 (resolving the 176/180 conflict raised in the prior draft): `community_hub_summary` is re-issued from migrate_176's body (lines 88-241, which already carries 176's `AND g.status = 'active'` closed-groups change), not migrate_170's, so applying 180 alone or after 176 lands both fixes; 176 must never (re-)apply AFTER 180 unmodified, or it reverts the ED-gate (file header, Part 5). DEPENDS ON 017, 160, 165, 170, 171, 172, 176 (REQUIRED APPLY ORDER: 176 BEFORE 180, enforced in code: 180's Part 0 refuses until 176's `community_group_list_mine` change is live, and 176's Part 0 refuses to re-run once 180's gate is live). Rollback: see the file header. | **APPLIED 2026-09-24 15:13 UTC** (written 2026-09-23; founder phrase given 2026-09-24; apply record in the status block). |
| 181 | `migrate_181_gym_moderation_lists.sql` | Founder order 2026-09-22, item 7 ("Moderation gap... a minimal moderator screen closes it"; audit `docs/audit/community-audit-2026-09-22/B-functionality-backend-safety-engineering.md` B-03/Q7). Establishes that `gyms_review_submission`/`gyms_review_report` (migrate_162, APPLIED) already check `community_is_moderator()` and already carry `EXECUTE`/authenticated with PUBLIC/anon revoked, so neither is changed. Adds the missing listing half: two new SECURITY DEFINER RPCs, `gyms_pending_submissions(_limit int, _cursor text)` and `gyms_pending_reports(_limit int, _cursor text)`, STABLE, keyset-paged (reusing `_community_cursor_parts`/`_community_cursor_of`/`_community_limit`), refusing `not_allowed` unless `community_is_moderator()`, granted to `authenticated` only. No table, no existing function, no existing grant changed. DEPENDS ON 160, 162. Rollback: two DROP FUNCTIONs (file header). | **APPLIED 2026-09-24 15:23 UTC** (written 2026-09-23; founder phrase given 2026-09-24; apply record in the status block). |
| 182 | `migrate_182_ed_flag_cloud_push.sql` | D92-11 ANSWERED, founder decision B (2026-09-23, register D196): the device now publishes its ED-pattern flag to the cloud. New SECURITY DEFINER RPC `ed_flag_push(_id uuid, _raised_at, _cleared_at, _reason)`, caller = auth.uid(); the device pushes raises and clears. Every read and write is scoped to the caller's OWN composite key `(user_id, id)` (the PK since 018; two people holding the same local id each get their own row, review M1), the stored row is locked (`FOR UPDATE`) and the insert is race-safe (`ON CONFLICT (user_id, id) DO NOTHING`); an existing row moves FORWARD ONLY (`cleared_at` set once, never nulled or moved; `raised_at` and `deleted_at` never touched; reason set once; an unchanged re-push is a no-op); clocks are clamped, never refused (a future raise or clear to now(), a clear before its stored raise up to the raise). NO SIGNALS: the function has no parameter for `signals_json` and never writes it (the detector's health-derived indicators stay on the device; nothing on a second device reads them). The owner INSERT and UPDATE policies from migrate_017 are DROPPED and INSERT/UPDATE/DELETE revoked from anon and authenticated, so the RPC is the only client write path (review L2); the owner SELECT policy stays for the existing pull. Proved on a PostgreSQL 16 harness 2026-09-24 (T1-T12: own-row scoping across two users on one id, the clamps, the no-op re-push, the refusals, service_role read, no signals, clean re-issue). Client (same landing): `pushEdPatternFlags` in `src/lib/sync/tables/edPatternFlags.js`, called after a raise or clear (`CoachOutputScreen`, guarded: never during a sign-out wipe, without Article 9 consent, without a session, or for a user other than the signed-in one) and FIRST in every sync cycle's push phase from `bulkUploadLocalData` (every open row plus rows cleared in the last 30 days); while this file is NOT applied the client skips quietly on PostgREST PGRST202 (uncounted, no Sentry error), so a build carrying the push is safe against the live server, and nothing reaches the cloud until the phrase applies it; telemetry scope neutral, no row id (review H2). The pull side ratchets (D196 item 8): a pulled clear never closes a local open row. The registry stays `pull_only`. Arms migrate_180's ED gate and both edge functions' existing ED gates. DEPENDS ON 017; independent of 176-181. Rollback: DROP FUNCTION and re-create the two policies (file header). | **APPLIED 2026-09-24 15:30 UTC** (written 2026-09-23; founder phrase given 2026-09-24; apply record in the status block). |
| 183 | `migrate_183_community_unused_rpcs_revoked.sql` | Founder order 2026-09-22, item 9 (Community hygiene), B-04: the audit named four RPCs as having zero client callers; three are true and are revoked here, the fourth (`gyms_near`) is false (a client alias, `near as nearGyms`, that the audit's own `near(` grep missed - `src/components/community/GymPicker.js`) and is untouched, proved by the acceptance block. EXECUTE revoked from PUBLIC, anon and authenticated on `community_dimensions_me(text)`, `gyms_in_place(text, integer)` and `community_gym_suggest(text, text)`; bodies untouched (no DROP FUNCTION), following migrate_164 Part 15's `FOREACH sig IN ARRAY [...]` REVOKE pattern. `community_dimensions_me` is revoked at exactly one signature: migrate_170 Part 7 already dropped the migrate_160 no-arg overload before creating the `(text)` form, and no later migration restores it. DEPENDS ON 160, 162, 164, 167, 170. Rollback: re-GRANT EXECUTE to `authenticated` on the three (file header). | **APPLIED 2026-09-24 15:33 UTC** (written 2026-09-24; founder phrase given 2026-09-24; apply record in the status block). |
| 184 | `migrate_184_community_sharing_default_on.sql` | Founder order 2026-09-26 (register D194 addendum 2: "It is on for all users by default. New and existing they can turn it off if they want after."). Part 1: `community_profiles.share_sessions` column default false to true (`sessions_audience` keeps its narrow column default on purpose, the RPC sets the audience itself). Part 2: `community_upsert_profile(jsonb, boolean)` re-issued IN FULL from 175 with two changes only: an omitted `share_sessions` on a NEW profile means ON, and an omitted `sessions_audience` means everyone for an adult and followers for a minor (minor-aware at the fallback because the clamp REFUSES everyone from a minor); an existing profile is untouched (the merge block folds its stored values back first). Part 3: `community_get_me()` re-issued IN FULL from 161 plus `share_sessions` and `sessions_audience` (NULL with no profile) so the device can mirror the row. Guard `migrate184.guard.test.js` diffs both bodies against their sources line by line. | **APPLIED 2026-09-26 13:49 UTC** (written 2026-09-26; founder phrase given 2026-09-26; first in the batch, before 185; apply record in the status block). |
| 185 | `migrate_185_community_sharing_flip_existing.sql` | Founder order 2026-09-26 ("Flip them all", register D194 addendum 2). One-off DATA change: every profile created before 22 September (the D194 default date) set to share its sessions, to everyone, or to followers for a minor (stored `is_minor` OR a fresh `_community_minor`, so a stale flag can only narrow). A profile created on or after 22 September saw the switch on before joining, so if it is off its owner turned it off and it is left alone. Read-only count 2026-09-26: two profiles, both the founder's test accounts (`alland` off/followers, `allan` on/followers), both adults; rollback by handle in the header. Idempotent WHERE; acceptance fails if any pre-default row is still off or any minor is wider than followers. | **APPLIED 2026-09-26 13:50 UTC** (written 2026-09-26; founder phrase given 2026-09-26; run after 184; apply record in the status block). |
| 186 | `migrate_186_community_sharing_never_on_unasked.sql` | Register D212 (2026-09-26, lead ruling under the founder's delegation of the same day). Found after 184 was applied: the Community Join screen created a profile without the "Share what I did" choice and published it afterwards only when it was on, while 184 made an omitted choice on a NEW profile mean on, so switching sharing off before "Create profile" would have been overridden (no profile was created in the window; read-only count: still the two test profiles). The app now sends the choice with the create; this file protects installed builds: `community_upsert_profile(jsonb, boolean)` re-issued IN FULL from 184 with one change, an omitted `share_sessions` on a NEW profile is off. The app's on-by-default (D194) is unchanged; under-18s start off (D212, ICO Children's Code standard 7). Audience fallback, minor refusal, column default and grants as 184 left them. Guard `migrate186.guard.test.js` diffs the body against 184's line by line. | **APPLIED 2026-09-26 18:44 UTC** (written 2026-09-26; founder phrase "Run all against production" given 2026-09-26; apply record in the status block; this row was left marked pending and was corrected 2026-09-27). |
| 187 | `migrate_187_community_posts_accept_everyone.sql` | Founder report 2026-09-27: his workout was not shared automatically. The production log for the finish showed the app sent its automatic posts and `community_create_post` refused every one as `invalid_input`: the app sends the audience setting's word, `everyone`, as the post's visibility, which the function accepts only as `public`, `followers` or `groups`. The app now sends `public` (39d112aa); this file protects the builds already sent to the stores: `community_create_post` re-issued IN FULL from 178 (live body md5 matched) with one change, `everyone` is read as `public` before the visibility check. Nothing widened: the automatic-post rule and the minor restriction are unchanged. Guard `migrate187.guard.test.js` diffs the body against 178's line by line. | **APPLIED 2026-09-27 15:59 UTC** (written 2026-09-27; founder phrase "run against production: 187" given 2026-09-27; apply record in the status block). |
| 188 | `migrate_188_programmes_plan_facts.sql` | D219 (the new plan builder): one nullable `jsonb` column, `programmes.plan_facts`, the facts a plan the new planner built carries (version 2, each muscle's role, the session shares, the session caps, every week's targets). Additive, idempotent (`ADD COLUMN IF NOT EXISTS`), no default, no backfill. The app's push of the column stays behind `PLAN_FACTS_PUSH` (src/lib/sync/featureFlags.js), off until this file is applied. Rollback: `ALTER TABLE programmes DROP COLUMN IF EXISTS plan_facts`. | **APPLIED 2026-10-05 11:14 UTC** (written 2026-10-04; founder phrase "run against production: 188" given 2026-10-05; apply record in the status block). |
| 189 | `migrate_189_workout_sets_entry_typed.sql` | D219 learner data path (register D219, the founder's answers on the learner design, 2026-10-05): one nullable `boolean` column, `workout_sets.entry_typed`, the fact of whether the person typed or changed a logged set's weight or reps (true) or kept them exactly as the screen filled them in (false); NULL is unknown (every set logged before it, and any set logged by a path that cannot compare an entry with a fill: a watch event, an import). The recovery learner reads it; it is an extra fact and changes nothing about how a set is saved or shown. Additive, idempotent (`ADD COLUMN IF NOT EXISTS`), no default, no backfill (metadata-only). The app's push of the column stays behind `ENTRY_TYPED_PUSH` (src/lib/sync/featureFlags.js), off until this file is applied; a cloud NULL never overwrites a local value on pull. Rollback: `ALTER TABLE public.workout_sets DROP COLUMN IF EXISTS entry_typed` (set `ENTRY_TYPED_PUSH` back to false first). | **APPLIED 2026-10-08 10:40 UTC** (written 2026-10-05; founder order "Deploy all and run all migrations remaining against production" given 2026-10-08; apply record in the status block; ENTRY_TYPED_PUSH on in the same landing). |
| 190 | `migrate_190_community_feed_scopes.sql` | D221 (the Community level-up, Stage 1): `community_feed(text, integer, text, text)` with scopes `following`, `gym`, `groups` and `everyone` and sorts `newest` and `respected`, the cursor helper `_community_cursor_parts3`; the two-argument call resolves to it unchanged. Additive; the DO block recreates the function under its new signature. Rollback: see the file header (the migrate_170 body to restore). | **APPLIED 2026-10-08 10:45 UTC** (written 2026-10-08; founder order as 189; apply record in the status block). |
| 191 | `migrate_191_community_stage3_presence_groups_challenges.sql` | D221 (the Community level-up, Stage 3): presence (`community_presence`, `show_training_now`), group chat (`community_group_messages`, `last_read_at` / `last_push_at` on members, the service-role-only `community_group_message_recipients`), invite decline, session-count challenges (`community_challenges`, `active_challenge`), the `group_message` report kind. Three new tables with RLS on and no policy; minors refused everywhere; the migrate_180 gate reused. Rollback: see the file header. | **APPLIED 2026-10-08 11:16 UTC** (written 2026-10-08; founder order as 189; its acceptance block passed in the apply; apply record in the status block). |
| 192 | `migrate_192_community_posts_withheld_under_flag.sql` | D228 addendum Q1 (founder, 2026-10-15): a person's automatic Community posts are WITHHELD for the duration of an open ED-pattern flag and restored when it clears. A third post status `withheld` (every reader already filters `status = 'visible'`; moderation's `hidden` is never touched), a SECURITY DEFINER helper `_community_apply_flag_withhold(uuid)` not executable by client roles, and `ed_flag_push` (182, body verbatim) now runs it in the same transaction as the flag write; a one-off DO block brings accounts with an open flag at apply time into line. Hand-written posts (auto=false) stay. Calm mode leaves posts alone. Not yet proved on a harness (none available in the lead's session); the acceptance check in the file is the proof at apply. Rollback in the header. DEPENDS ON 160, 170, 182. | **APPLIED 2026-10-15 15:37:42 UTC** (founder: "run against production 192."; Claude-run under the checksum protocol; record above). |
| 193 | `migrate_193_structure_refused_telemetry.sql` | D228 item 5 (founder, 2026-10-15, option C): the `structure_refused` engine telemetry event, so the plan builder's refusal rate and reasons are visible. Re-issues `record_engine_telemetry` (156, body verbatim) with the one new name in its allow-list. Payload: reason codes and request numbers only, never muscle names or body data. The client emit sits behind `STRUCTURE_REFUSED_TELEMETRY = false` (src/lib/sync/featureFlags.js) until the apply, because the transport retries a server-rejected row for ever. Flip the flag in the landing after the apply. DEPENDS ON 156. | **APPLIED 2026-10-15 15:37:46 UTC** (founder: "against production 193.", in the same message as the phrase for 192; Claude-run under the checksum protocol; STRUCTURE_REFUSED_TELEMETRY on in the same landing; record above). |
| 194 | `migrate_194_food_entries_note.sql` | D230 R20 (food level-up): a note on a diary entry, the name a quick add never had and the line an import writes. `food_entries.note text` (nullable, no default, at most 120 characters) and `food_sync_push` re-issued with migrate_118's body verbatim plus `note` in the food_entries branch (insert; update only when the pushed record carries the key, so an older build never blanks it); `food_sync_pull` needs no change (last defined in migrate_090, from 016; its food_entries branch selects `to_jsonb(t)`). The client push sits behind `FOOD_ENTRY_NOTE_PUSH = false` (src/lib/sync/featureFlags.js) until the apply. Local counterpart: the schema step adding `food_entries.note`. Rollback in the header (roll 195 back first if it is applied). DEPENDS ON 015, 118; 195 is built on this file's body. | **APPLIED 2026-10-16 21:01:33 UTC** (founder: "run against production 194 195"; record above; FOOD_ENTRY_NOTE_PUSH on in the same landing). |
| 195 | `migrate_195_custom_foods_portions.sql` | D230 R20 (food level-up, lane 4B): custom portions on a custom food ("1 slice", "1 mug"). `custom_foods.portions_json jsonb` (nullable, no default; at most two `{label, grams}` extras, label 1 to 24 characters, grams 1 to 5000; the first portion stays in `serving_g` and `serving_label`) and `food_sync_push` re-issued with migrate_194's body plus, widened by the Wave 4 hostile review (2026-10-16, still unapplied): `portions_json` in the custom_foods branch (written only when the pushed record carries the key); custom_foods `updated` read through the same upsert as `created`, and `deleted` read as a soft delete (deleted_at, the migrate_090 tombstone convention), both ignored since 118; and a tombstone is final (the upsert's DO UPDATE carries `WHERE custom_foods.deleted_at IS NULL`, so a `created` or `updated` record for a food deleted in the cloud changes nothing). The food_entries branch is 194's exactly: `updated` stays a plain UPDATE (lead ruling 2026-10-16: deletes there are hard deletes, so an upsert would let a stale device re-create a deleted entry). A guard at the top refuses to run without 194's `food_entries.note`. The header carries the SQL-level reasoning on why each change is safe for the builds in the stores (no note or portions key). `food_sync_pull` needs no change (last defined in migrate_090, from 016; `to_jsonb(t)`). The client push of portions sits behind `CUSTOM_FOOD_PORTIONS_PUSH = false` (src/lib/sync/featureFlags.js) until the apply; the other push changes need no flag. Local counterpart: the schema step adding `custom_foods.portions_json` (TEXT). Rollback in the header (re-apply 194's function, then drop the column). DEPENDS ON 194 (apply it first). | **APPLIED 2026-10-16 21:05:44 UTC** (founder: "run against production 194 195"; record above; CUSTOM_FOOD_PORTIONS_PUSH on in the same landing). |
| 196 | `migrate_196_food_soft_deletes_and_kind.sql` | Food data-layer audit (2026-10-16, register D230 food audit landing). RE-ISSUES food_sync_push from 195's body: food_entries, saved_meals and recipes `deleted` become SOFT deletes (deleted_at and updated_at from the record, else now(), on the caller's own row), so food_sync_pull's `deleted` slice (migrate_090) carries them to other devices; their `updated` branches gain `AND deleted_at IS NULL`; the food_entries `created` branch revives a tombstone made at or before the record's created_at (an Undo after a synced delete); food_favourites `kind` is written ('dislike' kept, else 'fav'); and, founder ruling "Add cooked weight", `recipes.cooked_weight_g numeric` (ADD COLUMN IF NOT EXISTS), written only when the record carries the key. A guard refuses without 195 or without deleted_at. DEPENDS ON 195. Rollback: drop the column and re-apply 195's function (file header). | **APPLIED 2026-10-16 23:04:58 UTC** (founder phrase "run against production 196"; checksum-verified apply; read-only verification all true; RECIPE_COOKED_WEIGHT_PUSH turned on). |
| 197 | `migrate_197_food_late_delete_delivery.sql` | Review finding D1 (food audit follow-up, 2026-10-16, lead ruling): food_sync_pull's `deleted` slices (migrate_090) selected `t.deleted_at > v_safe_last`, a phone-clock value against a server-clock cursor, so a delete made offline and pushed after another phone's pull never reached that phone (custom_foods, food_entries, saved_meals, recipes, food_favourites, daily_water). RE-ISSUES food_sync_push from 196's body: every `deleted` loop stamps `updated_at = CASE WHEN <t>.deleted_at IS NULL THEN v_now ELSE <t>.updated_at END` (the server's time when the row first becomes a tombstone; a re-push of the same delete keeps it, so the tombstone does not echo), deleted_at still from the record (196's revive unchanged). RE-ISSUES food_sync_pull from 090's definition with each `deleted` slice on `t.deleted_at IS NOT NULL AND t.updated_at > v_safe_last`. Adds `food_favourites.updated_at timestamptz DEFAULT now()` (ADD COLUMN IF NOT EXISTS; the table had no server-stamped column and last_used_at drives last-write-wins). A guard refuses without 196. Known limits in the file header (D5 on 2.17.0/2.18.0; clock skew on an Undo). DEPENDS ON 196. Rollback: re-apply 196's push and 090's pull, drop the column (file header). | **APPLIED 2026-10-17 02:49:39 UTC** (written 2026-10-16; founder phrase "run against production 197"; checksum-verified apply; the live food_sync_pull proved identical apart from the six filters first; read-only verification all true). |
| 198 | `migrate_198_member_email.sql` | Member email: news, offers and surveys (spec docs/member-email-2026-10-17/SPEC.md; founder orders 2026-10-17: members are emailed BY DEFAULT and can turn it off in Settings or from any email, superseding the spec's opt-in ruling; and an admin exclude list). Nine new tables, RLS on every one: `member_email_prefs` (owner SELECT only; no row means subscribed) and `member_email_pref_events` (the history, no client access); and, service role only, `member_email_campaigns`, `member_email_sends`, `member_surveys`, `member_survey_answers`, `member_email_admin_logins` (the nonce stored as its SHA-256), `member_email_config` (the `link_secret`, generated here, ON CONFLICT DO NOTHING) and `member_email_exclusions`. RPCs: `member_email_set_subscribed(boolean, text, text)` and `member_email_get_subscribed()` (authenticated, not anon; turning it back on deletes the caller's `marketing_email_optout` rows); service role only: `member_email_audience()`, `member_email_members(text, integer, integer)`, `member_email_counts()`, `member_email_unsubscribe(uuid)`; the internal `_member_email_roster()` decides each account's status once (excluded, turned_off, unconfirmed, paused, receives) and the audience re-checks migrate_180's `_community_consistency_withheld` (fail closed). Proved on a local PostgreSQL 16 harness (2026-10-17: applied twice, the acceptance block passed both times, the link secret unchanged by the re-run, the status of each scenario account, the opt-out clear on re-subscribe, idempotent unsubscribe, the client-role refusals, and the gate failing closed when the calm arm errors). No existing table, function or policy is changed. The edge functions `member-email-admin` and `member-email-public` (verify_jwt false) need it. DEPENDS ON 120, 123, 180, 182. Rollback in the header. | **WRITTEN, NOT APPLIED** (written 2026-10-17; needs the founder's "run against production 198"). |
| 199 | `migrate_199_member_email_v2.sql` | Member email v2, the server half (docs/member-email-2026-10-17/PLAN-V2.md M1 to M14; founder decisions 2026-10-17: the only hold is an open ED flag, calm mode never holds, app version never gates; opens and clicks tracked; offers dropped; automatic server-side claims lint; a weekly training summary of counts only; a 60 a day cap so account email keeps room in Resend's 100). Topics on `member_email_prefs` (product_news, surveys, weekly_summary, community_events; default on; `subscribed` stays the master switch) with the source CHECKs widened; 14 new tables, RLS on and service role only: segments, templates, holdouts, automations (nine, seeded OFF) and their per-member log, the quota ledger `member_email_deliveries`, webhook events, per-link clicks, suppressions, unsubscribe reasons, the append-only audit log, sunset, seeds, alerts; campaign extensions (blocks, topic, segment, schedule, undo window, A/B, holdout, resend to non-openers, pause and cancel). `member_email_sendable(text)` is the one gate every send path uses (the 198 audience, the ED hold again fail closed, topic, suppression, sunset, weekly cap of 3). Config defaults: cap 60, quiet hours 21:00 to 08:00 UK, retention 24 months, alarms 0.3 percent complaints and 5 percent bounces, kill switch off. Storage bucket `member-email-assets` (public read, 2 MB, PNG, JPEG, GIF, WebP; writes only through the admin function). pg_net, and a pg_cron job every 5 minutes calling `member-email-runner` with a secret read from config at run time. Edge functions `member-email-runner` and `member-email-webhook` (verify_jwt false) need it. DEPENDS ON 198, 180, 160, 001, 012. Rollback in the header. | **WRITTEN, NOT APPLIED** (written 2026-10-17; needs the founder's "run against production 199" after 198). |
| 200 | `migrate_200_growth_telemetry.sql` | Growth telemetry (founder brief 2026-10-19; review rulings in the decisions register). `telemetry_event_catalogue` (the allow-list, with each event's fields and whether it may be sent before consent); `record_engine_telemetry` re-issued against the catalogue with a 4 KB cap and no future timestamps; `record_engine_telemetry_batch` (up to 200, rejects by index); `app_releases`; `purge_engine_telemetry()` and the pg_cron job (six months, by `received_at`); service-role views (activity, signups, paths, onboarding funnel, activation, retention cohorts, friction against return, core loops, performance by version, engagement, lapse, sessions, confusion, exit reasons, feature exposure, experiments, release compare, safety activity in groups of 10 or more) and `telemetry_weekly_digest(weeks)`. DEPENDS ON 017, 193, pg_cron. Rollback in the header. | **APPLIED 2026-10-20 03:55:09 UTC** (founder phrase "run against production 200 201"; apply-named-sql run 13; verified read-only: 145 catalogue rows, older names kept, batch function, purge job; GROWTH_TELEMETRY on from 3.2.0). |
| 201 | `migrate_201_gym_challenges.sql` | The gym challenge (docs/gym-challenge-2026-10-19/SPEC.md, founder answers 2026-10-19, review round 1 rulings in its section 0.1). Tables `gym_challenges`, `gym_challenge_entrants`, `gym_challenge_draws`, `gym_challenge_gate_days`, `free_for_life_grants` (RLS on, RPC only). Scores out of 100 from synced workouts, sets, check-ins, Community posts, food entries (presence only) and weigh-ins (presence only); the migrate_180 gate read by day and crediting food and weigh-in; adults only (known minors refused); top-10 board for entrants; recorded draws; free-for-life grant on join. Member RPCs `gym_challenge_lookup/join/withdraw/set_target/mine/score/board/for_my_gym`, anon `gym_challenge_public`, service role `gym_challenge_create/close/results/draw`, hourly pg_cron job `gym-challenge-gate-readings`. DEPENDS ON 017, 160, 162, 180, pg_cron. Rollback in the header (never drop `free_for_life_grants` without the founder). | **APPLIED 2026-10-20 03:55:14 UTC** (founder phrase "run against production 200 201"; apply-named-sql run 13; verified read-only: RLS on every new table, no client table grants, anon only on gym_challenge_public, founder functions refused to app users, the hourly gate job scheduled, no challenge created). |
| 204 | `migrate_204_new_account_outcomes.sql` | New account outcomes for the weekly growth totals (LOC-661, docs/growth-totals/). Read only: view `v_new_account_outcomes` (per sign-up week and app version at sign-up: new accounts, first workout in 14 days, three workouts in the first 14 days once the window is over, still training after day 7, 14 and 30) and `telemetry_new_account_outcomes(weeks)` (STABLE), both service role only, reading only `engine_telemetry` through `v_user_signups`; nothing about safety flags. DEPENDS ON 200. Rollback in the header. | **APPLIED 2026-11-21 17:22:36 UTC** under the founder's "run against production 204", through the apply-named-sql workflow (run 15, success). Written 2026-11-21. |
| 208 | `migrate_208_food_ref_source.sql` | Nullable food_source and food_source_id on recipe_ingredients, food_entries and food_favourites, so a `global:<id>` food ref (random id per install) can be remapped on another device; food_sync_push (197 body) stores them for entries and favourites. RLS and grants unchanged. Safe to re-run: yes. Rollback: re-apply 197 push, optionally drop the columns. App code: FOOD_REF_SOURCE_PUSH (featureFlags.js), on since the apply. | **APPLIED 2026-12-22 13:46 UTC** (founder: "you can run migrations as needed"; through the connector, the stored function checked against the file by checksum `140d7bfa3333efe79279585ebe838ec8`, a rolled-back call stored the pair and an edit without it kept it) |
| 209 | `migrate_209_community_group_creator_nullable.sql` | community_groups.created_by nullable with ON DELETE SET NULL (a group creator could not delete their account or leave Community); community_report (191 body) keeps a creator-less group reportable; new community_profile_posts(uuid, uuid) reads a profile's older posts. RLS unchanged. Safe to re-run: yes. Rollback: see the file header. App code: profile paging stops quietly until applied. | **APPLIED 2026-12-22** (founder: "you can run migrations as needed"; through the connector, function texts checked by checksum `6e12e55b5fc23a48189a50df4c2d4d60` and `c1522d5f6066ff73a4ef2729f2f4f229`) |
| 210 | `migrate_210_exercise_goals_achieved_at.sql` | exercise_goals.achieved_at (nullable timestamptz): a lift target marked reached on one phone came back unreached after a reinstall or on a second phone, and the push that carries it was rejected for the unknown column (Sentry VOLYUME-3R). No RLS, policy, function or index change. | 2026-12-23 05:58 UTC |
| 212 | `migrate_212_coach_question_usage.sql` | Use counts for "Ask your coach" (register D303): `coach_question_usage` (per person per month, cascades with the account) and `coach_question_global` (per month, no person), RLS on, no client grants. `coach_question_claim(user)` takes one use (20 a month a person, 2,000 a month in all, both counts or neither); `coach_question_release(user, receipt)` gives it back. Both can be run by the service role only: the edge function calls them after it has verified the sign-in. Counts only: no question or answer is stored. The `coach-question` edge function needs it and answers 503 without it. **Settings of that function** (secrets, founder action): the service is Cloudflare Workers AI on its free plan, default model `@cf/google/gemma-4-26b-a4b-it`, the owner's choice of 2026-12-25: `COACH_QUESTION_PROVIDER` = `cloudflare` with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Optional, to compare models without a redeploy: `COACH_QUESTION_WRITER_MODEL` and `COACH_QUESTION_JUDGE_MODEL`, one of the ids listed in `providers/cloudflare.ts` (that one, `@cf/openai/gpt-oss-20b`, `@cf/qwen/qwen3.8-27b`, `@cf/thinkingmachines/inkling-2-small`, the last needing a paid plan); unset or unlisted means the default for the writer and the writer's model for the judge. `mistral` (with `MISTRAL_API_KEY`) and `bedrock` (with `BEDROCK_API_KEY` and, if not `eu-west-1`, `BEDROCK_REGION`, an EU region from the list in `providers/bedrock.ts`; London and Zurich are refused) remain as untested alternatives. No adapter has a recorded run against its real service. Until a service and its key are set it answers 503 before it reads any row, and the app shows the coach's own notes. In the app the feature is on by default (founder, 2026-12-25); the person sees a one-time notice before anything is sent and can turn it off, and `EXPO_PUBLIC_ASK_COACH=0` in a build turns it off. It also answers 503 when Supabase runs it outside Ireland, Paris or Frankfurt; the app asks for `eu-west-1`. Deploy choice `all` includes it. Safe to re-run: yes. Rollback in the header. | **Applied 2026-12-25** (founder's approval that day; two independent reviews on the local stack first) |
| 213 | `migrate_213_scoff_score_at.sql` | `user_body_profile.scoff_score_at` (nullable timestamptz: when the Wellbeing check was answered) and a BEFORE INSERT OR UPDATE trigger that keeps the answer that stands on `scoff_score` / `scoff_score_at`, whatever app version writes the row: the later answer wins; when only one has a time it wins if it is later than the other row's last edit; otherwise the higher score wins; and no score never replaces a score. A write older than the row is still left out (134), except that an answer in it that stands is put on the row, whose other columns stay. It also defines 134's `_user_body_profile_touch_updated_at` (this table only) again so a write that changes nothing no longer moves `updated_at`; run 213 again after any re-run of 134. It refuses no write and needs no rights of its own; own-row RLS covers the column. Accepted: once it is live, a person on the released 4.7.1 build who really does the check again and scores lower keeps the higher score in the cloud until they update the app and do the check again (the protective direction). **Must be live before any build that carries the app code**: the profile push names the column, and a cloud without it refuses the row, which the app then sends once more without the time (nothing is blocked, but the time is not kept). Safe to re-run: yes. Rollback in the header. | **NOT APPLIED** (written 2026-12-25; proved on the local stack only) |
| 215 | `migrate_215_coach_words_daily.sql` | Usage counts by day for the coach's words: `coach_words_daily` (one row per UTC day, numbers only: no question, answer, fact, person or device), and `coach_words_settings` (the alert address and the kinds switched off, set by hand), RLS on, no client grants; `coach_words_daily_add(...)`, service role only, adds one request's counts and returns the warning it set off (70% or 90% of the day's 10,000 Neurons, or of the whole app's month), each once. `coach-question` calls it after the answer has gone; without this file it answers as before and logs `coach-words usage: not counted`. How to read it: "Reading coach-words usage" below. Additive. Safe to re-run: yes. Rollback in the header. DEPENDS ON 212. | **Applied to production 2026-12-25** (written 2026-12-25) |
| 216 | `migrate_216_community_exercise_set_counts.sql` | A session post may carry `exerciseSets`: one `{ id, sets }` per name in `exercises`, counts and library ids only (owner ruling 2026-12-25, amends CR-05). New helper `_community_exercise_sets_ok(jsonb)` checks the shape; `_community_payload_keys` (178) and `community_create_post` (187) re-issued with only the marked lines added. Also `community_discover_posts` (160) and `community_feed` (190) re-issued so the Everyone scope includes your own posts, for you alone (a member whose workouts post to followers had a blank feed). No table, column or policy. Until it is live, the app's post with counts is refused once and sent again without them. Safe to re-run: yes. Rollback in the header. DEPENDS ON 160, 178, 187, 190. | **Applied to production 2026-12-26** and matched to the local copy (written 2026-12-25; run twice on the local stack) |
| 217 | `migrate_217_community_profile_photos.sql` | Community profile photos (owner ruling 2026-12-25): nullable `community_profiles.avatar_photo`; private bucket `community-avatars` (JPEG, 200 KB, `<user id>/<random id>.jpg`); three `storage.objects` policies for that bucket only (read by the profile's own audience, add and delete only in your own folder, a moderator for a reported member); `community_set_avatar_photo(text)`; every function that gives out `avatar_preset` also gives out `avatar_photo` by the same rule; moderation action `remove_photo`; one report on a profile hides its photo (`avatar_photo_review`, `community_report` re-issued from 209) until a moderator keeps or removes it. Adults only, on both sides: someone under 18, or with no readable date of birth, has no photo and is shown nobody's. Re-issues 180, 191, 160 and 165 bodies with only the marked lines added. **Redeploy the `delete-account` function with it**, so that deleting an account also deletes the file. The app hides the photo control until this is live. Safe to re-run: yes. Rollback in the header. DEPENDS ON 160, 165, 174, 180, 191, 209 and Storage. | **Applied to production 2026-12-26** and matched to the local copy (written 2026-12-25; run twice on the local stack, the rules checked there through the Storage API with real sign-ins) |
| 218 | `migrate_218_community_rules_version_4.sql` | `_community_rules_version()` returns 4, because the rules text now names the profile photo; members are asked to accept the new text. **Apply after a build that carries rules version 4 is in the stores** (that build also works before it; an older build is asked to update). Nothing else changes. Safe to re-run: yes; run it again after any re-run of 175. Rollback: part 2 of 175. DEPENDS ON 161, 175. | **Applied to production 2026-12-26** and matched to the local copy (written 2026-12-25; run twice on the local stack) |
| 219 | `migrate_219_food_entry_order.sql` | A person's own order for a day's foods: nullable `food_entries.sort_index bigint` (a place in the day, never a time), and `food_sync_push` re-issued from 208 with only the `food_entries` writes changed so it stores the place. A record without the key keeps the place stored, so older builds lose nothing. No backfill, policy, grant or trigger change. Safe to re-run: yes. Rollback: re-apply 208's `food_sync_push`. **Applied to production 2026-12-26** and matched to the local copy (proved on the local stack first). |
| 220 | `migrate_220_community_rules_version_3.sql` | `_community_rules_version()` returns 3 again (founder ruling 2026-12-26: a change to the rules never stops anyone using Community, so nobody is asked to accept them twice). Undoes 218; the app's number is 3 as well. Safe to re-run: yes; run it again after any re-run of 218. Rollback: run 218 again. **Applied to production 2026-12-26** and matched to the local copy. |

> Ledger gap noted 2026-08-20: `migrate_144_apple_review_password_reset.sql`
> exists in this folder but has no row in this table (it predates CC26 and
> belongs to the App Review account workstream). The gap is recorded here
> rather than back-filled, because its applied/not-applied status is not
> resolvable from the repository alone.

> Date note: the 2026-08-09 block near the top of this file describes 129 and
> 130 as "already applied 2026-08-08", while both migration headers record
> 2026-08-06. The applied fact is not in doubt; the exact date is not
> resolvable from the repository, so both readings are left visible rather
> than one being silently picked.

## Reading coach-words usage (migrate_215)

Run in the Supabase SQL editor (service role). Days and months are UTC.

Today and the last 14 days:

```sql
SELECT day, notes, reviews, changes, questions, shown, stopped_code, stopped_judge,
       cut_off, service_failed, refused_cap, refused_ceiling, switched_off, input_tokens, output_tokens,
       round(neurons_estimate) AS neurons,
       round(neurons_estimate / 100, 1) AS percent_of_free_day
  FROM public.coach_words_daily
 WHERE day > (now() AT TIME ZONE 'UTC')::date - 14
 ORDER BY day DESC;
```

This month against the whole app's count:

```sql
SELECT g.used, public.coach_question_app_ceiling() AS ceiling,
       round(100.0 * g.used / public.coach_question_app_ceiling(), 1) AS percent
  FROM public.coach_question_global g
 WHERE g.month = date_trunc('month', now() AT TIME ZONE 'UTC')::date;
```

| Column | Meaning |
|---|---|
| `notes`, `reviews`, `changes`, `questions` | Requests that took a use, by kind: the workout note, the weekly review's opening, why the plan changed, a tapped question. A use later given back is still counted here. |
| `shown` | Text was returned to the app (the app checks it once more). |
| `stopped_code` | Words that did not reach the second check: refused by the code check, off topic, empty, or declined by the model. |
| `stopped_judge` | Stopped at the second check, including that call failing. |
| `cut_off` | The words hit the output cap. |
| `service_failed` | The writing call failed (includes the free day being used up, which answers 429). The use was given back. |
| `refused_cap` | The person's own monthly count was used up. |
| `refused_ceiling` | The whole app's month was used up. |
| `switched_off` | Refused because the kind was switched off. No use was taken. |
| `input_tokens`, `output_tokens` | As the service reported them, both calls together. |
| `neurons` | Estimated from those tokens at the model's rate (`providers/cloudflare.ts`). A call that timed out or failed reports no tokens, so the service's own figure (Cloudflare dashboard) can be higher. |

**Warnings.** At 70% and 90% of the day's 10,000 Neurons, and at 70% and 90% of the month's count, the function logs one
line (`coach-words usage: day 70%`, `coach-words usage: month 90%`, in the function's logs) and emails totals to the owner.
The email needs the function secret `RESEND_API_KEY` (the member emails' key) and an address: the `alert_email` row below,
else the function secret `COACH_WORDS_ALERT_EMAIL`. The address is never written in the repository. Without either, no
email is sent and the line is still logged. A failed email logs `coach-words usage: email not sent` and is not retried.

**Settings** (table `coach_words_settings`, SQL editor; type the address there, never into a file):

```sql
-- Where the warnings are emailed.
INSERT INTO public.coach_words_settings (key, value) VALUES ('alert_email', '<address>')
ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();

-- Switch kinds off: any of note, review, change, question, separated by commas.
INSERT INTO public.coach_words_settings (key, value) VALUES ('kinds_off', 'note,review')
ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();

-- Everything on again.
DELETE FROM public.coach_words_settings WHERE key = 'kinds_off';
```

A change reaches the function within a minute, with no deploy or app update. A kind switched off answers as unavailable,
so the app shows the coach's own sentence, and no use is taken. If the row cannot be read, nothing is off.

**What to do.** At 70%: watch the next days with the first query. At 90% (or 70% reached early in the day or month), choose:

1. Lower the notes each person gets in a month (35 today: `coach_note_claim` in a new migration, `NOTES_PER_MONTH` in
   `src/lib/askCoach/limits.js` and in the function's `limits.ts`).
2. Switch a kind off with the `kinds_off` row above (within a minute). The build settings `EXPO_PUBLIC_COACH_NOTE`,
   `EXPO_PUBLIC_COACH_REVIEW` and `EXPO_PUBLIC_COACH_CHANGE` set to `0` also stop the app asking, from the next build or update.
3. Add a second free service (a new adapter in `providers/`).

Nothing is charged at 100%: the service refuses until 00:00 UTC, or the month's count refuses until the 1st, and the app
shows the coach's own notes.

## Gym challenge operations (migrate_201)

Run in the Supabase SQL editor (service role). Every call is recorded.

1. **Create** (the code gets an 8-character random part; put the returned
   code in the poster's QR link `https://volyume.app/c/<code>`):

   ```sql
   SELECT public.gym_challenge_create(
     '<gym_venues.id>', 'volt-nov', 'Volt Gym November Challenge',
     DATE '2026-11-01', DATE '2026-11-30',
     NULL,  -- terms link: NULL uses the challenge's own terms page
     'Main prize text', 'Second prize text');
   ```

   The terms page (`public/challenge-terms/`) fills in the challenge from its
   code. Promoter: Volyume; no postal address is published (founder
   2026-10-20).
   Find the gym's id with `SELECT id, display_name FROM public.gym_venues WHERE display_name ILIKE '%volt%';`.
2. **Close** 3 or more days after the end date (late syncs land first):
   `SELECT public.gym_challenge_close('<challenge id>');`
3. **Results** for the export (emails appear only for drawn winners):
   `SELECT * FROM public.gym_challenge_results('<challenge id>');`
4. **Draw** each tier (main first; the second draw excludes main winners; a
   redraw for an unreachable winner is another call and the board shows the
   latest draw only):
   `SELECT public.gym_challenge_draw('<challenge id>', 'main', 1);`
   `SELECT public.gym_challenge_draw('<challenge id>', 'second', 1);`
   Check each winner's age before awarding (the terms require proof of age).

## How to apply

Migrations 037-048 and 050-059 are applied (founder applied the 048,
050-055, 058 set on 2026-06-01). 049 is HELD and must not be applied. This
playbook stands for any future migration; apply in numeric order in the SQL
Editor. After applying 051, `SELECT refresh_food_frequents();` was run once
to seed the cache.

1. Open the Supabase Dashboard → SQL Editor → New query.
2. Open one migration file at a time from this folder in numeric order.
3. Paste the full contents into the SQL Editor.
4. Click **Run**. The migrations are wrapped in `CREATE OR REPLACE
   FUNCTION` / `CREATE TABLE IF NOT EXISTS`, so re-running an
   already-applied migration is a no-op (does not throw).
5. After running, paste the matching verification query (below).
6. If a verification fails, stop and report back before applying
   the next one. Don't skip ahead.

## Verifications

### Verify allow-list extension (works for migrations 037, 038, 040, 041, 043)

After applying each allow-list migration, this query lists every
event the RPC currently accepts. You should see every event the
migration added.

```sql
-- Pull the IN-list from the RPC source.
SELECT pg_get_functiondef(p.oid) AS def
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'record_engine_telemetry';
```

Read the `IF _event NOT IN (...)` block in the returned definition.
The complete expected list after all five migrations (037 through
041) is:

```
ed_pattern_flag_fired, ed_pattern_flag_cleared,
goal_lock_set, goal_lock_cleared,
tier_changed,
cascade_started, cascade_advanced, cascade_skipped_ahead,
paid_converted, churn_at_gate,
food_lookup_barcode, ocr_writeback_attempted,
rapid_loss_compression_triggered,
weekly_coach_run, ffm_floor_hold_fired,
food_logged, food_search_attempt,
paywall_shown, paywall_tapped_cta,
sign_in, sign_out, article9_consent_recorded,
account_created, custom_food_created,
app_cold_start, app_foregrounded, app_backgrounded, sync_run,
cascade_state_transition, purchase_initiated, purchase_completed,
purchase_failed, subscription_cancelled, restore_purchases_attempted,
notification_sent, notification_tapped, notification_failed,
article9_consent_withdrawn,
sync_conflict_resolved
```

39 events total.

### Verify `account_deletions_log` (migration 039)

```sql
-- Table exists with the expected columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'account_deletions_log'
ORDER BY ordinal_position;
```

Expected columns: `id (uuid)`, `user_id (uuid)`, `user_email (text)`,
`initiated_at (timestamptz)`, `completed_at (timestamptz)`,
`reason (text)`, `source (text)`, `app_version (text)`,
`platform (text)`.

```sql
-- RLS is enabled
SELECT relrowsecurity FROM pg_class
WHERE relname = 'account_deletions_log' AND relnamespace = (
  SELECT oid FROM pg_namespace WHERE nspname = 'public'
);
-- Expected: t
```

```sql
-- The two RPCs are service-role only (no GRANT to authenticated)
SELECT p.proname,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_can_call,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_can_call
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('record_account_deletion_started', 'record_account_deletion_completed');
-- Expected: auth_can_call = f, service_can_call = t
```

### Verify `upgrade_tier_for_user` (migration 042)

```sql
-- Function exists with the expected signature
SELECT pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'upgrade_tier_for_user';
-- Expected: _user_id uuid, _target_tier text, _reason text, _source_surface text, _payment_ref text
```

```sql
-- Service-role only (no GRANT to authenticated/anon)
SELECT has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_can_call,
       has_function_privilege('anon',          p.oid, 'EXECUTE') AS anon_can_call,
       has_function_privilege('service_role',  p.oid, 'EXECUTE') AS service_can_call
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'upgrade_tier_for_user';
-- Expected: auth_can_call = f, anon_can_call = f, service_can_call = t
```

### Verify `notification_preferences` (migration 044)

```sql
-- Table exists with the expected columns + composite PK
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'notification_preferences'
ORDER BY ordinal_position;
-- Expected: user_id (uuid, NO), category (text, NO), enabled (boolean, NO),
--           time_pref (text, YES), created_at (timestamptz, NO), updated_at (timestamptz, NO)
```

```sql
-- Composite PK on (user_id, category)
SELECT a.attname AS column_name
FROM pg_index i
JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
WHERE i.indrelid = 'notification_preferences'::regclass AND i.indisprimary
ORDER BY array_position(i.indkey, a.attnum);
-- Expected: user_id, category
```

```sql
-- RLS enabled + four per-operation policies
SELECT relrowsecurity FROM pg_class
WHERE relname = 'notification_preferences' AND relnamespace = (
  SELECT oid FROM pg_namespace WHERE nspname = 'public'
);
-- Expected: t
```

## After all eight are applied

Smoke-test from the live app build:

1. Cold-start the app. Should fire `app_cold_start`. Background the
   app and bring it back to active — should fire
   `app_backgrounded` then `app_foregrounded`.
2. Log a workout, see set fire `food_logged` / lifecycle events
   reach the cloud (drain queue).
3. Settings → Privacy → Withdraw health-data consent. Should
   produce a new row in `consent_log` with `granted = false` AND a
   row in `engine_telemetry` with `event = 'article9_consent_withdrawn'`.
4. Sign in, tap Delete Account, type DELETE, confirm. After ~30s
   check `account_deletions_log` for a row with both `initiated_at`
   and `completed_at` populated.
5. Trigger a sync conflict (edit the same row on two devices, sync
   both). Should produce a row in `engine_telemetry` with
   `event = 'sync_conflict_resolved'` carrying `table`, `record_id`,
   `strategy`, `winner` in the payload.
6. Toggle a category in You → Notifications. Should produce or
   update a row in `notification_preferences` for that
   `(user_id, category)` pair with `enabled = false` / new
   `time_pref`, and the sync indicator should briefly show
   `pending` before going back to `synced`.

If `completed_at` is null after a few minutes for step 4, the
`auth.admin.deleteUser` leg in the Edge Function failed silently
and you'll need to inspect the function logs.

## Re-application safety

All five migrations are additive and idempotent:

- 037, 038, 040, 041 are `CREATE OR REPLACE FUNCTION
  record_engine_telemetry(...)`. The function definition is
  replaced wholesale each time. The most recently applied one
  carries the union of all allow-listed events.
- 039 uses `CREATE TABLE IF NOT EXISTS` + `CREATE INDEX IF NOT
  EXISTS` + `CREATE OR REPLACE FUNCTION`. Safe to re-run.

If you apply them out of order, the last allow-list migration you
run determines the final allow-list. Apply them in order anyway —
the documentation in each file references the previous ones for
context.

### Verify `users_profile.column_updates_at` (migration 045)

```sql
-- Column exists, jsonb, NOT NULL, default '{}'
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users_profile'
  AND column_name = 'column_updates_at';
-- Expected: column_updates_at | jsonb | NO | '{}'::jsonb

-- Safe-merge trigger is installed
SELECT trigger_name
FROM information_schema.triggers
WHERE event_object_table = 'users_profile'
  AND trigger_name = 'users_profile_merge_column_updates_at';
-- Expected: one row

-- Existing rows defaulted to empty maps (not NULL)
SELECT count(*) FILTER (WHERE column_updates_at IS NULL) AS null_rows,
       count(*) AS total_rows
FROM users_profile;
-- Expected: null_rows = 0
```

Then sanity-check the trigger does the right thing on a touch:

```sql
-- Pick a real user id from auth.users for this. Replace <UID>.
UPDATE users_profile
SET first_name = first_name,
    column_updates_at = '{"first_name": "2026-05-27T00:00:00Z"}'::jsonb
WHERE id = '<UID>';

SELECT column_updates_at FROM users_profile WHERE id = '<UID>';
-- Expected: { "first_name": "2026-05-27T00:00:00Z" } merged with whatever
-- was there before (other keys preserved).
```

If `column_updates_at` does not appear, the migration did not run.
If trigger row is missing, the merge function did not install.
If existing rows still show NULL, the DEFAULT did not back-fill —
re-run the migration (idempotent) and re-check.

### Verify `recipe_ingredients` soft-delete (migration 046)

```sql
-- Both columns present, with the expected types and defaults
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'recipe_ingredients'
  AND column_name IN ('updated_at', 'deleted_at')
ORDER BY column_name;
-- Expected:
--   deleted_at | timestamp with time zone | YES | (null)
--   updated_at | timestamp with time zone | NO  | now()

-- Touch trigger is installed
SELECT trigger_name
FROM information_schema.triggers
WHERE event_object_table = 'recipe_ingredients'
  AND trigger_name = 'recipe_ingredients_touch_updated_at';
-- Expected: one row

-- Partial live index is installed
SELECT indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'recipe_ingredients'
  AND indexname = 'idx_recipe_ingredients_live';
-- Expected: one row

-- Every row has a non-NULL updated_at thanks to the DEFAULT now()
-- on column creation.
SELECT count(*) FILTER (WHERE updated_at IS NULL) AS null_rows,
       count(*) AS total_rows
FROM recipe_ingredients;
-- Expected: null_rows = 0
```

If `updated_at` does not appear, the migration did not run. If
trigger row is missing, the touch function did not install. If
any rows show NULL updated_at, the DEFAULT did not land. Re-run
the migration (idempotent) and re-check.

### Verify `body_metrics` + `weekly_checkins_v2` LWW (migration 047)

```sql
-- body_metrics: updated_at + deleted_at present, with expected
-- types + defaults.
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'body_metrics'
  AND column_name IN ('updated_at', 'deleted_at')
ORDER BY column_name;
-- Expected:
--   deleted_at | timestamp with time zone | YES | (null)
--   updated_at | timestamp with time zone | NO  | now()

-- weekly_checkins_v2: updated_at only (registry says
-- softDelete:false, so no deleted_at).
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'weekly_checkins_v2'
  AND column_name = 'updated_at';
-- Expected:
--   updated_at | timestamp with time zone | NO  | now()

-- Touch triggers installed on both tables.
SELECT event_object_table, trigger_name
FROM information_schema.triggers
WHERE event_object_table IN ('body_metrics', 'weekly_checkins_v2')
  AND trigger_name IN (
    'body_metrics_touch_updated_at',
    'weekly_checkins_v2_touch_updated_at'
  )
ORDER BY event_object_table;
-- Expected: two rows, one per table.

-- Partial live index on body_metrics for Athlete Hub reads.
SELECT indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'body_metrics'
  AND indexname = 'idx_body_metrics_live';
-- Expected: one row.

-- Every existing row carries the migration-time DEFAULT now().
SELECT
  (SELECT count(*) FILTER (WHERE updated_at IS NULL) FROM body_metrics)       AS body_metrics_null_updated_at,
  (SELECT count(*) FILTER (WHERE updated_at IS NULL) FROM weekly_checkins_v2) AS weekly_checkins_v2_null_updated_at;
-- Expected: both 0.
```

If either column does not appear, the migration did not run on
that table. If trigger rows are missing, the touch functions did
not install. Re-run (idempotent) and re-check.

### Verify `food_favourites.kind` (migration 048)

```sql
-- Column present with the right type + default
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'food_favourites'
  AND column_name = 'kind';
-- Expected:
--   kind | text | 'fav'::text | NO

-- CHECK constraint installed
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname = 'food_favourites_kind_check';
-- Expected: one row with definition CHECK ((kind = ANY (ARRAY['fav','dislike'])))

-- Every existing row has kind populated (DEFAULT applied)
SELECT count(*) FILTER (WHERE kind IS NULL) AS null_kind_rows,
       count(*) AS total_rows
FROM food_favourites;
-- Expected: null_kind_rows = 0.
```

If the column doesn't appear, the ADD COLUMN didn't run. If the
constraint is missing, the DO block fell through; re-run the
migration (idempotent) and re-check.

### Verify `weekly_checkins_v2.cardio_adherence` (migration 050)

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'weekly_checkins_v2'
  AND column_name = 'cardio_adherence';
-- Expected: cardio_adherence | text | YES
```

If the column is absent, the per-table weekly-checkins push will
reject any row carrying a cardio adherence answer ("column
cardio_adherence does not exist"). Re-run the migration (IF NOT
EXISTS makes it safe) and re-check.

### Verify `food_frequents` (migration 051)

Three checks: the table exists, the cron job is scheduled, and the
worker runs.

```sql
-- 1. Table + RLS.
SELECT relrowsecurity FROM pg_class WHERE relname = 'food_frequents';
-- Expected: t (RLS enabled)

-- 2. Cron job scheduled.
SELECT jobname, schedule FROM cron.job WHERE jobname = 'refresh-food-frequents';
-- Expected: refresh-food-frequents | 10 3 * * *

-- 3. Run the worker once by hand to seed before the first night.
SELECT refresh_food_frequents();
-- Expected: {"rows": <n>, "ran_at": ..., "duration_ms": ...}

-- 4. Spot-check a user's rows (replace the uid).
SELECT food_ref, log_count FROM food_frequents
WHERE user_id = '<uid>' ORDER BY log_count DESC;
```

The client calls `food_frequents_pull()` (returns the caller's rows as
a jsonb array) when the Frequents tab opens and the local cache is
older than 12h. If the migration isn't applied, that RPC 404s, the app
swallows it, and the tab shows "Nothing logged often enough yet." No
other surface is affected.

### Verify daily_water reconcile (migration 052)

```sql
-- 1. Confirm the column is now present.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'daily_water'
ORDER BY ordinal_position;
-- Expected to include: user_id (uuid), entry_date (date), ml (integer), updated_at (timestamptz)

-- 2. Confirm the composite primary key.
SELECT a.attname
FROM pg_index i
JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
WHERE i.indrelid = 'daily_water'::regclass AND i.indisprimary;
-- Expected: user_id, entry_date
```

After applying, open the app and pull-to-refresh / let it sync. The red
"Sync error" badge should clear (no more `food_sync_push` 42703), and the
Sentry `sync.tables.foodDomain.push` errors should stop.

### Verify `users_profile.diet_preference` (migration 055)

```sql
-- Column present with the right type + default
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users_profile'
  AND column_name = 'diet_preference';
-- Expected:
--   diet_preference | text | 'omnivore'::text
```

If the column doesn't appear, the ADD COLUMN didn't run; re-run the
migration (idempotent) and re-check. Until it's applied, the new
build's profile pull errors on the missing column, so apply this
before the next AAB ships. Existing rows read as 'omnivore' on the
client whether the stored value is the default or NULL.

### Verify daily_steps (migration 056)

After applying, confirm the table, policy, and trigger exist:

```sql
SELECT column_name, data_type FROM information_schema.columns
  WHERE table_name = 'daily_steps' ORDER BY ordinal_position;
-- expect: user_id uuid, entry_date date, steps integer,
--         source text, updated_at timestamp with time zone

SELECT polname FROM pg_policies WHERE tablename = 'daily_steps';
-- expect: "Users can manage own steps"

SELECT tgname FROM pg_trigger WHERE tgrelid = 'daily_steps'::regclass
  AND NOT tgisinternal;
-- expect: daily_steps_touch_updated_at
```

If any are missing, re-run the migration (idempotent) and re-check.
Additive and independent, so it can go any time; until it's applied
the new client keeps step data local (per-table push errors are
caught and do not fail the wider sync run).

### Verify peri-workout meal slots (migration 057)

After applying, confirm the relaxed CHECK is in place:

```sql
SELECT pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname = 'food_entries_meal_slot_check';
-- expect the definition to list all six values:
--   CHECK ((meal_slot = ANY (ARRAY['breakfast','lunch','dinner',
--           'snack','preworkout','postworkout'])))

-- A peri-workout insert is now accepted (rolls back, no row kept):
BEGIN;
INSERT INTO food_entries
  (id, user_id, entry_date, meal_slot, food_ref, quantity_g,
   kcal, protein_g, carbs_g, fat_g)
VALUES (gen_random_uuid(), auth.uid(), current_date, 'preworkout',
   'global:test', 100, 0, 0, 0, 0);
ROLLBACK;
-- expect: INSERT 0 1 (no CHECK violation), then ROLLBACK
```

If the constraint still lists only four values, re-run the migration
(idempotent) and re-check. Additive: the four original slots stay
valid, so the frozen AAB keeps syncing; only the two new values need
this applied before they can reach the cloud.

### Verify weekly_checkins_v2.steps_avg (migration 058)

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'weekly_checkins_v2'
  AND column_name = 'steps_avg';
-- Expected: steps_avg | integer | YES
```

If the column is absent, the per-table weekly-checkins push rejects any
row carrying a steps average ("column steps_avg does not exist"). Re-run
the migration (IF NOT EXISTS makes it safe) and re-check. Additive +
nullable, so the frozen AAB is unaffected (its pushes omit the column).

### Verify numbered meal slots (migration 059)

```sql
SELECT pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.food_entries'::regclass
  AND conname = 'food_entries_meal_slot_check';
-- Expected: CHECK ((meal_slot ~ '^(breakfast|lunch|dinner|snack|preworkout|postworkout|meal_[0-9]+)$'::text))
```

This is APPLIED. Before it was, any 'meal_N' entry from a build using the
flexible meal model failed the old fixed-list CHECK on push (caught
per-table; the row stayed local, the wider sync run still succeeded). The six
legacy values still match the pattern, so the frozen AAB is unaffected.

## Cloud schema drift audit

`supabase/audit_cloud_schema_drift.sql` is a read-only audit query.
Run it any time you suspect the live cloud has diverged from what
the sync handlers expect (the recipe_ingredients.created_at gap
that broke migration 046's first apply was this kind of drift).

How to use:

1. Supabase Dashboard -> SQL Editor -> paste the whole file -> Run.
2. The first result set lists every (table, column) the per-table
   sync handlers depend on, with `status = OK` when present in
   the live cloud and `status = MISSING` when not. MISSING rows
   sort to the top; any MISSING row is a drift that needs a
   migration (or a handler fix if the column was renamed
   client-side).
3. The second result set lists every public table on the cloud
   that is neither in the SYNC_REGISTRY nor on the audit's
   intentional exclusion list (service-role only, telemetry,
   legacy schema). New tables added server-side without a
   client-side handler surface here.

The expected column set is hand-maintained inside the audit file;
when you add a column to a sync handler, add a row to the
matching VALUES section in the audit. CI does not catch this
omission yet; the follow-up lives on `docs/TASKBOARD.md` (the old pointer
here was to `docs/CURRENT_STATUS.md` § 8, which has been SUPERSEDED/CLOSED
since 2026-07-10).

- **202, 205, 206, 207 APPLIED 2026-12-19 05:03 UTC.** Founder phrase "run against production", naming 202 205 206 207 when asked which; `apply-named-sql.yml` run 50446589877 from main 112e89c4; tracked in `claude_schema_migrations`. Checked first, read-only: none tracked; `workouts.updated_at` and `workout_sets.updated_at` already present (timestamp, nullable), no triggers on either; catalogue at 145 rows; the live `delete_user_data()` body identical to 206's minus its three added lines (whitespace-normalised md5 match). 207 was amended before the apply: an equal `updated_at` is accepted without re-stamping, because three local writes change a set without moving its edit time. Verified read-only afterwards: catalogue 147 rows with both new names and `challenge_viewed.points_band_90`; `user_body_profile.records_resets` jsonb; `delete_user_data()` names both marketing tables, SECURITY DEFINER on `search_path=public`, authenticated may execute and anon may not; both BEFORE UPDATE triggers present with the strictly-older refusal. TELEMETRY_202_EVENTS and RECORDS_RESETS_PUSH are on from the build after 4.4.0 (iOS build 15 was cut before the flags flipped).
