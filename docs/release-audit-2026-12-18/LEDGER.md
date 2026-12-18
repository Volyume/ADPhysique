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
| Billing sandbox | Store billing through react-native-iap; needs a device signed in to a store sandbox account | Blocked here; static review of the paywall and entitlement code instead |
| Synthetic accounts and sandbox services | The only test account is one dedicated end-to-end user on the real EU-Dublin database, used by two Maestro flows on GitHub | No rows read or written by the audit; account isolation reviewed from code and migration files |
| End-to-end checks | Two Maestro flows only (consent gate; blank workout surviving process death), manual dispatch on GitHub | Reported as the whole of the automated end-to-end coverage |
| Widgets | To be confirmed by the inventory | Recorded as absent if absent; not built |
| Photo Scan terms (Leanness Score, Scan Confidence, Progress Signal, Why it changed) | Present in source | Claims checked against the code |
| Founder-only plan | To be confirmed by the inventory | Recorded as found or absent |

## Coverage

Status: P pass, F fault found, B blocked, U untested, R running. Evidence kind: RT runtime on a device or emulator, AT automated test, SR static review, SIM simulated (rendered pictures), none.

| ID | Area | Status | Evidence kind | Evidence | Next action |
|---|---|---|---|---|---|
| G1 | Whole Jest suite | F | AT | 16 suites fail on this PC at the base (same list all day) | Triage each: environment, stale pin or real defect |
| G2 | Typecheck, lint, imports, token counts | R | AT | `.audit/gates/` | Read results |
| G3 | GitHub Main CI | F | AT | Jest job hangs about 6 hours per push; token counts, Expo Doctor and web audit fail | Diagnose from the logs; repair on the audit branch |
| G4 | iOS build | P (4.2.0 only) | RT | Run 50280588167, Apple build 100. No 4.3.0 build exists | Owner's call |
| G5 | Android build of the candidate | U | none | | Owner's call |
| M1 | Route and feature inventory | R | SR | `.audit/inventory.md` | Reconcile with the brief |
| U1 | Comprehension of every screen (first pass) | F | SIM | docs/audit/operability-and-consistency-review-2026-12-18.md: 115 findings, 19 most serious | Repair in ranked order; community screens not reviewed |
| J-A | First use and return | U | none | | Needs a running build |
| J-B | In the gym (logger) | F then repaired, unproven on device | AT, SIM | logger commits; swipes never run on a device | Device check |
| J-C | Numbers users must trust | U | none | | Hand-worked fixtures |
| J-D | Nutrition, progress, coaching | U | none | | Hand-worked fixtures |
| J-E | Trust, account lifecycle, payment | R | SR | `.audit/trust.md` | Rank findings |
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
| F-005 | P1 | 12 of the 19 most serious comprehension findings remain (dead ends, dead-looking main buttons, hidden diary abilities, unlabelled controls, first-run cards with no selected state) | see the review | open; tab screens in progress on `kit/tab-screens` |
| F-006 | P2 | A blank workout can be started from Build workout while another workout is live (no guard) | reported by a builder, not yet reproduced | hypothesis; to test |
| F-007 | P2 | Remove exercise in the logger has no undo | `handleRemoveExercise` | open; to confirm |
| F-008 | P2 | Pounds users still see hard-wired "kg" in several places (coachReport.js:115, displayFormat.js:35, exerciseDetailModel.js:106 and :141, settingsSearchIndex.js:45) | literals | open; to confirm each |
| F-009 | P2 | A weight suggestion went down after a session far above the rep target (111 kg x 24 against 12 to 15, next suggestion 94.5 kg) | not investigated | hypothesis; to test with a fixture |

## Agents used

| Task | Model | Effort | Mode |
|---|---|---|---|
| Inventory | Haiku | low | read-only |
| Trust and privacy review | Sonnet | medium | read-only |
| Tab screens onto one kit (started before the audit) | Sonnet | default | writer |
