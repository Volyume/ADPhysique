# Weekly check-in prototype

This branch is for private evaluation. The existing coach decides. No review question can write a change. Post-workout sharing is outside this change.

## What runs where

1. The food reader preserves the two local calendar windows separately. The weekly output saves its inputs and reasons, with the first and latest reads for the same submission. The target timeline is per account and starts with observed saves. A cloud replacement invalidates the earlier local timeline. An unknown target stays unknown. The timeline records the last saved target for the day. It cannot tell which meal came before an edit within that day.
2. The review reads finished plan sessions separately from total workouts and evidence. PR names come from the same qualifying rows as the count. The preview and accepted allocations use the plan’s own changes. A missing breakdown cannot be recovered from a count of muscles.
3. Suggestions, local typed answers and optional model interpretation share the selected review. For interpretation the model sees only the confirmed question. It returns topic identifiers and a relative period. It cannot write prose, numbers, reasons or plan changes into the answer. A separate, optional wording experiment lets the model select verified sentences and topic headings for material openings and multi-part answers. The phone fills in all values. No open-ended generated claims are displayed. This experiment has not been assessed with a live provider or users. Never describe a successful topic match as evidence that AI improves understanding.
4. The review can show a single extra explanation. First and routine reviews can stay quiet. The detail view is optional. Numeric comparisons use dated records where available. Older reviews without a verified snapshot retain their existing review and cannot support all new questions.
5. Release is pending the following checks. No live provider, store submission, cohort recruitment or analytics upload is part of these tests.

## Weekly review switches

All seven switches default to on. Set a switch to 0 to disable it. The app and the coach-question function are deployed separately. AI requests still require consent.

| Setting | Capability |
| --- | --- |
| EXPO_PUBLIC_WEEKLY_QUESTIONS | Text entry and follow-ups |
| EXPO_PUBLIC_WEEKLY_SUGGESTIONS | Up to three supported questions |
| EXPO_PUBLIC_WEEKLY_EXPLANATION | Optional opening below the decision |
| EXPO_PUBLIC_WEEKLY_INTERPRET | Allow a consenting user to request language interpretation with typed questions |
| COACH_WEEKLY_INTERPRET | Separate server control for the new request type |
| EXPO_PUBLIC_WEEKLY_COMPOSE | Show Try AI wording on eligible explanations and answers |
| COACH_WEEKLY_COMPOSE | Enable controlled wording on the server |

Run with fictional profiles first. Check controls separately and together. Confirm normal review and Apply still work with all switches off. For a rollback, disable both AI settings server-side and set the corresponding app switches to 0. Existing model quotas and safety checks apply. No personal diary rows, notes or saved answers are added to the interpretation request. The question itself can contain personal information, so preview it before sending.

## Repeatable checks

- Run the repository Jest suite against src/lib/review/__tests__/weeklyReview.test.js. Its first thirteen cases correspond to the approved proposal in order. Some tests supply synthetic screen state such as receipts, allocation previews or classified outcomes. These are not device tests.
- Run node --test scripts/test-weekly-client.mjs scripts/test-weekly-storage.mjs scripts/test-weekly-score.mjs on Node 24. The storage tests run the source SQL using a temporary in-memory database and substitute the Expo handle and clock.
- Run deno test supabase/functions/coach-question/weekly_test.ts for the request and model response contracts. Exercise the actual authenticated handler in staging before allowing any real questions.
- Verify stock CI, app navigation, keyboard, localisation, accessibility, migration from an installed build, account switch, sign-out during a response, sync/restore, rollback, double submission, hidden figures, offline, quota and service failure on iOS and Android. Check multiple plan types and target overrides including daily cycling. Verify that older history never borrows future outcomes or today's targets.
- Validate the service's deployed shared limit, individual caps, actual provider charges, counted calls, latency and timeouts. At the code limit of 22,000 shared uses, 1,000 people average 22 uses per month across every feature. No automatic model call is needed for this opening. Do not release on projections alone.

## Wording and privacy

The default answer is immediate and local. A separate tap and confirmation send two to six labels to the authenticated function. Labels can reveal sensitive context such as a stress-related hold. Show them before sending. Neither the original question nor diary entries, values or notes are included in this second request. The writer receives the allowed sentence options in evidence order. Both the service and phone reject additions, missing sentences, changed placeholders and reordered claims. Failed or identical wording leaves the original visible. Show the figures uses the same underlying evidence for both versions.

Interpretation and composition each count as a separate request when used. Never assume the user consents to the second call because they chose the first. No opening invokes the service automatically. A pilot should measure whether constrained wording adds enough value to justify this extra step. Keep wording off if the ordinary local answer performs as well.

The synthetic suite covers the 37 typed demo prompts with targeted checks. It also exercises all sentence combinations for the eleven material openings and verifies silence on the two quiet cases. These checks establish specific facts and framing. They cannot establish comprehension or live model reliability. Run the client test with mocked consent, account, network and eligibility changes before device testing.

## Comparison protocol

Proposed pilot design, pending consent. Use 30 anonymous participant numbers from 0 through 29. Use all 13 fictional cases per person, once each. Rotate the order of cases. Assign existing, local or AI for the capability under test by the remainder of participant number plus case number minus one divided by three. This gives ten observations in each condition for each case. Keep the evidence identical between local and AI. Time the first attempt, then ask for a blind preference between the two enhanced outputs with order alternated. Do not capture the question or transcript.

Score correct only when the person can identify the decision, its actual reason, whether anything is waiting for their choice, the relevant dates and any uncertainty. Count an invented cause, number, unit, date, applied state, unsupported suggestion, visibility failure or cross-account disclosure as critical. Cases 11 and 12 are routine controls. Evaluate each capability separately using a separate file.

Use node scripts/score-weekly-review.mjs results.json with a JSON array of rows. Each row has integer participant, case and screens, arm (existing, local or ai), seconds, booleans correct, critical and evidence (found the figures), and preferred (local, ai or tie). No identifiers or raw text are accepted. A synthetic scorer test is not a user study.

Keep AI only with no critical errors, no accuracy regression, a majority preference and either a 20 percentage point comprehension improvement on difficult cases or a 30 percent reduction in median time to a correct answer. Report each case separately as well as combined results. Passing the pilot alone does not authorise rollout.
