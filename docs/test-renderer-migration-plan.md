# Plan: moving the component tests off react-test-renderer

LOC-873 (LOC-855 piece 16), register row F-375. This is the plan item the row asks for. It is a plan, not a migration: nothing here moves a test. Written 5 Dec 2026.

## The problem, as measured
- `react-test-renderer` is deprecated under React 19. Its warning prints about 4,340 times in a full run.
- It has no layout. It cannot say how wide a word is, whether a column clips, or whether two things overlap. A misaligned screen can pass every test; the only pixel-level check is `scripts/paper-render/`, which does not draw images or charts faithfully.
- 417 test files import it (`node scripts/ci/token-counts.js --json`, `tests.reactTestRendererFiles`).

## What already helps (so the plan does not repeat it)
- `scripts/paper-render/clipCheck.js` finds clipped text in a Chromium render of a screen; the hand-off of every screen piece runs it at 412, 360 and 360 at 2.0x text.
- `src/__tests__/helpers/fontScale.js` (`withFontScale`) renders a component at the phone's largest text size inside a test (F-383).
- `src/components/__tests__/iconOnlyTouchTarget.test.js` reads the box a shared control hands its touchable and adds the hit slop, which is the one geometry fact the test renderer can give.

## The plan
1. **Hold the number.** `tests.reactTestRendererFiles` is in `scripts/ci/token-counts.baseline.json`; the CI check fails if it rises, so no new test file starts on the deprecated renderer without a recorded decision to raise the baseline.
2. **New tests use the replacement.** The candidate is `@testing-library/react-native` on a supported renderer. It is a new dependency, so it needs the owner's yes (name, purpose, licence) before the first test uses it: *`@testing-library/react-native`, to query a rendered component the way a user does and to drop the deprecated renderer; MIT.* Until that yes, step 1 holds the line and nothing else changes.
3. **Migrate by what each test needs, cheapest first.**
   - Tests that only read rendered text or press a control (most of the 417): a mechanical change of the render call and the queries, done a folder at a time (`src/components`, then `src/screens`), each folder one commit, each commit green on its own.
   - Tests that read a style or a prop off the tree: keep as they are until the folder is done; they are the ones that need a hand.
   - Tests that read the source file as text (the guard tests, F-380): not affected by the renderer. `node scripts/ci/test-contracts.js <file>` lists them before a restructure.
4. **Layout assertions go where layout exists.** A test that must say "these two do not overlap" or "this does not clip at 2.0x" is a paper-render check (`clipCheck.js`, a geometry assertion on the Chromium render), not a test-renderer one. The reference tool (`scripts/paper-render/referenceCheck.js`, F-385) is where a stored before-and-after lives.
5. **Done when** `tests.reactTestRendererFiles` is 0, the deprecation warning is gone from a full run, and the baseline entry is deleted.

## What this does not do
It does not start the migration, add a dependency, or change a test. It does not make the test renderer see layout. Step 2 waits for the owner's yes on the dependency.
