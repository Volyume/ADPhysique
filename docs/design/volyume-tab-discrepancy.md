# Volyume tab discrepancy: six approved tabs, five tabs on main

LOC-753 (stage 1, piece 1 of LOC-742). Written 2026-11-26 from the repository at baseline `a0ddcde28`. Documentation only; no source file was changed.

Labels: **Observed** = read in a file, a commit or a record in this repository. **Suggests** = what the observation points to, not proven. **Cannot be determined** = the repository does not hold the answer.

## 1. Answer in one paragraph

**Observed.** Main has five tabs: Today, Train, Nutrition, Coach, Community (`src/navigation/RootNavigator.js:805-809`, `<Tab.Screen name="HomeTab" ... title: 'Today'`, `PlansTab` 'Train', `DiaryTab` 'Nutrition', `ProfileTab` 'Coach', `CommunityTab` 'Community'). The Progress tab was removed by decision D231 (owner, 2026-10-22: "5 tabs, Progress in Coach (Recommended)"), landed in commit `2962dd6f1` ("Coach holds Progress: five tabs, one weekly card", 2026-10-23 03:38 UTC). Its content went to Coach (the Progress rows) and Train (the week, volume strip and recent sessions). The six-tab order the founder's screenshots and the approved images show (Today, Train, Nutrition, Progress, Community, Coach) is the order main had before that commit (`docs/app-rework-2026-10/TAB-INVENTORY.md` section 0). **Suggests** the screenshots come from a build made before 23 October 2026, which fits the repository's own record that the public App Store page showed version 3.0 and Google Play about 3.1.0 on 21 November (section 5). **Cannot be determined** from the repository: which build the founder has installed, or whether any store or TestFlight build carries the five-tab layout.

## 2. Which structure is on main, and the evidence

| Fact | Evidence |
|---|---|
| Five tabs registered | `RootNavigator.js:805-809`; the comment at `:802-804` says Progress was folded into Coach and "the former ProgressTab routes now open in ProfileTab" |
| Tab bar has no Progress icon | `RootNavigator.js:794` icon map lists `ProfileTab: 'pulse'`; no `ProgressTab` remains (`git log -S"ProgressTab" -- src/navigation/RootNavigator.js` last hit is `2962dd6f1`) |
| The decision | `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md` line 12724, "D231, app layout rework (2026-10-22, owner: ...)"; landing note line 12726 (main `82142238d`, 2026-10-23) |
| The spec | `docs/app-rework-2026-10/SPEC.md` "Tab bar": "Five tabs in this order: Today, Train, Nutrition, Coach, Community. The Progress tab is removed" |
| The fact base (six tabs, before the change) | `docs/app-rework-2026-10/TAB-INVENTORY.md` section 0 table: Today, Train, Nutrition, Progress, Community, Coach. Its header says "code as read, v3.4.0" |
| Landing order | Today `4ac77fa3d`, Nutrition `e180af78c`, Community and Settings `465e99da7`, Train `0399edcb5`, Coach with Progress `2962dd6f1`, pins `82142238d` (`docs/TASKBOARD.md` line 52) |
| Deep link `volyume://progress` | now opens the Coach tab root (`RootNavigator.js:1090`, `You: 'progress'`), so old share and notification links still work |
| The old screen file | `src/screens/AnalyticsScreen.js` no longer exists; its code moved "unchanged" to `src/components/coach/CoachProgress.js` (header comment of that file; rename shown by `git show 2962dd6f1 --stat`) |

## 3. Which version introduced the change

**Observed.**
- `package.json` and `app.json` both read `3.4.0` today (`app.json` `buildNumber` "10", `versionCode` 3357).
- The 3.4.0 version commit is `e653a1617` (2026-10-21 08:06 UTC, "Version 3.4.0: the release that 3.3.0 build 94 could not be"). That is two days BEFORE the five-tab commit `2962dd6f1` (2026-10-23 03:38 UTC). Neither `package.json` nor `app.json` was changed by `2962dd6f1`.
- The layout was attached to 3.4.0 afterwards: `src/components/WhatsNewSheet.js:169-176`, the `'3.4.0'` entry, leads with "Progress now sits inside Coach, and Today shows only what needs you." (commit `9314e22a2`, 2026-10-23 09:31 UTC, "What's new 3.4.0 names the new layout"). The code comment records the owner's answer: "3.4.0 plus a What's new line".
- `docs/TASKBOARD.md` line 52 records the owner's answer the same way and says the founder still had to "build when ready".
- Last commit before this baseline that mentions a build: `942a44e0d` (2026-10-23 12:40 UTC) "Board: renders and the last fixes before the 3.4.0 build".

**Suggests.** The five-tab layout is shipped under the label 3.4.0, but the label is older than the layout. A build of 3.4.0 made between 21 October 08:06 and 23 October 03:38 would carry six tabs under the same version number; one made after would carry five. The version number alone cannot tell them apart.

**Cannot be determined from the repository:** the commit each store build was made from. The repository has no git tags (`git tag` is empty), and `eas.json` auto-increments build numbers (`autoIncrement: true`, line 34) without recording the commit in a file.

## 4. Does a shipped build carry the five-tab layout?

**Observed.**
- Public store pages, read on 2026-11-21 by task LOC-662 and recorded in `docs/growth-store-2026-11/01-live-page-record.md`: the App Store page showed version 3.0 (released 2026-10-18); Google Play was "about 3.1.0". The same file (line 101) says "Live builds are older than the base commit ... against 3.4.0 in the code." Both pre-date the D231 commit.
- `docs/growth-store-2026-11/04-apple-featuring-request.md` line 68 carries the warning "the five-tab layout landed on main after the 3.4.0 version bump ... and a build had not been started at the base commit".
- No document in the repository records a build, submission or release made after `2962dd6f1`.
- `docs/growth-operations-2026-11/WEEKLY-RUN.md` mentions "3.4.0 (latest release, first seen 2026-10-24)". That table is labelled "(example)" and is built from sample data (`docs/growth-totals/sample-totals.json`), so it is **not evidence** that 3.4.0 reached users.

**Cannot be determined:** whether any store or TestFlight build carries the five-tab layout today. State to the founder: "main has five tabs; the repository shows no build made from it; the store pages read on 21 November showed older versions." Do not state which version is on the founder's phone.

## 5. Why the founder's screenshots show six tabs

**Observed.** The screenshots and the approved images show the six-tab bar. **Suggests**, with one honest alternative: (a) the phone runs a build older than 23 October (consistent with the store pages above), or (b) the phone runs a 3.4.0 build made before `2962dd6f1`. The repository cannot separate these and cannot show the founder's device. The six-tab bar is a faithful picture of the product BEFORE D231, so the approved screens are also a picture of the pre-D231 content of each tab (section 6 lists what moved).

## 6. Where each former Progress row lives now

Source of the old rows: `docs/app-rework-2026-10/TAB-INVENTORY.md` section 4 (Progress tab, `AnalyticsScreen.js`). Source of the new homes: `docs/app-rework-2026-10/SPEC.md` batches 2 and 4, checked against `src/components/coach/CoachProgress.js`, `src/screens/YouScreen.js` and `src/screens/PlansScreen.js` headers and `navigate` targets.

| # | Former Progress row | Where it lives on main | Opens |
|---|---|---|---|
| 1 | Header "Progress" | gone (the tab no longer exists) | |
| 2 | "Your plan week" card: "{done} of {required} sessions", day cells Mon to Sun, "{Session} is next" | **Train** tab, plan card ("2 of 4 done" with day cells) | none (display) |
| 2a | Volume strip "This week so far: N sets across M muscles" | **Train** tab, "This week's training volume" strip | VolumeHeatmap (one-week window) |
| 3a | Pillar row "Training" (strength direction, named bests) | **Coach** tab, "Your progress" > Training (`CoachProgress.js:324-327`) | LiftProgress ("Lifts") |
| 3b | Pillar row "Body" (weigh-in trend) | **Coach** > Your progress > Body (`:333-336`); figures withheld under calm mode or an open ED flag; scroll target of the `focusWeightTrend` param | BodyMetrics |
| 3c | Pillar row "Progress photos" | **Coach** > Your progress > Progress photos (`:347-350`); hidden while the pillar is suppressed (calm, ED flag, failed read) | ProgressPhotos |
| 3d | Pillar row "Recovery" | **Coach** > Your progress > Recovery (`:362-365`) | Recovery |
| 4 | "Couldn't load your training trends" empty state | retired with the Progress screen; Coach has its own "Could not refresh Coach" card (`YouScreen.js:390`) | retry |
| 5 | "No training trends yet" empty state | removed; the Training row says "No sessions logged yet" (`DECISIONS` D231 landing note ruling 3) | |
| 6 | "Recent sessions" list and "All sessions" button | **Train** tab, "Recent sessions" with "All sessions"; the newest session carries Repeat (moved from Today's last-session row) | WorkoutSummary, WorkoutHistory |
| 7 | Monthly recap banner (first 7 days of a month) | **Coach** > Looking back > Recaps row: the invitation is now the row's own sub line in that window | RecapStory |
| 8a | "More" > Consistency | **Coach** > Looking back > Consistency (`:408`) | Consistency |
| 8b | "More" > Volume heatmap | no standalone row; reached from the Train volume strip and from Consistency | VolumeHeatmap |
| 8c | "More" > Full history | no standalone row; reached from Train's "All sessions" | WorkoutHistory |
| 8d | "More" > Recaps | **Coach** > Looking back > Recaps (`:418`) | RecapStory |
| 8e | "More" > Year of lifts (after a year of data) | **Coach** > Looking back > Year of lifts (`:438`) | YearOfLifts |

Related pieces D231 also moved, which the approved Progress image touches:
- The Athlete profile screen is retired. Photo and details went to Settings > Profile; body weight to Body; strength level to Training (Lifts); Volyume Score to Progress photos (SPEC batch 4).
- Today lost its "Your week" rings, "Coaching" rows, "Last workout" row and "View progress" link (SPEC batch 1 and 2). The approved Today image still draws them.

## 7. Differences between the approved images and main beyond the tab count

**Observed in the approved PNGs against main code (not a design proposal):**
- Approved Today shows "Your week" (1 of 4 workouts, 1 of 3 weigh-ins) with "View progress >", a "Coaching" block (Latest review, Next check-in) and "Last workout". On main, Today shows weigh-in, one "needs you" line (TodayLine), the main workout card, one offer at a time, "Since your check-in", friends trained today and the plateau note (SPEC batch 1). Last workout moved to Train.
- Approved Train shows Manage programme: Adjust training plan, Training blocks, Injuries and limitations, Plan library. Main's Train also holds the week strip, volume strip, recent sessions with Repeat, saved workouts, past and archived plans (SPEC batch 2).
- Approved Nutrition shows three meals, "Nutrition trends" and "Nutrition settings". Main has a date pager, planned-meals line, Meals, Add another meal, Water, tools (Meal builder, Higher-calorie day, copy from another day with yesterday first) and offers (SPEC batch 3). Nutrition targets now live in Coach > Your coaching setup and inside the calorie card.
- Approved Community shows Feed, People, Groups, You tabs: matches `CommunityHubScreen` (header comment: "segment bar (Feed | People | ..."). Main's Community has search, activity and messages glyphs in its header.
- Approved Coach shows a status card, "View coaching review", Weekly check-in, Your week, Your coaching plan, Injuries & limitations, Your profile. Main's Coach has This week (one card), Your progress, Looking back, Your coaching setup and Safety checks; Injuries moved to Train and the profile card was retired.

## 8. What cannot be determined from the repository

1. The founder's installed build, its version or its tab layout.
2. Which commit any store or TestFlight build was made from (no tags; build numbers auto-increment).
3. Whether any store or TestFlight build carries the five-tab layout (no repository record of a build after `2962dd6f1`).
4. The Google Play version of 21 November beyond the word "about 3.1.0" in LOC-662's record.
5. Whether the owner still wants five tabs: the prototype `volyume_tabs_reviewed.html` offers a six/five switch "pending founder approval" per the READ ME. The repository records the owner's D231 answer of 2026-10-22 for five; it holds no later statement either way.
