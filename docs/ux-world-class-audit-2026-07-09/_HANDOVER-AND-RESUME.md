# UX world-class audit — handover and resume note

===============================================================================
## 2026-12-25 (PC) - SEND TO AI, EASED DAYS, LOGGER BATCH TWO
**IN THE WORKING TREE ON TOP OF `d489a49b`. TWO NEW NATIVE MODULES; NO BUILD STARTED.** "Send to AI" replaces "Ask for feedback"; eased sessions no longer become the next base; set counting, rep bests and search order fixed. First run cut from 29 taps to 22; its independent review was still running. Questions inside the app are approved (D303, reverses D290), not built. Rulings D296 to D306. **UNSEEN:** iPhone, any signed-in AI app. Evidence `docs/ux-review.md` 3.15; phone steps `docs/DEVICE-CHECKLIST-4.6.md` 292 onwards; open items `docs/TASKBOARD.md` "EIGHTH PASS".
===============================================================================
## 2026-12-24 (PC, evening) - LOGGER GAPS, THE COACH AFTER A BREAK, SWITCHING, SAFETY HOLDS
**BUILT AND TESTED IN THE WORKING TREE, TO LAND TOGETHER. VERSION 4.7.1. NO BUILD OF IT.** Logger gaps (unlikely numbers, personal best on the set, one-sided lifts per side, double-logged and "Log remaining" faults), the climb back after a break and the eased-weight fixes (seen in the real logger on Android), block review report, injuries in the handover report, "Ask for feedback", "This week is different", Hevy import, deficit hold under 18 or BMI under 18.5. Rulings D286 to D295. **OWED, IN ORDER:** a readiness-eased session becoming the next base; the unrated hold after a break; weights the bar cannot make and pounds; the "Keep these changes?" set count; the rep-record PB mark; the sheet wrapper on Welcome, onboarding and scanners; then tick speed (0.2 s met for accepting the next touch, 173 ms median; not yet for showing a second quick tick, about 0.5 s; measure on a real phone); new-phone restore order; founder items 43 to 47. **UNSEEN ON iPhone:** all of it. Evidence `docs/ux-review.md` 3.14; phone steps `docs/DEVICE-CHECKLIST-4.6.md` 233 to 291; open items `docs/TASKBOARD.md` "SEVENTH PASS".
===============================================================================
## 2026-12-24 (PC, day) - BUILD 19 ON TESTFLIGHT; MAIN IS AHEAD OF IT
**VERSION 4.7.1 (iOS build 19) SUBMITTED TO TESTFLIGHT FROM `5423e237d`** (Actions run 51537047915). **MAIN IS AHEAD OF THAT BUILD:** `a4382f3c0` (engine review fixes, safety gaps, bug-hunt leftovers), `1930df3fa` (workout sharing) and `5c7e6c1c2` (best-coach rules D265 to D283, Smart warm-up, swap in place, pinned logger header, Guide D284, Clear history, faster sync) need a new build on the founder's go. All 923 exercise videos are on the `exercise-loops` branch. **UNSEEN ON iPhone:** everything in the UX review and everything landed today. Evidence `docs/ux-review.md` 3.13; phone steps `docs/DEVICE-CHECKLIST-4.6.md` 198 to 232; screen-by-screen gaps and walks `docs/ux-review-coverage-2026-12-24.md`.
===============================================================================
## 2026-12-24 (PC, before dawn) - FIFTH EMULATOR PASS: SCREEN READER, REDUCED MOTION, CONTRAST
**ON MAIN. VERSION 4.6.0. NO BUILD STARTED.** TalkBack run with real speech across the app and Community; faults fixed and re-heard. The shared sheet changed (footer sizing, reduced motion, hidden from the reader as a control): CHECK SHEETS FIRST ON iPhone (checklist 188 to 190). Weigh-in wording, Coach and check-in copy, dropdown placeholder, blank workout. Evidence `docs/ux-review.md` 3.12; founder items 40 and 41; checklist 188 to 193; rulings D264. Not checked: iPhone, VoiceOver, a real phone.
===============================================================================
## 2026-12-24 (PC, small hours) - FOURTH EMULATOR PASS, CHECKLIST 118 TO 134 RUN
**ON MAIN. VERSION 4.6.0 (iOS build 17). NO BUILD STARTED.** Every remaining Community screen walked with a joined account (Moderation excepted, moderator-only). Checklist 118 to 134 run on the Android emulator and recorded in `docs/ux-review.md` 3.11. Fixed and seen: lift target and plan archive wait for Undo and leave the list at once; toast clears the Android keyboard; Back after a cross-tab open returns to the caller; Sync now never says safe after a failed round; Coach block drops its Loading label. Founder items 35 to 40 in section 5; checklist 177 to 184. Lead rulings D263. Not checked: iPhone, a real phone, screen readers; the open-flag half of 131; Then also fixed and seen: Nutrition and Today roll over at midnight with the screen on; Sync now answers at once offline; blank-workout rest readout and button; toast clear of the Return to workout bar (checklist 185 to 187).
===============================================================================
## 2026-12-23 (PC, night) - COMMUNITY JOINED PASS, CHECK-IN FINISH, VERSION 4.6.0
**NIGHT PASS, 23 DEC 2026 - ON MAIN; VERSION 4.6.0 BUMPED (iOS build 17, Android 3364, empty What's new). NO BUILD STARTED.** Community with a joined account (comment, group chat, direct message, Write a post and Edit profile boxes above the keyboard; disabled controls dim; avatar badge off the glyph; toast clear of the box), weekly check-in (a submitted check-in leaves with no warning; steps open at the top; tests only), force-stop mid-workout three times (nothing lost), chip rows checked on a dozen screens. Evidence `docs/ux-review.md` 3.10, founder items 31 to 34, checklist 170 to 176. Founder-side: give the go for a build when ready. Not checked: iPhone, a real phone, screen readers.

## ★ 2026-12-23 (PC, evening landings) - KEYBOARD RETRACT EVERYWHERE, ONE QUESTION AT START, BACK, "WORKOUT", PROMPTS, SPACING (D260, D261) ★
Founder rulings in chat while watching the emulator (D260): the keyboard goes down after 5 seconds with nothing typed in every single-line field (`src/lib/keyboardIdle.js`; the 20 Dec hold in the logger is withdrawn); the start-workout sheet asks once; the lead makes product calls of this kind and records them; no work for the largest text or very small screens. Lead rulings under it (D261): Android Back on a tab goes to Today and in a workout leaves it running; "Done today"; "workout" not "session" in screen text; readiness once a day; the feedback pop-up, the alarm permission and the food reminder moved out of bad moments; no question after a discard; one way back at finish; the spacing pass (Lifts chips, sheet gutters, card padding).

How it was checked: two sonnet agents at a time on two emulators, each change reproduced first and seen after; the lead reviewed each diff, ran lint, typecheck and the related tests, looked at the screenshots that carried a judgement, and pushed. The full suite runs on GitHub (Main CI) after each push; a new push cancels the run in progress, so read the last one.

Evidence: `docs/ux-review.md` 3.9 (what changed and how it was seen), 5 items 20 to 30 (founder list), 6.1 (what still needs a phone), 7.1 (coverage after the emulator). Phone steps: `docs/DEVICE-CHECKLIST-4.6.md` 142 to 169.

Not done: iPhone and a real phone for everything; screen readers; checklist 122, 124, 126, 130, 131, 133, 134. Another session pushed `cf81698ec` (Progress photos row wording) to main during this work; it was rebased under, not over.

## ★ 2026-12-23 (PC, third and fourth landings) - THE TURNING V ON THE FIRST SCREEN (D259); SEARCH, SIGN-UP AND SETUP SNAGS ★
Third landing (main `646b833b5`): food search puts the plain food before the dishes made with it; sign-up refuses an address no email could reach; four coaching setup snags (step count, keyboard over a filled name, the missed-style line above the cards, Android Back closing an open list); CLAUDE.md says GitHub's Main CI is the full run. None of these six had been seen on the emulator when this was written (checklist 142 to 147).

Fourth landing: the founder's new first screen from branch `welcome-turning-v` (commit `1e8a2633b`), landed as built (D259). Checks run on the settled tree: `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:imports` exit 0; `npm run check:tokens` exit 0; related tests 37 suites, 347 tests passed. Seen on the second emulator, signed out, with a screen recording read frame by frame: opening order and the V starting to turn about 1.2 s after the light; no jump, flash or pause at the loop; clean edge on both palettes; both sheet routes with the V stopped behind the sheet; Reduce Motion still. One change after seeing it: a square's word shrinks a little when it does not fit. Not seen: iPhone, a real phone, a release build, a screen reader. Checklist 148 to 153. The full suite was not run on the PC (founder ruling the same day); GitHub's Main CI runs it on the push.

Still to do in the emulator pass: the workout logger's keyboard and Back problems found by the third walk; the food search "+" giving no visible answer; the twelve typed-in screens still on the old keyboard view; the Progress, Coach and Community daily-use walks; then the review document.

## ★ 2026-12-23 (PC, second landing) - CONSENT ONE BUTTON (D257), KEYBOARD ON SETUP, START CHOICE KEPT (D258) ★
Landed from the PC session after the first-run walk on two emulators (VolyumeCheck, VolyumeCheck2; Pixel 7, Android 15; local debug build; local Supabase stack; test accounts only). Founder ruling D257: no tick box on the health-data consent screen; one button, "Agree and continue", in a fixed footer (the word Agree stays so the tap itself states the agreement). Lead rulings D258: `src/components/KeyboardAvoid.js` is the one view that keeps typed-in screens above the keyboard (Android: the keyboard library; iPhone: unchanged), coaching setup moved, twelve files not moved yet and listed with reasons in `src/__tests__/keyboardAvoid.guard.test.js`; `PromptCard` stacks as a real column (a percentage basis inside a wrapping row does not wrap on a phone; eight other files use the same trick and have not been looked at on a phone); `restoreSessionFromCloud` reads the saved profile from the device before rebuilding one, so a restart no longer wipes "Just track food and weight" or "Finish later" (seen: six restarts); thirteen greyed buttons give a reason; Nutrition targets shows the stored consent tick. Evidence and the open list: `docs/ux-review.md` 3.8 and section 5 items 10 to 19. Phone steps 135 to 141. NOT DONE: checklist 118 to 134 except 121; the daily-use walk beyond Today, weigh-in and food logging; every row under "Found, not changed yet" in 3.8. Largest text is out of scope on the founder's word. Checks for this landing, on the founder's word the same day ("Why are you running a full test run every time? That makes absolutely no sense", now the rule in CLAUDE.md): lint, typecheck, import and token checks exit 0; 125 related test files, 1,661 tests, pass; the full suite was not run to the end (2 earlier full runs on this pass were green before these edits) and is owed once at the end of the job. Local set-up to resume: Metro on port 8088 (8081 is the founder's own server), `adb reverse` for 8088 and 54321 on each emulator, Gboard needs `stylus_handwriting_enabled 0` or it floats.

## ★ 2026-12-23 (PC) - EMULATOR PASS RUNNING ON THE FOUNDER'S PC ★
The pass that could not run in the cloud is running: local debug build of main on emulator device `VolyumeCheck` (Pixel 7, Android 15), against a local Supabase stack built from `supabase/setup_complete.sql` plus every applied migration (208 files, one error, from the retired Partners function in 152), so no test account or test data touches EU-Dublin. First finding, fixed and seen working: every sheet with a text field stayed under the keyboard on Android (the library was told the window resizes; edge to edge, it never does). Position, findings and what is left: `docs/ux-review.md` section 6 and `docs/TASKBOARD.md` section 1, "EMULATOR PASS".

## ★ 2026-12-23 (last) - SESSION MOVED FROM CLOUD TO THE FOUNDER'S PC: READ `docs/handover-2026-12-23/README.md` FIRST ★
The emulator pass is NOT started (the cloud emulator was too slow and the founder stopped it). Steps: `docs/DEVICE-CHECKLIST-4.6.md` 118 to 134 and section 6 of `docs/ux-review.md`. The `/goal` must be set again in the PC session. The video state, the items left unfixed, the pre-build list and the suggested later goals are in that README.

## ★ 2026-12-23 (later) - UX REVIEW OF THE WHOLE APP (D255, D256): FIXES ON MAIN, PHONE PASS OUTSTANDING ★
Founder goal 2026-12-23: every part of the existing experience reviewed and improved, evidence in `docs/ux-review.md` (screen list `docs/ux-review-screens.md`). No emulator could run in the cloud session; the founder ruled "do everything you can before an emulator is needed". What exists now: the render harness draws all 109 screens in nine account states and three appearances (`PAPER_RENDER_STATES=1 bash scripts/paper-render/run.sh`, index `docs/design/render-coverage/state-coverage.json`, guard `src/__tests__/renderCoverage.guard.test.js`) and walks six core journeys with assertions (`PAPER_RENDER_JOURNEYS=1 ...`). Five read-only audits (failed reads; entering and correcting; joined-up and finding your way; first run, sharing, import, settings, Community; the screens those missed) were ruled row by row and fixed in lanes; rulings D255, D256 and its addendum. Position: all of it is on main; `docs/ux-review.md` section 5 holds nine decisions for the founder, section 6 the list that needs a phone or emulator, section 7 the area-by-angle coverage. Next: when a computer with an emulator is attached, run section 6. Not touched: the coaching engine, the safety system, the screener, the consent gate, schemas, dependencies; no build was started.

## ★ 2026-12-23 - TRAINING DAYS (D252), VIDEOS STAY ON THE MEDIA BRANCH (D253), SENTRY CLEAR, MIGRATION 210 APPLIED ★
Branch `claude/audit-release-4.3.0`. Training days: maths and wording in `src/lib/food/calorieBank.js` (`planHigherDays`, `withEarlierDaysKept`, `TRAINING_RULES`), labels in `effectiveTargets.js` and `planDayBank.js`, the sheet in `src/components/food/CalorieBankSheet.js`, wiring in `DiaryScreen.js`, the day's name on the compact card in `NutritionSummary.js`; render variants `training-days`, `training-sheet`, `training-sheet-picked`, `training-sheet-set` on DiaryScreen. Videos: exercise text and tags match the narration (`8224f106`); nothing uploaded, by founder order. Sentry: none unresolved. Still not merged to main: GitHub's Jest job is red on an exit code (task board entry "GITHUB JEST JOB RED"), which is the first step of the standing goal "provable without a build".

## ★ 2026-12-22 - FOOD, COMMUNITY QUIET, DEMONSTRATION VIDEOS AND "ONE VIEW OF THE PERSON" ON THE BRANCH (D238 TO D251) ★
Branch `claude/audit-release-4.3.0`, pushed; `main` is 16 or more commits behind (last on main: `52ab7816`, 2026-12-20). NOT merged: GitHub's Jest job has been red since 2026-10-01 on an exit code, not on a failing test (`npx jest --runInBand --ci` passes every test, then exits 1 from work that outlives 13 test files; list and logs in the task board entry). Fix that, confirm the run is green, then merge. No build has been started; none may be without the founder's go for that build.

Committed today, in order: food tracker sync and meal building (`cda31b3f`, `e95f1b5c`, `b40a9359`, `31af4168`); migration 208 applied and the food source push on, full suite green (`a147fbeb`); exercise loops and demonstration videos in the Guide (`8d207b49`, `aebd1e17`); Community account deletion for group creators with migration 209, and Community quiet when empty (`8abfcfaf`, `73b12a99`); privacy wording (`991eef29`); a planned bigger day honoured by food search and the meal builder, D249 (`0dabdde7`, `da276f7c`); the render harness's filled Community set and banked-day variant (`49214602`); a per-exercise video revision (`8fd3751e`).

Gate over `da276f7c` plus the harness and video commits: lint, tsc, tokens, imports 0; `npx jest --ci` 2,250 suites, 38,432 tests passed, 17 skipped, exit 0 (the parallel run; the in-band CI command is the one that exits 1).

Founder actions before a build (unchanged): the 4.6.0 bump with an empty What's new; an EAS iOS provisioning profile that includes the HealthKit entitlements with background delivery; the Play health-permissions declaration; the App Store privacy labels (health data read); deploy the updated privacy pages (`public/privacy*`). Device checklist: delivered in chat; the session copy is not in the repository.

Landed after that gate: Community for a calm-mode viewer, session posts showing their exercises, and the dimension pages' recent posts (D250, D251), with a calm-viewer variant in the render harness.

Open work, in the order it is being taken: the four unresolved Sentry issues (VOLYUME-3R lift targets never restore, 3F, 2D, 2F); the Jest exit code; the Community review against each rival with the filled renders (twenty ranked visual findings, session scratchpad) and its build.

===============================================================================
## ★ 2026-12-20 — USABILITY ROUND AND ELITE COACHING STANDARDS (D237 + ADDENDA) LANDED ON MAIN (`e2d85f74`), DESIGN AUDIT NINE (`c0d0015c`) ★
Owner goal: "keep going until this is the most user friendly app it possibly can be" and coaching to "Elite" bodybuilding standards; all product decisions delegated ("That's for all decisions"), Section 2 inviolables untouched. Rulings: `DECISIONS-2026-07-09.md`, D237, D237 addendum, D237 addendum 2. Branch `claude/audit-release-4.3.0`. Landed since round eight (`f830a2f7`): weigh-in sheet (stepper, Today or Yesterday), check-in draft kept, own calorie and protein targets for people without coaching (`src/lib/ownTargets.js`, never read by the coach), track-only start, blank workout from Today, weigh-in reminder offer, first-meal step, multi-pick exercise picker, "Resume workout?" after four hours, pack allergen data kept by barcode, protein and surplus tables, fast cut judged at 0.6 % a week, full-body plans at two and three days with short beginner plans, library plans inside the builder's session limits with a one-time refresh of library rows, diet break wording, Pause coaching (`src/lib/coachingPause.js`; stands down on an open flag, rapid loss, unreadable state, or a cut past 28 days). Gate over `9abd6b93`: lint, tsc, check:imports, check:tokens all 0; jest 2,246 suites passed, 1 skipped; 38,266 tests passed, 17 skipped. No build started; no migration written or applied. DESIGN AUDIT NINE LANDED ON MAIN at `c0d0015c` (rulings: D237 addendum 3): fix lanes R1 and R2 (picker header, allergen callout, paused and not-set-up layouts, "Severe" as the fifth soreness and stress point, large-text fixes), lane T (no bare text controls except a quiet decline: door plus chevron, in-place action as the compact outlined button, disclosure plus chevron; EmptyState `secondaryKind`, in-workout Notice action `kind`), lane V (render states for the converted controls, four large-text fixes, saved place shown on Community edit profile). Gate over `c0d0015c`: lint, tsc, check:imports, check:tokens 0; jest 2,246 suites passed, 1 skipped; 38,314 tests passed, 17 skipped. NEXT: full four-variant render set (session scratchpad `r41`), renders to the owner in chat by area with the device checklist; a build needs the owner's explicit go and a 4.6.0 bump with an empty What's new entry. OPEN with the owner: none blocking (the Today header Settings door was removed under the owner's own "no settings gear on any tab root" note).

## ★ 2026-10-23 — APP LAYOUT REWORK (D231) LANDED ON MAIN (`82142238d`) ★
Owner: "5 tabs, Progress in Coach (Recommended)", "Remove both (Recommended)", "Retire it, move its parts (Recommended)", "Go on all of it". Spec `docs/app-rework-2026-10/SPEC.md`; pre-rework inventory `docs/app-rework-2026-10/TAB-INVENTORY.md`; rulings in `DECISIONS-2026-07-09.md`, D231 and D231 landing note. Five batches on main: Today `4ac77fa3d`, Nutrition `e180af78c`, Community and Settings `465e99da7`, Train `0399edcb5`, Coach with Progress `2962dd6f1` + `82142238d`. Final gate: lint clean; 1809 suites passed, 32,533 tests passed, 17 skipped. No build started. OPEN with the owner: version and What's new for the build that carries this; the year-of-lifts message copy (locked doc) now says "Coach tab"; the unpublished website's /features/ still describes the Progress tab and the Athlete profile. `CURRENT-APP-MAP.md` predates D231 (header note added).

===============================================================================
## ★ 2026-10-20 — 3.2.0 MERGED; CURRENT APP MAP ★
`release/3.2.0` merged to main (e9bfd86a) over a green tree (lint OK;
32,066 passed, 17 skipped). What's new 3.2.0 video line is the founder's
plain-words ruling ("PR is fine, technical terms is not"). The code-derived
map is `CURRENT-APP-MAP.md` (repo root), screenshots in `screenshots/current/`
from `scripts/paper-render` (six-tab bar fixed; screens 20-23 added; the current tab bar is five tabs per D232, see D233). Old maps
carry superseded headers. Open founder question: the iPhone challenge link
text (universal links off), options A/B/C as put in chat.

===============================================================================
## ★ 2026-10-20 — MIGRATIONS 200 AND 201 APPLIED; 3.2.0 BUMP ON `release/3.2.0` ★
Founder: "run against production 200 201. Bump the version. Do not change the what's new." Pre-flight (read only): pg_cron 1.6.4, every dependency present, neither migration nor job present. Applied through `apply-named-sql.yml` run 13 from main 807661b2: 200 at 03:55:09 UTC, 201 at 03:55:14 UTC (tracked in `claude_schema_migrations`). Verified read only: 145 catalogue rows with the older names kept; `record_engine_telemetry_batch`; jobs `engine-telemetry-purge` and `gym-challenge-gate-readings`; RLS on every new table, no client table grants; anon only on `gym_challenge_public`; founder functions refused to app users; no analysis view readable by clients; no challenge created. GROWTH_TELEMETRY now on (`src/lib/sync/featureFlags.js`). Version 3.2.0 in package.json, package-lock.json and app.json; What's new carries the logger, set videos and Community lines of 3.0.0 and 3.1.0 without the video line's privacy clause (founder: "Keep the same sheet and details ... nobody has even had 3 yet"; What's new changes only when the founder bumps the main version with new user-facing features), and `privacyTruth.guard.test.js` covers the entry. Sources: `supabase/README.md` (200, 201 rows and status), `docs/gym-challenge-2026-10-19/SPEC.md`, the decisions register ("Growth telemetry", "Gym challenge"). Next: the founder's build of 3.2.0 and the device checklist (in chat).

===============================================================================
## ★ 2026-10-18 — ANDROID SETUP STUCK ON THE SPINNER: FIXED ON MAIN (`a5ed5a46`), 3.1.0 BUMP ON `release/3.1.0` ★
Founder report: Android users stuck on the onboarding step-8 Continue spinner, "even closing the app". Evidence (Supabase telemetry and edge logs, read only; Sentry): the named 3.0.0 account (one phone, one session) answered the permission at 17:53 and 17:57 UTC and sat pre-build until 18:04, while first-launch food work ran (`food_library_pull` pages, the OFF snapshot import), every background paused the app and every restart began that work again; three earlier accounts (2.6.0, 2.13.0, 2.14.0) relaunched dozens of times without finishing step 2 (screen unknown: nothing was reported). Fixes, all on main: setup awaits neither the permission prompt nor reminder scheduling (`src/screens/ProOnboardingScreen.js` `applyReminderPreferences` / `askAndLayReminders`); the fit check at Continue runs one engine build (`runFitAssessment` `withDurations`); first-launch food work starts only after setup (`src/navigation/RootNavigator.js` `startFoodLibraryWork`, `dbReadyTick`); the snapshot import resumes per chunk (`src/lib/food/seed.js` progress keys, cleared by `src/lib/localDbReset.js`); setup stages and start-up splash waits report stalls to Sentry (`watchSetupStage`, `RootNavigator.bootStalled`), report only. No timeouts. Gate: lint clean, 1748 suites and 31316 tests passed. Facts worth keeping: Expo runs every Android native async call on ONE thread (`expo.modules.AsyncFunctionQueue`); expo-notifications schedule/cancel settle only on a broadcast reply (no timeout); OTA updates are OFF in release builds. Next: the founder's build of 3.1.0 and the device checklist (in chat).

===============================================================================
## ★ 2026-10-16 (late): FOOD AUDIT LANDING (D230 food audit landing), 2.19.0 LANDED ON MAIN; migrate_196 WRITTEN, HELD ★
Founder rulings: "Cancel the bank", "Today onwards only", "Add cooked weight". Source: `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`, D230 food audit landing. Status at writing: uncommitted in the working tree; main is 2.17.0 and does not carry migrate_196. Files: `src/lib/food/calorieBank.js` (cancel on breach, floor refusal), `src/screens/DiaryScreen.js` (bank days from today onwards, planned rows out of subtotals), `src/lib/food/recipeWeight.js` (optional cooked weight, grams against it, servings fallback), `src/lib/food/sources/localCache.js` (entry edits keep their own figures unless grams change; soft deletes; Undo revives the tombstone; favourites carry `kind`), `supabase/migrate_196_food_soft_deletes_and_kind.sql` (written, HELD until the founder's phrase "run against production 196"; behind `RECIPE_COOKED_WEIGHT_PUSH`, off until applied).

## ★ 2026-10-16 (night) — FOOD WAVE 4 LANDED, LIVE SYNC DAY-MOVE FIXED (D230 Wave 4 landing) ★
Founder: "Ok proceed and finish off food now". Source: `DECISIONS-2026-07-09.md`, D230 Wave 4 landing; plan `docs/audit/food-levelup-2026-10-16/03-ASSESSMENT-AND-PLAN.md` R20, R21. Branch `food/wave4-2026-10-16`. Cloud 194 and 195 written and NOT applied (flags off). The day-key fix: `src/lib/food/db.js` `isPreTz1UtcKeyedRow`, `applyFoodEntryFromCloud`, `repairPulledEntryDays`; `src/lib/sync/tables/foodDomain.js` `repairPulledEntryDaysOnce`, chunking, `_foodRowBuckets`.

## ★ 2026-10-16 (evening) — SHARE 2.18.0: COLLAPSING PREVIEW, NATIVE FRAMES, TWO AUDITS, RENDERS (D229 addendum 19) ★
Founder: the collapsing preview back, a hostile audit with agents and renders of every page, "fool proof and error free", version bump. Source: `DECISIONS-2026-07-09.md`, D229 addendum 19. Branch `share/collapsing-preview-2026-10-16`. Native frames: `modules/volyume-video-export/{android/.../FrameExtractor.kt, ios/FrameExtractor.swift}`, JS `src/lib/shareVideo/videoFrame.js`; guard `src/lib/shareVideo/__tests__/noSkiaVideo.guard.test.js`. Renders and harness (scratchpad, not in the repo): the session scratchpad's `renders/`. Native code is uncompiled until the founder's build. Food parked on `hold/food-wave4-unreviewed`.

## ★ 2026-10-16 (later) — SHARE SCREEN RESTORED, VIDEO ADDED AS A SOURCE (D229 addendum 17); FOOD STOPPED ★
Founder: "I wanted the video as an option within the share screen we had ... this is an enhancement for what we have already", "when I take a photo, it crashes", "Stop all work on food." Sentry VOLYUME-3M (native crash in RNSkia's redraw). Source: `DECISIONS-2026-07-09.md`, D229 addendum 17. Built: `ShareCardScreen.js` restored from `57eeaf0` plus the Video source, `src/lib/shareVideo/videoFrame.js`, `ClipPlayer` on expo-av, the live-canvas files deleted; pinned by `src/screens/__tests__/ShareCardScreen.video.test.js`. Addendum 18 (same day, `0d76b28`): this workout's videos as a strip on the screen, Play in the preview through the engine, the Instagram-style trim bar (`src/components/share/VideoTrimBar.js`). Corrected at the gate: the restore base is `77f530b` (the last pre-video commit), so the recap weight opt-in, the plain-words row, Full screen and the wallpaper are back; only the pinned, collapsing preview stays out (addendum 18, correction). Food lanes 4A to 4C sit uncommitted in the working tree by order; 194 and 195 HELD.

## ★ 2026-10-16 — FOOD LEVEL-UP (D230): ASSESSED, RULED, BUILDING ON `food/levelup-2026-10-16` ★
Founder order: "serious level up in line with the rest of the app ... better than my fitness pal, Cronometer etc ... in every way" other than the data source, then "Level up the feature immensely." Two lanes read and researched (`docs/audit/food-levelup-2026-10-16/01-INVENTORY.md`, `02-COMPETITOR-RESEARCH.md`); the lead's assessment, twenty-four D33 rulings and the four-wave plan are in `03-ASSESSMENT-AND-PLAN.md` (section 1 the gap, 2 the locks, 3 the rulings R1 to R24, 4 the specification by surface, 5 the waves and lanes with tiers, 6 what is not built and why, 7 the judging measure). Register D230. Position: Wave 1 (1A, 1B), lane 2B, the camera tips (addendum 12) and addendum 13 part one are ON MAIN at `f202c88` (gate: lint clean, 1650 suites, 29371 tests, one pin re-pointed); lane 2A (`525e5ed`) and lane 2C (`83743c0`) landed on the branch after the lead's review; lane 3A landed (`7c6c071`, with the lead's ruling that a copy skips the rows that cannot be logged and reports the count); lane 3C landed (the typed line); lane 3B landed (saved meals and recipes by grams); lane 3D landed; the fresh-eyes review fixed; the video keep window (D229 addendum 15) and the founder's sense check (addendum 16) built; version 2.17.0; the full gate green and MERGED TO MAIN 2026-10-16; Wave 4 next (migrations 194 and 195 HELD); the video shares' addenda 13 part two and 14 landed on the same branch at `02ee77b`; then 3B, 3C, 3D (briefs in the scratchpad), the fresh-eyes review, the full gate by the worktree method, the merge, Wave 4 (migrations 194 and 195 HELD for the founder's phrase). Also this day: the video shares' addendum 11 (Film on every set) merged to main at `13cb87c`, the gate green (lint clean; 1642 suites, 29160 tests, none failed); the camera-angle tips built hands-on (D229 addendum 12: `cameraTips.js`, the guides as the share's word bands, the primer's two sentences) on the same branch in disjoint files; then the founder's answers on the gym proposals (D229 addendum 13): D, F and G built, A, E and the recording cap ruled from the research and built (addendum 13 part two), with addendum 14 (where a video goes, Your videos, the share highlighted), at `02ee77b` on the food branch. Resume: read the plan's section 5 for the wave in progress and TASKBOARD section 1 for the landed hashes.

===============================================================================
## ★ 2026-10-15 — VIDEO SHARES (D229, ADDENDA 1 TO 9), BUILT ON `video/shares-2026-10-15` ★
Founder order: a flagship video share, fully in the app ("the data stays legible over a moving clip", Media3 approved by name, "videos are only device only", "very understandable for even the least technical people", "share one PR set with its video", "we don't want to limit the videos just to their PR"). Source documents: docs/audit/video-shares-2026-10-15/ (00 the brief, 01 the native research, 02 the UX research, 03 the design pass); register D229 and addenda 1 to 9 with the landing notes under addenda 7 and 9 and the "Addendum 5 item 8, built" note. Lanes: the engine module (Opus; modules/volyume-video-export, src/lib/shareVideo/engine.js), the card level-ups (Opus; drawShareCard, the Full screen fit, the bleed, the text link, Set as wallpaper), the capture lane (Sonnet; src/lib/clips, src/components/clips, ClipCameraScreen, the More row, the summary and history rows, the workout_clips local table), the PR video lane (Opus; the record row's offer and Share action, setNumber on every PR write, the summary's PR row), the lead hands-on (the Skia clip preview and framer, the trim bar, the scrim from the brightest frame, the progress ring, the share screen wiring and its suite, the pinned preview, the logger's idle keyboard dismiss and bar labels, the matching rule clipMatchesPR, the privacy policy's video line in every copy, version 2.16.0 and What's new). Every lane diff lead-reviewed before its commit; the lead's rulings on each lane are the landing notes in the register. Commits on the branch (oldest first): the engine, the card, 5f31679 the scrim, 140d98d the tone and ring, f291aa9 the share screen, 6acfec0 the capture lane, 7774c11 the logger and the rule, ea7fab8 the share suite, a1b9b5d the pinned preview, 5b8e17d version 2.16.0, fb0115e the engine lines, then the PR lane and the review fixes. The fresh-eyes review (Opus, over eeb9332) found four blockers (the clips folder in the iOS backup, ruling 16 unbuilt, the scrim tier lost under a look, the sticker sharing a video of the whole card) and twenty-two should-fixes; every one was verified in the code by the lead and fixed (`603e657`, `161acbb`), the rulings and the few notes left as they are recorded in the register's review note. Gate over the settled branch at 161acbb (2026-10-15, late evening): lint clean; check:imports OK (2489 files); jest 1641 suites passed and 1 skipped, 29195 tests passed and 16 skipped, none failed. Main: fast-forwarded to the branch tip (this note's commit) and pushed the same sitting. ADDENDUM 10 (2026-10-16, the founder's corrections on the first build; register D229 addendum 10): the setup state in the camera (CameraGuides: the thirds grid and the horizon level reused from ProgressGhostCapture, the Guides control, the setup line), the voice sweep of every video string (full sentences, less said, "This set would be a new PR · Film it"), built on `video/setup-and-voice-2026-10-16`, gated and merged to main the same day; the gym-usability proposals await the founder's choices (delivered in chat). ADDENDUM 11 (2026-10-16): "Film" on the exercise card's footer for every set, the More sheet's row removed (`video/film-any-set-2026-10-16`, gated, merged). ADDENDA 12, 13 AND 14 (2026-10-16, built hands-on on `food/levelup-2026-10-16` in disjoint files; 12 and 13 part one on main at `f202c88`, 13 part two and 14 on the branch at `02ee77b`): the camera tip per exercise and the guides as the share's word bands (`src/lib/clips/cameraTips.js`); the 15 and 20 second countdowns, Watch beside Undo, the mirrored front camera; from the research `06-SET-LENGTH-AND-CUES-RESEARCH.md` the two minute cap with 90 s the default at 6 Mbps, the cues (`src/lib/clips/cues.js`, `playCueBeep` in `restSound.js`, the Cues control and the end cue in `ClipCameraScreen.js`), the View control for the ultra wide lens; the saved toast and primer naming Your videos, the "Your videos · N" door in `SessionSheets.js`, the summary footer's Share as the secondary button with the video glyph when a video the share can use is on the workout. Register: D229 addenda 12, 13 (two parts) and 14. Checklists drafted in the scratchpad (`device-checklist-video-shares.md`), delivered in chat with the food wave. The camera-angle tips research (brief in the scratchpad, launches when a food lane frees the two-agent window) feeds the camera's setup line next. Founder-side: a build from main on the founder's go (no build is triggered by Claude); the device walk of the checklist delivered in chat 2026-10-15 (31 steps, ED and accessibility cases included). Not provable without a phone (listed in the checklist): hold-to-record against CameraX start latency, no microphone prompt on either platform, the summary to share hand-off popping the camera, the white chrome over bright footage, the finished video's contrast over the brightest frame, the 20-cycle memory soak, HDR and 4K imports, the wallpaper on a phone whose clock sits over the image. Recovery path for a fresh session: `git status` on the branch; an uncommitted lane diff is lead-reviewed against its addendum and landed or relaunched from the brief recorded in the register's landing notes, never discarded; nothing merges until the full gate is green on the settled branch.

===============================================================================
## ★ 2026-10-15 — THE COHERENCE SURVEY: NINE DECISIONS PLUS SIX, BUILDING ON `survey/coherence-2026-10-15` ★
Founder order: an extremely thorough review of end-user friction and safety coherence across eight areas, proposals as multiple choice, then "Go as recommended" on the nine decisions (register D228) and again on the six further items (D228 addendum). Survey: `docs/audit/coherence-survey-2026-10-15/`. The branch is pushed after every landing; `docs/TASKBOARD.md` section 1 (the COHERENCE SURVEY line) carries the landed commits, the lanes still building, the two migrations held for the phrase (192, 193) and what has not started. Position (end of 2026-10-15): every lane landed over the lead's diff review, the full gate ran green on the settled tree (three source pins re-pointed), the branch was fast-forwarded to main and the device checklist delivered in chat. Migrations 192 and 193 stay HELD for the founder's phrase. The next piece is the video shares build (register D229 and addenda 1 to 6; design pass `docs/audit/video-shares-2026-10-15/03-DESIGN-PASS.html`), on `video/shares-2026-10-15`, with its lanes and recovery path on the board's VIDEO SHARES line.

===============================================================================
## ★ 2026-10-12 — PHASE 6 ON MAIN; CALORIE SLIDER ON MAIN; FOUNDER'S OFF-SEASON PLAN IN BUILD ★
Landed on main: the whole-app plain wording (ed04bd2, D225 addendum); planner phase 6, the engine wired behind STRUCTURE_ENGINE (on since 38fd470, D222 addendum) with its review fixes (8a3b4fa; specs `docs/audit/plan-builder-map-2026-10-11/23-PHASE6-INTEGRATION-SPEC.md`, `24-PHASE7-AFTER-BUILD-SPEC.md`); the calorie slider, private training status and gain-phase settling period with the review fixes (fdbdc08, D226 and addenda; `src/lib/energyChoice.js`, `energyChoiceEnforce.js`, `trainingStatus.js`, `trendInBand.js`). In build on `feat/offseason-library-plan` (worktree /home/user/ADPhysique-os): the founder's own plan (D227; `docs/audit/offseason-allan-2026-10-12/`), lane A on the branch, lane B building. Next after it lands: planner phase 7 (R78a and R83 block the switch), then 8 and 9.

## ★ 2026-10-11 (end of day) — PLANNER AUDIT ROUNDS CLOSED; STRUCTURE ENGINE ON MAIN (NOT YET WIRED) ★
Founder: "you need to secure this in this round or next at the latest". Round 8 fixed (`src/lib/structure/engine.js`, the renderer `docs/audit/plan-builder-map-2026-10-11/tools/render-structure-plans.jest.js`, page `12-STRUCTURE-PLANS-RENDERED.md`); reports `21-ROUND8-COACH-AUDIT.md`, `22-ROUND8-USER-AUDIT.md`; rulings in DECISIONS D222 round 8 addendum (C8-1 week-level leg-day calves, C8-3 own floor binds, R56 beginner focus 4 sets in the focus stage, U8-1 statement not choice). Round 9 verification CLEAN. Merged to main over a green gate (1,566 suites). Position: phase 6 of `11-BUILD-PLAN.md` is next.

## ★ 2026-10-11 (late night) — SENTRY CLEARED, PLAIN WORDING, MUSCLE DETAIL IN THE APP STYLE (D225), ON MAIN ★
Founder order: "Also check Sentry. Many errors cracking in there now fix them all", "FOLLOW THE STYLE IN THE APP", "No \"ai talk\"". Built on `fix/sentry-and-plain-copy`, merged to main: `src/lib/sync.js` (weeks after their block), `src/lib/supabase.js` (expired-token retry; Google device state), `src/components/auth/AuthSheet.js`, `src/lib/authDeepLink.js`, `src/store/useAppStore.js`, `src/lib/sentry.js`, `src/lib/sync/telemetry.js`, `src/lib/sync/runner.js`; wording in `src/lib/volumeBandLabels.js`, `src/lib/plan/bands.js`, `src/lib/volumeJudgement.js`, `src/lib/progress/volumeStrip.js` and five screens or notes; `src/lib/recovery/muscleDetail.js` (`detailFacts`) and `src/components/MuscleRecoveryList.js` (rows, no chips). D225 records each Sentry issue, its cause and what stays open (3F, 3G, 3J). Next: the whole-app plain-wording sweep; planner round 8.

## ★ 2026-10-11 (night) — TODAY HAS NO RECOVERY DATA; RECOVERY STATES ONE READY INSTANT (D224), ON MAIN ★
Founder order: "Remove the recovery data from today. I don't want it there full stop", with "Side delts ready tomorrow on Today. But different in recovery." Built on `fix/today-no-recovery`, merged to main: `src/screens/HomeScreen.js`, `src/lib/readinessSummary.js`, `src/lib/homeCoachBrief.js` (no recovery reading on Today; the planned recovery week stays); `src/lib/recovery/muscleRecoveryModel.js` (`readyWindow`, `readyHoursAfterOneSession`), `src/lib/recovery/nextInPlan.js` (`readyByClause`, weekday within the week), `src/lib/recovery/muscleDetail.js` and `src/components/MuscleRecoveryList.js` (every figure is the one ready instant). Register D224 records what left Today, what stays and why, and the three-answers mechanism that caused the inaccuracy. Position: waiting on the founder's device walk.

## ★ 2026-10-11 (evening) — RECOVERY MUSCLE DETAIL REDESIGNED (D223), ON MAIN ★
Founder order on the open Abs detail: "This data for muscles recovery looks horrendous, redesign this areas make it understandable, readable and slick." Built on `fix/recovery-detail-redesign`, merged to main: `src/components/MuscleRecoveryList.js` (`MuscleDetail` drawn in sections), `src/lib/recovery/muscleDetail.js` (`recoveryTimeline`, `clockComparison`, `weekPanel`, `intentFor`, `durationText`, `rangeText`), `NextInPlanCard.js` and `ReadinessCards.js` (learned speed and session splits passed to the card's detail). Register D223 has the design and every bound kept. Position: waiting on the founder's device walk; the planner (D222, branch `planner/structure-engine-rulebook`) continues with round 6.

## ★ 2026-10-11 (later) — THE FOUNDER'S RESEARCH IS IN; VERIFIED; STRUCTURE-ENGINE BUILD PLANNED, WAITING ON TWO FOUNDER ANSWERS ★
UPDATE 2026-10-11 (night, latest): round 7 audits fixed (register D222, the addendum "the round 7 coach and user audits"; reports `docs/audit/plan-builder-map-2026-10-11/19-ROUND7-COACH-AUDIT.md`, `20-ROUND7-USER-AUDIT.md`) on `planner/structure-engine-rulebook`; round 8 audits running; Today carries no recovery data and every recovery surface gives one ready time (D224), on main (`24859ea`); position and recovery path on `docs/TASKBOARD.md` (LATEST). UPDATE 2026-10-11 (night): round 6 audits fixed (register D222, the addendum "the round 6 coach and user audits"; reports `docs/audit/plan-builder-map-2026-10-11/17-ROUND6-COACH-AUDIT.md`, `18-ROUND6-USER-AUDIT.md`) on `planner/structure-engine-rulebook`; round 7 audits running; the recovery muscle detail redesign (D223) is on main (`ab98d3c`); position and recovery path on `docs/TASKBOARD.md` (LATEST). UPDATE 2026-10-11 (late evening): round 5 audits fixed (register D222, the addendum "the round 5 coach and user audits"; reports `docs/audit/plan-builder-map-2026-10-11/15-ROUND5-COACH-AUDIT.md`, `16-ROUND5-USER-AUDIT.md`), `1f8b8d5` on `planner/structure-engine-rulebook`; round 6 audits running; position and recovery path on `docs/TASKBOARD.md` (LATEST). UPDATE 2026-10-11 (evening): round 4 audits fixed as R47 to R53 (register D222, the addendum "the round 4 coach and user audits"; reports `docs/audit/plan-builder-map-2026-10-11/13-ROUND4-COACH-AUDIT.md`, `14-ROUND4-USER-AUDIT.md`), `566e4f8` on `planner/structure-engine-rulebook`; round 5 audits running; position and recovery path on `docs/TASKBOARD.md` (LATEST). UPDATE 2026-10-11 (afternoon): logger reports 3 to 5 ON MAIN (`697e9e6`; same record, sections "Third report" to "Fifth report"). Planner: the phase 1-5 code review and the round-3 coach audit are fixed as rulings R39 to R46 (register `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`, the D222 addendum "the phase 1-5 code review and the third coach audit"), `dd888c0` on `planner/structure-engine-rulebook`; R46 (a focus makes room above the standard) is a lead ruling under the founder's delegation, reversing round 2's "focus only adds", on the matrix evidence recorded there; the matrix tool is `docs/audit/plan-builder-map-2026-10-11/tools/focus-matrix.jest.js`. Position: round 4 coach (Opus) and user (Sonnet) audits of `12-STRUCTURE-PLANS-RENDERED.md` running; then fix, repeat until clean, full gate, merge to main, phases 6 to 9 of `11-BUILD-PLAN.md`. UPDATE 2026-10-11 (earlier): logger blank-tap fix ON MAIN (`da0b431`, record `docs/audit/logger-blank-tap-2026-10-11.md`); structure engine round 2 audits fixed (R32 to R38, register D222), round 3 coach audit and the code review running on `planner/structure-engine-rulebook`; the pullover question was decided under the founder's delegation, not open. UPDATE 2026-10-11 (later): the founder answered Q1 = C and Q2 = yes (register D222); phases 1 to 5 of `11-BUILD-PLAN.md` are built on `planner/structure-engine-rulebook` (`src/lib/structure/`, not wired in). The founder ordered sense checks and adversarial coach and user audits of every plan (register D222 addendum, verbatim); the sense layer `src/lib/structure/sense.js` runs on every plan, `12-STRUCTURE-PLANS-RENDERED.md` holds every rendered plan, round 1 audit findings are ruled R24 to R31 (register D222 addendum) and fixed (126 structure tests green); round 2 audits running. Then: Opus code review of phases 1 to 5, full gate, merge to main, phases 6 to 9. Status line in docs/TASKBOARD.md, plan-builder entry. The founder's independent research is saved verbatim as `docs/audit/plan-builder-map-2026-10-11/09-RESEARCH-FINDINGS.md` (the authority). Verification: `10-RESEARCH-VERIFICATION.md` (its rules hold together, but its own example plans fail them: men's physique 4d 'verified' has 10 direct chest sets in one session against its 8 cap, bikini 4d 'verified' has six muscles outside its own tiers; 17 of 19 citations verified, 2 quoted loosely, none fabricated; the map numbers it uses mostly hold, two are wrong; lead rulings R1 to R6 recorded there). Build plan: `11-BUILD-PLAN.md` (new pure module src/lib/structure/, behind a STRUCTURE_ENGINE switch off on main, nine phases, sign-off page before any build). WAITING ON THE FOUNDER (asked in chat 2026-10-11): Q1, the founder's F3 (nothing removed to fit the clock) against 09 section 5 (growth sets above the standard only while the length allows); Q2, approval of 09's rules as the rulebook with the corrections in 10. No code before both answers (08 Part 1, point 1). Recovery path: branch `planner/structure-engine-rulebook` holds the docs; resume at phase 1 of 11 once answered.

## ★ 2026-10-11 — THE PLAN BUILDER IS UNDER INDEPENDENT REVIEW; NO PLANNER CHANGES UNTIL THE RULEBOOK IS SET ★
The founder judged the 2.13.0 plans unsafe (men's physique: the same upper muscles on back-to-back sessions, overhead pressing in three of four sessions, calves on an upper day) and no longer trusts the lead's summaries. A factual map was produced for an independent deep-research review the founder is running (Gemini): `docs/audit/plan-builder-map-2026-10-11/` (00 read first, 01 build pipeline, 02 after the build and the older generator, 03 real samples, 04 measured issues over 1,440 plans, 05 the same plans on the 3 Oct, 9 Oct and current code, 06 change history, 07 the review brief, 08 the rulebook framework; PLANNER-MAP-FULL.md and PLANNER-MAP-CORE.md join them). Headline: since the lead's 10 Oct changes the planner's own recovery check fails in 80% of plans (33% on 9 Oct) and 79% have a session over 8 exercises or 25 sets (17% on 9 Oct). STANDING: no planner or plan-list change until the founder's research fills the rulebook (08) and a checker over every plan enforces it; the founder signs off rendered plans before any build. DONE (founder order in chat, "just add the damn workout", no build): the founder's own plan "Al: 4-Day Men's Physique (Machines and Cables)" was written by SQL to the founder's current account (community handle alland, created 2026-10-10) as an INACTIVE hand-built plan: programme 31a3b33c-5548-4c54-9b9a-dd3a927b2c49, 4 routines, 27 routine_exercises, the plan's Growth sets (93 a week), canonical library ids (verified against production ids), no plan_facts (the app's manual rebuild writes them on first open after activation). Read back and verified; the active plan was untouched. The founder uses it for about 10 days before surgery, then revises; the founder's order: "We fix the planner properly first before another build". NEVER delete or regenerate this plan. Known on it: served as written every week (no ramp without code), week 6 halved, and a check-in Apply on an increase opens new exercises into manual plans (map 02 P4); the founder has been told not to tap Apply on it. Declined: an app build for a manual-plan ramp; no build until the planner is fixed.

## ★ 2026-10-10 (late) — MEN'S PHYSIQUE ONE LEG DAY (D219 ADDENDUM 4) AND 2.13.0 ★
The founder built a men's physique plan on 2.12.0 and got two leg days again (the lead's addendum 3 ruling for the 4- and 6-day weeks). Reversed: one leg day at every day count (`divisionStandard.js`, DIVISION_MATRIX 4-day Upper A (Width), Legs + Abs, Upper B (Detail), Shoulders + Arms; 6-day push, pull, legs, push, pull, shoulders and arms), a muscle's own listed day is its heavy session, and a week's muscles spread by running session load (3-day general and bodybuilding weeks balanced). Every category at every day count was dumped and checked against files 06 to 09 before the bump. Version 2.13.0. NEXT: the founder's device walk per category.

## ★ 2026-10-10 (evening) — THE PLAN BUILDER: THE STANDARD PER CATEGORY (D219 ADDENDUM 3) ON `fix/division-standards` ★
The founder rejected the morning's one-size standard ("Research properly plans should be specific per category"). Four cited research files (06 to 09 in `docs/audit/plan-builder-science-2026-10-04/`) and the per-category standard in `src/lib/plan/divisionStandard.js` (floors and sessions a week per muscle per category, a source line per number, pinned by `divisionStandard.test.js`); DIVISION_MATRIX rewritten per category from the modal structures; the planner reads the category's floors (roles.js) and sessions (planner.js), a division's list is authoritative for where a muscle trains, a de-emphasised muscle is held at its standard, a once-a-week muscle opens with its compounds. Rulings and evidence limits: register D219 addendum 3. NEXT: the legacy generator's pins re-derived against the new lists, the full gate, merge, the founder's device walk per category.

## ★ 2026-10-10 — THE PLAN BUILDER: THE STANDARD FLOOR (D219 ADDENDUM, FOUNDER ORDER) BUILT ON `fix/planner-standard-floor`, MERGED TO MAIN ★
Founder verdict on the D219 plans (verbatim in the register, D219 addendum 2026-10-10): the standard routine was being taken away (men's physique with chest in one session, legs held at maintenance; bikini and wellness with no chest or arms; a focus pick hollowing out its neighbours; the session length cutting standard muscles). Root causes and the build are in the register entry. Files: `src/lib/plan/roles.js` (growth muscles standard in every goal), `science.js` (STANDARD_DIRECT_FLOOR), `families.js` (a division list never limits), `planner.js` (two sessions where the standard needs them; the search, the split, the readiness fixes and the plan's own caps give way to the standard; a final standard guard), `allocate.js` (floors past the clock and the ceilings; the direct floor step; the less crowded session), `prescribe.js` (a crediting muscle's set moves when a session's fractional cap overflows), `planEngine.js` DIVISION_MATRIX (every division rebuilt from `docs/audit/plan-builder-science-2026-10-04/05-DIVISION-STANDARDS.md`). Pinned by `src/lib/plan/__tests__/planner.standardFloor.test.js`. Device checklist delivered in chat. NEXT: the founder's device verdict on a fresh plan per category; the open question in chat on 2- and 3-day weeks (the standard makes them long).

## ★ 2026-10-08 — COMMUNITY LEVEL-UP (D221): BUILT, ON MAIN, MIGRATIONS APPLIED AND EDGE FUNCTIONS DEPLOYED; WAITING ON THE FOUNDER'S BUILD ★

Founder order 2026-10-08: a complete picture of Community, a competitor study, then proposals and options before any build ("a huge level up ... better than all competitors"), with the added focus "sizes of areas boxes, graphs, texts ... groups, age groups feeds are all lumped together, no filtering". Folder `docs/audit/community-level-up-2026-10-08/`: 01 current picture, 02 competitors (15 apps), 03 flow audit (26 lost moments, IA options), 04 look-and-feel audit (size census, visual law draft, three directions), 10 PROPOSALS (the lead's three decisions and six questions). The founder delegated the choice ("choose the best solution based on user enjoyment and psychology ... and proceed"); ruled D221 (tab A, look D3, all three packages; reasons in the register). Spec `12-BUILD-SPEC.md`, law `13-VISUAL-LAW.md`. ALL THREE STAGES LANDED on main (`622a6df`), three Opus reviews answered, migrations 190 and 191 proved on a PostgreSQL 16 harness. Then, under the founder's "Deploy all and run all migrations remaining against production" (2026-10-08): 189, 190 and 191 APPLIED (10:40, 10:45 and 11:16 UTC, checksum protocol, every verification read-only; 049 stays HELD), `community-notify` version 5 (11:23 UTC, fetched back md5-identical) and `community-public` version 4 (11:25 UTC) DEPLOYED, ENTRY_TYPED_PUSH flipped on with its guard re-pinned; the full record is the `supabase/README.md` status block. The scratch table was left in place (the connector refuses a DROP non-interactively; board section 3). Resume: the founder's device walk (spec section 5) decides the next lane; founder-side actions are TASKBOARD section 3; loose ends are in the board's Community block.

===============================================================================
## ★ 2026-10-07 — THE WORKOUT LOGGER REBUILD (D220): GO GIVEN, NEAR-BLACK TONE; BUILDING IN FOUR STAGES ★

Position, 2026-10-08 (supersedes the position below): the rebuild shipped in the 2.8.0 build and the founder's S22 walk REJECTED its look, not its mechanics ("NONE OF IT matches the rest of the fucking app. It's meant to be one app all together"; two note controls nearly touching; the PR line nudging the row's text; fonts not fitting together; the toolbar's Notes tool "looked good", the title's note control "completely out of place"). Landed on main the same day, register D220 addendum 7: the toolbar Notes tool kept and the title control removed; the Target column start-aligned; then the logger restyled end to end to the app's own vocabulary (`docs/rules/styling.md`, the house Card, RoutineDetailScreen's exercise row, the approved 2026-08-18 header): chromeless toolbar over a hairline with "Elapsed" over the numerals and the amber `checkmark-done` Finish; exercises as house cards in the page padding with the 32 dp order badge and bodyStrong names; chromeless 48 dp header glyphs; house Button footer; overline column labels; house TextField wells with the amber edge only while editing; success `checkmark-circle` on logged rows, the amber ring on the next row only; secondary-ink facts; a raised keypad with surface2 keys. The lead's claim that it could not render React Native here was wrong (founder: "You can render it don't lie"): the session components are mounted under Jest with the screen's props, the tree is converted to HTML with the app's Inter and Ionicons fonts, and headless Chromium screenshots it at 360 dp (Playwright is installed globally in the cloud container; the harness lives in the session scratchpad, never the repo: a Jest file mounting SessionToolbar, SessionHeader, ExerciseSection, SetTable, RestTimer and Keypad, a tree-to-HTML converter and a screenshot script). That render found the table grid starving the Target column inside the card and the name truncating; both fixed (register D220 addendum 7 point 4). The founder's verdict on that render redrew the row the same day (register D220 addendum 8): the Target column and the bests line are gone, the rep range is the pending row's reps placeholder, the coach's rule and the record threshold are one quiet line above the table, a record is a small amber PR under the set number, the wells are two separate boxes with 8 dp gaps and the checks are 28 dp; standing rule: nothing on the logger truncates or fit-scales into a neighbour at 360 dp. 2026-10-09 (register D220 addendum 9): the card header redrawn on the next verdict: the name on one line across the header, no chevron, a labelled tools row (Guide, History, Rest length) under the active header, the coach sentence gone, the session title at the title role; then (addendum 10) History moved to the toolbar for the current exercise, the guide behind the name tap, the rest length to the overflow sheet, the note no longer echoed under the title, the name at label semibold on one line with a 24 dp badge and a 0.75 scale floor (the renderer now emulates scale-to-fit); then the clock out of the toolbar onto the session title's line, name left and elapsed right in secondary ink (addenda 11 and 12); then the alignment pass with every edge measured (addendum 13; the scratchpad renderer has a measure script); then addendum 14 (name and clock into the header) reverted on the founder's verdict before it reached main, and addendum 15: five evenly spaced glyph controls on the toolbar in one style, the footer's pill buttons back to glyph-and-label actions, every edge re-measured; the rest strip on the page's roles (addendum 16); the elapsed clock in the rest readout's role and ink (addendum 17); the rest strip's controls as glyph and word, and the keypad retired for the phone's keyboard with KeyboardBar above it (addendum 18); version 2.9.0 set with its What's New entry; on the 2.9.0 build's verdicts: the amber line under the toolbar (addendum 19), the drain driven by width (addendum 20), and the keyboard bar's last action logging the set on the next row (addendum 21), and the set row's font fitting removed with the Last column at 80 dp after the collapsed cells on the iPhone (addendum 22), and on iOS the bar docked as the input accessory with the pad's return key type unset (addendum 23), the reps well's step keys removed (addendum 24), the first keystroke replacing the seed (addendum 25), the discard confirm as the app's own dialog (addendum 26), and the Opus adversarial audit's verified fixes (addendum 27: per-input accessory, focus through the focus method, Finish mid-cluster, tick-all alive again, the rest sheet's kind, no Android inset under the bar, the well closes with the keyboard, comma decimals, the time draft, the bar's action label, the card grid, placeholder ink); the audit's open items are listed in addendum 27 and the founder's four rulings on its forks landed under addendum 28 (seed from the last working set, Add set before the target, the edit-discard confirm, type markers); the second audit landing (addendum 29: section key, re-scroll, back handler, rest sheet label, and the mechanical items) the third (addendum 30: the design rulings) and the text-size caps of D104-1 phase 2b (addendum 31: the table, the house Text and TextInput, the app-wide import switch) followed; phase 2c (addendum 32, the narrow-device type step) followed; phase 2d (addendum 33, the screenshot net, manual dispatch, never run here) followed; the founder delegated the open calls and they landed (addendum 34, the rulings; addendum 35, the padding sweep); the record pop-up, "a mess" on the device, redesigned as a line of the exercise card under the set table, the floating toast and its store queue retired (addendum 36; the lead's first answer, a toast moved to the top, was rejected: "Not moving it to be ON TOP of other data"), then centred in a 48 dp band of the table on the next verdict; the second logger bug audit (Opus, read-only) verified and fixed (addendum 37: a blocker in the hardware back handler, fourteen defects, the polish; the open items are listed there). Resume: render before reporting any logger change; the founder's build and device verdict decide what remains.




Position, 2026-10-07, evening (supersedes the paragraphs below, kept as history): the founder gave the go, "Ok let's go near black tone" (register D220, with the lead's D33 rulings: the row's check is the confirm; the whole logger in four stages with device walks after B and D; the 44 dp strip stays with the full rest view behind the Rest tool). The build specification is `docs/audit/workout-logger-audit-2026-10-06/12-BUILD-SPEC.md` (architecture: the screen keeps its logic and the render layer is rebuilt; new components under `src/components/workout/session/`; the job of every retired control mapped in section 4; the re-pinned laws in section 6; the device checklist in section 7); the design reference is `12-design-reference.html`. Lanes B1 (components) and B2 (sheets), Sonnet, briefs in `briefs/`. Lanes B1 and B2 landed unwired after lead review (`4da1fa1`, `510efda`). Stage A DONE (`ab3f89c`, merged to main): SessionToolbar replaces WorkoutHeader (Finish is the toolbar's alone; the bar never offers it), SessionHeader carries the title and the session note (saved to `workouts.notes`, prefilled by the summary), every exercise is an ExerciseSection collapsed to its header unless active with the old active content inside, the outline strip is retired, the sheet scrolls to the active section, the Rest tool opens RestSheet, the 1 Hz re-render is gone. Rulings in register D220 addendum 3. STAGES B AND C DONE (`64ec237`, `2aacc12`, merged to main): the set table with last session and the PR threshold on the rows, the row check as the one log control, in-place edit through the wells, the row sheet on a hold, the docked keypad (time mode for timed and distance exercises, a one-edit phone-keyboard toggle), the bottom bar retired; rulings in register D220 addendum 4. Gate: lint clean; 1,538 suites passed, 1 skipped; 25,843 tests passed, 16 skipped. The founder's device walk 1 is due (checklist delivered in chat, 12-BUILD-SPEC section 7). STAGE D DONE (`54e5522`, merged to main): the history and records sheet, the rest length, tick-all; register D220 addendum 5; gate lint clean, 1,539 suites passed, 1 skipped, 25,878 tests. REVIEW and CLEAN-UP DONE 2026-10-07: the retired components deleted (`b1e3dd1`), the review's 22 findings answered (register D220 addendum 6; the commit after it on main). The rebuild is complete on main; gate lint clean, 1,531 suites passed, 1 skipped, 25,800 tests. Resume: the founder's device walk verdicts (12-BUILD-SPEC section 7); nothing else is open on the logger.

Position, 2026-10-07, later (supersedes the paragraphs below, kept as history): on the final two the founder replied "I like the dark Boostcamp one, can we learn more from that. Our design doesn't look good." Boostcamp was studied from its store screenshots at pixel level and from the lanes' dossiers (`docs/audit/workout-logger-audit-2026-10-06/11-boostcamp-study.md`): page #1F1F1F, sections #262626, wells #191919, one yellow accent for the exercise name, the done check and Finish, 62 pt two-line rows with joined wells and a check per row, named toolbar tools, a docked custom keypad; its users admire the look and leave over regressions (timer, data loss, swipe-delete). Volyume is drawn in that grammar with house tokens in two tones and with the keypad open (`09-drawing-bc-black.png`, `09-drawing-bc-sheet.png`, `09-drawing-bc-keypad.png`; page version 8 section 11 at https://claude.ai/artifact/WUWZTZmgJqUaV7kgBsrUXC), keeping the evidence of 09 and 10 (one-tap logging of the coach's numbers via the row's check and a tick-all glyph, last session beside the target, the keypad with 2.5 kg steps, 48 dp targets) and leaving the plate calculator, RPE, the filled Finish and swipe-delete. It re-opens the bottom Log bar and the one-exercise workspace; it keeps the 44 dp rest strip (the full rest view behind the Rest tool), icon-only Finish, D150, D63 and the bans; live values sit at 16 in the wells. Awaiting the founder's go: G1 build in this grammar, G2 tone (near-black or sheet), G3 the confirm (per-row check or the bottom bar), G4 scope. Nothing under src/ changed. Next session on the go: re-pin `loggerVisualArchitecture.guard.test.js` and the bar contract test to the chosen contract (lead), then the build lanes under the lead's diff review with 00 section 10's device checklist.

Position, 2026-10-07 (supersedes the paragraph below, kept as history): the founder asked for the options to be weighed "against user psychology our user base and what they would enjoy the most" and for "the final two choices". Done in `docs/audit/workout-logger-audit-2026-10-06/10-user-psychology-and-the-final-two.md`: the production base read as aggregates and then provenance-checked against the recon lane's report (25 profiles; kg, bodybuilding and "3 years" turned out to be column defaults, not choices, and the first version of the file was corrected; sex chosen: male 15, female 2 of 17; 27 cloud sessions with 18 from one account; 610 sets with 76% from one account: 87% within the prescribed range, 10% above, 3% below, median 15 reps, 12% of weights off the plate grid, 8.5% edited later, no RIR or RPE ever written, 1 warm-up in 610; median 107 s log to log, so the screen sits between logs for about three quarters of a session; the three in-app feedback entries all on the summary, positive; the repo itself records no user research, so the weighing rests on the psychology and the field's user voice more than on our own numbers) and eleven behavioural findings with sources (attention under effort, defaults d = 0.68, goal-gradient and endowed progress, competence and autonomy, grip and precision, habit, peak-end, gamification limits, tracking and eating-disorder symptoms, choice load). Settled by the evidence: the two-state screen, 32 / 40 / 24, the button naming the set, no ruler without a pad. The data changed the drawing: the rep control is a windowed picker centred on the target; the ruler's step follows the exercise's equipment; a warm-up line only when logged. THE FINAL TWO (00 section 9, page version 6 at https://claude.ai/artifact/WUWZTZmgJqUaV7kgBsrUXC): Choice A ruler and picker with the pad behind the value (the lead's recommendation under D33) or Choice B fields and pad; scope recommended as the whole logger in one campaign with a device walk between stages. Awaiting the founder's go: A or B, and the scope. Nothing under src/ changed. Next session on the go: re-pin `loggerVisualArchitecture.guard.test.js` to the chosen contract (lead), then the build lanes under the lead's diff review with 00 section 10's device checklist.

Sources: `docs/audit/workout-logger-audit-2026-10-06/00-AUDIT-AND-PROPOSALS.md` (sections 1 to 10; 8.1 the functional foundation, 8.2 THE REDESIGN as a specification with the verdicts it re-opens, 9 the questions), `09-design-research.md` (the research record: method, exact source screenshots, measurements, pattern counts, quoted legibility sources and the distance table; section 7 the withdrawn first design, 8 the redesign, 9 the questions), `08-research-page.html` (published with the enlarged crops at https://claude.ai/artifact/WUWZTZmgJqUaV7kgBsrUXC, version 5), the drawings `09-drawing-lift.png`, `09-drawing-rest.png`, `09-drawing-fields.png`, its lanes 01 to 07, `docs/TASKBOARD.md` section 1 (the logger line). Position: the audit is complete. Three rounds of design were put to the founder on 2026-10-06 and all three are withdrawn: the first set of concepts (an amber-filled button the app never uses; layouts and sizes "not elite"), the second set drawn to the September law ("ridiculously large" numerals; "Stop!! Looking at old things and documents and briefs!!! This is a NEW design!"), and the first design drawn from the lead's own research, which kept the live screen's skeleton and a set table with boxed inputs ("This is a complete redesign it's not steal ideas from previously rejected items in docs"). Nothing in the record proposes any of them. The research stands: the current App Store listings of thirty apps fetched, 176 screenshots, the twelve active logging screens (Hevy, Strong, Boostcamp, Fitbod, Setgraph, Gravl, Alpha Progression, Caliber, Liftin', Musklr, RepCount, Gymaholic) cropped and measured against a 390-point device (row values 17 on 44 to 48 rows, live values 17 with a top cluster of 20 to 26, previous 13, labels 11 capitals; a set table with a previous column in 7 of 12; boxed inputs in 7; a green done check in 5; a 6/6 split between sheets and one-exercise focus, the focus apps being the prescribers); the Material 3 and iOS scales, the fontfyi minimums and the digitalsignage viewing-distance rule quoted and applied at 35, 60 and 100 cm; our logger from source: live values 16, logged rows 13 on 36 dp rows, last session 11, nothing above 17. The redesign, from a clean sheet (00 section 8.2): one screen with two states, Lift and Rest, that alternate on Log and at the end of rest, each built for its reading distance; the coach's plan filled in and logged with one tap, the button naming the set; weight on a 2.5 kg ruler with last session as an amber tick, reps on fifteen dots with the target range filled and last time ringed, a number pad behind the value for typing and accessibility, or two quiet fields as the conventional alternative; no table, boxes or cards; the session's progress and the rest as thin amber hairlines; 32 in the hand, 40 for the countdown, 24 for the next set, 13 and 11 secondary; the exercise's sets as sentence lines above the house charcoal button. It re-opens the rest-strip and "timer small" verdicts, the row-sequence law, the 36 dp steppers and the ELAPSED header strip, each with its reason, and keeps icon-only Finish, D150, D63, no card, no plate calculator, no RPE, no media, no typeface change, one exercise per workspace and the fold. The founder holds five questions (00 section 9: the two-state model, the entry control, the sizes, the button label, the scope) plus the carried ones. Nothing under src/ changed; the branch holds the record, pushed. Gate over the tree at the last landing: lint clean; 1,522 suites passed, 1 skipped, 1 failed, the failure being the weekday-dependent `d218.reportingReaders.test.js` reported to the founder and not fixed pending their word. Next session: read 00 sections 8.1, 8.2 and 9, `09-design-research.md` sections 7 to 9, and the founder's answers in chat; then re-pin `loggerVisualArchitecture.guard.test.js` to the new contract (lead), and build the screen and the foundation as Sonnet lanes under the lead's diff review, each carrying 00 section 10's device checklist.

===============================================================================
## ★ 2026-10-05 — THE PLAN BUILDER (D219): EVERY LANE BUILT, THE PHASE-CLOSE REVIEW'S NINE FINDINGS FIXED, ON MAIN ★

Sources: register D219 ("Build rulings, 2026-10-04" and "Build rulings, 2026-10-05"), `docs/TASKBOARD.md` section 1 (the plan builder line, with every hash and gate), the design `docs/audit/plan-builder-science-2026-10-04/00-AUDIT-AND-PLAN.md` (sections 4 to 10), the lane briefs in `docs/audit/plan-builder-science-2026-10-04/briefs/` (C1b and REVIEW the last two). Position: every D219 lane is built and on main, PLANNER_V2 and PLAN_FACTS_PUSH on, migrate_188 applied, PLAN_REBUILD_AT_NEXT_SESSION on (plans people already follow are rebuilt once at their next open, by kind). The phase-close Opus review (read-only, at `b098b596`) found one blocker and eight others; all nine are fixed with fail-first tests (`cdd27e9f`, `62d7d6a7`, `c4aa58c1`, `4403e3e1`, `8ddf8eab`), and the reviewer's own probes, re-run on the new code, show each closed. Decisions made in this round, each with its reason in the register: the recovery-safe weekly maximum lives in the plan's facts (`recoverySafeMax`), not the rows' `mrv`, because `mrv` feeds the landmark table other screens read; the maxima hold jointly; a check-in on such a plan stays in its own exercises; the session +1's top is the role's (20 standard). Not done and why: no device build (the founder runs builds); nothing else from the review is open. Founder answers the same evening (register D219, "Founder answers, 2026-10-05"): the Volume targets editor REMOVED (on main, `206a0e1e`); big muscles first in short weeks (on main, `7012d171`, `ccb32784`); the learner: a stronger-signal design, `docs/audit/plan-builder-science-2026-10-04/06-LEARNER-SIGNAL-DESIGN.md` (evidence `05-LEARNER-RECON.md`), sent to the founder for approval, nothing built. The founder answered (register D219, "Founder answers on the learner design"): only what is already recorded, and the learner pauses under calm mode or an open ED flag. Built and ON MAIN at `1818922a` (the slower recoverer's cap, the typed-or-kept fact with migrate_189 WRITTEN AND UNAPPLIED, the learner's pairing, covariates, typed sets, one curve and the pause; register "Lead rulings on lane LR1"). migrate_189 APPLIED 2026-10-08 10:40 UTC (with 190 and 191, under the founder's "Deploy all and run all migrations remaining against production") and ENTRY_TYPED_PUSH on. Version 2.7.0 set 2026-10-06 on the founder's "Please bump the version" (register, the version addenda, Addendum 4; a new What's New entry); 2.8.0 set 2026-10-08 on "Please bump the version number" (Addendum 5: the logger rebuild and the Community level-up in its What's New entry). Next session: the board.

===============================================================================
## ★ 2026-10-04 — THE PLAN BUILDER, REBUILT ON THE EVIDENCE (D219): PHASES 1 AND 2 DONE, DESIGN REVISION 2 ON THE BRANCH, SIX FOUNDER QUESTIONS OPEN ★

Sources: `docs/audit/plan-builder-science-2026-10-04/00-AUDIT-AND-PLAN.md` (sections 0 to 14; section 12 the six questions, section 13 the proposed lead rulings, section 14 the review findings and what changed), `01-CODE-MAP-PLAN.md`, `02-CODE-MAP-RECOVERY.md`, `03-SCIENCE.md` in the same folder, `docs/TASKBOARD.md` section 1 (the plan builder line), register D219 (the order, its five additions verbatim, the phase 2 status). Position, 2026-10-04: D218 and the founder's deload decisions are on main at `a7c43331`. D219 is design only, on the branch `claude/plan-builder-science` and merged to main as docs; no app code has changed. The founder had the plan and the six questions in chat and answered A to each (register D219, "Founder answers", with the sequencing ruling); the build has started per section 11. Every proposed ruling and its reason is in sections 4 to 10 of the design; the rationale for each answer option is in sections 4.14, 8 and 12. Resume: from the board line (the lanes in flight and their recovery paths) and section 11 of the design (two agents at a time, lowest capable tier, recovery path on the board first). The founder chose Q3 = A and Q5 = A, so the 4-day plan keeps 16 quad sets a week with every leg session starting recovered (section 4.14 table); test 3 must prove it over the matrix.

===============================================================================
## ★ 2026-10-02 — PROGRESS, THE RECOVERY HEATMAP, CONSISTENCY AND BODY METRICS: LANES 0, 1, 2 AND 5 AND THE KEYBOARD FIX ON MAIN; LANES 3 AND 4 ON THE BRANCH UNDER REVIEW; LANE 7 SPECIFIED, ITS LEAD HUNKS ON THE BRANCH ★

Position, 2026-10-03, 18:00 UTC (supersedes the paragraphs below, kept as history): the founder's order of 2026-10-03, "I need you to check across the board and ensure all exercises are logged and reported correct after the workout ends", is BUILT, REVIEWED TWICE AND ON MAIN (register D218 with addenda 1 and 2; the board's section 1 line carries every hash and gate). Sources: `docs/audit/exercise-logging-reporting-audit-2026-10-03/00-FINDINGS.md` (the read lane's 40 paths and 26 findings, section 5 points at the review), register D218 (rulings 1 to 15, the lane rulings, addendum 1 for the Opus review's blocker, six should-fix items and nits, addendum 2 for the Sonnet verification pass and the corrected record of what the weekly record count reaches). Code on main: `7b5ca9e9` (build), `2ef05076` (review fixes), `96fdc866` (verification fixes); the last full gate, over `d2a52c20`: lint clean, 1454 suites passed and 1 skipped, 23385 tests passed and 16 skipped, none failed; tsc clean (plain and strict); check:imports OK over 2195 files. Nothing is dispatched: the changes reach a phone only through a build, which is the founder's call. The founder then answered the two deload questions ("Yes, not a drop", "Use nearest weeks"; register D218 addendum 3), built in `c6bb31b4` and gated (lint clean, 1454 suites passed and 1 skipped, 23386 tests passed and 16 skipped, none failed); main is the fast-forward of the branch again. Nothing is open on this order.

Position, 2026-10-03 (supersedes the paragraphs below, kept as history): the founder's notifications order of 2026-10-02 ("ensure there's no repeat notifications when the requirement has already been satisfied") is BUILT by the lead's hand on the branch `claude/progress-elevation-lane1` (register D215; the rule in `docs/NOTIFICATIONS_LOCKED.md` addendum D215; the board's section 1 line carries the file list). Main was fast-forwarded to `88fb621` (the body-fat method on the form, D214 addendum 11; its gate: lint clean, 1,429 suites / 23,067 tests, none failed) before this build started. Mechanism: `src/lib/notifications/standDown.js` stands a prompt down on the deed (the writes that satisfy it cancel the pending requests for that requirement on that day, matched on each request's own `data.dayKey` and `data.slot`) and the schedulers skip today's prompt behind one "is it done today" read per requirement; meals logged early are laid as a three-day run from tomorrow instead of a repeat; the foreground handler gains the logged-slot meal branch after the unchanged ED branch. Landed: code `4b93127`; the full gate in `scratchpad/gate-wt` (`lead/gate.sh`) over `4b93127`: lint clean, jest 1433 suites passed and 1 skipped, 23148 tests passed and 16 skipped, none failed; tsc clean (plain and strict); check:imports OK over 2167 files; main is the fast-forward of the branch (this note is its tip), pushed 2026-10-03. The app version is 2.6.0 as of 2026-10-03 on the founder's instruction (2.5.0 before it), with a What's New entry for 2.6.0; the TestFlight upload is the founder's next action, nothing dispatched here. The founder's 2.6.0 TestFlight launch showed the "crashed last session" notice (register D216): a false positive from a background wake of build 71 overnight, fixed in `observability.js` so a headless launch leaves the clean-shutdown flag alone; nothing in 2.6.0 failed at launch. The founder's second report the same day (a lateral raise session missing from the summary, the heatmap and the recency line) is register D217: retired exercise ids re-entering through sync; the one map in `src/lib/exercise/retiredIds.js`, the pull writers and set creation resolving through it, and a launch repair in the seed chain; it needs a build. Device checklist delivered in chat. Open for the founder (noted, not built): meal reminders stay unbounded daily repeats for a lapsed person; deleting today's weigh-in re-lays nothing until the next launch.

Position, 2026-10-02, 18:15 UTC (supersedes the paragraphs below, kept as history): THE PROGRESS ELEVATION PROGRAMME IS COMPLETE ON MAIN. Code at `6a3aa1c` (lanes 0 to 7, every review fix, the founder's plain-English order, the census through fix lanes C1 and C2, the closing review's two blockers and seven should-fix items; register D214 addenda 1 to 10); then `02a647f` (the founder's second correction the same evening: every maintenance line names its subject, no sentence leans on a bare "it"); full gates in the isolated worktree over `6a3aa1c` and over `02a647f`: lint clean, 1,429 suites passed and 1 skipped, 23,065 tests passed and 16 skipped, none failed; main is fast-forwarded to the branch. Delivered in chat: the consolidated device checklist (29 steps plus the ED and calm walks) and the founder questions, ANSWERED 18:40 UTC (register D214 addendum 11): the form asks the body-fat method as the wizard does (`BODY_FAT_METHOD_CHOICE` on, built and pinned), the delete stays as built, no wider copy sweep, the strictest ED reading stays. The checklist's step 32 changes: the form shows "How it was measured" once a body-fat figure is typed. The renders of the merged tree are in the scratchpad `close/renders` (the harness's store pass fails on a pre-existing persona assertion, so `shoot.js` is run directly after `run.sh`). Next programme: the founder's call. `.claude/edit-gate` quotes the Body metrics spec. Previous position: main is fast-forwarded to the branch: code at `f5891ea` (lanes 0 to 7, every review fix, the founder's plain-English order on the maintenance card, the lane 6 census applied by fix lanes C1 `b12535a` and C2 `f5891ea`; register D214 addenda 1 to 9), full gate over `f5891ea` lint clean, 1,429 suites / 23,064 tests, none failed. Running: the closing Opus review over the whole build (brief in the scratchpad `briefs/closing-review.md`; its findings are ruled in addendum 10 and fixed on main). Then: fresh harness renders, the consolidated device checklist in chat (49 steps across the five screens plus the ED and calm walks), the founder questions. A build from main now carries the whole programme. `.claude/edit-gate` quotes the Body metrics spec. Previous position (afternoon): main is `98a6f76` (lanes 0 to 5 with their review fixes, the keyboard fix, the Body metrics spec and lane 7's lead hunks). The branch `claude/progress-elevation-lane1` is ahead at `d297fde`: lane 7's build `5c8d122` (D214 addendum 7), the founder's plain-English order on the maintenance card `0ad5ddf` (addendum 8, guard `bodyMetrics.plainTerms.guard.test.js`), the review fixes and the Body-metrics-side census rulings `d297fde` (addenda 7 and 9); the full gate on `8a2d203` green (lint clean, 1,422 suites / 22,931 tests), the touched suites green on `d297fde`. Running now: census fix lanes C1 and C2 (Sonnet, briefs in `03-BUILD-BRIEFS.md`, the census in `06-LANE6-CENSUS-REPORT.md`). Then: the lanes' diffs lead-reviewed and landed, the full gate over the settled tip, the ff-merge of main and push, the closing Opus review over the whole build, fresh harness renders, the consolidated device checklist in chat (the six lane checklists are gathered; the fix lanes add their deltas), the mockups (artifact version 4 already carries Body metrics and the maintenance wording). Founder-facing, unanswered: Q1 (the body-fat method from the form moving the FFM floor; `BODY_FAT_METHOD_CHOICE` off meanwhile), Q2 (a delete retracts the day's morning weigh-in the rapid-loss gate reads), ED-A, ED-B, ED-C, BM-16/17, ED-E (section 4 of the Body metrics spec; the build runs on the strict reading). `.claude/edit-gate` quotes the Body metrics spec; rewrite it from the plan (lanes 3 to 6 files) before any training-screen lane runs in a fresh container. Previous position: main is `48671c2`: lanes 0 to 5 (lanes 3 and 4 with their fresh-eyes review fixes `918a70f`, D214 addenda 5 and 6), the redrawn figure, the morning-weight keyboard fix `fccfd87`, the Body metrics audit and specification (`04-BODY-METRICS-AUDIT-AND-SPEC.md`, the read lane's evidence `05-R3-BODY-METRICS-READ.md`) and lane 7's lead hunks `51ecfc9` (`weightTrend.js`, `useWeightTrend.js`, the new `maintenanceInputs.js` and `bodyMetricsPolicy.js`, the coach and Nutrition targets screens on the one inputs mapping; D214 addendum 4); the full gate over `48671c2` in the isolated worktree: lint clean, jest 1422 suites passed and 1 skipped, 22763 tests passed and 16 skipped, none failed. Open at this moment: lane 7's build (brief `03-BUILD-BRIEFS.md` section lane7-body-metrics; before it runs `.claude/edit-gate` is rewritten from the Body metrics spec's own lines, prepared as the scratchpad file `lead/edit-gate.lane7`, since the hook checks one spec file), its fresh-eyes review, lane 6's census (extended to Body metrics and carrying every hand-off the lane reviews raised), the closing Opus review over the whole build, the device checklists in chat, the mockups republished. Founder-facing: the Body metrics ED-safety and calm-mode rulings (ED-A, ED-B, ED-C, BM-16/17, ED-E; section 4 of the spec) were put to the founder in chat on 2026-10-02 as strengthenings to confirm or override; no answer yet; the build proceeds on the strict reading. Recovery path for a fresh container: rewrite `.claude/edit-gate` from the plan (lanes 3 to 6) or from the Body metrics spec (lane 7) before any lane runs; relaunch a dead agent with the same brief (two API-limit deaths today, each relaunched after the reset); a lane's uncommitted diff is lead-reviewed against its spec section before anything is committed, never discarded, never committed blind.

Sources: `docs/audit/progress-recovery-consistency-audit-2026-10-01/00-AUDIT-AND-PLAN.md` (sections 0 to 10), `01-REFERENCE-RESEARCH.md`, `02-FIGURE-PATHS.json`, `docs/TASKBOARD.md` section 1 (the line at the top), register D214. Position: main is the fast-forward of `claude/progress-elevation-lane1` (this note is its tip; the code commits are lane 1 `89d6b11`, the plan-week view-model `51ba89d`, the card `940a656` and the review fixes `d98121e`; lane 0, the lead: `94ff8ec` and before; lane 1, Sonnet, the shared pieces: `89d6b11`; the lead's plan-week view-model `51ba89d` and card `940a656`; the gate over the previous tip `940a656` in an isolated worktree: lint clean, jest 1408 suites passed and 1 skipped, 22243 tests passed and 16 skipped, none failed; the same gate over the fixed tip `667cadf` is recorded on the board at the merge; the fresh-eyes review's one blocker and five should-fixes verified and fixed before the merge, D214 addendum 2). The founder delegated all seven questions on 2026-10-01 ("make all the choices"); the rulings are D214 addendum 1 (Q1 A, Q2 A, Q3 A, Q4 A, Q5 A, Q6 B, Q7 A) and the landing rulings D214 addendum 2. The build briefs for lanes 2 to 6 and the per-lane review brief are in the repo at `docs/audit/progress-recovery-consistency-audit-2026-10-01/03-BUILD-BRIEFS.md` (the scratchpad copies die with the session). Lanes 2 (Recovery, `17b672e`) and 5 (Volume heatmap, `5efff25`) are on main, each fresh-eyes reviewed with the findings fixed by the lead (D214 addendum 3); lanes 3 (the Progress root) and 4 (Consistency) run next from those briefs, both consuming `PlanWeekCard` and reading the recovery week from the programme position's gated state. Resume in a fresh container: rewrite the git-ignored `.claude/edit-gate` from the plan (line 1 the plan's path, then verbatim lines from sections 7.0 and 7.5; the hook `.claude/hooks/edit-gate.sh` greps them) BEFORE any lane runs, or every src edit is blocked; then land or relaunch lanes 3 and 4 per the board's recovery path (a lane that dies mid-build leaves its diff in the tree: lead-review it against section 7, land the sound hunks, relaunch a verifying run on the rest, as lane 5 was), then lane 6, then the programme close (one Opus review of the whole build, harness renders, the device checklist in chat, the mockups republished to the final rulings, board, handover, register, final gate and merge). The founder's order of 2026-10-01 asked for an extensive audit and improvement plan for Progress, the recovery heatmap and Consistency, with the lowest capable agent for each task and the lead doing the design. Done: the four Progress-stack screens rendered by the paper-render harness (now extended to Recovery, Consistency and the Volume heatmap), two Sonnet maps, a Sonnet research lane over the reference products, 88 lead-verified findings, the design (five rules, four screen specs, the shared pieces, one new colour token), a six-lane build plan, an Opus adversarial review folded in (its ten blockers each verified in the code and fixed: the first draft's seven-cell week ribbon was the reverted direction-D device and is now Q5; the Body headline had raised the weight's prominence against D166 and is now words with the figure at its current size; the set totals double-counted; "range" had three meanings; "N more to reach your range" was a D204 instruction; the editor seeding re-opened the Stage 6 blocker; the plan week and the Monday week shared one card; PR-14 was parked; a first session could report a new best; the swap line was already on the screen), and phone mockups published at https://claude.ai/artifact/QNdFaAWBta6abvGMmQhkvY (revised to the final spec). Open, founder-side: nothing (Q2 was ruled as a withhold STRENGTHENED, never weakened: under an open ED flag the Progress Body row prints no weight figure, as under calm mode, through `deriveWeightTrend`'s `pillarFigure`); the founder runs the build when the programme closes. Lanes 0 and 1 are on main (see Position); lanes 2 and 5 run now, then 3 and 4, then 6 (Sonnet), then the close. Documents the tree no longer matches are listed in the audit's section 10 (among them `docs/rules/styling.md`'s claim that the reward tokens were deleted, history since the D193 revert; the register's D208 order, superseded on the founder's word of 2026-09-26).

===============================================================================
## ★ 2026-09-27 — SHARE IMAGE ROUND 3 (TOP LIFTS, PHOTO LOOKS D213, LIGHT THEME), 2.5.0, THE ANDROID PACKAGING FIX; COMMUNITY AUTO-SHARE FAULT: APP FIX ON MAIN, MIGRATION 187 APPLIED 15:59 UTC ★

Sources: `docs/TASKBOARD.md` section 1 (the share image lines, the recovery order line, and "COMMUNITY: WORKOUTS NOT SHARED, GYM SHOWING NO TRAINING"), `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md` D213 and the D203 addenda, `supabase/README.md` ledger row 187. Position: main is `b98cda36` (gate over it: lint 0, tsc 0, imports OK, 1398 suites passed (1 skipped) / 22,007 tests passed (16 skipped), 0 failures). The last Android build (run 3586, 2026-09-27 08:37 UTC) was made from `1fee16c4`, before `cb136532` (smaller top lifts) and `39d112aa` (the Community app fix); the founder has sent that build to the stores and cannot run more builds now ("I'm not doing another build as the latest one has been sent to Apple and Google"), so the builds in people's hands need the server fix. `migrate_187` (the server reads an automatic post's `everyone` as `public`) APPLIED 2026-09-27 15:59 UTC under the founder's "run against production: 187"; the live `community_create_post` body verified md5 `2f575d71774655d4675a5f4521f6e5fb` / 12,167 characters, exactly the file's (apply record in the `supabase/README.md` status block). 186's ledger row, header and guard, left marked pending after its apply of 2026-09-26, were corrected in the same landing. Open: the founder's device check that the next finished workout posts automatically. The Community rules half stays with the person by design (the accepted version is a consent record): one of the two Community profiles is behind (version 2 of 3), the founder's own, and on the shipped build Connect or Message on another profile opens the rules to accept.

===============================================================================
## ★ 2026-09-26 (evening) — RECOVERY LEARNING LANDED AFTER TWO REVIEWS (D210 ADDENDA 3 TO 5); FOUNDER: NO BUILDS WITHOUT THEIR GO; PLAIN-ENGLISH RECOVERY CARD ★

Sources: `docs/TASKBOARD.md` section 1 (the recovery learning line), `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md` D210 addenda 3, 4 and 5, `docs/recovery-programme-2026-09-25/14-PERSONAL-LEARNING-V2.md` section 0. Founder, verbatim: "No finish all tasks and push to main. I'll do a build when I am ready you do not have permission to push builds"; "Remember the copy rules at all times, understandable plain British English"; "Do the tasks I asked you to do ... Stop fucking around ok things I don't ask for" (usage is short: do only what is asked). Done later the same evening on the founder's word (D204 addendum 4): 186 applied 18:44 UTC, the held safety lines reworded. Open, founder-side: a build and its device walk; 155 applied the same evening ("run against production: 155"); the store data-safety forms. The review's N3 and N4 done the same day (D210 addendum 5).

===============================================================================
## ★ 2026-09-26 — PLAIN-ENGLISH SWEEP (D207) LANES A TO E ON THE BRANCH; SHARE IMAGE REDESIGN (D209), RECOVERY'S OWN PLACE (D208), TODAY'S WEIGH-IN MOVE AND THE D204 ADDENDA ON MAIN; LANE F (D204 BREACHES) RUNNING; MIGRATIONS 184 AND 185 APPLIED 13:49 AND 13:50 UTC ★

Sources, in order: `docs/TASKBOARD.md` section 1 (every lane's hash and state), `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md` D204 to D209 (every ruling and its rationale), `docs/rules/plain-english.md` (the sweep's rule). Position: main carries the share image redesign `28ae0332` and everything before it; the branch `claude/communities-feature-overhaul-68l923` carries Lane D `9011b6ef`, the plan-preview payment line `a4546d7b`, the share-font fallback `19f68b56`, What's new `ac2266d5` and the docs commits, gated or gating in `scratchpad/gate-wt` before each push to main. Lane F (Opus) fixes the D204 breaches Lane D listed (`src/lib/coachingGoals.js`, `blockAdvisor.js`, `readinessSummary.js`, `home/todayLineArbiter.js`, `CoachReviewScreen.js`, `volumeInsightCopy.js`, `reEntryCheck.js`, three "aim to" lines) and the last collaborative "we" lines; anything tied to what a button does is stopped for the lead. Recovery path if Lane F dies: its uncommitted diff is lead-reviewed string by string against D204 and its brief, the sound strings land, and it is relaunched on the rest. APPLY RECORD 2026-09-26: the founder's phrase "run against production" was given 2026-09-26 with "Make the decisions that bring the absolute best product for end users ... I do not need to make these decisions" (D33 delegation of every open product call; the Section 2 inviolables still bind, and ED-safety wording stays STOP-and-ask). Migrations 184 (13:49:56 UTC) and 185 (13:50:46 UTC) ran through the Supabase connector under the checksum protocol; both acceptance blocks passed; verified read-only after: `share_sessions` default on, both test profiles on/everyone, `community_get_me` returns the setting, 175 community functions pinned and none anon-executable; the scratch table dropped 13:51 UTC. Record: `supabase/README.md` status block, entry "184 AND 185 APPLIED 2026-09-26". Founder-side, still open: the store data-safety answers; creating 2.5.0 in App Store Connect before the next iOS upload; the ED-safety wording list (STOP-and-ask under CLAUDE.md even under delegation). Delegated and now lead calls: the website deploy, the under-18 default, the share-image extras, the Welcome screenshots (rendered by Claude Code, per the founder: re-render from the current app). No build has been dispatched.

===============================================================================
## ★ 2026-09-24 — COMMUNITY PROPOSALS 1 TO 11: ITEMS 1 TO 9 ON MAIN (`590b03fd` migration 180, `b4a24e65` migration 181, `cbdbf8be` item 8, `49dfc0f3` decision B, `c10b85f0` item 9), THE NUTRITION ORDER (`26cf33cc`) AND MIGRATION 179 (`2e567408`) TOO; FOUNDER DECISION B ON D92-11 (D196) LANDED AFTER THE OPUS REVIEW; ITEM 9 HYGIENE LANDED (D197: MIGRATION 183, THE NOTIFY PROOF BOUND, THE RETIRED PAGE, THE TESTS, THE CENSUS); 176 TO 183 APPLIED 2026-09-24 UNDER THE PHRASE (14:04 TO 15:33 UTC, 176 BEFORE 180; community-notify VERSION 4 AT 15:38 UTC); NEXT: THE PROGRESS-TAB AUDIT (FOUNDER ORDER 2026-09-24: VOLUME HEATMAP, BODY HEATMAP, CONSISTENCY, THIS WEEK'S PLAN, RECOVERY), THEN ITEMS 10 AND 11 (FOUNDER-SIDE) ★

APPLY RECORD 2026-09-24: the founder's phrase "run against production: 176, 177, 178, 179, 180, 181, 182, 183" was given 2026-09-24 and all eight ran through the Supabase connector under the checksum protocol (per-chunk md5 into a scratch table, whole-file md5 re-checked inside the executing DO block, tracking row, read-only verification; the scratch table dropped after). Timestamps, checksums and verification per file: `supabase/README.md` status block, entry "176 TO 183 APPLIED 2026-09-24". The community-notify edge function is at version 4 (15:38 UTC; the note push copy and the group_accepted recency bound), fetched back and compared to the repo. 182 is live, so the ED arm of migration 180 and both edge-function ED gates arm on the first device push; a build carrying the push has not shipped and needs the founder's go. PROGRESS-TAB AUDIT, FIRST PASS DONE 2026-09-24: `docs/audit/progress-tab-audit-2026-09-24/00-FINDINGS-AND-PROPOSALS.md` is the source (F1 to F7, P1 to P7, Q1 to Q4), register D199. F2 FIX LANDED 2026-09-24 (This week's plan counts the block's own week on Consistency and Home through one helper, end-to-end test; board carries the file list). LANE B LANDED 2026-09-24 `d2b92e4e` (F10 to F14 on Lift progress and Exercise detail; the board carries the file list and the gate figures). The founder answered Q1 to Q4 with "you make the call" and "fix it all" (register D200), and the R5b findings are in the report's section 5. LANE A LANDED 2026-09-24 `04e82961` (F8, F9, F15, F16, F17 on Body metrics and Workout history; the board carries the file list and the gate figures). LANE C LANDED 2026-09-25 `830b73de` (F1 and F6, the heatmap windows read a weekly average; the board carries the file list and the gate figures). LANE D LANDED 2026-09-25 `b117bb06` (F3, the Recovery block; the board carries the file list and the gate figures). The section-6 read lane's seven findings are in the report's section 7; the calm-mode one landed by the lead's hand (`19e39260`), five landed through fix lane S6 (`51849a74`), the last goes with lane E. LANE E LANDED 2026-09-25 `cd9269af` (F4, F5, S6-5: one definition of week per meaning, one load surface; the board carries the file list and the gate figures). The section-6 read lane (S6) and the photo/scan read lane (S7) are done; their findings are in the report's sections 7 and 8; S6-1, S7-1 and S7-5 landed by the lead's hand, S6-2/3/4/6/7 through fix lane S6, the athlete-profile keying through fix lane AP. FIX LANE S7 LANDED 2026-09-25 `0fdec1c9` (the scan chain, Compare, the share sheets, the seven-day weigh-in bound). THE PROGRESS-TAB AUDIT IS COMPLETE: every finding in the report's sections 1 to 8 is on main; the board carries every hash and gate figure. NEXT PROGRAMME (D201, 2026-09-25): per-muscle recovery estimate, next-workout aware, recovery-sequenced plans; the spec is `docs/recovery-programme-2026-09-25/00-SPEC.md`; the founder's go was given 2026-09-25 and forks F1 to F3 are lead-ruled (register D201 addendum, plus addenda 2 to 4 for the review rulings). BUILD IN FLIGHT: step 0 `647788e9`, R-A `99ee7354`, R-B `ed17119c`, R-C `0ffd7269` and R-D `00e78164` are on main; the Opus fresh-eyes review returned 25 findings and every one is fixed by the lead's hand (register D201 addendum 6, rulings 11 to 16; the board carries the file list, hashes and gate figures); the device checklists were delivered in chat. The review's finding 25 (test guards only) landed through lane R-G. THE RECOVERY PROGRAMME (D201) IS COMPLETE ON MAIN. RESUME: no build lane is open; the board line carries every hash and gate figure. The founder's 2026-09-26 TestFlight walk of Consistency produced four fixes, all on main (D204: surfaces never tell the athlete to change a session; the D200-2 addendum that reordered the Recovery section and hid the dials was withdrawn the same day on the founder's word and the order is restored; D201 addendum 7: the recovery percent is relative to the session's own peak; D201 addendum 8: compact per-muscle rows, name, bar, percent and one meta line; the block name wraps). The app version is 2.5.0 as of 2026-09-27 on the founder's instruction (2.4.0 before it; 2.3.0 was burned; 2.2.0 before that). The Coaching decision screen was redesigned 2026-09-26 on the founder's order (register D206, the redesign addendum; preview https://claude.ai/artifact/Sjq98WMVwpBirMkNYYaqgp). Next founder-side action is a build from main (nothing dispatched; the founder's go is required per the 2026-09-04 rule), then the device walk of the 19-step checklist delivered in chat. The three noted cleanups landed 2026-09-25 on the founder's "Do the items on the board" (register D202 for the age input; the board carries the hash and gate figures). Noted, not started: `buildWeeklySessionCounts` (`progressSeries.js`) has had no caller since Campaign 23 and is dead code. Next founder-side action is a build from main (nothing dispatched; the founder's go is required per the 2026-09-04 rule), then the device walk of the checklists delivered in chat. Two small cleanups are recorded on the board and not started: retiring the now-unused `getAcuteChronicWorkload`, and the drifted line numbers `docs/_FULL-APP-PRODUCT-MAP.md` cites for `chartWindows.js`. Each lane lands as its own lead-reviewed commit over a green tree; the board line records every hash.

Resume from `docs/TASKBOARD.md` (the section at the top and section 3) and the register: D195 items 9 to 11 (items 6, 7 and 8, including the review finding that nothing wrote the cloud `ed_pattern_flags` table) and D196 (the founder's decision B and the nine lead rulings under it: one narrow RPC write path scoped to the caller's own row with clocks clamped, no signals leave the device, owner write policies dropped, the calm arm read-side only, why the prefs mirror is sound to read and what it is (the newest edit, not the strictest), what becomes live, the record corrections, the pull ratchet (a pulled clear never closes a local open flag), and the review's fixes). The decision B diff on main: `supabase/migrate_182_ed_flag_cloud_push.sql`, the `migrate_180` amendment (calm arm, L8 acceptance), `migrate_176` Part 0 needle, their three guards, `src/lib/sync/tables/edPatternFlags.js` (push, neutral telemetry, PGRST202 quiet skip, guarded immediate push), `src/lib/database.js` (`getEdPatternFlagsForCloudPush` with the 30-day window; `upsertEdPatternFlagFromCloud` ratchet), `src/lib/sync.js` (`bulkUploadLocalData`, push first in the push phase, counted), `src/screens/CoachOutputScreen.js`, `src/lib/observability/sentryScrub.js`, the push test, the pull-ratchet test (real database.js on in-memory SQLite) and the contract-test re-anchors. The RPC and the amended 180 helpers were proved on a PostgreSQL 16 harness (scripts and outputs in `scratchpad/pg/`, scenarios T1-T12 and the L8 checks with a negative case). Item 9 landed 2026-09-24 (register D197, eight rulings: three RPCs revoked not four, one `community_dimensions_me` signature, a revoked RPC leaves the security-matrix inventory, the `group_accepted` recency bound, the static retired `public/p` page, the new tests, the census extensions, not a build gate). D198 (2026-09-24, lead hands-on after the founder asked why work had stopped): every training-profile sender composes one gated payload (`composeTrainingProfilePayload`), and `saveUserBodyProfile` keeps any field a caller leaves undefined, so a wizard re-run no longer nulls the SCOFF score. Items 10 and 11 are founder-side: Partners migration 155 waits for the store apps to move to a build without Partners; the leaked-password dashboard setting and the two dashboard-only edge functions need the founder's word; the structured questions are in chat. Lanes are two at a time, supervised by an eight-minute check-in. Nothing is applied to production until the founder's phrase.

## ★ 2026-09-22 — COMMUNITY: STORIES SHOW THE TOTAL LIFTED AND PRS; SHARING ON BY DEFAULT UNDER THE SUMMARY'S HERO (D194); TWO-LANE AUDIT REPORTS IN docs/audit/community-audit-2026-09-22/ ★

Landed on main: `ec8add4a` (story card and feed row lead with tonnage and PRs), `ead77931` (share_sessions defaults ON to everyone; the summary's share strip under the hero; the wizard create carries sharing; guards re-anchored). Register: D194. Board: the section at the top of `docs/TASKBOARD.md`. The audit lanes' reports are the source for the proposals delivered to the founder in chat; nothing from them is built until the founder chooses. Read-only production facts of the day are recorded in D194 item 5.

## ★ 2026-09-18 EVENING — REVERTED ON FOUNDER ORDER: APP CODE BACK TO c58aab3d ★

RESUME HERE. The founder stopped all work and ordered a revert to before the
UX and visual work of 14 to 18 September. `src/` on main is the exact tree of
`c58aab3d` plus four non-visual fixes (board section "REVERTED" has the
hashes). Every section below about the redesign, the ledger, the card sweep,
the finish and V2 is history, not direction. Do not rebuild any of it. The
readiness sheet question is closed with the revert. Nothing is queued; the
next step is whatever the founder says next.

## ★ 2026-09-18 — THE FINISH (D192): THE FOUNDER CALLED BUILD 3583 "A MESS" AND CHOSE TO FINISH, NOT REVERT ★

RESUME HERE. THE FINISH IS COMPLETE ON MAIN as of 2026-09-18 (`285ae875`;
final gate: lint clean, 1,328 suites / 20,768 tests, 0 failures). What is
open: the founder's device walk on ONE build (offered in chat, never
dispatched without their explicit go) and one founder question, the
readiness sheet's order. The register's D192 entry carries the ten rulings
made on the way and what was found beside the spec; the board's finish
entry carries every commit hash; `30-DEVICE-WALK.md` sections B to G6 and K
are the walk. If the founder's walk turns up defects, each is a small lane
under the same spec, landed the same way (render, review, gate, merge).

Read `docs/design-redesign-2026-09-14/40-FINISH-SPEC.md` first: the
measured causes (surface 1.07:1 on the ground, two component languages per
screen, a big-everything type scale with a 56 hero, a dozen explanatory
paragraphs, day zero never designed), the re-cut scale, the lifted ladder, one
component language, and the screen order. Landed on main, in the spec's
order: `5ab7c7a2` (tokens and the surface ladder), `807a63ca` / `24c42f2e` /
`756ec7d0` / `b9cb4baf` (Today and its readiness sheet), `451d3d82` (logger),
`f9fcc682` (the logger's prefill rows, a space before the unit), `c8f194a6`
(Train), `fbdfa639` (Nutrition), `a12938a1` (Progress; the spec's hero and h3
rows amended to match at `511f4206`: a sentence sets at h2, only Today and
the logger carry a hero step), `b8a86b33` (Coach tab). The paper-render
harness is `bash scripts/paper-render/run.sh` (23 screens to the scratchpad;
the lead reviews every screen from it before a build). The board section
"APP-WIDE VISUAL REDESIGN" carries the in-flight lanes, the queued briefs
(scratchpad `briefs/`, re-dispatched two at a time) and the one open founder
question (the readiness sheet's order). Nothing is built until the renders
are reviewed; then one build.

## ★ 2026-09-14/17 — APP-WIDE VISUAL REDESIGN: STAGES 1-4, THE LEDGER (D184) AND THE CARD SWEEP (D186) ALL ON MAIN ★

RESUME HERE for the redesign. Live plan:
`docs/design-redesign-2026-09-14/20-DIRECTION-AND-PLAN.md` **v3**. Research
files 10-13 in the same folder. Decisions **D164** (six research rulings, lead
under D33) and **D165** (the founder's direction ruling and their own screen
specification). Board section "APP-WIDE VISUAL REDESIGN (2026-09-14)".

How it got here: the founder ordered the redesign ("looks far too much like
it's built by ai"), then corrected it ("I wouldn't make it look like a fitness
app"). Four Opus research lanes ran. v2 of the plan withdrew the Archivo
typeface the lead had proposed (a "scoreboard" is a sports cue, the opposite of
the correction), corrected five other things including a paywalled Dezzayn and a
mis-framed minimalism claim, and offered three directions.

THE RULING (D165): **direction D, "Ledger, dark"** — B's visual language and
restraint, A's information architecture, C's warmth in the ground, DARK-FIRST
with light as the alternative theme. The founder's decisive line: "Dark =
primary Volyume identity, Light = alternative theme is stronger. And I'd make
the dark theme less 'Terminal' than A. Think: Linear x Things 3 x Apple x
high-end performance software rather than: Bloomberg x developer terminal."
Ground moves to a warm charcoal around `#111110`, so the contrast suite is
recomputed. Their own statement of the design law is recorded verbatim at plan
section 4a and is what a later stage is checked against.

The founder also changed three things and specified two screens: a number always
states its unit (no cryptic minimalism); a card means an OBJECT, so the lead's
"drop the cards" was wrong and the test is objecthood; and Today becomes the
centre of the product while Progress ends in a DECISION line ("that last thing
is the reason Volyume exists"). Both screens are specified in their own words at
plan section 4c.

CURRENT POSITION, 2026-09-17: **stages 1-4 are complete, landed and merged
to main** (main `cda29707` before today's landings). **The ledger is built as
specified (D184)** on the logger, the summary and exercise detail, hands-on,
landed `3002d2da` and on main (`e8c42f42`, four gates green: lint 0, tsc 0,
imports OK, 1328 suites / 20,763 tests); **the card sweep** -- stage 3's one unrun unit -- is landed
(`586da555`, D186; the agent was stopped by a chat interrupt and the lead
finished it hands-on); its tail on the four fenced files runs as a Sonnet
lane under D185. The board section
"APP-WIDE VISUAL REDESIGN (2026-09-14)" carries the per-stage detail with every
commit hash; read it with **D173-D184** (the last nine sections of
`DECISIONS-2026-07-09.md`). The walk to run on the next build is
`docs/design-redesign-2026-09-14/30-DEVICE-WALK.md` -- every lane's checklist
consolidated, kept accumulating on the founder's order (D181), with section K
(ED-safety) not optional. **No build has been started** (D181: "No build, keep
working"); when the founder gives the go, the Android workflow dispatches from
main and the walk is ready. Open for the founder's eye on device, not blocking:
walk step 21a (a done ledger figure is ink with a grey index, D184's one ruled
reading of the plan's "everything behind it grey"). Named and still open:
`ProfileAvatarMark`'s preset palette (D179), the selection-style migration as
its own unit (D176), the Community list-to-detail transition set (D182 section
3), the logger outline's amber top edge (founder device order 2026-08-22, a
founder call), and cloud migration 176 awaiting "run against production".

WHAT THE 2026-09-15 POSITION SAID, kept for the record: stages 1 and 2 complete,
stage 3 in progress, D173 the substitution table for the props sweep. Both previously held design questions are answered: the
founder delegated them ("You are to make the decisions on what brings the best
app") and the lead ruled both as **D170** -- the milestone moment survives
without its gold burst or reward haptic, and the macro ring survives without
its amber or its card.

BUILD STATE: Android run **3581** (workflow_dispatch from main, head
`5759b5dc`, 2026-09-15 09:34-09:56 UTC) is **green**. Run 3580 had failed three
minutes in, inside `Setup Android SDK`, with `Failed to find package 'tools'`:
`android-actions/setup-android` defaults its `packages` input to "tools
platform-tools" and Google has removed the legacy `tools` package from the SDK
repository. Nothing in the app caused it. The fix pins `packages:
'platform-tools'`. **3581 predates everything from `829c9f46` (Nutrition)
onwards**: the empty states, the props removal, the whole amber sweep, stage 4,
the Reduce Motion and recycled-row fixes, the ledger and the card sweep. Main
is more than twenty commits past its head. The founder chose no build on
2026-09-15 (D181); the offer stands whenever they want to walk it.

HELD OPENLY, needs a founder answer: the specified Progress screen makes
bodyweight the single largest element in the product and adds a headline
body-fat figure. That is ED-adjacent and Section 2 requires a stop rather than
an interpretation; the lead is not ruling it and not shipping a quiet reduction.
Plan section 10.1. Everything else builds meanwhile.

THE THREE ED ANSWERS (D166): Progress's loud thing is the DECISION, not
bodyweight; PHYSIQUE shows the scan's band and score, never a body-fat percent
(the scan's estimator is never persisted and the shipped copy says it is not a
body fat measurement); Today shows a non-scale signal, not a weekly kg delta.

THREE LEAD CORRECTIONS (D166): the ribbon cannot draw a planned rest day (no
scheduled-days concept, founder ruling 2026-08-03 with an absence guard) so it
is two states plus today; "five sites above 24px" undercounts (two via a type
role, nine more via raw tokens/literals); negative display tracking would
reverse D3, so tightening comes from the InterDisplay face instead.

STAGE 1 IS LANDED AND MERGED (`f9ec50c3`, `c168c353`): the warm charcoal ground
and warm ink with both hand-copied mirrors moved and every contrast assertion
re-run; `radius.control` with Button pointed at it plus a lint rule and all 16
raw radius literals fixed; `fontSize.hero`/`type.hero` on the InterDisplay
ExtraBold face already in the bundle (no new font -- Archivo was withdrawn under
D164); and three new components on the migrated-primitive pattern,
`BigNumber.js`, `WeekRibbon.js`, `LedgerRow.js`, with `src/lib/weekDays.js`
extracted so a shared component need not import from `components/community/`.
Guard: `src/__tests__/designDirectionD.guard.test.js`, 26 cases.

Worth knowing for the next session: `rollingNumber.guard.test.js` caught a real
design error in BigNumber's first draft (it wrapped the count-up behind an
`animate` flag, which would have made a component used everywhere a hole in an
ED allowlist of two). Animation was removed entirely. Two defects were fixed in
passing: `HomeLastSessionCard` hard-coded "kg lifted", and `LoggedSetRow`'s
frozen and live style halves disagreed about a border colour with the live half
winning. `docs/rules/styling.md` now carries the seven laws and no longer claims
the app uses system fonts.

STAGE 2: **TODAY IS LANDED AND MERGED** (`506cba31`). The session name is the
one loud element at `type.hero` through `BigNumber`, with the full "6 exercises
. 18 sets . about 52 min" meta line derived from rows already on the wire. All
THREE hero branches converted (the lead's own guard caught that two still
carried the 24px style). Four new sections as rows, not cards: Your week
(`WeekRibbon` over `computeConsistency`, no second week derivation), Nutrition,
Progress = total lifted this week (D167), Coach = the engine's real sentence.
Both safety-bearing sections fail CLOSED, and no third ED read was added
because the count is pinned at two deliberately. Guard:
`HomeScreen.todaySpec.guard.test.js`, 21 cases.

Rulings that unblocked it are **D167** (seven forks the recon lanes refused to
decide). Two things worth carrying forward: the nutrition block initially
pointed at a tab that does not exist, which no test would have caught; and
`EvidencePanel.js` had the same frozen-vs-live border disagreement as
`LoggedSetRow`, now fixed.

**PROGRESS IS LANDED AND MERGED** (`e5256195`). The decision is its loud
element through `BigNumber`, above the Answer Block that evidences it, read via
`readLatestDecision` and shown only for a genuinely checked-in week. The
state-J source guard that forbade the read was REPLACED by the mount coverage
it stood in for (three mounted cases, including an ED lockout replacing the
cheerful sentence). The weight trend graph arrives on the tab for the first
time: one smoothed line, no axes or fill, rate through `formatBodyWeightRate`.
Guard: `AnalyticsScreen.progressSpec.guard.test.js`, 16 cases.

**FOUR OF FIVE STAGE-2 SCREENS ARE LANDED.** Today (`506cba31`), Progress
(`e5256195`), the logger (`c2dcb04a`), the workout summary (`05f026d9`). Each
has exactly one loud element answering its own question: Today the session you
are about to do, Progress the coaching decision, the logger the working weight,
the summary how it went. Rulings: **D167** (seven stage-2 forks) and **D168**
(the logger and summary).

THE LOGGER WAS NEVER GATED -- the lead said it was and was wrong. The rest-timer
verdict pins it SMALL and law 1 wants it quiet, so they agree and nothing needed
asking. The ledger was REFUSED on the logger (D168 ruling 1) on the grounds
that its set sequence is an interactive workspace and a 48dp row would push the
input away. **SUPERSEDED 2026-09-17 (D184):** the founder ruled "Build it as
specified"; the height objection is met by a style override (36dp rows, 26dp
previews) and the ledger is on the logger, the summary and exercise detail.

**ONE THING IS OPEN AND MUST NOT BE RESOLVED QUIETLY:** the 50/100-session
milestone gold burst and reward haptic are a standing founder decision (D2) that
collides with law 5's "no celebratory animation and no reward haptics: that is
the ED-safety rule". The lead resolved it in NEITHER direction; the founder's
decision stands unchanged and `WorkoutSummaryScreen.summarySpec.guard.test.js`
pins it in place with a comment saying why. Asked 2026-09-15, unanswered.

NEXT (as of 2026-09-17, evening): land the card sweep's tail lane (four fenced
files), then the build is the founder's call -- the walk is ready. The 2026-09-15 "next" was Nutrition, then stages 3 and 4;
all of that is landed.
===============================================================================
## ★ 2026-09-14 — COMMUNITY LOOK AND FEEL: THE LAYOUT LAW FIXED AND GUARDED ★

Founder on two live screenshots: the alignment of the lines, the graph
under the wrong thing, "meant to look like the rest of the app". Cause:
Community's pages pay the app's gutter AND its rows paid it again, so
avatars sat at 32 under eyebrows at 16; dividers were the bright `border`
inset past each avatar (the treatment `SettingsPrimitives` calls "the
wireframe look"), with `CohortRow`'s inset varying with the sample count;
the strip centred eight weeks of bars under one cell and drew zero weeks
invisibly; a 24 dp avatar was a blob; the skeleton was a different shape
from the row. All fixed hands-on, with `27-LOOK-AND-FEEL-PASS.md` (CR-17,
D163) carrying the house rules Community now follows and the ruled fork on
empty states (the shared box stays for a screen-level empty; a section
empty is one quiet line). New guard
`src/__tests__/community.layout.guard.test.js`. The seven surfaces that
still wrapped a person in a card landed the same day (`8ea88c6`): one
person row everywhere, `ProfileCard` composing the meaning and
`PersonRow` owning the anatomy. Named as not done: `SectionLabel` versus
`Eyebrow` across eleven screens needs one product decision, and two
pre-existing bugs are reported on the board (Search groups refresh,
`DimensionRow` dead). Board section "COMMUNITY LOOK AND FEEL (2026-09-14)".
===============================================================================
## ★ 2026-09-13 (later) — COMMUNITY EARLY DAYS: THE HONEST COLD-START STATE LANDED ★

Founder order: simulated members at real gyms logging daily so Community
"appears used". Refused twice as a deception of real users; the founder
took the honest alternative. Spec `docs/communities-revamp-2026-09-10/
26-EARLY-DAYS-SPEC.md` (CR-16, D162). Landed on main (b8d46a1 (helpers and link builders), 3db5e46 (invite links end to end), 19c6860 (the early-days screens) and this record): the
Hub's first-here line and one-tap invite; a HOST row for the founder's
real profile (`COMMUNITY_HOST_HANDLE` = `allan`) with Follow; honest
cohort counts ("Just you so far", "You and N others"); group invite links
working end to end (`&t=`, Accept invite, the `g` web page, the `/g` app
link on both platforms); the real App Store id on the share pages. Review
(Opus): FIX FIRST, every finding landed (board section). Settled tree lint clean, 1310 suites / 20277 tests green (1 suite and 16 tests skipped, as before). Production proof with the
founder's two accounts: the real RPCs run as each account, follow / cohort counts / host card / group create, invite link, accept by token, leave, close all correct; one finding, migration 176 written (closed groups leave the lists), waits for the phrase; test rows removed. Device checklist: spec section 4. No
build started. Board section "COMMUNITY EARLY DAYS (2026-09-13)".
VERSION: 2.1.0 (founder order 2026-09-13, "bump the version as well as iOS
won't accept the one you have set now"; `app.json`, `package.json` and the
lock's root entry, as 6c5d080 did for 2.0.0; build numbers untouched: iOS is
EAS remote autoIncrement, Android is the workflow run number).
===============================================================================
## ★ 2026-09-13 — SENTRY TRIAGE: FIFTEEN ISSUES, THREE MECHANISMS FIXED, ALL RESOLVED ★

Founder order (chat): "Check sentry and resolve all issues. App is fine".
Fifteen unresolved issues in org `volyume` (region `https://de.sentry.io`)
read one by one; the two database-deferral issues broken down by scope
over 90 days before any fix was placed (ten catch sites, not one). Three
mechanisms landed on main (0e89d90 (VOLYUME-36), ca4915c (VOLYUME-2G / 2J), 5882d61 (VOLYUME-2P), 58c09ae (the test race) and this record): expected Community refusals are
breadcrumbs and the Join screen asks for groups only once a profile
exists (VOLYUME-36); a database open deferred before the device's first
unlock is MARKED by dbCrypto, recorded by `database.js`, stands the sync
cycle down (a fresh re-probe, never a stale flag), is filed as
information by `logSyncError` and, once for every catch site, by
`errorLog.logError`, and no longer shows the navigator's failure screen
(VOLYUME-2G / 2J); the workout upload warning carries the chunk's cause so
an offline cycle reads as all-network (VOLYUME-2P). Nine issues were
already fixed on main and three were deliberate; all fifteen resolved in
Sentry with the reason on the activity feed. Ruling D161 (register).
Settled tree lint clean, 1307 suites / 20206 tests green (1 suite and 16 tests skipped, as before). No build started. Board section "SENTRY TRIAGE
(2026-09-13)" carries the detail and the device checklist.
===============================================================================
## ★ 2026-09-10 — COMMUNITIES REVAMP: RESEARCH STAGE LANDED; BUILD GATED ON FOUNDER ANSWERS ★

Founder brief (chat): Community was spec'd on plan sharing, the wrong
foundation; it is for connecting (gym, age group, discipline, friends),
seeing each other's consistency and progress, encouragement; slick and
elite, one product; never explained as programme sharing. Branch
`claude/communities-feature-overhaul-68l923`, folder
`docs/communities-revamp-2026-09-10/` (README = map). Six read-only lanes
at Haiku/Sonnet: 01 recon (HEAD verified), 02 visual audit, 03 explanation
audit (eight wrong sites), 10 mechanisms, 11 safety (four tightenings,
no STOP), 12 look and feel.
Lead blueprint `20-BLUEPRINT.md` + rulings `40-DECISIONS.md` CR-01..CR-12
(register D155). Observed at HEAD: no amber fill in Community beyond the
three committing actions; the Hub stacks 7-9 blocks before the feed;
19 of 24 screens spin on first load; the progress strip hides on every
profile but your own. NEXT: founder answers Q1-Q8 (blueprint section
12); phase 0 Truth, then 1 Arrangement, 2 Cohorts (migration 170 part
A), 3 Ambient (part B); each green, merged to main, device-walked.
UPDATE (same day): founder delegated the eight forks ("best product for
all variety of users"); ruled in blueprint section 12 (CR-13). PHASE 0
LANDED and MERGED to main: copy and residue retired everywhere, a copy
guard, skeleton first loads on nineteen screens, group notification copy,
a touch-target fix. Settled tree: lint clean, 1266 suites / 19056 tests.
Phase 1 edit gate `21-PHASE1-SPEC.md`; lanes P1-A (components) and
P2-SQL (migration 170 part A, written not applied) dispatched; P1-B
(screens) follows P1-A. STOP carried: others' profile counters need 170.
PHASE 1 LANDED and MERGED to main (settled tree lint clean, 1276 suites /
19341 tests): seven flat row components, the Hub as one list (You line,
PEOPLE, GROUPS, ACTIVITY), cohort page, group page, profile and board
rebuilt, a presentation guard. Migration 170A hostile-reviewed (Opus, six
fixes, own guard), part A2 (cohort recent stories, group count alignment)
in flight; still NOT APPLIED. NEXT: P2-client, then a device walk from a
green Android build, then the founder's phrase for 170.
PHASE 2 LANDED and MERGED to main (clean-worktree run: lint clean, 1280
suites green, one load-induced 30 ms threshold flake in
exerciseFuzzySearch that passes alone). Migration 170 now carries A, A2
and B, all hostile-reviewed (Opus), still NOT APPLIED. Phase 3 client in
flight to `23-PHASE3-SPEC.md`. Order of founder actions after phase 3
lands: "run against production" for 170, then one Android build from
main, then the phase 2 and 3 device walks from chat.
PHASE 3 LANDED and MERGED to main (lint clean, 1284 suites / 19650 tests
on a clean worktree). Migration 170 apply: founder phrase given, run #11
failed HTTP 401 on the repo's Supabase token before any statement;
founder: "You have the connector"; the lead APPLIED 170 (A, A2, B)
through the Supabase MCP connection under a checksum protocol (record:
`supabase/README.md` 170 status block) and redeployed `community-notify`
as v3 (deployed source identical to the repo). Founder 2026-09-11: "No
walk needed continue". PHASE 4 LANDED and MERGED to main (b5b7df8): the
count-only "N friends trained today" widget line (edit gate
`24-PHASE4-SPEC.md`, CR-14), lead-reviewed with a no-fetch-under-the-gate
rule added; settled tree lint clean, 1287 suites green after the 170
guard moved to the applied wording. Android build #3576 dispatched from
main (`eba113d`) 2026-09-11 05:59 UTC. Fresh-eyes review (Opus) of
phase 4: FIX FIRST, ten findings, eight fixed and landed (including a
pre-existing iOS widget decode failure without an active plan); finding
9 becomes migration 171 (count-only RPC, written 3bd68dc, review in
flight), founder-gated. #3576 SUCCEEDED but predates the fixes; a second
build needs the founder's go. Founder ruling: the token is not rotated; the connector is the cloud route, never ask again.
2026-09-11 (later): founder-reported blank-workout defect fixed
(ff693b4); founder decision A built and landed as D156, the quick
session as an equipment inventory over the real corpus (46961f5);
the fresh-eyes review of Community phases 0 to 3 ran (FIX FIRST), its
blocker landed (997b5cd), the fix lane for the rest in flight;
migrations 171 and 172 written and guarded, waiting on the founder's
phrase as one batch. Later the same day: the quick session was
reviewed (FIX FIRST) and its fixes landed; every Community review
finding landed (1ec8262) and the client half of 172 landed (3b27383);
settled tree 1292 suites / 19954 tests green. Then: founder phrase
given; 171 + 172 APPLIED 2026-09-11 13:00 UTC through the connector;
the widget count RPC switch landed; the strip's PR cell is live; ruling
B (D157) keeps the streak in Community. Open: nothing on the lead side
for these campaigns; the founder builds when they choose ("I'll build
when all is done"). Board sections carry the detail.
2026-09-11 (evening): two founder task cards landed (board section
"FOUNDER TASK CARDS"): one shared equipment answer list for first run
and Adjust training with the kit answers behaving identically on both
(89454f9; settled tree 1293 suites / 19978 tests), then the travel-mode
doc and comment hygiene (this commit). NEW FOUNDER ORDER (chat): gym
selection at onboarding passed through to Community; a Community
account created automatically from the username / email local part;
auto-joined to their gym at onboarding; handle and display name
changeable. Recon landed; lead spec `docs/communities-revamp-2026-09-10/
25-ONBOARDING-COMMUNITY-SPEC.md` (CR-15, D158); migration 173 written,
hostile-reviewed and fixed, NOT applied (gated on founder Q2 and the
phrase; apply before the next build); step 5 "Your gym" and the lib
lane landed and merged (four commits from 7d12d75), then the Opus
fresh-eyes review's blocker and fixes landed on top (the queued join's
expiry, the double gap line, an existing member's gym, the minor step
count, the privacy guard now forbidding `email` in Community code);
settled tree 1297 suites / 20092 tests. Founder questions Q1 to Q5
delivered in chat (consent shape, handle from the email local part, the
minor check failing open, the rules-version parity finding, the goal
setup screen's equipment list). FOUNDER (later): "answer all the
questions yourself based entirely on what brings the best app ... Also
run against production." RULED D159 (register): Q1 A explicit one-tap
join; Q2 handle name-first, email only as leading letters last (173
amended); Q3 the under-18 check fails closed (174) with the client
pushing the body profile row first and never creating without it; Q4
rules version 3 (174); Q5 the goal-setup screen shares the eight
answers with the library route (built hands-on after the Sonnet lane
hit the session limit). Opus hostile review OJ-REV-SQL-2: FIX FIRST,
eleven findings, all landed (board). 174 then 173 APPLIED 2026-09-11
22:34 UTC through the connector under the checksum protocol (record:
`supabase/README.md`). No build started. Board section carries the
detail. 2026-09-12: the founder asked whether Community was done; the
lead found a live exposure it had created (174's version 3 against an
exact-equality gate while every Community build on the founder's own
devices sends 2; the store apps get Community with the next published
build), rolled the
version back to 2 as a stopgap, and on the founder's order ("just finish
everything so it is ready when I build ... decisions ... make them in
what brings the best product") ruled D160: migration 175 (tolerant gate,
version accepted stored, 3 restored in the same transaction), the rules
screen's update prompt, image upload ruled not built, review notes N1
and N9 built and N7 accepted, the older board headings corrected. 175
hostile-reviewed (OJ-REV-SQL-3: APPLY, two hardening notes taken; the
client's two FIX FIRST items landed) and then applied through the
connector; the `supabase/README.md` 175 status block is the live record
of whether that apply has happened. The founder builds from main and
updates the store apps when they choose.
===============================================================================
## ★ 2026-09-07 — COMMUNITY: AUDIT, GAP CLOSURE, PROGRAMME-SHARING REMOVED, PROGRESS BOARDS AND GROUPS; CLOUD LIVE ★

Latest: founder redirected Community to progress and consistency (sessions,
weeks in a row; never weight), programme sharing removed, user groups
added. Decisions `docs/community-product-audit-2026-09-07/40-GAP-CLOSURE.md`,
design `60-DESIGN-PROGRESS-COMMUNITY.md`, research 50-52, recon 51.
Production: 160-163 + gym seed applied (workflow `apply-named-sql.yml`
over the Management API), functions deployed, 164 + 165 applied after
the final merge. Settled tree lint/tsc clean, 1263 suites / 18925 tests.
NEXT: founder build go; pipeline re-run with sportscotland; device walk.


Branch `claude/community-product-audit-m50z2y`. Folder
`docs/community-product-audit-2026-09-07/` (README = map). Ten
read-only evidence lanes (01-10) landed; lead judgement `20-JUDGEMENT.md`
rules: cloud 160-162 unapplied is the governing fact; place is a
string and doors do not combine (the real discovery gaps); the gym
directory is the unmatched asset once selection is universal and the
finder can widen by distance; P0-A..F, P1, P2, Future, Reject listed.
Spec `30-IMPLEMENTATION.md` section 1 is the edit gate for lanes S1
(migration 163), S2 (finder + Join step + place picker), S3 (Find people
filters + fixes). Founder orders in chat: lowest adequate agent tier;
distance band always visible 5/10/25/50 miles. Founder "yes to all" on
expo-location (~19.0.8, approximate, explicit tap, never stored) and
the guard amendment; both applied by the lead. sportscotland WFS access
delivered (key outside the repo); register analysis `11`, ruling GD-27. All four
lanes landed after lead review (S3/S4 resumed after the 11:00 UTC rate
limit). Settled tree: lint clean, tsc clean, 1256 suites / 18676 tests.
Closing record `30-IMPLEMENTATION.md` section 3. MERGED to main. Founder
said "run against production" for the migrations (batch 160-163 + gym
seed + the two Community functions); apply record in `supabase/README`.
NEXT: pipeline re-run with sportscotland (fresh raw acquisition, ids
stable by construction), coverage report before any re-seed; device walk
from a green build.
===============================================================================
## ★ 2026-09-07 — COMMUNITY VISUAL REFINEMENT (founder prompt 1) ★

Visual only. Evidence `docs/social-discovery-2026-09-06/80-VISUAL-
INVENTORY.md` (no hex, no hand-rolled amber fills; the weight came from
application, not tokens). Rulings V1..V20 plus V3a/V4a/V7a/V8a in
`81-VISUAL-RULINGS.md` (the edit-gate spec). Landed a5aab73 + fac2451:
one amber fill per journey; small trailing actions in cards, rows,
heroes and sheets; Chip rows replace the amber segmented control in
Community; neutral rings on unselected avatar presets (shared mark, so
the Athlete profile follows); compact PrivacyReceipt with the full list
one tap away; Privacy as SettingRows; shared MenuSheet and ComposerInput;
people cards carry one trailing action; stories lead with training
facts. Lead render review of seven surfaces in
`render-visual-2026-09-07/`. Behaviour, privacy, data and navigation
unchanged (product review 73 findings 6 to 10 still open for the
separate audit the founder named). NEXT: merge to main after the
settled-tree run; founder build go.
===============================================================================
## ★ 2026-09-07 — COMMUNITY DISCOVERY (campaign 2) LANDED; UK GYM DATABASE BUILT; both on branch, merge pending ★

Branch `claude/volyume-social-discovery-h7dknu`. Campaign 2 (discovery,
connections, messaging): spec `docs/social-discovery-2026-09-06/
70-DISCOVERY-BLUEPRINT.md`, rulings SD-20..SD-32 in `40-DECISIONS.md`,
security review `72` and product review `73` fixed (6fe42da, 847167c),
records `50-VERIFICATION.md` and `60-FINAL-REPORT.md` campaign 2
sections (9b72a0c). Gym database: folder `docs/gym-database-2026-09-06/`
(README = map). Rulings GD-01..GD-26 in `20-BLUEPRINT.md`; the lead
audited each of four pipeline builds by sampling and ruled GD-18..GD-26
on what was observed (names, corroboration, hierarchy, matching, review
tiers, repository hygiene, name bounds, town casing, operator-feed
absence). Landed: pipeline `scripts/gyms/` + `data/gyms/*.gz` (46,817
venues; Volt Gym Burscough and PureGym Motherwell present), migration
162 (WRITTEN NOT APPLIED) with the twenty findings of security review
`35` fixed (f09c612), app side (`src/lib/gyms`, GymPicker,
CommunityGymAddScreen, profile/Join wiring, confirm and report rows;
7ca3b76). Full tree at 3a3c4ce: lint 0, tsc 0, 1245 suites / 17709
tests. IN FLIGHT at 06:00 UTC: Opus re-review of 162 (append to `35`;
brief: re-run probes 1-9, 11-14, 16, 18; compare the three re-issued
Community functions with their 161 bodies; check the 120/min read rail;
fresh verdict line) and Sonnet records `30`/`40`/`50`. NEXT: land both,
merge to main (reset local main to origin/main first), push; founder
items in `docs/TASKBOARD.md` section 3 (gym block: apply batch on the
phrase, expo-location decision, sportscotland feed).
===============================================================================
## ★ 2026-09-06 — COMMUNITY REPLACES PARTNERS (social / discovery / sharing) ★

Founder brief (in chat): one autonomous end-to-end task to replace
Partners with a real social, discovery, community and sharing ecosystem.
Campaign folder `docs/social-discovery-2026-09-06/` (README = document
map; `40-DECISIONS.md` SD-01..SD-16 plus build-time rulings;
`30-BLUEPRINT.md` = the spec; `60-FINAL-REPORT.md` = the report;
`50-VERIFICATION.md` = tails + device checklist). What landed: Community
(Following + Discover) off the Today header, Coach row, Train row and
every share surface; profiles with chosen facts and a separate consent
row; follow graph with requests; card-based training stories from real
logged data; versioned programme snapshots (structure only) with Use
as-is and a deterministic, explained Adapt for me; search, suggestions
with reasons, dimension pages (style, programme, gym, area); report,
block, mute, auto-hide, moderator queue with audit log; two budgeted push
categories; deep links `community`, `u`, `p`, `s`; static link pages on
volyume.app; safety records in `docs/community-safety/`. Partners is
RETIRED (SD-03): code removed, cloud untouched, active pairs become
mutual follows on join, old links land on Community. Cloud migration 160
and the two functions are WRITTEN, NOT APPLIED (founder gate). Founder
actions: TASKBOARD.md section 3.
===============================================================================
## ★ 2026-09-06 — SENTRY FOLLOW-THROUGH: SEED RACE (VOLYUME-28) AND NEW-FAMILY REACHABILITY (on main) ★

Founder brief (in chat): the iOS 1.3.5+64 build raised "exercise not
found" x90 and the kettlebell library plans were missing stations;
"check for kettlebell ... probably on the engine and plan builder too.
Check all the new ones". Cause of the library gap: the routine seed
raced the corpus top-up on an existing install. Landed: one awaited seed
chain (`runExerciseSeedChain`, `exercisesReady`), library plans repair
their own gaps (`repairLibraryPlans`, seed key v17, incomplete flag).
Then an Opus audit of every new family on every surface, lead-reviewed:
F-21 (79 rows had no picker chip; Landmine, Suspension, Other added and
pinned against the corpus), F-22 (six banded barbell lifts classed as
band; fixed, rederive key v7), F-23 ruled D154 (ordinary generation
never picks kettlebells by the C16 tiers; the kit-named path fills 9/9;
no tier change; founder fork = an equipment inventory). Record:
`docs/final-certification-2026-09-05/07-FINDINGS.md` F-21..F-23 and the
reachability table; board block "NEW-FAMILY REACHABILITY". Founder
actions: TASKBOARD section 3 plus the board's Sentry block (Play
internal-testing upload of the codec build, iOS rebuild before
submitting 1.3.5).

===============================================================================
## ★ 2026-09-05 — FINAL WHOLE-PRODUCT CERTIFICATION (COMPLETE, on main) ★

Founder brief (in chat): one autonomous adversarial certification of the
whole product. Campaign folder `docs/final-certification-2026-09-05/`
(README = document map; `07-FINDINGS.md` = every ruling F-01..F-20 with
evidence; register D152). Landed and on main: the injuries / limitations
feature renamed "Injuries & limitations" with truthful readback (D152,
founder: "injury" and "disability" may be used freely); the P0
library-plan copy path that dropped circuit structure and tags; five
navigation dead ends; search ranking and alias repair; kettlebell bell
ladder; ballistic-aware insights; two band library plans; Methodology
truth. Also landed: circuit logger semantics, Today week-complete and
block-finished states, style-aware capability substitutes, kettlebell
and band equipment routes with style locks on both rebuild screens, and
the five final-pass fixes. Certification: `10-CERTIFICATION.md`
(CERTIFIED with three qualifications: store listings to re-paste, the
Article 9 founder-debug line, device-only visual review). Founder
device checklist: `DEVICE-CHECKLIST.md`. No build dispatched.

===============================================================================
## ★ 2026-09-05 — EXERCISE LIST ROW, EXERCISE SHEET, INSTRUCTION CONTRACT (D151) ★

Founder brief (in chat). The outline's current row is a tonal surface2
band with the amber dot and a white set count (the full-row amber tint is
gone); the exercise sheet shows "Back · Cable" from the display labels
and renders the corpus instructions as Setup / Execution / Watch with a
"Plan note" above when the routine carries one; the adjusted/eased box is
tonal. Instructions: every corpus entry now carries structured
`setup` / `execution` / optional `watch` under the shared contract
`src/lib/exerciseCorpus/instructionContract.js` (validator rule 10 + Jest
mirror read the same module); the `cue` column is derived; the 545-entry
hand-written FORM_TIPS map is RETIRED; the detail screen's duplicate cue
card is gone; `METADATA_REDERIVE_KEY` is v4. Audit: `scripts/exercise-
library/audit-instructions.mjs` (report in the campaign `data/`
folder); family rewrites by Opus agents against `INSTRUCTION-BRIEF.md`
with lead sample review. Register: D151. Device checklist on the board.

===============================================================================
## ★ 2026-09-05 — LIVE PR CALLOUT RESTYLED (D150); LOG SET TROPHY RETIRED ★

Founder brief (in chat): the "Record set if you hit this" row under the
weight/reps controls was the one element below the active-set card's
standard. Same place, same workflow; new treatment and copy. The callout
now shares the Last session strip's shell (surface2, hairline, radius.md,
spacing.md inset, 36 dp), carries one small amber trophy, a white `label`
headline "New PR if you complete this set" and one soft-grey line per
record in the pattern "<what> · Previous best <number>". The trophy on
the Log set button is retired (one place says a PR is on). Files:
`src/lib/workoutRecordLine.js`, `src/components/SetEntry.js`,
`src/screens/ActiveWorkoutScreen.js`, tests alongside. Register: D150.
Device checklist on the board.

===============================================================================
## ★ 2026-09-05 — EXERCISE LIBRARY & ALTERNATIVE TRAINING EXPANSION (campaign, landing) ★

Founder brief (one autonomous end-to-end task). Campaign folder
`docs/exercise-library-expansion-2026-09-05/` (README = document map;
`05-DECISIONS.md` EL-1 to EL-25 = every ruling with rationale;
`10-VERIFICATION.md` = performance figures + device checklist). State at
this banner: corpus moved to `src/lib/exerciseCorpus/` (structured, one
module per family, guard `scripts/exercise-library/validate-corpus.mjs`
+ Jest mirror); 552 -> 918 live canonical rows (21 retired into
survivors with history merged by the top-up; 6 template-scaffolding rows
folded in), every row with aliases, tier, demands, adapted setup and an
original cue; circuits as a named superset group with rounds and round
rest; `workout_sets.evidence_class` with EL-7 consumer exclusions; five
kettlebell and three circuit library plans in style pools with
style-constrained swaps; picker ranking with aliases and recent/staple
sections; custom-exercise delete and existing-match suggestion. Two
cloud migrations WRITTEN, NOT APPLIED (158, 159; push omits the columns
behind `CIRCUIT_SYNC_COLUMNS_ENABLED`). Full regression and closure
follow on the campaign branch, then merge to main.

===============================================================================
## ★ 2026-09-05 — NO SPLASH SCREEN (D149); 1.3.4 BUMPED ★

Founder order: straight into Welcome. The native launch frame is now a
plain charcoal frame (transparent expo-splash-screen image), the 1.6 s
first-run "brand hold" in RootNavigator is gone, the wordmark splash
assets are deleted, and a VERIFIED fresh install (no owner marker, no
stored auth session; `classifyFreshInstall`) opens on Welcome at the
first frame while the database opens behind it. The OS frame itself
cannot be removed (D149 records the platform facts). Version bumped to 1.3.4 for the next iOS build on
the founder's ask. No build dispatched; the founder must create 1.3.4 in
App Store Connect and give the go for the build.

===============================================================================
## ★ 2026-09-04 — ACTION HIERARCHY: AMBER IS ACCENT (D148); ALSO D146, D147 LANDED ★

Founder brief: orange was doing "brand accent" and "this is a button" at
once. `Button.js` now has five tiers (emphatic amber fill for one
decisive action per journey; the default is a raised charcoal surface
with a hairline and an amber icon; secondary flat; tertiary tint;
icon-FAB). Hand-rolled amber fills migrated; Partner action pill and
favoured channel tinted; in-app splash is a bare background. Coach root
(YouScreen) was already at the bar and is unchanged. Exceptions kept
amber (AppAlert confirm, Article 9 CTA, coach ED lockout CTA, Nutrition
Calculate, every selection/state use) are listed in D148 with the
contrast figures. Guard: `Button.hierarchy.guard.test.js`. Earlier the
same day: D146 (wizard points at what is missing) and D147 (plan
generation card never moves; See my plan lands on Train); 1.3.3 bumped
for iOS. No build dispatched (founder's call, Section 4 rule).

===============================================================================
## ★ 2026-09-04 — PREMIUM FIRST LAUNCH: WELCOME + CREATE ACCOUNT (D145) ★

Founder spec (in chat, 2026-09-04) after the D144 welcome failed on
device. Welcome: small mark, benefit headline at the display face / h2
size, one support line, three REAL product captures as the hero (sized
from the free height, centred between spacers), "Completely free · No
ads", Get started, text sign-in. Create Account: no watermark, no
tagline, no dividers; left-aligned heading, one line, Google, email,
text actions, one trust line. Rendered for review (artifact link in
D145). Board entry carries the device checklist. Record: D145.

===============================================================================
## ★ 2026-09-04 — FIRST LAUNCH REDESIGNED (D145): PRODUCT-LED WELCOME, AUTH AS A SHEET ★

Founder spec and three device verdicts in one day. Welcome (approved):
wordmark, benefit headline, one line, three real captures as the hero,
free line, Get started, text sign-in. Authentication: a bottom sheet
over Welcome (`components/auth/AuthSheet.js`, all former LoginScreen
logic moved verbatim); the Login route renders Welcome with the sheet
open. Rendered for review; record D145 (three passes, with what was
rejected and why). Board entry carries the checklist. No Android build
dispatched; founder's call.

===============================================================================
## ★ 2026-09-04 — FIRST SCREEN REBUILT, TAGLINE RETIRED (D144) ★

Founder device verdict on build 3564: "Less thinking. More lifting." is the
clipped slogan copy the voice rules ban; the welcome sizes were mismatched;
the mocked example week looked bad. The tagline is retired everywhere
(one constant, `src/lib/brand.js`: "Your plan adjusts to what you log."),
the mock-up is gone, the welcome is wordmark, h2 headline, one sentence,
CTA. Founder scoped the rule the same day: it bans slogan fragment pairs
only; status-label-then-sentence copy (block dots line, recovery lines) is
fine and a rewrite of it was reverted. Record: D144.

===============================================================================
## ★ 2026-09-04 — FRESH-INSTALL INCIDENT FIXED (D143); FOUNDER CONFIRMATION PENDING ★

Fresh installs since the 2026-09-03 morning build failed on both
platforms. Android: the packaged SQLite library had no SQLCipher, and the
09-01 fail-closed open refused the database (Sentry VOLYUME-33). iOS: the
09-01 residue check refused the install's own pre-migration snapshot.
Fixed on main `9a2e6cfe`: codec pinned on in the expo-sqlite build script
plus a binary gate that fails any build without it; migration snapshots
pass the residue check. Android build 3564 green on every gate. iOS build
NOT started: founder's explicit go required (costs money). Board entry
carries the checklist and the artefact run. Open: why Gradle evaluated the
flag false in builds 3559 to 3563 (not established; moot under the pin).

===============================================================================
## ★ 2026-09-04 — BOUNDED TRAINING HORIZON + WELCOME-BACK NOTE (D142) ★

Founder chose C on the D141 question. The training reminder is a bounded
eight-week run of dated one-shots (capped at 28), and a new return_nudge
category lays one calm push 21 days ahead, re-laid on every open, so it
fires only after genuine absence. Contract: NOTIFICATIONS_LOCKED D142
addendum; record: D142; board entry with the device checklist. Also this
day: migrations 156 and 157 applied to production on the exact phrase;
155 blocked on a client fix (README status block).

===============================================================================
## ★ 2026-09-04 — TOP-TEN IMPROVEMENT PASS LANDED (D141) ★

Three read-only audit lanes (first launch, retention, reliability), ten
ranked improvements to what exists, all built: bounded sign-in and boot,
busy state on the first tap, destructive actions that never fail
silently, the block-finished push wired, the coach badge until viewed,
launch-time training-schedule refresh, visible sync give-ups, reminder
discoverability, first-run polish. Record: D141; board entry with the
device checklist; one open founder question (training reminder horizon).

===============================================================================
## ★ 2026-09-03 — KEEP THE BLOCK ACROSS AN EXERCISE-PRESERVING REBUILD (D140) ★

Founder answered the D139 question "Yes": a days-per-week change that
keeps every exercise keeps the running block. Built as one pure rule
(`planDiff.keepsBlockOnRebuild`) read by the preview sheet and the
commit, a mesocycle-free activation writer, and a fixed recovery-week
dialogue. Record: D140; board entry with the device checklist.

===============================================================================
## ★ 2026-09-03 — PROGRAMME CREATION & PLANNING MASTERPASS LANDED (D139) ★

Founder order: make the deterministic programme engine feel simple.
Three discovery lanes, three implementation packages. Record: D139;
board entry with the device checklist and one open founder question
(keep the block across a days-only change).

===============================================================================
## ★ 2026-09-03 — NUTRITION EXPERIENCE MASTERPASS LANDED (D138) ★

Founder order: the daily food path. Four discovery lanes (experience
audit, search plumbing, meal-planning evidence law, competitor
logging-speed research), three implementation packages. Record: D138;
board entry "NUTRITION EXPERIENCE MASTERPASS" with the device checklist.

===============================================================================
## ★ 2026-09-03 — VOLYUME IS A COMPLETE FREE PRODUCT; FIRST LAUNCH REBUILT (D137) ★

Founder decision: fully free, no trial, no Free/Pro split. One flag
(`FULL_ACCESS_FOR_ALL`, proGate.js) clamps every tier write; the payments
barrel is the dormant boundary; consent no longer starts the cascade;
guards and tier routing removed; free branches removed from every screen;
first screen rebuilt as an example week; account step OAuth-first. Full
record: DECISIONS D137; board entry "FREE PRODUCT + FIRST LAUNCH" with the
device checklist and founder-side follow-ups (store consoles, live site,
migrations 156 and 157). CLAUDE.md updated.

===============================================================================
## ★ 2026-09-03 — FIRST 14 DAYS / ACTIVATION PASS LANDED (D136) ★

Founder order: the first fourteen days, install → account → setup →
first workout → return → first coaching payoff. Four discovery lanes,
lead verification, four implementation packages, landed on main.
Rulings and the open founder question (the quiz-first flag) in DECISIONS
D136; board entry with the device checklist in `docs/TASKBOARD.md`
"FIRST 14 DAYS / ACTIVATION PASS". Cloud migration `migrate_156` written,
NOT applied. Rendered inspection was not possible in the session
container; the founder's device walk is the visual check.

===============================================================================
## ★ 2026-09-03 — ONE PRODUCT COHERENCE PASS LANDED (D135) ★

Founder order: one autonomous pass to make the CURRENT app feel like one
product. Four read-only discovery lanes (navigation, visual system,
journeys, language/state), lead verification of every claim built on,
then three implementation packages. Landed on main. Rulings and the
deliberately-unchanged list with reasons: DECISIONS D135. Board entry
(with the device checklist and recorded follow-ups): `docs/TASKBOARD.md`
"ONE PRODUCT COHERENCE PASS". Gates at landing: lint clean, 1135 suites /
15644 tests passing. Rendered inspection was not possible in the session
container; the founder's device walk is the visual check.

===============================================================================
## ★ 2026-08-30 — CC33 CLOSED (ROUNDS 1–19 + THE CENSUS, D132); DEVICE WALK IS THE ONLY OPEN ITEM ★

All five S4 waves are built and merged; the campaign is in the
scorecard's adversarial review loop (SCORECARD.md, 93 rows + X1/X2:
each round attacks every row, every broken claim becomes a work item,
the review re-runs until the attack fails). Rounds 1–19 have run;
every actionable finding was closed same-day at mechanism level —
rulings D113 through D129, each later round also correcting any
earlier ruling's claim it proved false (D115 corrects D114, D117
corrects D116, D118 corrects D117, D119 corrects D118's blast radii,
D120 corrects D119's and rules the hold-union fork, D121 REVERTS
D120's ruling 9, D122 corrects D121's rulings 1 and 2, D123 corrects
D122's rulings 2 and 3, D124 corrects D123's rulings 1 and 2, D125
corrects D124's rulings 2 and 3, D126 corrects D125's rulings 1 and
5, D127 corrects D126's rulings 1, 2 and 5, D128 corrects D127's
rulings 3 and 4, D130 corrects D129's rulings 1, 4 and 6 — the
long-running chains each ended by extraction
to a driven mechanism (slot identity → the store chokepoint; the
notice ranking → constraintNoticeKind, now consumed by BOTH its
surfaces; the sided-union phrasing → sidedUnionShape, all three named
branches); the round-by-round trajectory is
12→7→5→4→9→6→6→4→1→3→4→5→4→3→2→3→1→2 roots; round 18's two are the
round-17 closures themselves, each landing one layer short —
readiness tested presence where the break was readability, and the
rebuild ranking rode a proxy term).
Pinning, stated precisely (round 6 called
out the earlier wording as broader than the pins): the engine and seam
closures carry DRIVEN pins through the real entry points — since round
6, through the REAL composed senior question; the screen-render halves
are source-level guards per the screens' own established convention,
each suite's header saying so. Live position and per-round detail: the
CC33 entry in `docs/TASKBOARD.md` (single live task source). THE LOOP IS STOPPED at round 19 by FOUNDER DECISION (D131 ruling 6:
nineteen rounds called ridiculous, 75% of the week's usage consumed).
Round 20 was NOT dispatched, and this is not a clean round — the
scorecard's "undeniable" bar is NOT met and must never be claimed.
The root trajectory (12,7,5,4,9,6,6,4,1,3,4,5,4,3,2,3,1,2,4) was not
converging to zero: rounds 10–19 were largely closures landing one
layer short, and rounds 18 and 19 each found defects the previous
round's fix created or widened. Every finding raised was closed at
mechanism level with pins over a green tree; round 19's own closures
are unreviewed. CC33 IS CLOSED on the census criterion (D132): the four recurring
defect classes are now closed by ENUMERATION over every site in the
tree, not by sampling, and the census fails by default on any new
unclassified consumer - so the loop has a terminating condition it
never had. NEXT, founder-gated: the device walk (checklist delivered
in chat). X1 = NO and X2 = pending; reopening CC33 is a founder call,
and the honest trigger is the device walk finding something, not
another review round.

===============================================================================
## ★ 2026-08-28 — CC33 INJURY/DISABILITY AUDIT COMPLETE, DESIGN RULED (D112); S4 BUILD WAVES NEXT ★

Founder order 2026-08-28 (two directives: adversarial review of the
injury/disability configuration; then end-to-end trace of every setting
through generation, existing plans, selection, swaps, active workouts,
coaching, block transitions and future generation — audit first, then
one coherent capability). Campaign folder:
`docs/injury-disability-audit-2026-08-28/` — AUDIT-SPEC.md (matrix +
severities), four banked evidence lanes (S1 surface inventory, S1
research evidence, S2-T1 generation trace 27 findings, S2-T2 live trace
33 findings, both lead-verified), FINDINGS.md (verdict: all five founder
beliefs CONFIRMED; four S1 not-honoured defects — T1-01 volume ceilings
never enforced, T1-03 baseline+installed plan inert, T2-01 promotion
silently reverts substitutions, T2-02 allowances ignored beyond the
picker; six structural causes; 60-finding roll-up with wave map), and
DESIGN-RULING.md (D112: "temporary is an overlay; permanent is the
document"; rulings CC33-R1..R8; five-wave S4 plan — W1/W2/W5 lead
hands-on, W3/W4 Sonnet pairs; §25 suspension built with migrate_152
WRITTEN-not-applied, founder phrase required). T2's migration question
CLOSED: 145–149+151 confirmed live (README record + read-only
production column check); the contrary comments at database.js:2703 and
sync/tables/capabilityConstraints.js:9 are stale (fix queued W4).
Position on entering S4: W1 (honour core) is the lead's first build.
Board: CC33 entry, section 1. Everything through S3 merged to main.

===============================================================================
## ★ 2026-08-21 — CAPABILITY WORKSTREAM CC25–CC32 + GAP CLOSURE: COMPLETE, ON MAIN ★

The whole capability/disability-inclusion workstream is CLOSED and
merged: architecture (CC25), foundations (CC26), execution bundles 1
(CC27–29) and 2 (CC30–32), and the founder's final gap-closure order
(2026-08-21, banked at `docs/capability-campaign-25-2026-08-20/
GAP-CLOSURE-ORDER-2026-08-21.md`). Gap closure shipped: the Training
considerations directory (20 condition + 20 injury stateless knowledge
profiles + OTHER path, live-verified citations), the eleventh demand
axis (weight_bearing_hands, migrate_151 now applied in production), full
library tagging (nine axes 100%), five new family plans (library at 16
capability families, seed v14), the adapted-setup layer (29 rich entries plus class-level defaults
covering all 220 materially-needing exercises, reconciliation GC-D11),
the directory-wide scenario matrix + nine movement fixtures, and the
truth pass (registry, marketing matrix 8-status ladder,
REAL-DISABLED-USER-VALIDATED = NO). Final gate: lint green, ONE full
suite green (1033 suites / 13,929 tests), merged to main. Records:
`GAP-CLOSURE-TRACKER.md`, `ORIGINAL-SPEC-TRACEABILITY.md`,
`COST-GOVERNANCE-LEDGER.md` in the campaign folder. Founder-side
actions: `FOUNDER-ACTION-PACK.md`. CORRECTED 2026-08-21 by the
founder's no-outside-party law (GC-D12): counsel, clinical review and
disabled-user recruitment are CLOSED INTERNALLY (rulings in the two
former packs); migrate_150 RETIRED (capability telemetry removed
client-side under the Q4 ruling). Remaining founder actions are
production/device/credential only. Migrations 145-149 + 151 were then
APPLIED AND VERIFIED on the founder's phrase (2026-08-21, README batch
block; 150 retired/skipped). Remaining: iOS profile delete; device
walks. No new campaign was opened.

===============================================================================
## ★ 2026-08-20 — CAPABILITY CAMPAIGN 25 (CC25): ARCHITECTURE COMPLETE, ON MAIN ★

The capability/disability-inclusion workstream (founder master brief +
Amendment 1, 2026-08-20) completed its architecture campaign under the
same-day cost-governance order. Everything lives in
`docs/capability-campaign-25-2026-08-20/`: ARCHITECTURE.md (incl. §33
red-team revisions), DECISION-REGISTER.md (laws CAP-1..22, decisions,
rejections, CLIN/LEG/founder registers), ROADMAP-CC26-PLUS.md (CC26-32
+ Amendment deliverables), STATUS/COST ledgers, 8 audits, 6 research
reports, 2 red-team reports. Gate passed; board entry updated;
**next session begins CC26 (capability foundations) from the roadmap.**
Founder-side asks are on the board (CC-F1/2/6/8, Checkpoint A prompts,
PD-1..9 triage).

===============================================================================
## ★ FRESH SESSION START HERE (2026-08-13, after Campaign 15) ★

**Campaigns 1-15 are CLOSED. Main is `0f7f0775`** (merge commit "Merge
Campaign 15: cross-device, reinstall and recovery closeout"). Gates:
`npm run lint` clean, identity invariant clean, full suite green on the
FIRST run - 875 suites, 11,142 tests, zero failures, and neither known
flake fired.

**Campaign 15 covered cross-device, reinstall, backup/restore, offline
recovery and state rehydration. What changed, and what was only proven:**

1. **partner-cheer deploy: STILL BLOCKED**, and now for a precise reason -
   the Supabase connector is authorised at org level but toggled OFF for
   the chat, so no Supabase tool loads and there is no CLI in the
   environment either. TASKBOARD section 3 carries the command and the
   verification steps. NO migration is outstanding for it.
2. **adaptation_events restore was ALREADY correct** (Campaign 8 Work 4
   pointed it at the authoritative table). Verified end to end rather than
   taken on trust, and now pinned THROUGH the live readers: the Engine Log
   and the session engine share `getRecentAdaptationEvents`, and restored
   revert memory and same-week caps really do suppress an add the engine
   would otherwise make.
3. **Mature-athlete reinstall equivalence** is proven by running the real
   `buildSeedRangesForNextBlock` on an established account and on the same
   rows restored through the real appliers, comparing whole maps.
4. **Sync ownership ruled** for the two keys C14 left conservative. Both
   STAY, for different reasons (split ownership vs incomplete dedicated
   carrier). The trace found a real defect: the per-day pattern was
   unanchored and also matched the device write clock. Anchored, and the
   clock excluded by name.
5. **Backup restore can no longer create a dead file reference.** Checked
   before the write, not cleaned up after. Rows that stand alone keep
   their data with the reference cleared; rows that exist only to point at
   a file are not restored; a relocated file is re-pointed within the same
   user's directory.
6. **Startup ordering verified and pinned** rather than changed - the
   re-lay cancels before it schedules, so a category disabled elsewhere is
   genuinely undone.
7. **Offline convergence** exercises six laws together in one stale-device
   sequence, and pins both halves of the distinction: a newer explicit
   deletion wins, a failed cloud read never erases local state.
8. **The state contract is now executable** (`campaign15.stateContract`),
   with a completeness guard that immediately caught five backed-up tables
   nobody had classified.

**New regression family:** `campaign15.reinstallContract`,
`campaign15.staleDeviceConvergence`, `campaign15.matureAthleteRestore`,
`campaign15.stateContract` (src/__tests__), plus
`campaign15.syncOwnership` and `campaign15.backupFileIntegrity`
(src/lib/__tests__).

**Process note.** Both delegated lanes died mid-task on an account session
limit, leaving partial work in the tree - one had written helpers but had
NOT wired them into `importBackup`, so the fix was dead code that looked
finished. Both were reviewed and completed by hand. Staging was explicit
per file throughout, per the founder's process law; no `git add -A`.

**Genuine remaining debt in this area** is listed in the Campaign 15
handover: the Edge Function deploy, and the claim in
`src/lib/sync/tables/perDayTargetOffsets.js` that cloud migration 110 is
not yet applied, which could not be checked without the connector.

The Campaign 14 block below is the previous entry.

===============================================================================
## ★ SUPERSEDED (2026-08-13, after Campaign 14) ★

**Campaigns 1-14 are CLOSED. Main is `268ad4d4`** (merge commit
"Merge Campaign 14: preferences, notifications and user-control
closeout"), gates green: `npm run lint` clean, identity invariant
clean, full suite 868 suites / 11,050 tests with one failure that was
a superseded source guard, re-anchored and re-run green. Neither known
flake (widgets/storage iOS bridge, shareCard/drawShareCard) fired.

**What Campaign 14 changed, in one line each:**

1. Generic preference sync is FAIL-CLOSED. `SYNCED_PREF_PATTERNS` in
   `src/lib/sync.js` is now an allowlist; an unknown `@volyume_*` key
   does not sync in either direction. The exclusion list is retained as
   a second gate evaluated FIRST, so the Campaign 10H privacy families
   stay refused even if the allowlist is later widened by mistake.
2. Deleting a synced preference sticks. `deleteUserPref` /
   `setUserPref` are the pair; the empty-value sentinel the landmark
   reset has used since Campaign 1 is now the general tombstone; the
   pull REMOVES a tombstoned key rather than writing `''`; and the push
   no longer walks a guarded row backwards over a newer cloud edit
   (`_dropStaleGuardedPushes`, fails open).
3. Every live notification category has ONE authority
   (`src/lib/notifications/categoryPrefs.js`): the prefs blob decides,
   the per-category `notification_preferences` row is an outbound
   PROJECTION never read back on device, the legacy dedicated key is a
   derived mirror. Nothing was deleted, only subordinated.
4. Real unsubscribes. The morning weigh-in and weekly check-in
   reminders gained genuine off switches (they were forced on with no
   way off). Partner cheers are enforced SERVER-side in the
   `partner-cheer` Edge Function. **The one BLOCKED subitem in the
   whole campaign: that function still needs deploying — see TASKBOARD
   section 3, "C14-J4 BLOCKED". No migration is outstanding.**
5. Notification routing tells the truth: the three partner types now
   reach Partner (partner_cheer previously opened Consistency, which
   has had no partner content since 2026-07-03); meal_log_reminder and
   subscription_payment_failure no longer dead-end; rest_timer and
   rest_end are explicitly non-navigating; meal_log_reminder's missing
   telemetry category is restored so a non-navigating tap still records
   an open.
6. Three full local weeks with no completed session stands the weigh-in
   reminders down, without touching the user's stored preference. A
   completed session re-lays silently from the workout-finish flow.
   Lead ruling under D33: an explicit Settings toggle ON is honoured
   immediately rather than held by the stand-down.
7. Manual "pin to research" was already recorded (Campaign 8 stamps
   `explicit`); Campaign 14 added the missing per-muscle release
   ("Let Volyume manage this") so intent can be handed back without a
   whole-table reset. Manual blocks still do not teach the engine.

**Regression family:** `campaign14.prefSyncFailClosed`,
`campaign14.prefDeletion`, `campaign14.manualIntent` (src/lib/__tests__),
`campaign14.categoryOwnership`, `campaign14.routingTruth`,
`campaign14.inactivityStandDown` (src/lib/notifications/__tests__).
The category suite carries the live matrix: every value in `CATEGORY`
must be either user-controlled or explicitly classified as not, so a new
notification cannot ship without a routing and ownership decision.

**Superseded guards re-anchored, never deleted, each with the reason in
a comment:** `intentPromptOptOut.guard`,
`SettingsDataScreen.skipNameToggle`,
`CoachingRemindersScreen.partnerCheers.guard`, `notificationRoute`, and
one Campaign 10H pin that had asserted the old fail-open behaviour.

**Process note on record:** a `git add -A` mid-campaign swept two
concurrent lanes' in-progress work into a commit before it had been
lead-reviewed. Nothing reached main unreviewed — the review happened
before the merge and corrected three things (the return path now reads
the one authority; that authority's default for the two coaching
reminders is `false`, matching what `restoreNotifications` has always
done; and two of the lead's own first corrections were themselves wrong
and were reverted). Stage agent work with explicit paths, not `-A`.

The Campaign 6 block below is the previous entry.

===============================================================================
## ★ SUPERSEDED (2026-08-11, Campaign 6: long-term) ★

**Campaign 6 (returning users, long-term personalisation, lapses,
reinstall, multi-block) is IN FLIGHT on `claude/campaign6-long-term`
from main `5764a947`. Live state:
docs/long-term-audit-2026-08-11/CAMPAIGN-LOG.md + the taskboard
Campaign 6 block. Order verbatim in the session scratchpad
(c6-CAMPAIGN6-ORDER.txt). Rulings register as D97. Three long-term
laws: memory must help never trap / no personalisation without
provenance / lapse ≠ failure. 62 phases, four adversarial reviews,
three permanent E2Es, 80-item handover. D91-24 characterise-only,
D91-25 characterise-only (NO freshness algorithm), migrations 132-135
+ 049 NEVER run, trial law settled (never re-ask). Campaigns 1-5
COMPLETE (D92-D96). The block below is the superseded post-Campaign-5
record.**

===============================================================================
## ★ SUPERSEDED (2026-08-11, after Campaign 5) ★

**Campaigns 1-5 are ALL COMPLETE and merged to main (D92/D93/D94/D95/
D96). Campaign 5 (first-use, onboarding and first-block journey)
closed 2026-08-11: record in docs/first-use-audit-2026-08-10/
(CAMPAIGN-LOG.md = the authoritative stage log, D96-RULINGS.md = every
ruling with rationale, twelve audit files, REVIEW-A/B/C reports,
RELEASE-TRUTH-2026-08-11.md), register block D96 in
DECISIONS-2026-07-09.md. The FQ-1..FQ-8 founder rulings are landed and
pinned; Reviews A/B/C actioned in full; the synthetic journey suite
(campaign5.syntheticJourney.test.js) and the first-use matrix
(campaign5.firstUse.test.js) are the campaign's regression contract.
WORK IS STOPPED per the founder's order — no returning-user work, no
migrations (132-135 unapplied, 049 HELD), no builds. Founder-side
actions (H4 store listings above all) + FR items: docs/TASKBOARD.md
§3. The block below is the superseded Campaign 5 in-flight record.**

===============================================================================
## ★ SUPERSEDED (2026-08-10, Campaign 5: first use) ★

**Campaign 5 (first-use, onboarding and first-block journey) is IN
FLIGHT on `claude/campaign5-first-use` from main `1665f4ba`. Live
state: docs/first-use-audit-2026-08-10/CAMPAIGN-LOG.md + the taskboard
Campaign 5 block. Order verbatim in the session scratchpad
(c5-CAMPAIGN5-ORDER.txt). Rulings register as D96. NOT a feature
campaign: three first-use laws (minimum required information /
don't teach before use / no false personalisation), A-H input
classification, 45 phases, three adversarial reviews, 64-item
handover. H4 is now a PRODUCT-TRUTH RELEASE BLOCKER (taskboard §3).
Peak-week wording reconciled in D95-RULINGS.md (dated block).
Campaigns 1-4 COMPLETE (D92-D95). The block below is the superseded
post-Campaign-4 record.**

===============================================================================
## ★ SUPERSEDED (2026-08-10, after Campaign 4) ★

**Campaigns 1-4 are ALL COMPLETE and merged to main (D92/D93/D94/D95).
Campaign 4 (whole-product coherence, legacy/dead-code cleanup,
product-boundary closure) closed 2026-08-10: record in
docs/coherence-cleanup-2026-08-10/ (CAMPAIGN-LOG.md, D95-RULINGS.md,
PHASE-30-GATES.md, eight AUDIT files), register block D95 in
DECISIONS-2026-07-09.md. Cardio logging is NOT part of Volyume
(boundary pinned by src/__tests__/campaign4.boundaries.test.js).
WORK IS STOPPED per the founder's order - no onboarding restructuring,
no long-term-user work, no migrations (132-135 unapplied, 049 HELD),
no builds. Founder-side actions + FR items: docs/TASKBOARD.md §3.
The block below is the superseded Campaign 4 in-flight record.**

**Campaign 4 (whole-product coherence, legacy/dead-code cleanup,
product-boundary closure) is IN FLIGHT on `claude/campaign4-coherence`
from main `92b9644e`. Live state:
docs/coherence-cleanup-2026-08-10/CAMPAIGN-LOG.md + the taskboard
Campaign 4 block. Campaigns 1-3 are COMPLETE (D92/D93/D94). The block
below is the superseded Campaign 3 record.**


**Campaign 3 (discoverability/settings/existing-feature UX) is IN FLIGHT
on `claude/campaign3-discoverability` from main `9aae57cb`. Live state:
docs/discoverability-audit-2026-08-10/CAMPAIGN-LOG.md + the taskboard
Campaign 3 block. Campaign 2 is COMPLETE (D93). The block below is the
superseded Campaign 2 session-start record.**

===============================================================================

**Read this block, then `docs/TASKBOARD.md` (the Campaign 2 entry in the
appendix is the live spec pointer), then `CLAUDE.md`, then `git status`.
Every block below this one is SUPERSEDED and kept as history.**

Since the 2026-07-27 block below: the adaptive-mesocycle campaign landed
(D91, blueprint `docs/blueprint-adaptive-mesocycle-2026-08-09.md`, incl.
migrate_129-131; 131 applied to production on the founder's phrase); the
full product map was built (`docs/_FULL-APP-PRODUCT-MAP.md` + its
handover); Campaign 1 (Product Integrity, D92) landed and merged to main
at `0a552cc4` with 9,681 tests passing, lint clean, and migrations
132-135 written but NOT applied (founder-gated).

**COMPLETE: Campaign 2 — comprehension, explanation, terminology** (merged to main 2026-08-10; record in docs/comprehension-audit-2026-08-10/ + D93; STOPPED after Campaign 2 per the order)
on branch `claude/campaign2-comprehension`. The founder's full order is
preserved verbatim in the session scratchpad
(`c2/CAMPAIGN2-ORDER.txt`) and summarised on the taskboard. Hard
constraints: migrations 132-135 stay unrun, no EAS builds, D92-11
(ED-flag propagation) unaltered, no new cross-device sensitive-data
paths, cardio permanently out of scope (D92-1), Campaign 1 pins stay
green, STOP after Campaign 2. Rulings go to the register as D93.

**Recovery path if this session dies:** read the Campaign 2 block on the
taskboard, the D93 register entries made so far, and the phase evidence
files in the scratchpad `c2/` directory; verify `git status`; uncommitted
work is lead-reviewed against the order before landing, never discarded,
never blindly committed.

===============================================================================
## SUPERSEDED — (2026-07-27, final pre-release sweep) ★
===============================================================================

**Read this block, then `docs/TASKBOARD.md`, then `CLAUDE.md`, then
`git status`. Every block below this one is SUPERSEDED and kept as history.**

Branch: `claude/codebase-audit-docs-pv6mjd`. Working tree green at the last
landing: lint clean, full suite passing.

### What happened this session

**Connectors came back.** The founder removed and re-authorised them, so the
Supabase and Sentry MCP connectors both work. Everything that was blocked on
them is now done.

**Migration 128 applied to production** on the founder's "run against
production". Both Apple App Review accounts exist and were verified live:
`appreview.pro@volyume.app` (pro / paid_pro) and `appreview.free@volyume.app`
(free / free), email-confirmed, onboarding complete, health consent recorded.
The bcrypt hashes originally committed did not validate under `crypt()`; they
were re-derived during the run and the migration file now matches the issued
credentials. Passwords live in chat only, never in the repo.

**CORRECTION to a long-standing wrong note.** Production was NOT stuck at
migration 116 with 117-128 pending. The live history shows 117, 118, 120-124,
126 and 127 already applied under drifted names. The real gap was three files;
128 is now applied, and **119 and 125 remain unapplied and unauthorised** —
surfaced to the founder in TASKBOARD section 3.

**Sentry triage: complete, zero unresolved issues remain.** 13 issues were
open. Nine of them were ONE failure chain and a genuine data bug, not noise:
with the phone locked, the Supabase refresh timer kept ticking in the
background, the iOS Keychain refused the session read, the client continued
with no user JWT, `auth.uid()` came back NULL, and every RLS policy of the form
`(auth.uid() = user_id)` rejected the write with 42501. **User data was being
dropped.** Fixed in `f4327e8`. RLS policies were deliberately NOT loosened —
they were correct; the session was missing. Evidence:
`docs/audit/sentry-triage-2026-07-27.md`.

**Full adversarial pre-release sweep** run by four read-only audit agents
(share cards, data entry/keyboard, layout/sizing, crash safety). All findings
and the lead rulings on every fork are in
`docs/audit/pre-release-sweep-2026-07-27.md` and
`docs/audit/share-card-audit-2026-07-27.md`. Read those before touching any of
those surfaces — the rulings are made, not open.

### Landed commits (in order)

- `f4327e8` background session loss dropping cloud writes + Sentry flood guard
- `f64c012` share-card brand lockup: cannot export unbranded, one lockup size
  across formats, descender/empty-hero/PB fixes, ED suppression now fails closed
- `08b80d6` pre-release sweep audit findings and lead rulings
- `3fdc7ac` comma-decimal corruption of typed numbers + two unusable numeric
  inputs
- `791cd45` taskboard update

### IN FLIGHT at the time of writing

Two Sonnet build agents were dispatched against
`docs/audit/pre-release-sweep-2026-07-27.md`:
- **Lane A** (keyboard): centralise the iOS numeric Done bar in
  `src/components/TextField.js`, add `keyboardShouldPersistTaps="handled"`,
  strip dead `returnKeyType` from numeric pads.
- **Lane C/D** (errors + layout): stop raw exception text reaching users in the
  plan rebuild and snapshot restore; font-scale ceilings on fixed containers;
  toast safe-area bottom inset; Analytics hero wrap; plan-name capping;
  body-metrics label wrap.

**Recovery path if this session died mid-flight:** their work is uncommitted in
the working tree. Lead-review each diff against the ruling it cites in the
sweep doc, run `npm run lint && npm test`, then land it. Do not discard it and
do not commit it blind. The edit-gate (`.claude/edit-gate`) is armed against
`docs/audit/pre-release-sweep-2026-07-27.md`; it is a SHARED single file, so
never let two agents rewrite it concurrently.

### Still open, needing the founder

All in `docs/TASKBOARD.md` section 3: whether to apply migrations 119 and 125;
deleting the review accounts after review; a one-line CLAUDE.md correction (the
weekly recap card is a SECOND founder-approved bodyweight exception, ruled
2026-06-22 and recorded at `src/lib/shareCard/greatWeek.js:13-19`, but Section 2
still says there is only one); the share-card 1:1 vs 4:5 canvas question; and
the still-empty `SUPABASE_DB_URL` secret.

===============================================================================
## SUPERSEDED (2026-07-23, chat cleared, founder moving to PC)
===============================================================================

**Read this block, then `docs/TASKBOARD.md`, then `CLAUDE.md`, then
`git status`. The 2026-07-10 block below is SUPERSEDED and kept only as
history.**

**BRANCH:** `claude/codebase-audit-docs-pv6mjd`, pushed and EVEN with
`origin/main` (verified `git rev-list --left-right --count origin/main...HEAD`
= `0 0` at `44f0c4d`). Tree is settled and green: **lint clean, 775 suites /
9,107 tests pass, exit 0**. Everything below is already merged to main.

**WHY THIS SESSION ENDED:** the founder is switching to their PC to get
working Sentry and Supabase connectors. TWO ORDERED TASKS ARE UNSTARTED AND
BLOCKED ON THAT, not parked (see FIRST ACTIONS below).

### FIRST ACTIONS IN THE NEW SESSION (both were founder-ordered, both blocked)

**1. Sentry triage, last two weeks.** Founder: "you have access to my Sentry,
please browse and fix any issues reported in the last two weeks." The
Sentry MCP disconnected mid-session and never returned; checked three times,
never actioned. Known state from earlier in the session (org `volyume`,
region `https://de.sentry.io`):
- `VOLYUME-2N` TypeError "Cannot read property 'filter' of undefined", scope
  `ActiveWorkoutScreen.handleFinishWorkout` -- ALREADY FIXED this session
  (`b312969`, commit says `Fixes VOLYUME-2N`); should auto-resolve on deploy.
  If it recurs with a timestamp AFTER that build ships, it is a NEW bug.
- `VOLYUME-2E` "Calling the 'getValueWithKeyAsync' function has failed",
  ~1,011 events / 3 users, secure-store related. This is the loudest open
  issue and the obvious next target. NOT investigated.
- Also open and unlooked-at: `VOLYUME-2D/2C/2F` (anonymous, high count),
  `VOLYUME-2H` "food_sync_pull: not authenticated", `VOLYUME-2G` "SQLCipher
  key unavailable and existing DB is not plaintext-readable".

**2. Apple review test accounts.** Founder: "create two generic accounts,
fully activated one with Pro, one with Free ... generic email addresses that
anyone can login with and secure complex passwords. Ensure it's all safe."
Supabase MCP disconnected; NOT created. The prepared plan, and WHY it is
shaped this way:
- Do NOT hand-seed `auth.users` via SQL. Consent goes through the
  `record_health_consent` RPC (`supabase/migrate_019_health_consent.sql`) and
  profile/onboarding/consent state must line up; untested seeding SQL risks a
  half-formed account that fails App Review, which is worse than none.
- SAFE PATH: create both accounts through the app's own email/password
  sign-up (shipped 2026-07-21, `src/screens/LoginScreen.js`) and walk
  onboarding once each. Every gate, consent row and profile field is then
  correct by construction.
- Then ONE statement flips the Pro account:
  `update users_profile set trial_state = 'paid_pro' where id = (select id
  from auth.users where email = '<pro address>');`
  `paid_pro` deliberately, NOT a trial state, so it cannot expire during
  review. Free account stays `free`. Both values verified against the CHECK
  constraint in `supabase/migrate_030_tier_infrastructure.sql`.
- STILL NEEDED FROM FOUNDER: the two email addresses, and whether Supabase
  has email confirmation switched on (if it does, they must be addresses the
  founder can actually receive mail at).
- CREDENTIALS: two strong reviewer-typeable passwords were generated and
  given to the founder IN CHAT ONLY on 2026-07-23. They are deliberately NOT
  in this repo and must never be committed. If the founder did not save them,
  generate fresh ones. Disable both accounts once review completes.

### ⚠ THE MIGRATION DEPLOY PATH IS BROKEN (diagnosed 2026-07-27, ACT ON THIS)

The founder gave "run against production" for migrate_128. It was NOT applied.
Two independent blockers, both proven, neither guessed:

1. **The workflow secret is missing.** `.github/workflows/deploy-migrations.yml`
   has failed on its last FIVE runs (run numbers 6-10, latest 2026-07-01, run
   id 28527653093), every one at the very first step. Job log, verbatim:
   `env: SUPABASE_DB_URL:` (empty) then
   `##[error]SUPABASE_DB_URL is empty.` The workflow's own header comment
   claims the secret was "already configured per founder, 2026-06-06" -- that
   comment is WRONG, or the secret was removed since. This is why production
   sits at migrate_116 while TWELVE files (117-128) are pending, and why every
   migration to date had to be pasted in by hand.
   FIX: repo Settings -> Secrets and variables -> Actions -> add
   `SUPABASE_DB_URL` = the Supabase Postgres connection string (Project
   Settings -> Database -> Connection string, URI form, INCLUDING the
   password). Nothing else in the workflow needs changing.

2. **The session token cannot dispatch workflows.** `run_workflow` on
   deploy-migrations.yml returned `403 Resource not accessible by integration`.
   Actions READ works (run history and job logs were both retrieved), so this
   is a missing `actions: write` scope, not connectivity. Either grant that
   scope or click "Run workflow" once in the GitHub UI after fixing the secret.

WHEN IT RUNS, IT APPLIES ALL TWELVE PENDING FILES (117-128), not just 128 --
the workflow loops every untracked `migrate_*.sql` (049/059 stay HELD). All
are required to be additive and idempotent and each runs in a single
transaction with ON_ERROR_STOP, so a re-apply is a no-op and a failure rolls
back that file loudly. Check the run log afterwards: migrate_128 ends with a
verification SELECT that prints the seeded account state.

migrate_128 STATUS: written, reviewed, merged to main, NOT APPLIED. The two
Apple review accounts DO NOT EXIST yet and will not sign in.

### ADAPTIVE MESOCYCLE BUILD — LIVE CAMPAIGN (2026-08-09, founder GO)

Authority: `docs/blueprint-adaptive-mesocycle-2026-08-09.md` §3.9 + the
founder's staged order (8 stages, test-first). LIVE STATE AND PER-STAGE
DETAIL: `docs/TASKBOARD.md`, "ADAPTIVE MESOCYCLE BUILD" entry — that entry
is the resume point, not this file.

- Stage 1 LANDED (`6d0d59c6`): completed_awaiting_decision block state,
  no week wrap, honest "Block finished" copy across surfaces, ledger seam.
- Stage 1 review remediation LANDED (`5193dd87`): all 12 adversarial-review
  findings fixed (partner milestone, ActiveWorkout/MesocycleBuilder/
  CoachOutput honesty, advisor phase-aware copy, live PlansScreen intent
  seam, widened creation pin, strengthened test pins).
- Stage 2 LANDED (`1b6fd27a`): pure Block Ledger `src/lib/interBlock.js`
  (36 tests written first; founder retention rule enforced).
- Stages 3-8 LANDED (see the taskboard entry for per-stage detail and
  commits): performance metric (blockMetrics), fatigue context + PR
  density (weeklyCoach), learned working range (learnedRange), the full
  ledger wiring (gather/runner/seeding/PlansScreen, createMesocycle
  deleted), strain-aware deload, and the explanation layer
  (blockExplain + four surfaces). Reviews: ALL EIGHT stages adversarially
  reviewed and remediated (Stage 6 review + the founder's final delta +
  the Stage 7-8 review landed 2026-08-09 as the FINAL REMEDIATION BATCH -
  see the taskboard record and D91 rulings 14-25; one explicit deferral,
  D91-24; e2e synthetic-athlete suite adaptiveBlock.e2e.test.js).

ADDITIONAL DEVICE CHECKS for Stages 6-8 (same single EAS build):
10) Finish a block (start date 6+ weeks back), open Train: the decision
   card now reads "Continue with adjustments" and shows up to four
   muscle-by-muscle lines in the coach's words (e.g. "Chest responded
   well, so the next block starts 1 set higher."). If several strain
   signals ran together, a 10-day recovery line appears, ending "Your
   call."
11) Tap "Continue with adjustments": a new block starts; open the Home
   block sheet - up to three lines like "Chest: 11 sets in week 1,
   building to 17 by week 4, then a recovery week (set by how your last
   block went)". A first-ever block shows NO such lines (nothing to
   claim). If the card instead offered "Continue this programme" (a
   true repeat), the muscle-by-muscle rationale lines do NOT appear on
   it (they would promise changes that button does not make); the full
   story still shows on the old block's Block summary.
12) Open the old block's Block summary: a "What this block showed"
   section lists each muscle's verdict.
13) Weekly coach, mid-block: the training note opens "Week N of M in
   your block.", names the climb only when next week's written plan is
   genuinely higher ("The planned climb adds N sets next week."), and
   only mentions the coach adding sets AFTER you tapped Apply AND it
   changed at least one muscle.
14) Coach deload apply mid-block: every muscle's recovery target drops
   below its current row (never a no-op), scaled 60% down to 40% of its
   recent working volume as the week's recovery read worsens; the
   applied row states the share. The dose can sit below MEV now
   (founder ruling: MEV is not a recovery-week minimum).
15) Calm-mode spot-check on the new block: seed lines never propose
   more than the last block ran (suppression degrades to repeat).

RELEASE GATE LIFTED (2026-08-09): migrate_131 was applied to EU-Dublin
production and verified (column present jsonb/nullable, 11 rows
untouched, ledger ordered after 129/130) under the founder's staged
order, after re-verifying all four preconditions (reviews remediated;
lint + full suite green on main; strain monotonicity executed; e2e
regression green). Artefacts built from main at/after 30fb2f53 are
clear to ship. The next EAS build can go whenever the founder is ready
to device-walk the checklist above.
16) Calm-mode / open-ED-flag deload spot-check: with calm mode on,
   restarting with adjustments never sizes the recovery week above the
   flat MEV week, and no seed starts above the last block's own
   numbers.

DEVICE CHECKLIST for the lifecycle changes (single EAS build, physical
Android; run with a block whose start date is set 6+ weeks back so it is
finished): 1) Home chip reads "Block finished. Targets hold at
recovery-week volume until you choose what comes next." — never "Deload
week" or a wrapped "Week 1". 2) Tapping the chip opens the block sheet:
all dots done, "Block finished" line, and a "Choose your next block"
button that lands on the Train tab's decision card. 3) That card's body
never says "After your recovery week"; its primary button reads "Restart
this programme" (adjust) or "Continue this programme" (repeat). 4) Start
a workout: the banner says "Block finished" with the holding line, NOT
"Recovery week"; targets still show the light recovery numbers.
5) Training blocks screen: plan card and dashboard read "Block finished",
no "Week 6 of 6 · recovery week". 6) Finish a session: no gold "Block
complete" celebration re-fires; the block strip shows the finished line.
7) Coach tab weekly review: the training card explains volume changes
have nowhere to land and points at the Train tab (no silent dead Apply).
8) Progress tab: "This week's plan" header reads "Block finished";
pulse card reads "Block finished", not "Week 5 of 5 · 100% complete".
9) ED-safety spot-check: enable calm mode — widget and streak surfaces
unchanged from before (suppression untouched by this campaign).

### WHAT SHIPPED THIS SESSION (all on main, all green)

Device-reported fixes: `d96bec9` Log-button height; `674f98d` eight
row-alignment defects from a 4-agent sweep; `1309081` numeric-keypad Done bar
plus 8s idle dismiss (iOS decimal/number pads have no Done key); `f5c8aa7` PR
toast clearing the Dynamic Island; `b312969` the Finish crash (VOLYUME-2N).

`251e92a` (D86) Coaching-decision page rebuilt for end users: photo talk out
of the lead card and compacted low on the page, machine voice rewritten,
StatChips de-buttoned, bottom jargon row removed. ENGINE UNTOUCHED.

`d99dc7e` (D87) live personal-record line under the weight/reps steppers,
reusing `detectPR` so it can never promise a record the celebration withholds.

`fbce1d3`..`44f0c4d` (D88) five-lane copy/design/trust audit and its
remediation: raw crash text removed from three setup paths, first-person AI
voice fixed at source in `planExplain.js`, kJ/kcal double-total, duration and
estimated-max unified, en dashes and curly apostrophes, terminology drift,
destructive-confirm consequences, and the PR-not-PB standardisation.

### TWO CORRECTIONS ON RECORD (read before trusting old notes)
- The "Settings > Health is a reachable ghost feature" finding was WRONG and
  is withdrawn (D88). The row is gated on `isHealthAvailable()`, which is
  always false by design. No change was made.
- CLAUDE.md's "Apple + Google OAuth ONLY" line was stale and is corrected:
  email/password is live and ungated since 2026-07-21. Do not "restore" its
  removal.

### DECISIONS ADDED THIS SESSION
`docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`: **D86**
(coaching-decision simplification), **D87** (live record indicator), **D88**
(audit remediation, the withdrawn Health finding, and the PR/PB ruling with
its evidence).

### OPEN, NOT BLOCKED (founder decisions still outstanding)
- kJ users cannot log custom foods in kJ: `AddCustomFoodScreen.js` and
  `components/food/QuickAddSheet.js` have ZERO energy-unit awareness while
  `DiaryScreen.js` has it; `NutritionEducationScreen.js` teaches in kcal only.
  Not data corruption (all stored kcal) but a real inconsistency. This is a
  build, not a copy tweak, and was never approved.
- `ProUpgradeScreen` FAQ describes only the 14-day trial and omits the store's
  further 7 free days. The founder confirmed 2026-07-23 that the 7 days ARE
  configured, so the accountNote claim is CORRECT and was left untouched;
  the FAQ simply undersells it. Billing copy is founder-gated.

===============================================================================

### 2026-09-03 — HOW YOU TRAIN FLOW BUILD (D133) — COMPLETE, ALL ON MAIN
Founder order after the audit: make every variant understandable to
"the most stupid human". Rulings D133 (register). Slice 0: HYT-01
hotfix. Slice A: the add flow is its own wizard screen
(`HowYouTrainAddScreen`) on a pure, tested core (`addFlow.js`,
`lineChoices.js`); the home screen lost 415 lines of inline flow and
gained a real primary button and a preselect forwarder. Slice B: the
home screen reads as state (Waiting for you, Your plan, dated cards with
chips, Past with durations) and never fires a modal on focus. Full suite
green at each landing. Slice C: the check-in card asks one question
with two answers; everything else is an options sheet with consequences.
Slice D: edit as supersede, from an options sheet on every card.
Next gate: the founder's device walk (checklist delivered in chat).

### 2026-09-03 — HOW YOU TRAIN FLOW AUDIT — COMPLETE, LANDED
Docs-only landing. Founder device-walked the injury/disability feature
(CC33's pending X2) and returned a flow verdict: after any tap it is not
clear what to do or what happens next; "bolted together". Full audit at
`docs/how-you-train-usability-audit-2026-09-03/AUDIT.md`: every flow
traced stage by stage (section 1), 21 findings with file:line (section
2), the 25-piece provenance table that proves the bolting (0.2), the
spec-vs-built table (0.3), prior-audit reconciliation (4), constraints
(5) and the five founder forks (6). One correctness defect found:
HYT-01, dismissing the apply proposal records a decline. The 2026-09-02
visual restyle of the same feature (be4c7c7e, 6fedf6a5) is recorded as
closed there and in TASKBOARD's CC33 block. Snapshot persisted at
`.impeccable/critique/2026-09-03T06-00-14Z__src-screens-howyoutrainscreen-js.md`.
No production code touched. Next: founder answers section 6; a redesign
session builds from the audit, HYT-01 first and alone.

### 2026-08-18 — CAMPAIGNS 30/31/32 (share revamp, injury constraints, load semantics) — COMPLETE, ALL ON MAIN
All three landed in the founder's order and merged continually (C30
renderer 847ab8af + B3 screen e8313c68, C31 f672c590, C32 26d1a39b;
plus the outline strip dd729202 and the Nutrition Targets explainer
114fb9a3 from earlier in the window). The injury agent died on the
session cap post-build and was recovered per the board's recovery path
(lead review + corrections, rulings D110-1/2); C30-B3 and all of C32
were built lead hands-on for the same cap reason. Full detail:
docs/TASKBOARD.md "CAMPAIGN 30/31/32 BUILD BATCH" entry; rulings
D109/D110 in the decisions register. Outstanding founder-side: the
device walk (checklist in the session report / board entry) and the
cloud batch phrase for migrate_142 + migrate_143 (run BEFORE the next
build ships - order note in each header). Paused next week: C27-2b
(banked at 586206d1 on claude/campaign27-responsive-research, fails
Chip.a11y BY DESIGN, do not merge), 2c, 2d, 2e.

### 2026-08-17 — CAMPAIGN 26 (founder device-order batch: Today/logger/Progress) — COMPLETE, LANDED
Nine direct founder device orders, same-day: three early fixes merged at
`16cd167b` (NowCard accent, Progress tonnage landmark + "Progress
photos" pillar rename, Diary macros-guide row), then the main batch on
branch claude/campaign26-home-logger-progress - greeting removed, hero
chip default now block-truthful, logger workspace cleared of standing
explanations (C20 Stage 11 presentation reversed on founder order,
prescriptions untouched), chromeless header ellipsis, Progress pillar
text wraps, and the restored since-check-in evidence pane with the
logged weight folded in as a quiet row (EvidencePanel/resolveEvidencePanel;
FirstReviewLine deleted; ED suppression pins re-anchored, never lapsed).
Rulings: register D102. Detail: TASKBOARD Campaign 26 entry; device
checklist docs/home-logger-progress-campaign-26-2026-08-17/.

### 2026-08-17 — CAMPAIGN 25 (Plans screen hierarchy) — COMPLETE, LANDED
Hero first, Plan tools risen, "Previous plans · N" collapsed compact
rows, Archived on the same row system, renderPlanCard retired, AX-11
sibling law kept. Rulings D101-1..3. Merged to main `36389c80`. Detail:
TASKBOARD Campaign 25 entry; spec + checklist in
docs/plans-screen-campaign-25-2026-08-17/.

### 2026-08-17 — CAMPAIGN 24 (whole-app coherence sweep) — COMPLETE, VERDICT A, LANDED
All 81 production screens reviewed in seven waves; 3 authority
collisions closed, the startup auth flash root-caused and fixed, 20+
unit sites corrected, ED suppression extended to BodyMetrics, dead
surfaces retired, one shared deload-bucket derivation, hostile review
closed (7 findings fixed). Zero founder rulings. Definitive gates: 993
suites / 13,435 tests, zero failures. Handover + 26-step device
checklist: docs/whole-app-coherence-campaign-24-2026-08-17/
(FINAL-LANDING.md, DEVICE-CHECKLIST.md).

### 2026-08-17 — CAMPAIGN 23 PHASE 2 (Progress redesign) — IMPLEMENTED, LANDED
Full implementation landed on main same day (stages 1c84531c /
b8347c55 / Stage-3 commit + D99 rulings and privacy-law amendment):
bounded photo corroboration connected to the authoritative coach run
(R2, lead-built), the three-pillar Answer Block landing with the
signal-only Visual pillar (R1), For You feed retired (the second
progression authority closed), single share CTA, Monday-anchored
weeks, A-P mounted state matrix. Three genuine defects caught at lead
review across stages (false date anchor; §15 unit mixing; plus the
D98-pattern flagged calls all ruled). Detail + 12-step founder device
checklist: docs/progress-audit-campaign-23-2026-08-17/
PHASE2-LANDING.md. Outstanding: founder Android walk (ED/calm cases
9-11); next screen per the register: ActiveWorkout.

### 2026-08-17 — CAMPAIGN 23 PHASE 1 (Progress audit) — COMPLETE, LANDED, RULINGS OPEN
Docs-only audit landed on main same day. Four evidence traces + the
34-section PROGRESS-UX-SPEC.md (verdict B) in
docs/progress-audit-campaign-23-2026-08-17/; permanent master screen
register created (docs/ux-screen-programme-2026-08-17/
SCREEN-UX-REGISTER.md, 80 screens). Core findings: For You feed =
live second progression authority (retired in spec); hierarchy
inversion; photo→coach = verdict B by D18 design. OPEN: founder
rulings R1/R2 (spec §33) gate the Visual pillar; Phase 2 implements
after they land. Next-screen recommendation: ActiveWorkout.

### 2026-08-17 — CAMPAIGN 22 PHASE 2 (Home/Today redesign) — IMPLEMENTED, LANDED
Full implementation landed on main same day (stages 0deb5ff4 / 56782be2 /
b23bd9d6 + D98 rulings): single arbitrated Today line (9-rank pure
resolver), weight row below hero with permanent tutorial retirement,
self-retiring first-review readiness line (unclamped, full ED/calm
suppression parity), trial card rehomed to You, hero merge, footer
discipline, 18-state mounted matrix suite. Three lead amendments
recorded as D98-1..3 in the decisions register. Detail + founder device
checklist: docs/home-today-ux-campaign-22-2026-08-16/PHASE2-LANDING.md.
Outstanding: founder Android device walk (15 steps, ED cases 12-14).

### 2026-08-16 — CAMPAIGN 21 (coach decision-graph validation) — COMPLETE, LANDED
Whole-system coaching validation landed on main same day: 113 rules
mapped/oracle-locked, ~250 scenarios + adversarial suites through real
seams, four production defects fixed, hostile review closed, strict
coverage gate green (one explained residue). Detail: TASKBOARD Campaign
21 entry; campaign folder docs/coach-validation-campaign-21-2026-08-16/.

### 2026-08-16 — CAMPAIGN 20 PHASE 2 (live set prescription) — IMPLEMENTED, LANDED
Full implementation landed on main same day (commits d9f8d105 / 4d1f0274 /
5ebaae41): one authoritative pure resolver (src/lib/livePrescription.js),
logger wired through it end to end, five legacy authorities deleted, 170+
new tests, full suite green at landing. Detail: TASKBOARD Campaign 20
entry. Outstanding: founder Android device retest.

### 2026-08-16 — CAMPAIGN 20 PHASE 1 (live set prescription) — DESIGN COMPLETE
Docs-only landing. Design doc + two evidence appendices in
`docs/live-prescription-campaign-20-2026-08-16/` (see TASKBOARD Campaign 20
entry for the four open founder rulings). No production code touched.
Phase 2 implements only after the rulings land.

===============================================================================
===============================================================================
## ARCHIVE POINTER + STANDING TOKEN-HYGIENE RULE (D41, founder 2026-07-11)
The day-by-day historical campaign log now lives in
`_HANDOVER-ARCHIVE.md` (same folder — full history, never deleted).
STANDING RULE: at every landing, stage-log entries older than the
current resume point roll into the archive; this live file stays under
~600 lines so a fresh session (and every agent brief citing it) reads
it in one cheap pass. Landed-item detail on docs/TASKBOARD.md moves to
the archive at the same time; the board holds only in-flight / queued /
held. Agent briefs cap final reports: structured, evidence-first, no
narrative padding (detail-bearing audit evidence exempt).
===============================================================================
