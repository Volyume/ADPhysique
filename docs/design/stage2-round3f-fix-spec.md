# LOC-804: round 3f check fix, item 65 (spec)

The CEO decision on LOC-803, recorded here so the code edits cite it. Source: the LOC-804 task description and "Round 3f check", item 65, in `docs/design/stage2-piece3-design-review.md` at beb4daa28.

- **Cause (producer):** `src/preview/b/nutrition/Info.js` draws every `rows` entry in one shape, a strong name with a small muted tag beside it and a body below (built for sections 2 and 3, where the live `MacroLine`/`PhaseLine` have a name and a rate). Section 4's tips were forced into that shape, so the live bold lead-in became the muted tag and tip B was split mid-sentence.
- **Fix:** give section 4 its own row kind: the tip letter as the marker (as the live `BulletRow num`) and ONE paragraph in the body role whose lead-in is bold and runs straight on into the rest of the sentence, as `NutritionEducationScreen.js:122-136` (`<Body><Strong>lead</Strong> rest</Body>`). Text must be exactly the live wording (keep the spaced "25 to 30 g" figures from item 63). Use the kit's text primitive for the nested bold (a nested `T` with the strong weight, or the kit's existing run-in pattern if there is one); do not invent a new token. Sections 2 and 3 stay exactly as they are. Do not change the live screen.
- **Sweep (class: a live run-in bold paragraph drawn as a caption over a body):** search the live screens for bold text nested inside a paragraph and, for each one that has a counterpart in the samples, check how the sample draws it. List every hit. Fix each sample that splits a run-in lead-in into a separate line or caption, the same way.
- **Recurrence guard:** a Jest test that renders `NutritionEducation` and asserts each section 4 tip is one body text node whose first child is the bold lead-in and which contains the rest of the sentence, and that no lead-in is drawn in the muted detail role. It must fail on `c9cb44b58` and pass on the candidate.
- Change preview code only (`src/preview/**`, `scripts/paper-render/**` and their tests, `docs/design/**`).

## Sweep result (run on c9cb44b58 plus this fix; the search is a JSX parse, rerun with the two scripts named in the candidate report)

Searched `src/screens/**` and `src/components/**` (tests excluded) for a text element (`Text`, `Body`, `T`, `Strong` and the like) nested inside another text element, by JSX parse (so a multi-line element and an expression child are read), and for `**` copy and bold-segment helpers (`renderBold`, `parseBold`, `splitBold`: none). 22 nested text elements; 10 are bold run-ins, the other 12 change only colour, size or are regular weight (listed in the candidate report).

| Live | Run-in bold | Sample counterpart | How drawn | Action |
|---|---|---|---|---|
| NutritionEducationScreen.js:122, 129, 136 | `<Strong>` lead of tips A, B, C | `src/preview/b/nutrition/Info.js` | was a caption over a body (item 65) | fixed: one body paragraph, nested strong run |
| MealPlanScreen.js:1622 | `seasonName` (semibold) in a "Season to taste" line | `src/preview/b/nutrition/Library.js:89` | already `<T detail><T labelStrong>name </T>why</T>`, one node | none; pinned by the new test |
| MealSection.js:326 | `seasonLabel` (bold) "Optional extras..." run in front of the names | none (the sample draws the CuratedMealSheet heading, a separate live Text, `Library.js:124`) | not a run-in in the sample | none, no counterpart |
| WelcomeScreen.js:158 | `signInAction` "Sign in" | none (the welcome frame draws the buttons only) | n/a | none |
| AuthSheet.js:490 | `textActionAccent` " Sign in" / " Create an account" | none in the samples | n/a | none |
| ExercisePickerModal.js:729 | `existingMatchName` (the existing exercise's name) | none in the samples | n/a | none |
| SubscriptionPolicyScreen.js:108, 153 | `<Strong>` lead | none: dormant, unregistered billing surface | n/a | none |
