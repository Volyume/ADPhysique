# Handover, 2026-12-23: the cloud session moved to the founder's PC

Everything the cloud session held that was not already in the repo is in this folder. Nothing here is live code.

## Where the work stands

- UX review of the whole app (D255, D256): every fix is on `main`, all project checks pass and Main CI is green.
  The review is `docs/ux-review.md`.
- NOT DONE: the emulator pass. Nothing has been run on a phone or an emulator. The steps are
  `docs/DEVICE-CHECKLIST-4.6.md` (118 to 134 are this review's; 1 to 117 cover every earlier unbuilt change) and
  section 6 of `docs/ux-review.md`. The cloud container has no hardware acceleration, so its emulator was too slow
  and the founder stopped it. It runs from a Claude Code session on the PC with a local debug build
  (`npx expo run:android`), which is free and never uploaded but still needs the founder's go under the build rule.
- The founder's goal (the `/goal` text quoted in the `docs/ux-review.md` header and in D255) does not carry between
  sessions. It has to be set again in the PC session.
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
  change. 296 are there; the other 627 arrive in batches from the founder's separate Claude chat.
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
