# LOC-877 piece 20a spec: p1, p2, p3 (owner decisions, 11 Dec 2026)

Owner answers (document `owner-answers` on LOC-855, card e8cd6940, accepted 11 Dec 2026 06:36 UTC), item wording verbatim:

- p1 Privacy defaults and photo storage: Yes: usage-data sharing becomes opt-in and syncs with the account; the anonymous photo-calibration upload runs only with that consent; progress photos are encrypted at rest; photos, scan scores and clips join the backup. Rows: F-006, F-056, F-057, F-255.
- p2 Account deletion, export and the food lookup key: Yes: a failed delete-account call retries the credential deletion and tells the user plainly; a full CSV export (workouts, food, weight) exists; the US food-database key moves behind our own server call so it is not inside the app. Rows: F-004, F-005, F-259.
- p3 Onboarding and sign-up clean-up: Yes: consent page gets a summary and a back arrow (wording unchanged); Welcome copy matches the consent wording and shows the new screens; the email-confirmation return path works; Apple and Google first with email beneath; no pre-selected session length, hour, day or units; plain words for technical terms; the 'Volyume is free' line reads as approved; back control and draft handling on the first wizard screen. Rows: F-021, F-023 to F-026, F-031, F-049, F-051, F-402, F-404.

Source of the yes wording: card e8cd6940 options p1, p2, p3 (quoted per item). Register text: `docs/design/volyume-fixes-register.md` and `-evidence.md`. Recon done by reading code on the base commit; line numbers are from that commit. **Not checked:** nothing was run yet; the tests named are pins found by reading, to be re-run.

## (a) Approved frame elements
None of the p1 to p3 surfaces (Settings > Privacy, Settings > Your data, consent, Welcome, sign-up sheet, onboarding wizard, start choice, privacy policy) appears in the approved Stage 2 frames (register says "not in the approved PNGs" for each). Layout stays on the design-system kit already used by those files; no new frame to match, so no pair sheet is possible for most rows (see "Renders" at the end).

## (b) Current capabilities that stay, and where
- Settings > Privacy: usage-data switch (stays, flips meaning to opt-in), app lock, member email, health-consent rows: unchanged places.
- Settings > Your data: workout CSV export row (stays, widened to "Export everything (CSV)"), JSON backup export/import, import from Hevy/Strong, clear history: unchanged.
- Delete account: edge-function call, RPC fallback, local marker and server backstop, retry at next sign-in: all stay; one in-session retry added, plain alert wording.
- Consent screen: every locked heading, bullet and word order, version stamp, checkbox, fixed Continue footer with disabled reason, decline/exit rows: all stay; summary line and back arrow added.
- Welcome: first-screen facts, coach line, Continue: stay; one sentence reworded.
- Sign-up sheet: Apple, Google, "Continue with email" (create) / email fields (sign in), notices, policy page: stay.
- Wizard: all steps, drafts, hardware back: stay; StartChoice gains a resume banner instead of silently redirecting.

## (c) Owner brief bullets for these screens
The owner's yes wording (below, per row) is the brief; LOC-855 sections 2 to 13 name none of these screens.

## (d) Rows, intended fix, and status found on main

| Row | Owner's yes wording | Found on base | Intended fix |
|---|---|---|---|
| F-006 | usage-data sharing becomes opt-in and syncs with the account | not fixed (`transport.js:97` default on; `useAppStore.js:2535`; key excluded from sync `sync.js:1816`) | New key `@volyume_usage_data_consent` (explicit grant only; legacy `analyticsOptOut` values are ignored, so nobody is opted in by silence). Transport default off. Settings switch reads/writes it. Key added to synced and guarded pref lists, every write stamps; pull re-applies to the store. Old key stays excluded. Policy text and search index reworded. |
| F-255 | calibration upload runs only with that consent | not fixed (`progressScanStore.js:427-444` unconditional) | Gate on the consent flag and on the existing fail-closed calm-or-ED read (`usePhotoSuppression.readEdOrCalmSuppressed`). Policy paragraph corrected. |
| F-056 | photos, scan scores and clips join the backup | scan scores already in JSON backup (`database.js:8870-8873`); images and clips not | **Needs a ruling** (reported to ceo-fable-1): 25 MB JSON cap cannot hold photos or clips. Proposed: widen the existing media-folder backup (`deviceOnlyMediaBackup.js`) into a Settings > Your data row plus a matching restore, no schema. Not built until ruled. |
| F-057 | progress photos encrypted at rest | not fixed (`progressPhotos.js:264-270` plain JPEG) | **Needs a ruling** (reported to ceo-fable-1): no AES library and no new dependency allowed; needs native module work and 13 reader sites. Not built until ruled. |
| F-004 | failed delete-account call retries the credential deletion and tells the user plainly | not fixed (`useAccountActions.js:316-356`, retry only at next sign-in `RootNavigator.js:1792`) | One bounded in-session retry of `delete-account` before the RPC fallback; closing alert says plainly what is done and what is pending. Pins re-anchored. |
| F-005 | a full CSV export (workouts, food, weight) exists | not fixed (`SettingsDataScreen.js:293-323` workouts only; no weight CSV) | New `src/lib/fullExport.js` (weight reader skips deleted rows; reuses workout and diary CSV builders, all dates); Settings > Your data row "Export everything (CSV)" shares the three CSV files in turn. |
| F-259 | key moves behind our own server call | not fixed (`usda.js:20-33`) | Client calls an edge function `usda-proxy` (source added under `supabase/functions/`); key read removed from the app. **Deploy and the USDA secret are founder actions**; until deployed USDA lookups return nothing (logged once). Sequencing reported to ceo-fable-1. |
| F-021 | consent page gets a summary and a back arrow (wording unchanged) | partly (LOC-870: footer, hint, checkbox beside label); no summary, no back | One non-locked summary line at the top (outside the version-stamped text); back arrow in a header running the existing sign-out exit (the stack has no screen beneath, gate order untouched). Collapsible headings NOT built (owner's wording does not list them; hiding locked text needs a separate ruling). Pins `Article9ConsentScreen.layout.test.js:114-119` and `campaign5.firstUse.test.js:206-213` re-anchored with the owner's decision stated. |
| F-023 | Welcome copy matches the consent wording | not fixed (`WelcomeScreen.js:17`) | Reword to the consent screen's own sentence about image files; test pin re-anchored. |
| F-024 | Welcome shows the new screens | hero already removed (LOC-870); odd Login line is `AuthSheet.js:403` | Login line reworded; **showing the new screens needs real captures of the redesigned screens as image assets** and a pinned test forbids images on Welcome. Reported to ceo-fable-1 as a question; not built until ruled. |
| F-025 | email-confirmation return path works | not fixed (`AuthSheet.js:235-249` notice has no action) | Notice gains "Open mail" (Linking) and "Resend email" (`auth.resend`, through `beginAuthFlow` so the nonce binding holds). `authDeepLink.js` untouched. |
| F-026 | Apple and Google first with email beneath | already satisfied (`AuthSheet.js:392-400, 493-499`) | No rebuild. Evidence recorded; stale "equal way in" comment corrected. |
| F-031 | no pre-selected session length, hour, day or units | not fixed (`ProOnboardingScreen.js:866, 985, 1001, 819-842`) | Initial state null for the four; validation gates and the "still needed" list; save paths guard null. Old drafts with saved values restore as chosen. |
| F-049 | plain words for technical terms | not fixed (`PrivacyPolicyBody.js:34, 52-57`) | Policy words changed in plain language; `LAST_UPDATED` and pins re-anchored. Locked consent text not touched. |
| F-051 | the "Volyume is free" line reads as approved | line is the founder-approved 20 Oct wording (`challenges/copy.js:36-40`) | No change; recorded with this evidence. Consent text and `CHALLENGE_CONSENT_VERSION` untouched. |
| F-402 | back control on first wizard screen | already fixed (LOC-870: `ProOnboardingScreen.js:2740`, hardware back `1296-1302`) | No rebuild; evidence and existing test `campaign5.firstUse.test.js:190-205`. |
| F-404 | draft handling on the first wizard screen | not fixed (`StartChoiceScreen.js:95-105` redirects) | Draft found shows a resume banner above the three options instead of redirecting. Tests re-anchored. |

## Verification plan
`npm run lint`; jest only on changed and related suites (`env -u NODE_ENV`, `--silent`) and their guards; `scripts/redesign-sweep` on changed files. No full suite (operator ruling 11 Dec). Max 3 commits.
