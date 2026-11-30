# Stage 1 result: our assessment of your design, the tab recommendation and the suggestions

## The short version

- **Your design is strong and we recommend keeping it as the direction.** Each screen answers one question first, has one dark button for the thing you most likely came to do, and puts everything else in quiet grey lists. Amber is used only as a small marker, never for words, which is right: amber text on white is too faint to read by accessibility standards.
- **Its one real weakness is the six tabs.** Apple and Google both advise five at most, none of the leading training or nutrition apps uses six, and on a smaller Android phone the six labels have to shrink to 9 points and overlap at larger text sizes.
- **We recommend five tabs: Today, Train, Nutrition, Progress, Coach.** This is your own five-tab version from the prototype. Community moves to a people icon at the top right of Today, with a small dot when there is something new, and to a "Community" row on Coach. Nothing is lost: every screen in the app has a home (the full list is in the navigation document below).
- **We suggest 14 improvements**, all small or medium and all inside your identity (white, amber as a marker, charcoal, restrained type). You choose which to adopt on the card.
- **Earlier design findings are kept, not lost.** The earlier audits found 457 distinct problems. 8 are already solved by your new screens, 447 are carried into the new design or the build plan, and 2 are dropped with reasons. Your six screens show only the main tab pages, so most problems (the workout logger, check-in, settings, error and empty states, large text) are fixed in stage 2.

## Why five tabs with Progress, and the honest case against

Progress answers "is it working?", which is what keeps people on a coaching programme, and your Progress screen is the best of the six. Today it sits inside Coach, below the coaching content, so people have to scroll to find it. Giving it a tab makes it visible at a glance. Community from the Today header costs no extra tap from Today and one extra tap from any other tab; Instagram, Strava and Hevy put social and messages in the same place.

**The case against:** Community is how the gym challenge and group training spread. Taking it off the bar will probably reduce how often people open it. If growing Community matters more to you this quarter than keeping people coaching, the better choice is the app's current five: Today, Train, Nutrition, Community, Coach, with Progress as the first part of Coach. That is why this is your decision, not ours.

## Pictures

- **Five tabs (recommended), Today with the Community icon:** [phone 412 wide](/api/attachments/a0b5b986-cdf3-485d-8b7d-c2f10116383a/content), [small phone 360 wide](/api/attachments/9566a9bc-8b1c-4b00-938e-c39b3dbdc38a/content); your six tabs for comparison: [412](/api/attachments/23f88f99-3925-451f-84f7-46f5688108ac/content), [360](/api/attachments/1535626e-02e2-413f-b296-11e8220e6ce3/content).
- **Coach with the new Community row:** [after](/api/attachments/57813457-2322-4ff4-84a9-e737ac9862e5/content), [before](/api/attachments/a316653d-caa9-4f35-a2d0-6a95e9b1c03c/content).
- **Larger text:** [six tabs](/api/attachments/913f3cfe-9129-4655-bc6d-6d229b46de42/content) against [five tabs](/api/attachments/c7bdc953-eeb4-4f12-a100-75f3078df645/content) on a small phone.
- **All four, five and six tab options** (44 pictures): [tab option pictures](/LOC/issues/LOC-755#document-tab-option-renders).
- **Pictures of the suggestions** (54 pictures, before and after): [suggestion pictures](/LOC/issues/LOC-757#document-suggestion-renders).

## The 14 suggestions in plain words

| No. | What changes | Why |
|---|---|---|
| S2 | Every screen works at the largest phone text size: rows wrap instead of colliding | Today's grey panel and section headings collide at large text ([before](/api/attachments/10a51f58-9e9a-402a-974c-796ba7c6ce56/content), [after](/api/attachments/97961f3e-33d6-448e-a340-b8be47777e9c/content)) |
| S3 | Buttons get a slightly larger tap area on Android, same look | Android's standard is larger than the prototype's |
| S4 | Once food is logged, the Nutrition summary shrinks to one line so the meals are visible | With three meals, the diary is pushed below the fold ([before](/api/attachments/dadb3947-35b8-4a33-af49-ad1433d45eaf/content), [after](/api/attachments/21d4c310-2dcd-446e-9394-e2230fafa436/content)) |
| S5 | An empty calorie ring says "Nothing logged yet" instead of looking broken | An all-grey ring reads as a fault |
| S6 | The "•••" menus on Today and Train are named and open a plain list | Nobody can tell what is behind them |
| S7 | "Injuries & limitations" lives on Train only; Coach shows a line only if one is recorded | The same row appears twice |
| S8 | Coach shows "Account, settings and privacy" instead of your account handle | The handle is cut off and is personal |
| S9 | The Scan button gets a darker outline | Its outline is too faint to see as a button |
| S10 | Long programme and workout names stop at two lines | A long name pushes Start workout off the screen |
| S11 | Calm loading, offline and failed-save states in the same style | None exist in the design yet ([loading](/api/attachments/885879b9-a7fa-40ab-894e-8040f316e3f1/content), [offline](/api/attachments/d21e6aca-4935-44d6-975b-252709a5736c/content), [failed save](/api/attachments/7c4dcde2-f123-4ef8-aa57-b3ed8732d1d8/content)) |
| S12 | The Progress "9 of 18" line says plainly what it counts | "Getting stronger" is not explained |
| S13 | Weights always follow your kg or lb setting | The samples mix kg and lb |
| S14 | Community shows a small count only when there is something new | You cannot see new messages today |
| S15 | The new screens are drawn in calm mode and under the eating-disorder safety states, behaving exactly as the app does now | The design only shows the normal state ([Progress in calm mode](/api/attachments/0c5befc2-5264-42cc-b401-bfd2af5748ee/content)) |

**My own additions after checking the pictures (these come with the suggestions, no decision needed):**
- S4's three thin bars need short labels (protein, carbs, fat); unlabelled bars cannot be read.
- S2 must also fix the tab labels and the Scan button at large text, which overflow in both the before and after pictures.
- S15 changes nothing in the safety system. Where the pictures could not settle what the app does today (for example whether Progress keeps its "Log weight" link in calm mode), stage 2 draws exactly what the app does now; it never shows more than today.
- All text uses the Inter typeface on both phones. The app already includes it, so iPhone and Android look the same with no new download.

## What happens next

Your answers on the card are the brief for stage 2. I then write the stage 2 plan (the design system, real samples of every screen in the app's own technology, an independent hard review of the actual pictures, and the build and testing plan) and send it to you for a yes before it starts. Nothing in the live app changes until you approve the final samples.

## Who decided what

- **Feature list and the five-versus-six tab facts:** built by builder-sonnet-1, checked by reviewer-opus-1, who asked for corrections; fixed and passed. [LOC-753](/LOC/issues/LOC-753)
- **Design assessment, tab recommendation and suggestions:** written by senior-opus-1 (as you chose), checked by reviewer-opus-1, who sent it back twice over the safety-state details; fixed and passed. [LOC-754](/LOC/issues/LOC-754)
- **Tab option pictures:** built by builder-sonnet-1, checked by reviewer-opus-1, written part corrected and passed. [LOC-755](/LOC/issues/LOC-755)
- **Register of earlier findings:** built by builder-sonnet-2, checked by reviewer-opus-1, corrected and passed. [LOC-756](/LOC/issues/LOC-756)
- **Suggestion pictures:** built by builder-sonnet-1, checked by reviewer-opus-1, who found a wrong statement about the Beat support link and too-small tab labels; both fixed and passed. [LOC-757](/LOC/issues/LOC-757)
- **This summary:** I read all five results and checked the key pictures myself; it matches the plan you approved.

---

## Technical detail (you can skip this)

- Sources: LOC-754 `design-assessment`, `navigation-recommendation`, `suggestions` (rev 3), `anti-pattern-check`, approved at `7340c09ab` (files `docs/design/LOC-754-*.md` on the LOC-754 branch); LOC-757 `suggestion-renders` rev 2; LOC-755 `tab-option-renders`; LOC-756 `fixes-register` (457 rows: 8 a, 447 b, 2 c; 51 rows already fixed on unmerged branches); LOC-753 `functionality-inventory`, `tab-discrepancy`. Copies of the LOC-753/755/756 documents are in `docs/design/` on this branch (`2396201ec`).
- Deep link `volyume://progress` must move from the Coach root to the Progress tab if option "five with Progress" is chosen (`RootNavigator.js:1090`).
- Recorded for the code owner, outside this design task: (1) `safetyState.js:88-90` comment says the Today weight prefill follows the broader withhold, but `HomeScreen.js:2444` passes the narrower `weightFiguresWithheld`; (2) Beat is reachable from Today and Coach through the coaching review's lockout block (`CoachOutputScreen.js:663-754`), but whether every open ED flag produces that lockout is not established. Neither is changed by this task (CLAUDE.md section 2).
- LOC-396 and LOC-397 candidates are integrated on the combine branch, not on main; they continue outside this plan.
- Owner usage rule applied: Opus only for LOC-754 judgement and review; Sonnet for reading, rendering and joining; this summary by the CEO from saved documents without re-reading the repository.
