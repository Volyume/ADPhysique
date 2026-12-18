# Release audit ledger: Volyume 4.3.0

Working ledger for the final production audit asked for by the owner on 18 December 2026. Not shipped in the app. The report (REPORT.md, same folder) is written from this at the end.

## Candidate

| Item | Value | Evidence |
|---|---|---|
| Base revision | `e8ab7f4ced0d5b923388ef405edbd23ca17327c2` (main) | `git ls-remote origin refs/heads/main`, 18 Dec |
| Version | 4.3.0, iOS buildNumber 14, Android versionCode 3361 | app.json; bump commit `90bfd30c5` |
| Approved design present | Graphite dark as default (`f82feac02`), logger rework (`b3fc85f23`..`b15ad610f`), kilos by default (`4d2882a99`) | commits are ancestors of the base |
| Audit branch | `audit/release-4.3.0`, cut from the base. Repairs stay here; nothing is merged to main by the audit | this worktree |
| Platforms | iOS and Android (app.json has no web target) | app.json, eas.json |
| Instruction file | CLAUDE.md only (the brief names AGENTS.md; there is none) | `git ls-files` |

## Where the audit brief does not match what exists

| Brief says | What exists | What the audit does |
|---|---|---|
| Read AGENTS.md | Only CLAUDE.md | Follows CLAUDE.md |
| Never merge to main | Today's fixes were landed on main by the operator, at the owner's instruction, before the audit began | Audit repairs stay on the audit branch for the owner's decision |
| One implementation writer at a time | A builder was already moving the five tab screens onto one set of controls (branch `kit/tab-screens`) | Treated as the single writer; audit repairs queue behind it |
| Exercise journeys on each supported platform | No iOS runtime on this PC. An Android emulator exists but no candidate APK is installed | iOS: blocked, steps given to the owner. Android: needs a build (owner's call) |
| Paying users, billing sandbox, restore, expiry | Payment is switched off in this release: `FULL_ACCESS_FOR_ALL = true` (src/lib/proGate.js:51) makes every signed-in user Pro. The paywall, upgrade and subscription screens are not registered. The billing code is dormant | Not applicable. Not built or re-armed. Noted: ProGate.js:85, :229 and :240 still navigate to the unregistered 'ProUpgrade' route, which matters only if billing is turned back on |
| Guest or no-account use | There is none: anonymous mode was removed (src/store/useAppStore.js:382) | Not applicable |
| Synthetic accounts and sandbox services | The only test account is one dedicated end-to-end user on the real EU-Dublin database, used by two Maestro flows on GitHub | No rows read or written by the audit; account isolation reviewed from code and migration files |
| End-to-end checks | Two Maestro flows only (consent gate; blank workout surviving process death), manual dispatch on GitHub | Reported as the whole of the automated end-to-end coverage |
| Widgets | Android widgets exist and are declared in the build (app.json:341). iOS widget code exists; its wiring into the build was not found | Android: emulator check. iOS: recorded as unconfirmed |
| Photo Scan terms | "Scan Confidence" and "Progress Signal" are shown to users. "Leanness Score", "Leanness Band" and "Why it changed" are not user-facing anywhere (only an internal score). A body-fat percentage is computed and stored but never displayed | The claims the app does make are checked; the others are not built |
| Founder-only plan | None. One hard-coded Community host account id (src/lib/community/earlyDays.js:24) | Recorded as absent |

## Coverage

Status: P pass, F fault found, B blocked, U untested, R running. Evidence kind: RT runtime on a device or emulator, AT automated test, SR static review, SIM simulated (rendered pictures), none.

| ID | Area | Status | Evidence kind | Evidence | Next action |
|---|---|---|---|---|---|
| G1 | Whole Jest suite | P on Linux at an ancestor; F on this Windows PC | AT | Linux: GitHub run 50154375422 (17 Dec, `fd509ca4d`, 62 commits before the base): 2,145 of 2,146 suites and 36,871 tests pass, 1 suite and 17 tests skipped. Windows at the base: 16 suites, 23 tests fail, every one because a guard compares a backslash path with a forward-slash list (triage: 23 environment, 0 stale, 0 real). No Linux run exists at the base itself | Make the 16 guards separator-proof; get one Linux run at the final revision |
| G2 | Typecheck, lint, imports | P | AT | exit 0 each at the base; imports: 3,236 files | none |
| G2b | Design-token counts | F | AT | 3 of 22 counts above the baseline. The baseline was wrong on the day it was committed (`6459ae489`: icon count already 12 against 6, test-renderer files 443 against 416). The 12 icon sites are false positives of the counter (it ignores `<Press visual>`). The 5 new duration literals are toast reading times. Meanwhile other baselines sit far above the real counts (718 against 314, 261 against 107, 274 against 78), so the ratchet protects little | Fix the counter, settle the three, then lock every count at its real value. After the tab-screens work lands, since that moves the counts |
| G3 | GitHub Main CI | F, causes known | AT | Jest: every suite passes in 39 minutes, then the process never exits. Cause found and reproduced on this PC: src/screens/__tests__/CommunityConversation.test.js (added 8 Oct, `7eda14ec4`) and CommunityLists.piece14.test.js mount a screen and never unmount it, so the 20 s poll at CommunityConversationScreen.js:271 is never cleared; first hanging run 22 Oct. Lint job: token counts only. Expo Doctor: expo-asset 12.0.13 against ~12.0.14 | Being repaired on `audit/gates` |
| G6 | Dependency advisories, app | noted | AT | `npm audit`: 132 advisories in the tree. The critical ones sit in build tooling (cross-spawn, shell-quote, execa under the Expo CLI, Jest, ESLint), not in code shipped to phones; xlsx is a seed-script devDependency. Not analysed one by one | After release: dependency refresh |
| G4 | iOS build | P (4.2.0 only) | RT | Run 50280588167, Apple build 100. No 4.3.0 build exists | Owner's call |
| G5 | Android build of the candidate | F | RT | GitHub run 50319382656 at `e8ab7f4ce` (arm64-v8a, x86_64) failed 21 minutes in, during the Gradle release step, right after `:app:createReleaseUpdatesResources` began; the log stops with no error text and the step exits 1. The JS bundle and Sentry upload had succeeded. Last successful Android build on GitHub: 27 Sep (run 36306771848). Re-run with debug logging in progress | Read the re-run; if it repeats, this is the top finding |
| M1 | Route and feature inventory | P | SR | 117 routes; 15 deep links, all to registered routes; 4 screens unregistered on purpose (billing) | none |
| U1 | Comprehension of every screen (first pass) | F, partly repaired | SIM | Review of 18 Dec: 115 findings, 19 most serious. Logger, Today menu and kilos repaired on main; the five tab screens repaired on this branch (`kit/tab-screens`, merged `fcc690cbb`, pictures checked for Today, Train and Nutrition at 412 dark). Still open: Training blocks, weekly check-in (two), block reflection, start choice, consent, coaching setup step 6, the Meal 2 / Lunch naming, no warm-up setting. Community screens not reviewed | Next repair batch after the gates |
| J-A | First use and return | U | none | | Needs a running build |
| J-B | In the gym (logger) | F then repaired, unproven on device | AT, SIM | logger commits; swipes never run on a device | Device check |
| J-C | Numbers users must trust | F then repaired | AT | 110 hand-worked tests in src/__tests__/releaseAudit: 27 checks pass, 7 faults (N-01 to N-07), 4 rules unclear, 1 not testable under node. All 7 repaired; a fresh reviewer broke 3 of the repairs; those were repaired again (round 2 review running). The owner's 94.5 kg suggestion after 111 kg x 24 is the approved back-off for a later set (design section 13); set 1 never drops | Round 2 review; device check |
| J-D | Nutrition, progress, coaching numbers | P with 2 rules unclear | AT | 20 g per 100 g: 150 g = 30 g, 75 g = 15 g exact; meal, day, remaining, copy, move and delete agree; weight trend handles gaps, single point, empty and future dates. Weekly food totals not testable under node (SQLite) | Owner decisions on the unclear rules |
| J-E | Trust and account lifecycle | F then repaired | SR, AT | Nine questions: 2 confirmed faults, both repaired with failing-first tests (F-010 migration written, not applied; F-011). 2 not determined, 3 suspected. No cross-user read or write found in the database rules; sign-out wipes AsyncStorage, SQLite and SecureStore | Owner: apply migrate_206; device check of widgets |
| J-E2 | Payment | not applicable | SR | Switched off (see above) | none |
| S1 | Sizes, large text, themes | Partly | SIM | dark at 412 and at 360 with text scale 2.0 for today's screens; light look not re-checked | Light look, remaining screens |
| S2 | Offline, retries, double submit, kill mid-save | U | none | | Resilience review, then fixtures |
| S3 | Upgrade from the previous release | U | none | | Needs a device with 4.2.0 data |

## Findings

Severity P0 to P3 as in the brief. State: open, repaired (commit), retested (how), not a defect.

| ID | Sev | Finding | Root cause | State |
|---|---|---|---|---|
| F-001 | P1 | Gym weights followed the body-weight unit, so a UK lifter saw pounds | LOC-1090/1210 tied the two units | repaired `4d2882a99`; retested AT; device unproven |
| F-002 | P1 | A menu button could go dead after its sheet was closed | Shared BottomSheet reported a user close late and a stale flag could swallow the next close | repaired `d4aac1bcc`, `f77c82c27`, `c8c6932dd`; retested AT on a model of the sheet library; the owner's exact sequence was not reproduced; device unproven |
| F-003 | P1 | Logger: no visible way to move between exercises, add an exercise, remove an added set or find warm-ups; unequal boxes; unexplained tick box | Abilities existed behind holds and a menu | repaired `b3fc85f23`..`b15ad610f`; retested AT and SIM; gestures unproven on device |
| F-004 | P1 | The app's own automated gate is not usable: 16 suites red locally, CI hangs | not yet known | open (G1, G3) |
| F-005 | P1 | Comprehension: of the 19 most serious findings, 7 were repaired on main and 4 on this branch (diary day tools, food rows, worded Select and Delete, water card). 8 remain (see U1) | see the review | partly repaired; rest open |
| F-006 | P1 | A second workout started from "Blank workout" in the Today options sheet, or from Build workout, replaced the live workout in the store and orphaned it | no live-workout guard on those three paths | repaired `f4979f8b3` (refuses, offers "Return to workout"); reviewer: sound; a workout completed by a remote sync while live is unproven |
| F-007 | none | Remove exercise in the logger | already asks for confirmation (Cancel / Remove) | not a defect; pinned `b19918abc` |
| F-008 | P2 | Pounds users saw kilos on the exercise History chart (N-07). displayFormat.js:35 and settingsSearchIndex.js:45 are not user-facing. coachReport.js:115 is kilos only | chart model ignored the gym unit | chart repaired `df138c615`; coach report left as a rule for the owner |
| F-009 | none | Suggestion of 94.5 kg after 111 kg x 24 | approved back-off for set 2 onward (design section 13); set 1 holds or rises | not a defect; pinned in n5 tests |
| F-010 | P1 | Account deletion and consent withdrawal left rows in `marketing_email_log` (includes a `suppressed_wellbeing` status) and `marketing_survey_responses` (free text) | no foreign key, so missed by `delete_user_data()` | repaired `e2416074d`: supabase/migrate_206 restates the function with two added deletes (diff against migrate_170 body: only those lines) and a new guard test fails for any uncovered user table. NOT applied: needs the owner's instruction, through apply-named-sql.yml. Rows already orphaned are not cleaned |
| F-011 | P2 | After sign-out, home-screen widgets kept the last account's routine name, weekly count and friends count | native widget copy never cleared | repaired `6f16c8e01` (cleared in the one wipe step all three paths use); failing-first test; not run on a device |
| F-012 | P2 | Hidden diagnostics screen opens in release builds after seven taps on the version in Settings, About | SettingsAboutScreen.js:104-118 | to check what it shows |
| F-013 | P2 | Not proved: no Sign in with Apple token revocation on account deletion (store-review risk) | no revoke call in supabase/functions/delete-account | suspected |
| F-014 | P3 | "Export everything (CSV)" holds sets, diary and weights only; exported files stay in the cache folder after sign-out | fullExport.js:99 | open |
| F-015 | P3 | A records reset is not pushed to the server (RECORDS_RESETS_PUSH = false), so it may not survive a reinstall | src/lib/sync/featureFlags.js:215 | to test |
| F-016 | closed | Website dependency advisory (web/ folder only) | version pin | landed on main at `3905f67dc` with the owner's approval; out of scope for the app audit at the owner's instruction |
| F-017 | P2 | The local gate on this PC cannot go green: 16 guard suites fail only on Windows | path separators in guards | open; queued behind the tab-screens builder (same files) |
| N-01 | P2 | Share card said 3/4 when Today said 4 of 4 after a session ended early | card read a different count | repaired `2401d8c23`, behaviour test `3a6329126` |
| N-02 | P2 | Coach, check-in and weekly story counted raw rows: a duplicate read 4 of 4, extras 5 of 4 | raw COUNT in getWeeklySessionStats | repaired `f6ef56184`; that repair wrongly changed the no-plan "Workouts this week" figure (reviewer); repaired again `13bfc737a` with two named figures |
| N-03 | P3 | Finish prompt counted warm-ups | used the all-sets count | repaired `fa109f9e8`, `5547241ff` (warm-up-only workouts now say "You have logged warm-up sets only and no working sets yet.": new copy, owner may change) |
| N-04 | P2 | Assisted "best set" was the most assistance | max weight | repaired `faedc88c9`, `9fc6a3a25` |
| N-05 | P1 | An improving assisted lifter was told they had plateaued and should swap | plateau and progression compared assistance as if it were load | repaired `e92c1e747`, `9fc6a3a25` (zero assistance is best; falling assistance is never a stall). Ordinary lifts pinned identical |
| N-06 | P2 | Per-hand volume in exercise history was half the summary figure | multiplier not applied in history | repaired `9d43a990a`; reviewer: sound |
| N-07 | P2 | Exercise History chart stayed in kilos for a pounds user | model ignored gym unit | repaired `df138c615`; reviewer: sound |
| F-018 | P1 for Android | The Android release build failed on GitHub (see G5) and has not succeeded since 27 Sep | not yet known | open |
| R-1 | rule | 111 kg x 24 on a 12 to 15 prescription records a one-rep-max record | calculate1RM | owner decision |
| R-2 | rule | Coach report shows kilos to a pounds user | coachReport.js:115 | owner decision |
| R-3 | rule | By-meal rows can read 10 + 10 while Total reads 21 (each rounded once) | MacroBreakdownSheet.js | owner decision |
| R-4 | rule | A custom food saved with a blank macro is stored as 0 g and the day total looks complete | AddCustomFoodScreen.js:282 | owner decision |

## Agents used

| Task | Model | Effort | Mode |
|---|---|---|---|
| Inventory | Haiku | low | read-only |
| Trust and privacy review | Sonnet | medium | read-only |
| Failing-gates triage | Sonnet | medium | read-only |
| Numbers fixtures | Sonnet | medium | adds tests only |
| CI leak hunt | Sonnet | medium | read-only |
| Numbers repairs, two rounds (same agent as the fixtures) | Sonnet | medium | writer |
| Repair review, two rounds | Sonnet | medium | read-only, separate worktree |
| Widget and deletion repairs | Sonnet | medium | writer |
| Gate repairs | Sonnet | medium | writer, separate worktree, overlapped in time with the numbers writer on disjoint files |
| Tab screens onto one kit (started before the audit) | Sonnet | default | writer |
