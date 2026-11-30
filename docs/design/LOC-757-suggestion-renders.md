# Suggestion renders (LOC-757, LOC-742 stage 1 piece 3b)

Written 2026-11-28 by builder-sonnet-1. Source: the `suggestions` document on [LOC-754](/LOC/issues/LOC-754#document-suggestions) (revision 3, approved commit `7340c09ab`). Five suggestions are marked `needs picture: yes`: S1, S2, S4, S11, S15. All five are drawn. 54 pictures, each at 360 and 412 wide, device scale factor 2 (so 720 and 824 px wide).

## In plain English

- Each picture is the founder's own approved HTML prototype, changed only as the suggestion's render brief says, beside the same screen unchanged. No colours, badges or decoration were added; the approved identity is kept.
- **S15 (calm mode and safety), Beat UK signposting:** the approved Today and Coach screens already lead to it, so nothing needs drawing. When the coaching review holds an ED-pattern lockout, its "Get support · Beat" button opens the Beat website, and that review opens from Today ("Latest review") and from Coach ("View coaching review"). What I have not established is whether every open flag produces that lockout card (details in point 7 below).
- The Nutrition and Coach screens do not change in any safety state, because the approved screens contain nothing the code withholds. Only Today (the weigh-in count) and Progress (the bodyweight figure and the photos row) change.
- Nothing in the repository was changed and no app was built. Everything was drawn in a scratch folder outside the repository, which has been deleted.

## How the pictures were made

- Prototype: the founder's `volyume_tabs_reviewed.html` (sha256 `71130c81ee99...`; the zip it came from matches `e7e85c8646b9` from the task), opened in headless Chromium (`/tmp/loc649/env.sh` setup, `--disable-dev-shm-usage`, one Chromium at a time) with the prototype's own `?capture` mode, then changed by small scripts. 360 x 800 and 412 x 915 phone windows; S2 frames are taller (whole screen) with the same height before and after.
- Rendering artefacts that apply to every picture: the status bar shows the prototype's placeholder time and signal; the font is the server's fallback sans (no Inter installed), a little wider than Inter; the prototype's sample values (24 Nov, 3,802 kcal, 204 lb) are its own placeholders.

## Results

| Suggestion | Files | Exact change made to the prototype | Rendering artefact or note |
|---|---|---|---|
| S1 | [S1-today-before-360.png](/api/attachments/1535626e-02e2-413f-b296-11e8220e6ce3/content)<br>[S1-today-before-412.png](/api/attachments/23f88f99-3925-451f-84f7-46f5688108ac/content)<br>[S1-today-after-360.png](/api/attachments/9566a9bc-8b1c-4b00-938e-c39b3dbdc38a/content)<br>[S1-today-after-412.png](/api/attachments/a0b5b986-cdf3-485d-8b7d-c2f10116383a/content)<br>[S1-coach-before-360.png](/api/attachments/8618918d-d47e-46f2-82fe-072425201a4f/content)<br>[S1-coach-before-412.png](/api/attachments/a316653d-caa9-4f35-a2d0-6a95e9b1c03c/content)<br>[S1-coach-after-360.png](/api/attachments/e12797b6-e733-4030-8af9-a79bc4138a90/content)<br>[S1-coach-after-412.png](/api/attachments/57813457-2322-4ff4-84a9-e737ac9862e5/content)<br>[S1-today-text13-before-360.png](/api/attachments/913f3cfe-9129-4655-bc6d-6d229b46de42/content)<br>[S1-today-text13-before-412.png](/api/attachments/9baff588-fb49-468c-a901-0200e98098ab/content)<br>[S1-today-text13-after-360.png](/api/attachments/c7bdc953-eeb4-4f12-a100-75f3078df645/content)<br>[S1-today-text13-after-412.png](/api/attachments/d5bde5b8-a8f7-4a20-b0c8-67a8c164224e/content) | After = prototype with `?nav=five` (its own `navmode='five'`: Community removed from the bar, `#socialShortcut` shown beside the date). Five-tab labels set to 11 px as the navigation brief says (the prototype's own sizes are 9 px at 360 and 10.5 px at 412; the 1.3x pair is therefore 14.3 px). Added an 8 px ink dot (`#191b1e`, top right of the icon) to the shortcut. Coach after: one row inserted directly above "Your profile", built with the prototype's own `row()` helper: people icon, "Community", "Groups, messages and challenges", chevron. Before = unchanged six-tab prototype at its own label sizes (Today active; Coach active). Coach frames are scrolled to the end of the list so the row is on screen, before and after alike. The `text13` pair is the same Today pair with every text size multiplied by 1.3. | Prototype shortcut is icon-only with no badge, so the dot is the brief's addition. Font is the Chromium sans fallback (no Inter on the server), slightly wider than Inter. Text scale is simulated by multiplying CSS font sizes, not a phone setting. Widths are 360 and 412 as the task says; the brief says 414. In `S1-coach-after-360.png` a clipped sliver of text shows just under the "Coach" title: it is the top of the list scrolled out of view (the Coach list does not fit at 360 x 800, so it is scrolled to the end, as in the before frame); the 412 Coach frames fit and have no sliver. Revision 2 (28 Nov): the six S1 afters were re-rendered at 11 px labels after review; the befores are unchanged. |
| S2 | [S2-today-before-360.png](/api/attachments/10a51f58-9e9a-402a-974c-796ba7c6ce56/content)<br>[S2-today-before-412.png](/api/attachments/6a7925c2-d1c4-4d85-9710-dded0c2f5f69/content)<br>[S2-today-after-360.png](/api/attachments/97961f3e-33d6-448e-a340-b8be47777e9c/content)<br>[S2-today-after-412.png](/api/attachments/f1fa7399-7341-44a3-a8be-a27f10e12b1b/content)<br>[S2-nutrition-before-360.png](/api/attachments/6b0bd1e0-1ac0-4f21-bfc4-c44db682c8cd/content)<br>[S2-nutrition-before-412.png](/api/attachments/4da3ea47-6f6e-401d-acfe-48fbae4c8d01/content)<br>[S2-nutrition-after-360.png](/api/attachments/9d46be13-c156-4863-8c07-b5c68a5ad668/content)<br>[S2-nutrition-after-412.png](/api/attachments/4a7f8316-ef61-4fce-b5c0-7122983959d6/content) | Both sides at 360 and 412 with every text size multiplied by 2.0 (status bar excluded). After adds one stylesheet: `.logrow` and `.mealrow` wrap (label block sized to its content, so the action drops under it when it no longer fits), the action is indented 30 px to line up under the label, and `.sectionhead` wraps so "Training block on track" and "View progress" fall under their headings. Frames are made tall enough to show the whole screen; before and after use the same height. | Nutrition: the meal rows and calorie panel already fit on one line each at 2.0 so nothing stacked there; the picture shows the same rule leaving them alone. In both before and after (not in the brief, so not changed): the six tab labels overlap, "Scan" overflows its button, and "Next check-in" breaks to two lines. Icons stay fixed size (as on a phone). |
| S4 | [S4-nutrition-before-360.png](/api/attachments/961ea83c-2c04-4314-aeef-b291a4c3be94/content)<br>[S4-nutrition-before-412.png](/api/attachments/dadb3947-35b8-4a33-af49-ad1433d45eaf/content)<br>[S4-nutrition-after-360.png](/api/attachments/25decd59-52ef-4e12-af04-c33e9e503a16/content)<br>[S4-nutrition-after-412.png](/api/attachments/21d4c310-2dcd-446e-9394-e2230fafa436/content) | Both sides carry the same placeholder diary: three meals of two foods ("Food 1" to "Food 6", 2,562 kcal logged, 1,240 remaining, protein 160/228 g, carbs 330/547 g, fat 67/78 g; every value a placeholder). Before = approved summary panel markup unchanged, filled with those values. After = the panel replaced by one 72 px grey (`#f4f5f5`) block: 32 px ring, "1,240 kcal remaining", three thin macro bars side by side; Log food and Scan directly under it. | The brief names no labels for the three bars, so none are drawn (they would be accessibility names). No expand arrow is drawn either (brief says only "expands on tap"). Before is not the empty-day approved image: the approved screen has no meals, so the same sample diary was added to both sides to make the comparison fair. At 360 x 800, Meal 1 header is above the fold in both; the difference is how much of the foods shows. |
| S11 | [S11-today-before-360.png](/api/attachments/65ed8110-d538-4097-b0d1-98de059a47c5/content)<br>[S11-today-before-412.png](/api/attachments/bcd3607e-b239-4bdc-b9ef-e57593d875f7/content)<br>[S11-today-loading-after-360.png](/api/attachments/616233b3-f007-4648-8f3b-152af12f0b76/content)<br>[S11-today-loading-after-412.png](/api/attachments/885879b9-a7fa-40ab-894e-8040f316e3f1/content)<br>[S11-today-offline-after-360.png](/api/attachments/9fbc6804-8765-4ade-bdf4-465a218810fd/content)<br>[S11-today-offline-after-412.png](/api/attachments/d21e6aca-4935-44d6-975b-252709a5736c/content)<br>[S11-today-failedsave-after-360.png](/api/attachments/c5fdf366-7761-4a7a-980e-27dd1267273f/content)<br>[S11-today-failedsave-after-412.png](/api/attachments/7c4dcde2-f123-4ef8-aa57-b3ed8732d1d8/content) | One before (approved Today, shared by the three frames) and three afters. Loading: every content block (workout lines and button, grey panel, Your week heading and metrics, Coaching heading and rows, last workout line and row) drawn at its original position as a `#f4f5f5` rounded block, text and icons hidden, no shimmer; title and date stay. Offline: the prototype's own `.notice` style (12 px muted) under the header reading "Offline. Changes are saved on this phone.", content unchanged. Failed save: toast, ink `#191b1e` background, white 14 px text "Could not save. We will try again.", 10 px radius, 12 px above the tab bar. | The brief says "panel and rows"; I also drew the workout card as blocks (judgement: a loading screen cannot keep its text). Skeleton blocks on white are very faint (`#f4f5f5` on white is about 1.1:1, as briefed). Toast covers part of "Next check-in" and "Last workout", as a real toast would. |
| S15 | [S15-today-before-360.png](/api/attachments/70c96c8f-463c-40b9-9d17-8b1daf26f2fb/content)<br>[S15-today-before-412.png](/api/attachments/b90b579b-c82b-4d78-a16b-bcc6d35abf1b/content)<br>[S15-today-setABC-after-360.png](/api/attachments/291e947f-dfe7-4166-83dc-b379506ccc8b/content)<br>[S15-today-setABC-after-412.png](/api/attachments/2d72784d-372d-489e-906c-db3726e93494/content)<br>[S15-today-setA-weighbox-after-360.png](/api/attachments/ad5e8581-f691-484b-a2d3-2ea0f9543bab/content)<br>[S15-today-setA-weighbox-after-412.png](/api/attachments/a5fcda5f-7a0d-470e-b228-890c1dc496ad/content)<br>[S15-today-setB-weighbox-after-360.png](/api/attachments/187671d8-9ae9-4574-bf10-ea0f8983a1e7/content)<br>[S15-today-setB-weighbox-after-412.png](/api/attachments/2269a1e4-c1da-461f-b040-a1dd18ccc073/content)<br>[S15-nutrition-before-360.png](/api/attachments/eb68ad7a-c4d6-4045-92d9-0a43bd6eff6e/content)<br>[S15-nutrition-before-412.png](/api/attachments/6e741530-cd42-4a34-83dd-8517bb2431fa/content)<br>[S15-nutrition-after-360.png](/api/attachments/e07c2889-0d2f-4aa1-a4e6-f559a42f38d1/content)<br>[S15-nutrition-after-412.png](/api/attachments/1658d6d6-b58c-47a0-b4ee-bd521f252536/content)<br>[S15-progress-before-360.png](/api/attachments/f301a575-58da-42c8-9094-96ebb6f8d3c6/content)<br>[S15-progress-before-412.png](/api/attachments/aa78a1c1-4897-4947-949f-2ed10bce84f5/content)<br>[S15-progress-setA-after-360.png](/api/attachments/58cd42b1-3770-4e6c-9e4d-c3cd16ec2840/content)<br>[S15-progress-setA-after-412.png](/api/attachments/0c5befc2-5264-42cc-b401-bfd2af5748ee/content)<br>[S15-progress-setB-after-360.png](/api/attachments/fd77d5b1-2c2f-4875-80a4-5a9db6b009d1/content)<br>[S15-progress-setB-after-412.png](/api/attachments/1cadcf44-dfcb-4be4-8628-f2634a5b7913/content)<br>[S15-coach-before-360.png](/api/attachments/e865bc8e-68ee-4c10-b62d-060ea4f242bb/content)<br>[S15-coach-before-412.png](/api/attachments/679ab4de-4a7b-408d-afc5-ad0e9e6a38ad/content)<br>[S15-coach-setC-after-360.png](/api/attachments/997c4364-8477-46fe-a9e9-84123b39a86d/content)<br>[S15-coach-setC-after-412.png](/api/attachments/b9b9de8b-a1c9-4706-a80b-1281e17dce22/content) | See the S15 section below for the code evidence. Today (sets A, B and C): the "Weigh-ins logged 1 of 3" metric removed, nothing else. Today weigh-in box (calm = set A, flag = set B): the prototype's Log weight sheet; calm prefilled with a placeholder `204`, flag empty. Nutrition: identical to approved in every set. Progress set A: Bodyweight figure, "Current trend" and the weigh-in count note replaced by the calm line from code; Progress photos row removed. Progress set B: same, with the open-flag line from code. Coach set C: identical to approved. | The Log weight sheet's own wording ("This changes only the offline preview", "Bodyweight (lb)") is the prototype's placeholder, not app copy. Nutrition and Coach afters are byte-identical to their befores (checked with sha256, see below); they are included because the brief asks for each set to be drawn. |

## S15: the code behind each frame

All read from the repository at baseline `a0ddcde28` on 2026-11-28 (**observed**), then mapped to the approved screens (**suggests**).

1. **Which approved element is the "weigh-in readiness line"?** Observed: `HomeScreen.js:755-763` computes `edSuppressed = safety.suppressed || safety.scoffPositive` and passes it to `resolveEvidencePanel` as `edFlagOpen` (`HomeScreen.js:2249`). `evidencePanel.js:103-110` returns the neutral variant in that case (date-only countdown, no weigh-in counts, no weight line, no weight ask); the full variant prints "N of 3 morning weigh-ins this week" (`evidencePanel.js:151-152`, `MIN_WEIGH_INS = 3` at `trialActivation.js:24`). Suggests: the approved **"Weigh-ins logged 1 of 3"** metric on Today is that count, so it is the element removed in every safety state. The approved "Morning weight / Not logged today" row is the `TodayStrip` card, which the code shows in every state (`HomeScreen.js:2425-2450`: it only passes `withholdFigures`, which affects a plausibility message and not the row), so it stays. "Next check-in / In 5 days" is already a date-only countdown, so it stays.
2. **Last-weight figure in the weigh-in box.** Observed: `prefillLastWeight={firstReviewFacts?.weightFiguresWithheld === false}` (`HomeScreen.js:2444`), and `withholdsWeightFigures` (`safetyState.js:98-101`) is true for an open flag, failed read or unknown state, never for calm alone. So calm shows the last weight in the box (drawn with placeholder `204`), a flag shows it empty. I added the calm frame as a counterpart so the withheld frame has something to compare with; the brief asked only for the flag frame.
3. **Progress Bodyweight.** Observed: `weightTrend.js:336-351`: under calm, `ewmaNow: null`, `pillarFigure: false`, `insight = CALM_INSIGHT` ("Your weigh-ins are kept in Body metrics, ready when you want them.", `weightTrend.js:78`, used because the approved image has weigh-ins). Under an open flag with calm off, the insight is `ED_KEPT_INSIGHT` = `BODY_METRICS_FLAG_LINE` ("Your weigh-ins are kept here.", `bodyMetricsPolicy.js:37`, `weightTrend.js:81-88, 369, 395`). I drew set A with the first line and set B with the second. **The brief says set B is "as set A"**; the code gives a different line for an open flag (a failed read passes calm fail-closed and so shows set A's line). I followed the code.
4. **Progress photos row**: removed in sets A and B (`useVisualPillar`, fail closed, per `CoachProgress.js:12-14`).
5. **Nutrition kcal remaining and macro figures (the row marked "for piece 3 to confirm").** Observed: no `isCalm`, `edFlagOpen` or wellbeing read gates the figures in `DiaryScreen.js`; I also searched the components it draws the figures with (`MacroRings.js`, `MacroBreakdownSheet.js`, `MealSection.js`) and `lib/food/diaryViewModel.js` for calm, flag and wellbeing and found none. The only gates in `DiaryScreen.js` are the meal-reminder offer (`:849-850`) and calorie banking (`:570`, open flag). **Confirmed: kcal remaining and macro figures show in all three sets.** The approved Nutrition image contains no meal-reminder offer and no calorie-banking control, so the three Nutrition frames are the approved screen unchanged. Limit: I searched the diary screen and the four files above, not every component it can open.
6. **Coach (set C).** Observed: `YouScreen.js:287-296` uses the same `edSuppressed` formula for the readiness ledger. The approved Coach screen has no weigh-in count; its only readiness item is "Weekly check-in / Due in 5 days", which is already the date-only form. The row "Weekly summary / Training, nutrition and weigh-ins" is a link description, not the ledger, so it is left as approved. The Coach picture is therefore the approved screen unchanged.
7. **Beat UK signposting (set B): reachable through existing approved elements, nothing drawn.** Observed: the coaching review screen renders `EdPatternLockoutBlock` whenever an `ed_pattern_lockout` decision exists (`CoachOutputScreen.js:663, 678`); that block shows a button reading "Get support · Beat" (`ED_PATTERN_LOCKOUT_COPY.ctaSupport` = 'Get support', `whyThisTemplates.js:408`) which opens the link from `getEdSupportLink` (`whyThisTemplates.js:442-450`, Beat for UK locales; `CoachOutputScreen.js:706-716, 752-754`). That review opens from the approved Today "Latest review" row (`HomeScreen.js:2291`) and from the approved Coach "View coaching review" button (`YouScreen.js:337`). Suggests: under an ED-pattern lockout Beat is one tap from Today and Coach, so Set B needs no new element. Separately, the helpline text (`WELLBEING_HELPLINE`, `wellbeing.js:19-20`) appears on the Body metrics calm confirmation screen (`BodyMetricsScreen.js:947`). **Not established:** whether every open ED flag, as opposed to a pattern lockout raised by the weekly coach (`weeklyCoach.js:2015-2060`), produces the lockout decision, and so whether Beat is always reachable under every open flag. My first version of this point searched only for "helpline", "Beat Eating" and "eating disorder" and missed `getEdSupportLink`; the reviewer corrected it.
8. **Set C Today** is the same picture as the set A Today (readiness count silent, everything else as approved), so one Today image (`setABC`) serves A, B (before the weigh-in box is opened) and C.

## Other ambiguities in the briefs (literal reading rendered)

- S1: the brief's intro asks for 360 dp and 1.3x text; the suggestion itself cites only option 2. I rendered plain text at 360 and 412 as the task says, plus the 1.3x pair as extras. "Community row in the list above Your profile" was read as directly above that row inside the same list.
- S2: "tab labels may shrink to a floor of 10 sp then hide behind icons" is in the Change but not in the Brief, so the tab bar is the same before and after; the overlap is visible in both. The action's left alignment was read as lined up under the label text.
- S15 Progress, sets A and B: the prototype's "+ Log weight" and "View trend" stay beside the calm and flag lines, because the brief does not remove them. `weightTrend.js:75-77` calls the calm line "Plain, no number, no prompt to weigh", while Today's weight strip keeps its Log weight action in every state (`HomeScreen.js:2428`). Whether the Progress action should stay is left open for the CEO; I did not resolve it.
- S4: see the table.
- S11: one before shared by three afters, rather than three identical befores.

## Integrity

- Nutrition and Coach S15 pictures: before and after are byte-identical at each width (for example `S15-nutrition-*-360.png` sha256 starts `efbd5eef8ba594`, `S15-coach-*-412.png` starts `c656852859919f`).
- No repository file was modified (`git status` clean on the worktree). Scratch (`/tmp/loc757`) is deleted after upload.

## Picture checksums (first 12 characters of sha256)

```
S1-coach-after-360.png  47a451605e32
S1-coach-after-412.png  9984aabb86db
S1-coach-before-360.png  d99ac6e76baa
S1-coach-before-412.png  c65685285991
S1-today-after-360.png  03d3cc634d49
S1-today-after-412.png  61adad6c10ae
S1-today-before-360.png  7c7a420207a5
S1-today-before-412.png  f4a3b65784a9
S1-today-text13-after-360.png  ff9bd39147e4
S1-today-text13-after-412.png  28de67c4fd54
S1-today-text13-before-360.png  08dc3cc88437
S1-today-text13-before-412.png  e03669d728fd
S11-today-before-360.png  7c7a420207a5
S11-today-before-412.png  f4a3b65784a9
S11-today-failedsave-after-360.png  4d8f77868049
S11-today-failedsave-after-412.png  5dcb315fe6a0
S11-today-loading-after-360.png  cc06fc71d084
S11-today-loading-after-412.png  1347e9d3b78f
S11-today-offline-after-360.png  8af8bb876a31
S11-today-offline-after-412.png  b381c792359f
S15-coach-before-360.png  317793c0396d
S15-coach-before-412.png  c65685285991
S15-coach-setC-after-360.png  317793c0396d
S15-coach-setC-after-412.png  c65685285991
S15-nutrition-after-360.png  efbd5eef8ba5
S15-nutrition-after-412.png  5f1e74c599cb
S15-nutrition-before-360.png  efbd5eef8ba5
S15-nutrition-before-412.png  5f1e74c599cb
S15-progress-before-360.png  f682b6596da9
S15-progress-before-412.png  cd82488ae0e7
S15-progress-setA-after-360.png  486b6476e427
S15-progress-setA-after-412.png  a1b288986ce7
S15-progress-setB-after-360.png  b15050306e63
S15-progress-setB-after-412.png  ae3550fc1971
S15-today-before-360.png  7c7a420207a5
S15-today-before-412.png  f4a3b65784a9
S15-today-setA-weighbox-after-360.png  b82b686bc4ba
S15-today-setA-weighbox-after-412.png  86f8f0044878
S15-today-setABC-after-360.png  6c0c8dc29b32
S15-today-setABC-after-412.png  3b4a2e97e7fd
S15-today-setB-weighbox-after-360.png  340e82c07110
S15-today-setB-weighbox-after-412.png  2fc00d6610e1
S2-nutrition-after-360.png  6c2938a510a4
S2-nutrition-after-412.png  8d3e26a3923f
S2-nutrition-before-360.png  393c86cb4eae
S2-nutrition-before-412.png  d47c35bebb66
S2-today-after-360.png  d26259dbb2fd
S2-today-after-412.png  cab5c87c58ab
S2-today-before-360.png  ffb9b565886f
S2-today-before-412.png  fce1a71e0e02
S4-nutrition-after-360.png  fc746464ac39
S4-nutrition-after-412.png  6feecb5521fd
S4-nutrition-before-360.png  1d8d4801326e
S4-nutrition-before-412.png  02306f59607c
```
