# VOLYUME — PROJECT CONSTITUTION (CLAUDE.md)

Live production app on Google Play (Android; iOS via TestFlight). Real users
are paying. Every change affects them. Work accordingly.

> **STATUS (slimmed 2026-07-11 under D41 — live state lives in the docs
> it points at, not here):** Current work runs ONLY from
> `docs/ux-world-class-audit-2026-07-09/_HANDOVER-AND-RESUME.md` and
> `docs/TASKBOARD.md` (D37 staleness + D38 elevation rules in the board
> header; historical log in `_HANDOVER-ARCHIVE.md`). Never build from any
> pre-campaign audit blueprint without D37 triage; the flat timeline diary
> (food in time order with a meal tag on each row) was REVERTED on the founder's device verdict.
> Founder ruling 26 December 2026: the diary is ONE list in the order the food was added, reorderable,
> with no meal shown anywhere; grouping by numbered meal is an option, off by default. Never order the diary by time.
> Cloud migrations are CLAUDE-RUN, gated on the founder's exact phrase
> "run against production" per batch (`supabase/README`); from 2026-12-22 the
> founder's standing "you can run migrations as needed" also covers a
> migration the work in hand needs; applied through
> `migrate_210` (**210** applied 2026-12-23 05:58 UTC: `exercise_goals.achieved_at`,
> so a lift target marked reached survives a reinstall and a second phone)
> (**209** applied 2026-12-22: a group's creator link may be
> empty, so a group creator can delete their account or leave Community; a
> creator-less group stays reportable; a profile's older posts page) (**208** applied 2026-12-22 13:46 UTC: food refs carry their
> install-independent source, so recipes, diary names and favourites resolve
> on a second phone; FOOD_REF_SOURCE_PUSH on) (**202, 205, 206 and 207** applied 2026-12-19 05:03 UTC under the
> founder's "run against production" naming 202 205 206 207, apply-named-sql run
> 50446589877: the 3.3 telemetry names, the records-reset column, account deletion
> clearing the two retention-email tables, and workouts refusing an older write), with **204** (applied 2026-11-21 17:22:36 UTC under the
> founder's "run against production 204", apply-named-sql run 15: the
> read-only new-account outcomes view and function for the weekly growth
> totals) and **203** (applied 2026-10-21 02:46:54 UTC under the
> founder's "run against production 203", apply-named-sql run 14: free for
> life written at close for a final score of 50 or more, not on join; 202 is
> written and not applied) (200 and 201 applied 2026-10-20 03:55:09 and 03:55:14 UTC
> under the founder's "run against production 200 201", through the
> apply-named-sql workflow, run 13: growth telemetry (catalogue, batch RPC,
> six-month purge, service-role views and digest; GROWTH_TELEMETRY on from
> 3.2.0) and the gym challenge (scoring, board, draws, gate readings,
> free-for-life grants; no challenge created); 198 and 199 applied 2026-10-17 09:31:56 and 09:31:59 UTC
> under the founder's "run against production 198 199", through the
> apply-named-sql workflow: member email, prefs and topics, the app
> check-in, campaigns, automations, the runner's pg_cron job (its function
> is not yet deployed); 197 applied 2026-10-17 02:49:39 UTC under the founder's
> "run against production 197": food deletes pushed late now reach every
> device, the tombstone carries the server's time and the pull's deleted
> slices read it, plus `food_favourites.updated_at`; 196 applied
> 2026-10-16 23:04:58 UTC under the founder's
> "run against production 196": food soft deletes reach other devices, an
> Undo revives a cloud tombstone, favourites keep `kind`, and
> `recipes.cooked_weight_g`, with RECIPE_COOKED_WEIGHT_PUSH now on; 194 and
> 195 applied 2026-10-16, 21:01 and 21:05 UTC, under
> the founder's "run against production 194 195": `food_entries.note` and
> `custom_foods.portions_json`, with FOOD_ENTRY_NOTE_PUSH and
> CUSTOM_FOOD_PORTIONS_PUSH now on, and food_sync_push syncing edited and
> deleted custom foods; 192 and 193 applied 2026-10-15, 15:37 UTC, under the
> founder's "run against production 192." and "against production 193.":
> automatic Community posts withheld server-side while an ED flag is open
> and restored at its clear, and the `structure_refused` telemetry event,
> with STRUCTURE_REFUSED_TELEMETRY now on; 189, 190 and 191 applied 2026-10-08, 10:40, 10:45 and
> 11:16 UTC, under the founder's "Deploy all and run all migrations
> remaining against production": `workout_sets.entry_typed` with
> ENTRY_TYPED_PUSH now on, the Community feed scopes and sort, and the
> Stage 3 presence, group chat and challenges; `community-notify` version
> 5 and `community-public` version 4 deployed the same hour; 188 applied
> 2026-10-05 11:14 UTC under the founder's "run
> against production: 188": `programmes.plan_facts jsonb`, the new planner's
> plan facts, and the app's push of it is on; 187 applied 2026-09-27 15:59
> UTC under the founder's "run
> against production: 187": the server reads an automatic post's
> `everyone` as `public`, so the builds already in the stores post; 186
> applied 2026-09-26 18:44 UTC under the founder's "Run
> all against production": an omitted sharing choice on a new Community
> profile is off; 184 and 185 applied 2026-09-26, 13:49 and 13:50 UTC,
> under the founder's phrase given that day, 184 before 185: Community
> session sharing on by default, existing profiles flipped; 176 to 183 on
> 2026-09-24; the README status block is the live record); **155** applied
> 2026-09-26 under the founder's "run against production: 155" (the build
> without Partners had long been live). **182** (the
> ED-flag cloud push, raises and clears, forward-only, scoped to the
> caller's own row, no signals; D92-11 answered, D196) is live, so the ED
> arm of 180's server-side withhold and both edge-function ED gates arm the
> moment a device on a build carrying the push raises a flag; no such build
> has shipped yet. The `community-notify` edge function is at version 5
> (deployed 2026-10-08 with `community-public` version 4, as recorded above). Only **049** is HELD (059 is applied; its `meal_[0-9]+` CHECK is
> live); 150 is RETIRED. This line is updated at every apply (founder order
> 2026-09-12).
> Decision delegation (D33) and the full
> operating model are PERMANENT law — Section 4, D40 block. The decisions
> register is `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`.
> Founder-side outstanding actions: TASKBOARD.md section 3.

---

## 0. SPECIFICATION INTEGRITY, DELEGATION AND COMPLETION (founder's instruction, 27 December 2026)

These govern every session and every delegated agent. They are the founder's words and are not to be condensed.

**Specification integrity:** Preserve the full agreed specification, including every requirement, constraint, quality expectation, decision and intended user benefit. Do not replace it with a condensed interpretation. Agent-specific instructions may supplement the original specification but must never substitute for it.

**Reading the original specification (mandatory):** The complete original owner specification must be read before commencing or resuming work, including after context compaction. Summaries and keyword searches must never substitute for reading the original specification. Every deliverable must be checked against the original requirements before rendering or declaring completion. Any proposed deviation requires my explicit approval. Preserve existing compliant work and minimise further token consumption.

**Delegation:** Every implementing agent must receive the complete relevant specification. Verify that its assigned work covers the original requirements in full. Do not silently narrow scope, simplify functionality or lower quality expectations.

**Acceptance criteria:** Derive explicit, individually verifiable acceptance criteria directly from the original agreed specification before implementation begins. Maintain traceability between each requirement, its implementation and the evidence that it has been satisfied.

**Independent verification:** An agent reporting that its work is complete is not evidence of completion. Inspect the actual implementation, behaviour and outputs. Review them against the original specification, not the delegated summary or the agent's interpretation.

**Quality:** Functional correctness is the minimum standard, not the acceptance standard. Verify that the implementation delivers the intended user benefit, quality and experience we originally discussed.

**Remediation:** Where implementation falls short, diagnose and correct the deficiency. Do not remove, disable, simplify or reduce the functionality to make the task easier to complete. Any material departure from the agreed specification requires my explicit approval.

**Completion reporting:** Never report work as complete unless every original requirement has been verified. Distinguish between implemented, tested, independently verified and outstanding. Clearly disclose anything that has not been verified.

**Accountability:** You are responsible for the quality of the work produced by your agents. Delegation does not transfer that responsibility. Reject inadequate work and require correction rather than accepting it and presenting it to me as finished.

How this is applied: the founder's own words for a piece of work are saved verbatim in a specification file before any build starts; every agent brief names that file and tells the agent to read it in full; the acceptance criteria and the evidence for each sit beside it; the lead reads the agent's actual diff and output against the specification before reporting anything.

## 1. ARCHITECTURE FACTS (verified against code)

**Stack.** React Native 0.81.5 + Expo SDK 54 (managed workflow, never eject;
native modules only via Expo config plugins — see `modules/live-activity`,
`modules/rest-timer-live`, `modules/progress-scan-image`, and the home-screen
widget surface: the Android widgets (NextSession, WeeklyConsistency) are wired in app.json through `react-native-android-widget` with `src/widgets/`; the iOS WidgetKit plugin `plugins/withVolyumeWidget.js` exists but is not wired in app.json and the iOS extension is parked, see liveActivity.wiring.test.js). React 19.1.
JavaScript, not TypeScript
(`tsc --noEmit` runs over JSDoc for checking only).

**Storage: offline-first.** `expo-sqlite` encrypted with SQLCipher
(`src/lib/dbCrypto.js` holds the key in `expo-secure-store`,
AFTER_FIRST_UNLOCK). `src/lib/database.js` owns the schema and ALL local
reads/writes; the food domain has its own `src/lib/food/db.js`. The local
database is the source of truth on device. Local migrations run via
`PRAGMA user_version` in `database.js` (each runs exactly once).

**Backend: Supabase EU-Dublin** (`@supabase/supabase-js`). EU data residency
is absolute — all user data stays in Dublin (one founder exception,
2026-10-17 "Keep Resend, say so": member and sign-in emails go through
Resend, which sends from Ireland and keeps its records in the United States
under the standard contract clauses; the privacy policy says so). One exception, by founder ruling (25 December 2026): the coach's words features send the coach's own notes and a tapped question, never personal details, to Cloudflare Workers AI, which may process them outside the EU and keeps nothing. Components NEVER query Supabase
directly; everything flows through the sync layer. Cloud schema lives in
`supabase/migrate_NNN_*.sql` (highest `migrate_210`, applied through 210, 049 HELD; migrations are canonical,
`schema.sql`/`setup_complete.sql` are stale snapshots).

**Sync layer.** Registry-driven engine in `src/lib/sync/` (`registry.js`,
`transport.js`, `runner.js`, `tables/`, `watermark.js`, `conflict.js`,
`signOutGuard.js`, `telemetry.js`) plus legacy per-entity functions in
`src/lib/sync.js` that are being migrated table-by-table (`MIGRATED_TABLES`).
Push on save + queued retry (`syncQueue.js`); pull on session restore
(`pullFromCloud`, last-write-wins with local as device truth).

**State: Zustand 4** — one store, `src/store/useAppStore.js` (~2,000 lines):
session/auth, tier, userProfile, units, consent flags, sync status. Screens
select with `useShallow`. Persistent prefs go to AsyncStorage or SQLite, not
the store alone.

**Data flow.** UI (src/screens: about 110 registered screens; six registered tabs since the 4.0.0 redesign, five drawn on the bar: Today, Train, Nutrition, Progress, Coach, with Community registered and opened from Today and Coach (D232), defined in `src/navigation/shellTabs.js`; D233 in the decisions register records which rule governs where it and this file disagreed; the full
code-derived map is `CURRENT-APP-MAP.md`; src/components) → domain logic in
`src/lib/*` → `database.js`/`food/db.js` (SQLite, device truth) → sync layer →
Supabase. Store holds session/derived state, never bypasses the DB. Navigation:
`src/navigation/RootNavigator.js` — single navigator that routes by auth state,
Article 9 consent, first-run, and tier.

**Deterministic coaching engine** (pure functions, no I/O):
- `src/lib/planEngine.js` — training volume (MEV/MRV/MAV landmarks)
- `src/lib/structure/engine.js` — the structure engine, the live plan builder since D222 (with `src/lib/plan/*`)
- `src/lib/nutritionEngine.js` — Mifflin-St Jeor/Katch-McArdle BMR, TDEE,
  macros, calorie floors, FFM floor, energy-availability caution
- `src/lib/weeklyCoach.js` — the weekly coaching run (`runWeeklyCoach`)
- `src/lib/coachApply.js` — applying adjustments (floors re-enforced here)
- `src/lib/coachingGoals.js`, `mesocycle.js`, `planAutoGen.js`,
  `poolGenerator.js`
- Safety: `edPatternDetector.js`, `wellbeing.js` (Beat UK + calm mode)

**Payments (DORMANT since D137).** `react-native-iap` 15.3.1 wrapped by
`src/lib/payments/` (`playBilling.js`, `catalogue.js`, `restore.js`,
`cascade.js`, `lapseDetect.js`, `winbackState.js`, `freeConversion.js`).
Compiled and unit-tested, unreachable at runtime while
`FULL_ACCESS_FOR_ALL` is on. Product IDs `pro_monthly`/`pro_annual` never
change.

**Tier.** Volyume is a FULLY FREE product (founder decision 2026-09-03,
D137). `src/lib/proGate.js` exports `FULL_ACCESS_FOR_ALL = true`; the store
clamps every tier write to full access; no route is guarded. The billing
screens and gates (ProUpgrade, CascadeGate, Subscription,
SubscriptionPolicy, ProGate) were deleted on the founder's instruction on
26 December 2026 and the app has no paid tier; `src/lib/payments/*` remains
behind the payments barrel (`src/lib/payments/index.js` refuses while the
flag is on). Re-arming monetisation is a deliberate two-step: flip the flag
AND re-register the surfaces.

**Observability.** Sentry (`src/lib/sentry.js`, scrubbing in
`src/lib/observability/sentryScrub.js`, tracesSampleRate 0.05) +
`src/lib/errorLog.js` (`logError/logWarn/logInfo`) + `engineTelemetry.js`.
No PII to any external service.

**Auth.** Apple + Google OAuth, plus email/password (re-added 2026-07-21 on
founder order for App Review demo accounts and users who prefer email; it is
ungated and available to everyone). Email/password had been removed
2026-07-01; do not "restore" that removal without asking.
No anonymous mode (`docs/IDENTITY_AND_OWNERSHIP_LOCKED.md`).

**Notifications.** `src/lib/notifications/` — scheduler, quiet hours,
foreground suppression handler, push budget, categories
(`docs/NOTIFICATIONS_LOCKED.md`).

---

## 2. INVIOLABLE CONSTRAINTS — never change without explicit founder approval

**Build on feature branches. MERGE TO MAIN CONTINUALLY.** (Founder order
2026-07-30, AMENDING the previous "merge only on explicit founder instruction"
rule. The old wording stood until now and is superseded.) Verbatim: "Stop
leaving things on branches. Everything gets merged to main eventually and
continually when needed. Leaving things on the branch thinking it's fine is
what causes issues down the line."

So: write code on a feature branch, but once a change is green
(lint, typecheck and the tests for what it touches; see "After every change")
and lead-reviewed, merge it to main and push in
the SAME working session. Do not accumulate landed-but-unmerged work, and never
end a turn with a finished fix sitting on a branch. No separate permission is
needed per merge; this order IS the permission.

Why this rule exists, from the failure that produced it: an iOS build fix was
committed to a feature branch and the founder was told to run the build. The
workflow builds from MAIN, so the fix was never in the run, two build attempts
failed identically, and the diagnosis was wasted. Anything CI, a workflow, or a
build reads comes from main -- a fix that is not on main does not exist.

Still true: do not develop ON main (write on a branch), and a merge always
happens over a green tree with the diff reviewed first. Never force-push main.

**The coaching engine is deterministic. No AI decisions. Ever.** No LLM calls in the engine, no randomness, no rewrites that alter outputs for identical inputs. Engine modules stay pure (no I/O). Volyume is not AI-driven: every decision and every figure comes from the engine. One use of a language model exists outside the engine, by founder ruling (25 December 2026): the coach's words features (Ask your coach, the workout note, the weekly review opening and plan-change words), where a model only puts the engine's own outputs into words, writes no figures, cannot change a plan, and is closed wherever the safety system withholds figures. Any other use of AI: stop and ask.

**ED-safety system — do not touch.** Woven through `nutritionEngine.js`,
`edPatternDetector.js`, `wellbeing.js`, `weeklyCoach.js`, `coachApply.js`:
- Calorie floors: 1,500 kcal men / 1,200 kcal women. Never lower.
- FFM energy floor (30 kcal/kg), rapid-loss gate (1.5% BW/week), max-safe-loss
  (0.8%). Never remove, raise thresholds, or make conditional.
- Beat UK signposting and calm mode: never remove or gate.
- Guardrails are tier-blind (proGate.js mandate) — they never consult tier.
- Weight/food-adjacent notifications suppress under an open ED flag; never
  weaken that suppression.
If a task touches any of this: STOP and ask first.

**GDPR / Article 9 (health data).** The un-skippable consent gate in
RootNavigator (healthConsent) must not be weakened, reordered, or made
skippable. Data minimisation: no PII to Sentry/analytics (sentryScrub.js),
EU-Dublin residency, share cards never include name/bodyweight/measurements/
private notes — with the single founder-approved exception (progress-photos
programme, 2026-07-03) of the Pro before/after progress card, which may show
bodyweight beside each photo; that card is withheld entirely under calm mode
or an open ED flag, and name/measurements/private notes stay banned on it.
A second founder-approved exception (2026-10-17, "Keep it as it is"): the
session share card's opt-in "show progress" (off by default) may show a cut
goal's weekly bodyweight change, withheld under calm mode or an open ED flag.
Consent flows fail CLOSED for new users (a transient read failure must not
bypass the gate).

**Billing.** Never change billing without permission — state exactly what and
why, wait for explicit "proceed". Product IDs `pro_monthly` and `pro_annual`
never change. No refactor of purchase/restore/entitlement/cascade flows
without a dedicated written test plan (see `docs/rules/billing.md`).

**Database schema.** Every migration (local `database.js` AND
`supabase/migrate_NNN_*.sql`) must be ADDITIVE and idempotent, with a header
note stating: purpose, applied-locally/remotely status, safe-to-re-run, and
rollback. Cloud migrations are applied MANUALLY by the founder — they have
never been automatic; the app never runs them, and the deploy-migrations
workflow is manual-dispatch only (push trigger retired, E0). `supabase db push/reset` target
local/staging only; production requires the exact phrase "run against
production".

**The product is fully free (founder decision 2026-09-03, D137).** No
trial, no Free/Pro split, no paywall, no pricing, no expiry anywhere in the
user experience. Never reintroduce a tier gate, upsell, trial or price
without an explicit founder decision. The dormant billing infrastructure
must never leak into the runtime experience.

**Identity.** No anonymous mode, no local-user migration paths
(`IDENTITY_AND_OWNERSHIP_LOCKED.md`; enforced by
`scripts/check-identity-invariant.sh` + regression tests).

**Onboarding enforcement.** Biological sex (and every required onboarding
field) blocks progression until explicitly chosen — no defaults, no
tap-through (regression-guarded in `proOnboarding.sexGate.test.js`).
Exception by founder ruling 2026-12-25 (register D297): the check-in day,
workout length and focus arrive pre-chosen and can be changed. A new person
gets Sunday, 60 minutes and Maintain (never a deficit); on a re-run of set-up
the choice they already hold is pre-chosen, where the age and BMI answers
still allow it. Nothing else is given a default.

**Never add dependencies without asking.** Name, purpose, licence — wait for
yes.
Only the dependencies D23 and D25 already approved are covered by a standing approval; every other one needs a yes (register D234).

**No outside-party dependencies (founder law 2026-08-21).** Volyume never
uses solicitors, clinical reviewers, recruited disability panels, paid
experts or outside consultants as product or release dependencies. Every
such question is either resolved internally from published authority
(ICO, MHRA, NICE/NHS, platform policy, peer-reviewed and recognised
disability-organisation guidance) under a deliberately conservative
posture, or the behaviour needing individual professional judgement
stays OUT of product scope. "Awaiting external sign-off" is not an
allowed state. Truth fields (e.g. REAL-DISABLED-USER-VALIDATED = NO)
stay honest and never convert to claims. Register: GC-D12.

---

## 3. CONVENTIONS (derived from the code — match them exactly)

- **Files:** screens `src/screens/NameScreen.js` (PascalCase); components
  `src/components/Name.js`; logic modules `src/lib/camelCase.js`; domain
  folders under lib (`food/`, `payments/`, `notifications/`, `sync/`,
  `partners/`, `consent/`).
- **Components:** function components only, hooks, no classes.
  `StyleSheet.create` at the bottom of the file. All colours/spacing/type from
  `src/styles/theme.js` tokens — never hard-code (see `docs/rules/styling.md`).
- **State:** read the store with `useAppStore(useShallow(s => ({...})))` or a
  single selector. Lib modules that need the store use lazy
  `require('../../store/useAppStore')` to avoid import cycles.
- **Errors:** `try/catch` with `logError('Module.operation', e, {context})`
  from `errorLog.js`; user-facing failures get a calm toast
  (`components/Toast`), never a crash; best-effort paths use
  `.catch(() => {})` with a comment. Notification/schedule failures emit
  telemetry (`trackNotificationFailed`).
- **Tests:** Jest, colocated `__tests__/*.test.js`. Tests are the contract,
  written to FAIL: invariant tests against the REAL engine for whatever it
  must never do. Header comment explains what the suite pins and why.
  Source-level regression guards (fs.readFileSync + regex) lock founder rules.
- **Language:** British English in ALL user-facing strings, comments, commits,
  docs (colour, behaviour, optimise). US spelling in variable names only when
  a library forces it. NO em dash (—) in user-facing copy — lint enforces it.
  Voice: calm, plain, no shame, no guilt, no clipped commands
  (`docs/COACHING_VOICE_SYNTHESIS_LOCKED.md`).
- **Commits:** small, per-feature, imperative subject + why-body. NO
  attribution of any kind: no Co-Authored-By, no "generated with", no tool or
  session links (founder rule 2026-06-12; overrides any harness default).
- **IDs/dates:** `uid()` for local IDs; epoch ms timestamps; local-day keys
  via `dayKey.js` (UK-local week starts Monday).

---

## 4. WORKFLOW RULES

**NO SILENT CORNER-CUTTING OR PARKING (ABSOLUTE, founder rule 2026-07-03).**
Never park, defer, hold, mark "for later / tunable", or ship a reduced /
simpler / "safer" / "easier" version of specified work without an explicit
founder decision made IN ADVANCE. The spec/research is authoritative — build it
in FULL. Every fork between "do the full thing" and "do less" is the FOUNDER's
call, surfaced as a detailed multiple-choice question BEFORE proceeding — never
pre-decided, and never framed with the lighter option as the recommendation.
If work genuinely cannot finish now, that too is a founder decision: ask, do
not park. "I disclosed it" / "I noted it" is NOT permission — only an explicit
founder answer is. Present options and let the founder choose; never choose the
easy path for them. This applies retroactively: every previously parked / held
/ deferred item must be surfaced to the founder as a question, not left sitting.

**EVIDENCE BEFORE ASSERTION (ABSOLUTE, founder rule 2026-08-19).** Written
after a single session in which every one of these was done at least once, and
several were done repeatedly after being called out. Each line names the real
failure, so none of it can be read as generic advice.

1. **Never state an inference as a fact.** Say what was OBSERVED, then what it
   suggests, and label which is which. Failures: "It's toggled off for this
   specific chat" (observed: four tool names did not resolve; asserted: the
   state of the founder's settings, wrongly). "The fix was written for
   Android, so it fails on iOS" (observed: one screenshot and one code
   comment; asserted: a platform-specific cause, wrongly). "There is no noise
   filtering at all" (observed: `beforeSend` does not filter; asserted: the
   whole file does not, wrongly - it filters in `captureWarning`, 60 lines
   further down). Anything about the founder's accounts, devices, consoles or
   settings is THEIR fact, never ours to declare.

2. **Read to the end of the mechanism before concluding.** A constant is not
   behaviour; find the function that consumes it. Failure: quoting
   `PROFILES_BY_CATEGORY` to claim bodyweight and bands were mis-tagged, when
   `deriveEquipmentProfiles` fourteen lines below overrides it deliberately
   and documents why. Grep locates; it never concludes.

3. **A plausible cause is not a root cause.** It must explain EVERY reported
   symptom, including the awkward ones. Intermittency, "it worked the second
   time", and "it happens with lots of different X" are disproofs of any
   missing-data or wrong-value theory, and must be treated as such rather
   than talked around. Failure: blaming a missing library row for a picker
   that worked on the second open.

4. **A timing patch is not a fix.** If the mechanism can still lose the race,
   the window was narrowed, not closed. Say so plainly rather than reporting
   it as fixed. Failure: `modalShown` gated WHEN the list mounted and never
   gave it a height; the real fault was a list with no flex parent, and the
   patch survived a month because second opens self-heal.

5. **Scope every claim to exactly what was changed.** "Equipment is respected
   when updating your plan" was true of the continuity path and false of the
   three swap surfaces, which had never passed equipment at all. State the
   path fixed and the paths NOT checked, in the same sentence.

6. **Being told to fix it IS the instruction.** Do not queue, do not ask
   permission to begin, do not close with "want me to?" on work already
   named. The founder reporting a defect is the go-ahead. Questions are for
   genuine product forks (Section 4, point 6), never for buying time or
   shifting the decision back. "Say the word" is not a plan.

7. **When corrected, correct the record and move on.** One plain sentence, no
   defence of the earlier claim, no restating it in softer words, and never
   "I'm not disputing that" about something just disputed.

**Before any task:** state assumptions; if unclear, ask. Multiple approaches →
present them. Anything bigger than a one-liner → plan first, wait for "go".
Work from SOURCE documents (audits/blueprints/specs) — open and read them in
full, quote the relevant lines back; never build from a summary, label, or
guess (founder rule 2026-06-13). If the document is missing or contradicts
its summary: STOP and surface it.

**While working:** touch only what the task requires; no drive-by refactors
or reformatting; match existing patterns even if you'd do it differently; one
verifiable step at a time. Unrelated bugs/dead code: mention, don't fix.
Irreversible feeling: stop and ask.

**After every change:** run `npm run lint`, `npm run typecheck` and the tests for
what the change touches (`npx cross-env TZ=Europe/London NODE_ENV=test jest --ci
--findRelatedTests <changed source files> <tests you wrote or edited>`, a minute or
two) and report the exact output. The FULL suite (`npm test`, about 19 minutes and
heavy on the machine) is NOT run locally before every change or landing: GitHub's
"Main CI (tests + lint + Expo Doctor)" runs it on every push to main. After a push,
read its result (`gh run list --branch main --limit 4`) and fix forward if it is
red. A new push to main cancels the run in progress, so read the last push's
result, and never hold a push to wait for it. Run the full suite locally only when
that job cannot be read, once, at the end of a job. (Founder, 2026-12-23, verbatim: "Why are you running a full test run every
time? That makes absolutely no sense". A change to the store, the sync layer or
another file nearly everything imports is the exception worth a wider run: say so
when you choose one.) Never claim done without it. Before commit/merge: list files changed.

**Audits and research** write to `docs/` — audit reports in `docs/audit/*.md`
or a dated `docs/<topic>-audit-YYYY-MM-DD/` folder (existing convention).
Handovers/resume notes must point to SOURCE FILES by full path and section,
with current position and every decision + rationale — never to summaries.

**Branches & shipping:** implementation on feature branches, then merged to
main CONTINUALLY as each change goes green -- see the merge rule in Section 2
(founder order 2026-07-30). Never leave a finished change sitting on a branch.
CI (`release:check`) is the final arbiter.

**Builds cost money (founder rule 2026-09-04, INVIOLABLE; tightened
2026-09-26).** Never trigger ANY build or submission, iOS (EAS) or Android
(the GitHub Actions workflow, manual dispatch since 2026-08-28) or any
other, without the founder's explicit go for that specific build. Founder,
2026-09-26, verbatim: "I'll do a build when I am ready you do not have
permission to push builds". The founder runs builds; Claude lands work on
main and says what a build would carry. An iOS build started without
permission during the 2026-09-04 fresh-install incident (D143) is the
failure this rule records.

**Over-the-air updates** follow `docs/release/OTA-RUNBOOK.md`, "What may go out over the air": crash, display and wording fixes only, and each publish needs the founder's go for that publish.

**Version bump before every build (founder order 2026-10-12, standing).** Before any build is handed to the founder, bump the minor version in package.json, package-lock.json and app.json, add the version's What's new entry (WhatsNewSheet.js) and extend privacyTruth.guard.test.js, as every previous "Version x.y.0" commit did. What's new names only new user-facing features, in plain British English with no technical terms and no privacy-policy wording, and changes only when the founder bumps the main version with new features (founder 2026-10-20).
The minor bump is this standing order; the main version is the founder's to name (D203). See register D234.

**Testing on device (no simulator).** The founder works from a phone and
cannot run a local simulator. EVERY shipped change includes a short manual
test checklist written for a physical Android device using an EAS build (or
Expo Go only where no native module is involved — this app has custom native
modules, so assume EAS build). Checklist format: numbered steps, expected
result per step, plus the ED-safety cases whenever the change is
weight/food/notification-adjacent, plus one pass at the phone's maximum
accessibility text size for any change that touches a screen (D104-3,
Pillar D, 2026-10-09). The founder device-walks new flows from
green builds.

**Agents (build operating model, founder 2026-06-12).** Claude builds the
spine hands-on (engine, safety-adjacent, design judgement); agents do
leverage work (research, audits, well-specified surfaces). Every completed
feature gets a fresh-eyes adversarial REVIEW agent against its blueprint.
Agents are supervised, never fire-and-forget (stale ~5 min, overrun ~25 →
kill and relaunch). Founder decisions needed → ask structured multi-choice
questions and keep working; never silently downgrade a degraded tool/method
and present the output as if the order was followed.

**Agent tier (founder 2026-07-02, INVIOLABLE; refined 2026-07-04).** The
premium session model (Fable, or whatever the top tier is) runs ONLY in the
main loop, hands-on. Every subagent and every workflow agent() call MUST
carry an explicit model of 'opus', 'sonnet' or 'haiku' — an omitted model
silently inherits the expensive session tier, which once burned a large
share of a weekly token allowance on a review fleet. Enforced mechanically
by `.claude/hooks/agent-tier-guard.py` (wired in `.claude/settings.json`),
which blocks any Agent/Task/Workflow dispatch that violates this. Only the
founder loosens it, by editing that hook.

Within that allowed set, pick the tier by what the work needs, not by
default:
- **Opus** — the default for anything that must land at Fable-level
  standard: audits, design/UX judgement, research synthesis, non-trivial
  feature builds, hostile/adversarial review. Dispatched work expected to
  match the quality bar of hands-on Fable work uses Opus.
- **Sonnet** — solid mid-weight implementation: well-specified builds,
  mechanical multi-file edits, test-writing against a clear spec, research
  fan-out where a synthesis step (Opus or hands-on) will catch gaps.
- **Haiku** — cheap, bounded, mechanical work only: basic file writes,
  simple greps/renames, straightforward triage passes, anything narrow
  enough that quality variance doesn't matter.
- **Fable** — never in a subagent or workflow call. Reserved for the main
  loop: architecture calls, safety-adjacent code, and judgement the founder
  is relying on directly.

**Lowest capable tier (founder order 2026-09-17, standing).** Verbatim: "Use
yourself for all serious reasoning and design but the lowest possible agent
for all relevant work that can be used to preserve tokens. Ensure the app is
elite without huge token cost." So the dispatch default is the LOWEST tier
that can do the work to standard, not Opus: Haiku for mechanical and bounded
passes, Sonnet for well-specified builds and test-writing, Opus only where
the quality bar genuinely demands it, and the brief says why. The main loop
keeps design, architecture, safety-adjacent code and the review of every
diff. Recon and surveys go to cheap read agents, never to the main loop.
Register: D185.

**SESSION OPERATING MODEL (PERMANENT — founder order 2026-07-11; applies
to EVERY session on this repo from now on).** This block codifies the
campaign operating model as standing law; it is not campaign-scoped.

1. **Session start protocol.** Every fresh session begins by reading the
   current handover (today:
   `docs/ux-world-class-audit-2026-07-09/_HANDOVER-AND-RESUME.md` — if the
   campaign moves, update the location HERE) and `docs/TASKBOARD.md` (the
   single live task source; D37 staleness + D38 elevation rules in its
   header), then `git status`. Uncommitted work from a dead session is
   lead-reviewed against its recorded spec and either landed or relaunched
   per the recovery path recorded on the board — never discarded, never
   blindly committed.
2. **Fable coordinates; agents do the work.** The main loop (the premium
   session model) does architecture, safety-adjacent code, design
   judgement, and hands-on review of every diff before commit. It does NOT
   read the tree to LEARN (recon, surveys, "what exists already" checks go
   to read agents); it reads to JUDGE — the diff under lead review,
   safety-adjacent hunks, and the coordination docs.
3. **Agent discipline.** Two agents at a time, run to completion before
   the next pair (the founder may grant temporary wider windows). Every
   brief states: authority (which decision/doc), hard bounds (Section 2
   inviolables), do-not-touch lanes (the concurrent agent's files + any
   file the lead is editing), the lint + test + device-checklist
   expectation, and "STOP and report rather than interpret" on any
   ambiguity or pinned-test conflict. Agents never commit, push, run
   `git stash`, or touch main. Tier rules per the block above. Briefs cap
   the final report: structured, evidence-first, no narrative padding
   (detail-bearing audit evidence exempt — file:line findings ARE the
   deliverable there) (D41).
4. **Decision delegation (D33, standing).** Product-fork decisions are
   LEAD-RULED on one criterion: the absolute best solution for the app and
   end users, never on effort ("if it takes more work to get a slightly
   better app, we do more work. Always."). Delegation transfers decision
   authority, NOT the underlying obligations — every Section 2 inviolable
   (ED-safety floors/gates, deterministic engine, GDPR/Article 9 + EU
   residency, product IDs, billing disciplines, free/pro gating, schema
   rules, the new-dependency gate) remains binding on any ruling; billing
   PRICE changes remain founder-gated. Every ruling is recorded with
   rationale in the decisions register
   (`docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`).
5. **Landing discipline.** At every landing: lint, typecheck and the
   related tests (see "After every change"; the full suite once, at the end
   of the job) over the settled tree with exact output reported; small per-feature
   commits (no attribution of any kind); the handover stage log AND
   `docs/TASKBOARD.md` updated; then push — so a guardrail stop, token
   death or chat loss never loses progress. Before an agent runs, its
   recovery path is recorded on the board.
6. **Founder interface.** Decision forks outside the delegated set go to
   the founder as structured multi-choice questions (never walls of text,
   never the lighter option framed as the recommendation), and work
   continues on unblocked lanes while questions are open.
   DELIVERY (founder order 2026-08-21): anything the founder must act on
   (questions, action requests, checklists) is delivered IN CHAT as a
   ready-to-use message. The
   founder works from a phone and cannot easily open repo files. Repo
   packs/docs are the internal record only, never the delivery vehicle;
   "it's in the pack" is not delivery.

---

## DETAILED RULES
- Supabase and database rules → docs/rules/supabase.md
- Billing rules              → docs/rules/billing.md
- Visual and styling rules   → docs/rules/styling.md
- Notifications (locked)     → docs/NOTIFICATIONS_LOCKED.md
- Identity (locked)          → docs/IDENTITY_AND_OWNERSHIP_LOCKED.md
- Coaching voice (locked)    → docs/COACHING_VOICE_SYNTHESIS_LOCKED.md
