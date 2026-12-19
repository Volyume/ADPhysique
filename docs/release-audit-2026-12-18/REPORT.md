# Release audit report: 4.4.0 (iOS build 15)

19 December 2026. Branch `claude/audit-release-4.3.0`, head `25cf2507` plus this file.

## Verdict
Ready for a test build. No open P0 or P1 in what could be checked without a phone. One conditional P1 is known and deliberately left for its own change (offline cold start with an expired sign-in, below). Gestures are unproven until run on a device.

## Checks on the final tree
- Jest, whole suite: 2,215 suites, 37,709 tests, all passing (17 skipped as before).
- `eslint . --max-warnings 0`: clean. `tsc --noEmit`: clean. `check:imports`: OK. `check:tokens`: none above the baseline.
- Renders: every screen (181 frames) in light theme, at 360 px, and at font scale 2, scanned for clipped, overlapping and off-screen text and for contrast.

## What changed
**Data safety**
- One refused row no longer blocks the rest of a sync batch (weekly check-ins, body composition). A refused sign-in is treated as one failure, not split.
- Weekly check-in and weigh-in saves are serialised; a second weigh-in the same day updates that day's row. Check-in submit and Log set cannot fire twice on a double tap.
- Rest timer state survives the app being killed. Workout length cannot be negative.
- Sign-out now deletes the full export, the food diary export and the before/after progress image from the cache.
- "Last saved online" moves only on a clean save.

**Logger**
- Swipe left and right between exercises. One tap logs an untouched suggested set (stored as accepted, not typed). One tick style for done, active and upcoming sets. Compact Guide, History, Records.

**Design**
- Rows sit in panels with a section label everywhere (Settings, Coach, Train, Progress, Community, Nutrition). One selected style for chips and options. One back link. One empty state. Disabled buttons are a quiet fill, not faded.
- Coach: one status panel with the decision in numbers, absent under calm mode, an open ED flag, a positive screener or a failed read.
- Large text: fit-content buttons and chips wrap instead of running off-screen; Consistency labels no longer overlap.

**Gestures**
- Swipe actions on: workout history, recent sessions, saved workouts, routine exercises, saved meals, recipes, food rows, body-weight entries, your own community comments. Every swipe action is also an accessibility action.

**Nutrition**
- Recent, favourite and often-used foods log in one tap with Undo; allergen confirmation still runs first. Copy yesterday and Saved meals sit under Log food.

## Open, by owner decision
1. **Offline cold start with an expired sign-in** shows "Could not check your sign-in" until signal returns (RootNavigator, pre-existing since October). Recommended as its own change after this build.
2. **Cloud migrations written, not applied:** 202, 205, 206, 207. 207 stops an older phone overwriting a newer workout edit.
3. **One-tap logging of a suggested set** reverses the earlier guard (LOC-860 F-180). Confirm it stands.
4. **Same-day weigh-in** now updates the day's entry instead of adding a second.
5. Sign in with Apple token is not revoked on account deletion (needs an Apple key and an edge function deploy).
6. Consent wording, RPE/RIR, the 111 kg x 24 record, rounding: unchanged, as before.

## Security pass (read-only)
No P0 or P1. Migrations 190 to 207: RLS on every new table, definer functions pin `search_path` and check the caller. No secrets in the tree. Hardening items, not in this build:
- Sentry performance spans are not scrubbed (errors and breadcrumbs are).
- Sentry key-name patterns are anchored at the start, so `currentWeight` style keys rely on value patterns.
- Telemetry and food-sync functions lack an explicit revoke from anon (they refuse a null caller).
- `@react-navigation/native` 6 carries a deep-link denial-of-service advisory; the fix is a major upgrade.
- `xlsx` is used only by a seed script and should move to devDependencies.

## Not verified here (needs a phone)
- Every gesture: set-row swipe, exercise paging, list swipes. A swipe that starts on a set row never changes exercise.
- Sign-in messages over the open sheet; widgets after sign-out; Graphite in daylight; kilos after updating from 4.2.0; lock-screen rest timer actions.
- None of the large-text fixes was looked at in a screenshot after the change; they were re-checked by the scanner only.
