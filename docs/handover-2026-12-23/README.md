# Handover, 2026-12-23: the cloud session moved to the founder's PC

Everything the cloud session held that was not already in the repo is in this folder. Nothing here is live code.

## 25 December 2026, later

**State of main:** `46f019969` (every server function call names the EU region) is on main. `31bc83df7` (the Coach
tab's decision line) and `d41514ba5` (Send to AI on a workout not done today) land on main with these lines; check
`git ls-remote origin main` before relying on them. This replaces the "State of main" line in the section below.

**It adds:** the Coach tab says what the decision screen says, with one phrase for added sets; Send to AI's message
depends on when the workout was done; EU region on every function call. Evidence `docs/ux-review.md` 3.16; phone steps
`docs/DEVICE-CHECKLIST-4.6.md` 325 onwards; rulings D307 to D309.

**Seen:** the first two on the Android emulator, on a clean build of those commits. Not seen: sets added with a
recovery week next, a plan that climbs by itself, anything on an iPhone.

**Owed:** next, the Coaching history week that shows "More sets" beside "Training sets stay the same". The rest is in
`docs/TASKBOARD.md`, "NINTH PASS". Then "TENTH PASS" (Coaching history, lowest volume band; D310, D311; ux-review 3.17). Then "ELEVENTH PASS" (coach's words; D313, D314; ux-review 3.18). Then "TWELFTH PASS" (tracker food, restore version, tracker setup; D315, D316; ux-review 3.19).

## 25 December 2026

**State of main:** `d489a49b` (the 24 December evening landing below is on it). This landing sits in the working tree on
top of it.

**It adds:** "Send to AI" (ChatGPT, Gemini, Claude or another app) in place of "Ask for feedback"; engine pass two
(eased days set aside, unrated climb after a break); logger batch two (set counting, hollow rep bests, your lifts first
in search); four first-run cuts (29 taps to 22, 7 set-up steps to 5, Community no longer part of it). Evidence `docs/ux-review.md` 3.15; phone steps `docs/DEVICE-CHECKLIST-4.6.md` 292 onwards; rulings D296 to
D306. Nothing seen on an iPhone.

**Two new native modules,** `expo-clipboard` and `expo-intent-launcher`: a new store build is needed before a phone
outside the emulator has them. None was started.

**In flight:** nothing from this landing (the independent review of the first-run change is done and its two findings
are fixed). Approved and not built: questions inside the app. Not started: the weekly summary
for a human coach.

**To resume:** read `docs/TASKBOARD.md` "EIGHTH PASS" (next engine job first), then `docs/ux-review.md` 3.15 and section
5 items 46, 48, 49 and 50.

## 24 December 2026, evening

Built and tested in the working tree, to land together: logger gaps (unlikely numbers, personal best on the set,
one-sided lifts per side, double-logged and "Log remaining" faults), the coach's climb back after a break and the
eased-weight fixes, the block review report, injuries in the handover report, "Ask for feedback", "This week is
different", Hevy import, and the deficit hold under 18 or BMI under 18.5. Needs a new build. Nothing has been seen on
an iPhone. Evidence `docs/ux-review.md` 3.14; phone steps `docs/DEVICE-CHECKLIST-4.6.md` 233 onwards; rulings D286 to
D295; open items in `docs/TASKBOARD.md`, "SEVENTH PASS".

Seen on the combined build on Android, late on 24 December: the climb back after a break (32 days away: 85 kg, then
92.5 kg), a below-par day holding 95 kg on every set, ten sheets closed with no crash, the summary times, and the tabs
with no error screen or clipped text. The weekly review and the Coach "why" sheet were not seen (no review on the test
account).

Owed next, in this order (detail in `docs/ux-review.md` 3.14, "Found, not fixed"):

(Updated 25 December: items 1, 2 and 5 are fixed, and item 4 for the case described. See the section above.)

1. Engine: a readiness-eased session becomes the base for the next one (next engine job, old-against-new proof).
2. Engine: after a break, an unrated session at the top of the range holds once before stepping up.
3. Engine: weights the bar cannot make, and pounds rounded on the kilogram grid.
4. "Keep these changes?" counting an added set after a readiness answer served one set fewer.
5. The "most reps at that weight" PB mark.
6. The sheet-wrapper pattern on Welcome, onboarding and the scanners.
7. Tick speed: the 0.2 s standard is met for accepting the next touch (173 ms median) and not yet for showing a second
   quick tick (about 0.5 s). Measure on a real phone.
8. New-phone restore order: the person's own plan first.
9. The founder's decisions (`docs/ux-review.md` section 5, items 43 to 47).

## 24 December

Version 4.7.1 (iOS build 19) was submitted to TestFlight from `5423e237d`. `main` is ahead of that build
(`a4382f3c0`, `1930df3fa`, `5c7e6c1c2`). Nothing has been seen on an iPhone. The live handover is
`docs/ux-world-class-audit-2026-07-09/_HANDOVER-AND-RESUME.md`; the lines below are as they stood on 23 December,
except the video count.

## Where the work stands

- UX review of the whole app (D255, D256): every fix is on `main`, all project checks pass and Main CI is green.
  The review is `docs/ux-review.md`.
- NOT DONE: the emulator pass. Nothing has been run on a phone or an emulator. The steps are
  `docs/DEVICE-CHECKLIST-4.6.md` (118 to 134 are this review's; 1 to 117 cover every earlier unbuilt change) and
  section 6 of `docs/ux-review.md`. The cloud container has no hardware acceleration, so its emulator was too slow
  and the founder stopped it. It runs from a Claude Code session on the PC with a local debug build
  (`npx expo run:android`), which is free and never uploaded but still needs the founder's go under the build rule.
- The founder's goal does not carry between sessions. Its full text is in `GOAL.md` in this folder, to be set
  again with `/goal` in the PC session.
- Small items found in the review and not fixed, each waiting for the emulator: Progress photos capture and route
  modals are not yet BottomSheet; one failure toast draws under `PhotoDetailsSheet`; Community Moderation shows
  "Moderators only" when the membership read fails; Manage records states its baseline as fact when the read of
  resets fails; "Remove" in How you train fails silently; five screens are blank under the header during instant
  local reads. Seven behaviours from the first lane have no behaviour test yet (LiftProgress reload, BuildWorkout and
  SessionEdit keyboard chain, BodyMetrics stone to pounds and delete with Undo, AvoidedMovements states,
  WorkoutHistory hidden search, Plans folder error and two-line names).

## Demonstration videos (D253)

- The videos live on the `exercise-loops` branch (never merge it into `main`). The app reads `manifest.json` and the
  files from that branch through `src/lib/exerciseLoops.js`; a new batch on the branch needs no import and no app
  change. All 923 are there (24 December), one for every library exercise.
- Nothing is uploaded anywhere and nothing is paid for (founder: "No. We are not paying for storage").
- Exercise text and tags already match the narration (`8224f106`). No weight plate equipment value (D253).
- `import-exercise-videos.mjs.txt` and `import-exercise-videos.yml.txt` are the re-runnable import written in case
  the videos ever move to real storage. They are kept as text on purpose: not a workflow, not a script the repo
  runs, and no destination is set. Do not activate them without the founder's go.
- The demonstration videos are in the next build ("Next build will have the guides too"); their phone steps are in
  `docs/DEVICE-CHECKLIST-4.6.md` under "Demonstration videos".

## Before any build (founder actions, unchanged)

A build needs the founder's explicit go for that build, a 4.6.0 bump with an empty What's new, the EAS iOS
provisioning profile with the HealthKit entitlements, the Play health-permissions declaration, the App Store privacy
labels, the updated privacy pages, and the device checklist. Detail: the top entries of
`docs/ux-world-class-audit-2026-07-09/_HANDOVER-AND-RESUME.md`.

## Goals suggested for later

`NEXT-GOALS.md` holds six paste-ready goals written for the founder on 2026-12-22. Goals 1 (proof without a build)
and 3 (one view of the person) have been run. Goals 2, 4, 5 and 6 have not.
