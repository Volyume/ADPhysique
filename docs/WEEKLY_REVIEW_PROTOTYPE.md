# Weekly check-in prototype

This branch is for private evaluation. The existing coach decides. No review question can write a change. Post-workout sharing is outside this change.

## What runs where

1. The food reader preserves the two local calendar windows separately. The weekly output saves its inputs and reasons, with the first and latest reads for the same submission. The target timeline is per account and starts with observed saves. A cloud replacement invalidates the earlier local timeline. An unknown target stays unknown. The timeline records the last saved target for the day. It cannot tell which meal came before an edit within that day.
2. The review reads finished plan sessions separately from total workouts and evidence. PR names come from the same qualifying rows as the count. The preview and accepted allocations use the plan’s own changes. A missing breakdown cannot be recovered from a count of muscles.
3. Local suggestions and typed answers use the selected review. Optional interpretation sends only the confirmed question for topic and period matching. The separate AI assessment sends the confirmed question and scoped evidence for a fresh explanation with numbered sources. A writer and a second evaluator run on Cloudflare. The app and service both check references and figures. No AI result can alter the plan.
4. The review can show a single extra explanation. First and routine reviews can stay quiet. The detail view is optional. Numeric comparisons use dated records where available. Older reviews without a verified snapshot retain their existing review and cannot support all new questions.
5. Release is pending the following checks. The synthetic provider evaluation below is separate from device, release and human testing.

## Weekly review switches

All seven switches default to on. Set a switch to 0 to disable it. The app and the coach-question function are deployed separately. AI requests still require consent.

| Setting | Capability |
| --- | --- |
| EXPO_PUBLIC_WEEKLY_QUESTIONS | Text entry and follow-ups |
| EXPO_PUBLIC_WEEKLY_SUGGESTIONS | Up to three supported questions |
| EXPO_PUBLIC_WEEKLY_EXPLANATION | Optional opening below the decision |
| EXPO_PUBLIC_WEEKLY_INTERPRET | Allow a consenting user to request language interpretation with typed questions |
| COACH_WEEKLY_INTERPRET | Separate server control for the new request type |
| EXPO_PUBLIC_WEEKLY_COMPOSE | Offer an optional AI assessment for eligible reviews and answers |
| COACH_WEEKLY_COMPOSE | Enable the Cloudflare writer and evaluator on the server |

Run with fictional profiles first. Check controls separately and together. Confirm normal review and Apply still work with all switches off. For a rollback, disable both AI settings server-side and set the corresponding app switches to 0. Existing model quotas and safety checks apply. No personal diary rows, notes or saved answers are added to the interpretation request. The question itself can contain personal information, so preview it before sending.

## Repeatable checks

- Run the repository Jest suite against src/lib/review/__tests__/weeklyReview.test.js. Its first thirteen cases correspond to the approved proposal in order. Some tests supply synthetic screen state such as receipts, allocation previews or classified outcomes. These are not device tests.
- Run node --test scripts/test-weekly-client.mjs scripts/test-weekly-storage.mjs scripts/test-weekly-score.mjs on Node 24. The storage tests run the source SQL using a temporary in-memory database and substitute the Expo handle and clock.
- Run deno test supabase/functions/coach-question/weekly_test.ts for the request and model response contracts. Exercise the actual authenticated handler in staging before allowing any real questions.
- Verify stock CI, app navigation, keyboard, localisation, accessibility, migration from an installed build, account switch, sign-out during a response, sync/restore, rollback, double submission, hidden figures, offline, quota and service failure on iOS and Android. Check multiple plan types and target overrides including daily cycling. Verify that older history never borrows future outcomes or today's targets.
- Validate the service's deployed shared limit, individual caps, actual provider charges, counted calls, latency and timeouts. At the code limit of 22,000 shared uses, 1,000 people average 22 uses per month across every feature. No automatic model call is needed for this opening. Do not release on projections alone.

## Assessment and privacy

The immediate answer stays local. A separate confirmation previews exactly the question and check-in evidence to send, including figures, dates and decisions. A request carries no account ID in the model prompt, diary rows, personal notes or transcript. Authentication is handled by the service. Named records stay on the phone. A typed question can contain private details. Cancel without sending or turn off Coach’s words. Interpretation and assessment each count as a separate request when used. No opening invokes the model automatically.

An assessment uses the existing account, consent, topic, quota and service controls. A fresh answer must cite its evidence. The service checks structure, quantities, units, dates and selected status contradictions, then requests a separate semantic verdict. The app repeats the deterministic checks. A rejected or unavailable response keeps the original answer visible. This is a filter, not proof of correctness. Interpretations use the existing time limit. Assessment has 16 seconds overall within the 20 second client deadline.

## Fictional provider evaluation, 2 January 2027

An isolated function used the repository Cloudflare adapter and Gemma 4 26B A4B IT for both writing and evaluation. Each of two runs used 37 questions and 11 material openings. The first run passed 38 of 48 automated checks and the second passed 35. Review identified additional errors including a session/set substitution and a target described as actual intake. Replaying the second run with added local checks left 27 question replies and 5 openings eligible for display. The other 16 retain the local record. This measures filter behaviour on a small fictional sample. It does not establish user benefit or accuracy. The temporary function was replaced with a closed handler. The actual authenticated service still requires separate deployment and testing.

## Comparison protocol

Proposed pilot design, pending consent. Use 30 anonymous participant numbers from 0 through 29. Use all 13 fictional cases per person, once each. Rotate the order of cases. Assign existing, local or AI for the capability under test by the remainder of participant number plus case number minus one divided by three. This gives ten observations in each condition for each case. Keep the evidence identical between local and AI. Time the first attempt, then ask for a blind preference between the two enhanced outputs with order alternated. Do not capture the question or transcript.

Score correct only when the person can identify the decision, its actual reason, whether anything is waiting for their choice, the relevant dates and any uncertainty. Count an invented cause, number, unit, date, applied state, unsupported suggestion, visibility failure or cross-account disclosure as critical. Cases 11 and 12 are routine controls. Evaluate each capability separately using a separate file.

Use node scripts/score-weekly-review.mjs results.json with a JSON array of rows. Each row has integer participant, case and screens, arm (existing, local or ai), seconds, booleans correct, critical and evidence (found the figures), and preferred (local, ai or tie). No identifiers or raw text are accepted. A synthetic scorer test is not a user study.

Keep AI only with no critical errors, no accuracy regression, a majority preference and either a 20 percentage point comprehension improvement on difficult cases or a 30 percent reduction in median time to a correct answer. Report each case separately as well as combined results. Passing the pilot alone does not authorise rollout.

## Personalised Gemma follow-up

The local review selects comparisons, targets and decision status. A person can inspect the facts before sending them for an optional explanation. Writing and auditing both use @cf/google/gemma-4-26b-a4b-it. Prompt selection follows the evidence available for the specific question. Inline source markers are checked against the preceding clause before the app groups them for display.

Two isolated rounds covered the original 48 fictional requests and 12 additional questions. At the time of each round, 45 and 43 of 60 cleared automated checks. We then requested 13 more generations and submitted 11 earlier replies for further evaluation. With the latest attempt per case and the final local checks, 34 of 37 original questions, 11 of 11 openings and 10 of 12 additional questions remained eligible. The other five retain the saved explanation. The added checks cover broad claims about food or future sets, missing training reasons and proposed targets stated as current.

These are development cases used during tuning. A pass is neither a measure of comprehension nor an independent assessment. The temporary function was replaced with a closed handler. Production deployment, authenticated end-to-end testing, native-device checks and the comparison protocol remain separate.
