# Design assessment of the founder-approved Volyume design

LOC-754 (LOC-742 stage 1, piece 2). Written 2026-11-28 by senior-opus-1. Assessment only: no source file changed.

Labels: **Observed** = seen in an approved PNG, the prototype CSS (`volyume_tabs_reviewed.html`) or a repository file. **Suggests** = my reading of it. **From memory** = a guideline or comparator fact I did not re-fetch in this run (the owner asked for a lean pass with no extra testing on 28 Nov); each such item names the exact source so the reviewer can check it.

Inputs: the six approved PNGs (`Approved-Today/Train/Nutrition/Progress/Community/Coach.png`, 828 px wide, a 414 pt device at 2x), the prototype stylesheet, `src/styles/theme.js`, `src/styles/fontFamily.js`, `assets/fonts/`, `src/navigation/RootNavigator.js:805-809`, and the LOC-753 `tab-discrepancy` document.

## Summary for a non-engineer

The approved design works because every screen answers one question first, with one dark button for the one thing you most likely came to do, and everything else drops into quiet grey lists below it. Amber is used only as a small marker (a play arrow, a ring, the active-tab bar), never for words, which is correct: amber text on white is unreadable by accessibility standards (2.03 to 1). The six-tab bar is the design's weakest point: it is one more than both Apple and Google advise, and its labels are very small. The app already ships the Inter typeface, which is the prototype's stated fallback, so the design can look identical on Android and iPhone if the design system names Inter explicitly.

## (a) What is different from the current app, and why it works better

### Visual hierarchy and reading order

**Observed.** Every approved screen follows the same top-down order: large page title (prototype `.header h1`, 25 px, weight 600, letter-spacing -0.9 px), a muted eyebrow (`.eyebrow`, 14 px, weight 500, `#5c6269`), the subject in a heading (`.next h2`, 26 px, weight 600), one full-width charcoal primary button (`.primary`, min-height 52 px, radius 10 px), then a grey grouped panel (`.tracking`, `#f4f5f5`, radius 12 px), then hairline-separated sections (`.sectionhead h2`, 18 px).

- Today: "Next workout" eyebrow, "Upper Chest & Arms", "7 exercises", then **Start workout**. The single most likely action is the first thing the thumb reaches after the subject.
- Train: "Active programme", "Men's Physique Off Season - Allan", "Week 3 of 8" with an eight-segment bar (two charcoal done, one amber current, five grey), then the workouts panel and the same **Start workout** button.
- Nutrition: date stepper, then the calorie panel ("3,802 kcal remaining", three macro rows with bars), then **Log food** beside an outlined **Scan**.
- Progress: three sections (Strength "9 of 18", Bodyweight "204 lb", Training this week), each a big number then a muted explanation.
- Coach: "Current training status", "Training on track", "Latest weekly review · 16 Nov", then **View coaching review**, then the **Weekly check-in** panel ("Due in 5 days").
- Community: segmented tabs Feed / People / Groups / You, then "Train with others" and **New group**.

**Suggests.** The repeated "eyebrow, subject, one dark button" pattern means a user learns the app once. In the current app (LOC-753 inventory), Today and Coach stack several cards of equal weight, so the eye has no first stop. The approved design gives each screen one.

### Grouping

**Observed.** Two grouping devices only: the grey filled panel (Today's Morning weight / Nutrition rows; Nutrition's calorie panel; Train's workouts; Progress's Personal best; Coach's Weekly check-in) and hairline lists (`--line #e7e8e9`) for secondary navigation (Train "Manage programme", Nutrition "Nutrition trends / settings", Coach "Your coaching plan").

**Suggests.** Grey panel = "something to act on or read today"; hairline list = "go somewhere else". That is a consistent, learnable code. It avoids the card-on-card stacking the current app uses.

### Typography

**Observed.** Only two weights carry hierarchy: 600 for titles, headings, values and button labels; 500 for labels, eyebrows and text links; 400 (inherited) for body. Line heights: 1.18 on the 26 px subject heading, 1.25 on 18 px section heads, 1.35 on 15 px labels, 1.45 on body and detail. Negative tracking scales with size (-1.03 px at 26 px, -0.4 px at 18 px, -0.35 px on 17 px values). Numbers use `font-variant-numeric: tabular-nums` (`.metric .value`).

**Suggests.** Tight leading on headings and open leading on body is the correct, mature pairing; tabular numbers stop "1 of 4" and "0 / 228 g" jittering as values change. The restraint (no weight above 600, no all-caps eyebrows) is what makes the design feel calm rather than "fitness loud".

### Information density

**Observed.** Today shows six facts above the fold (next workout, exercise count, weight status, kcal remaining, two week rings) plus coaching and last workout. Nutrition's calorie panel occupies roughly the top 40 % of the content area (PNG y 322 to 752 of a 1,620 px content area) and the meal diary starts below the buttons.

**Suggests.** Density is moderate and appropriate for a daily dashboard. The Nutrition summary is large relative to the diary: right for an empty day (the screenshot), wrong once a user has logged three meals, because the diary, which is what they scroll to edit, is pushed below the fold. See suggestion S4.

### Primary and secondary action hierarchy

**Observed.** One filled charcoal button per screen (Start workout, Log food, View coaching review, New group, Start workout). Secondary actions are text with a "+" (Log weight, Log food on Today, Add food) or an outlined button (Scan). Navigation rows end in a muted chevron. Amber only appears as the icon inside the primary button.

**Observed in the original reference** (`Original app - functional reference/Today.png`, in the founder's zip): amber appears as outlined or tinted controls (Invite, Repeat), amber icons and an amber active-tab pill, and Start workout is a dark grey outlined button, not a fill. **Suggests.** The approved design's improvement is that the primary action becomes the one solid, highest-contrast object on the screen (charcoal fill, white label), while amber retreats from controls to small markers; in the original, several amber-tinted controls compete with an outlined primary, so no action leads. Exception: Progress has no primary button, which is correct for a read screen. Today has two "Log food" actions in the app (Today row and Nutrition button) with consistent wording; good.

### Component consistency

**Observed.** Shared components across all six: the page header, the eyebrow, the section head with a right-aligned muted text link and chevron ("View progress", "View full plan", "View exercises", "View trend", "View volume", "Settings"), the ring (40 px, amber arc on grey), the grey panel, the hairline row with title, muted detail and chevron.

**Near-miss observed.** "Injuries & limitations" appears on both Train and Coach. "Your week" appears on Today (rings) and Coach (a link row) with different content. "1 of 4 Workouts done" appears on both Today and Progress. See the anti-pattern check and S7.

### Readability and accessibility

**Observed.** Every button in the prototype has `min-height: 44px` (`button{min-height:44px}`), the overflow button is 44 by 44 (`.more`), the focus ring is a 2 px ink outline offset 3 px. Tab labels are 10.5 px (`.tab`), detail text 12 to 13 px, metric detail 12 px.

**Observed** further down the stylesheet: `@media(max-width:360px){... .tab{font-size:9px} ...}`, and side padding drops to 20 px at 740 px or less and 16 px at 360 px or less (the `.nav` keeps its 4 px padding). **Suggests.** Touch targets meet Apple's 44 pt but not Material's 48 dp on Android (see (b)). At 414 px the 10.5 px tab label is just above the 10 pt iOS standard tab label; at 360 px the prototype's own answer to the six-tab squeeze is a 9 px label, which is below it. Each tab gets 58.7 dp at 360 dp, and "Community" at larger text sizes will not fit (S1, S2).

### How each screen serves a different need, as one app

| Screen | Question it answers | Primary action |
|---|---|---|
| Today | What should I do now? | Start workout |
| Train | Where am I in my programme? | Start workout |
| Nutrition | What can I still eat today? | Log food / Scan |
| Progress | Is it working? | none (read) |
| Coach | What is the coach saying, and what is due? | View coaching review |
| Community | Who am I training with? | New group |

Same header, same panel, same button, same list: one app. The only duplication of primary action is Start workout on Today and Train, which is defensible (different entry intent) but is noted.

## (b) Critique against platform guidelines and comparator apps

Source status: **from memory, not re-fetched this run**, with exact document names so the reviewer can verify.

| Topic | Guidance (source) | Approved design | Verdict |
|---|---|---|---|
| Tab count, iOS | Apple HIG "Tab bars": use a tab bar for top-level destinations; on iPhone more than five tabs moves extras into a "More" tab in UIKit's `UITabBarController` (HIG, https://developer.apple.com/design/human-interface-guidelines/tab-bars; UIKit documentation "UITabBarController", moreNavigationController) | Six tabs | Hit: exceeds the platform default of five |
| Tab count, Android | Material 3 "Navigation bar": for three to five destinations (https://m3.material.io/components/navigation-bar/guidelines) | Six tabs | Hit: outside the stated range |
| Active indicator | M3 navigation bar uses a pill active indicator behind the icon; HIG tab bar uses tint | 3 px amber bar above the icon plus ink label at weight 600 | Acceptable custom identity; colour is not the only cue (weight change) so it passes WCAG 1.4.1 |
| Touch targets | HIG "Accessibility": 44 by 44 pt minimum; M3 "Accessibility basics": 48 by 48 dp; WCAG 2.2 SC 2.5.8 minimum 24 by 24 CSS px | 44 px everywhere | Pass on iOS and WCAG; near-miss on Android (S3) |
| Type scale | HIG "Typography" Dynamic Type, Large Title 34 pt, Body 17 pt; M3 type scale Body Large 16 sp, Title Large 22 sp, Headline Small 24 sp | Page title 25 px, subject 26 px, body 15 to 16 px, detail 13 px | Page title sits between HIG Title 1 (28 pt) and M3 Headline Small; deliberately quieter than HIG Large Title, which suits the "restrained" identity. Body at 15 px is slightly under both platforms' default body; fine if it scales with system text size (S2) |
| Contrast | WCAG 2.2 SC 1.4.3 (4.5:1 text), 1.4.11 (3:1 non-text) | see (c) | Amber cannot carry text |

Comparator patterns (from memory; tab counts as of my knowledge, verify against current store builds):

| App | Bar | Relevant pattern |
|---|---|---|
| Hevy | 3 tabs: Home (feed), Workout, Profile | Social feed IS home; progress lives in Profile |
| Strong | 5 tabs: Profile, History, Workout, Exercises, Measure | Workout start centred |
| MacroFactor | 5 bar positions: Dashboard, Food Log, a centre add button, Strategy, More (four destinations plus one action) | Coaching/strategy as its own destination; big "remaining" summary above a compact log |
| MyFitnessPal | 5 tabs: Dashboard, Diary, Newsfeed/Plans, Me, More | Diary is a list; summary is a slim strip on the diary itself |
| Fitbod | 3 to 4 tabs: Workout, Log/Progress, Exercises, Profile | Recovery shown per muscle (as Approved-Progress "4 muscles still recovering") |
| RP Hypertrophy | 3 to 4 destinations, mesocycle-first | Week-of-meso progress bar (as Approved-Train "Week 3 of 8") |
| Juggernaut AI | ~4 tabs | Programme-first |
| Caliber | 4 to 5 tabs including coach/messages | Coach as a tab |

**Suggests.** No leading comparator uses six tabs. The approved design's patterns (meso bar, remaining-calories panel, coach destination) match the best of these, so the design is on solid ground everywhere except the tab count.

## (c) Measured contrast ratios

Computed with the WCAG 2.x relative-luminance formula (sRGB, script run in this session).

| Foreground | Background | Ratio | Text AA 4.5:1 | Large text 3:1 | Non-text 3:1 |
|---|---|---|---|---|---|
| amber `#f5a623` | white | **2.03:1** | Fail | Fail | Fail |
| amber `#f5a623` | surface `#f4f5f5` | 1.86:1 | Fail | Fail | Fail |
| amber `#f5a623` | ink `#191b1e` | 8.51:1 | Pass | Pass | Pass |
| ink `#191b1e` | white | 17.26:1 | Pass | Pass | Pass |
| ink `#191b1e` | surface `#f4f5f5` | 15.80:1 | Pass | Pass | Pass |
| muted `#5c6269` | white | 6.17:1 | Pass | Pass | Pass |
| muted `#5c6269` | surface `#f4f5f5` | 5.64:1 | Pass | Pass | Pass |
| line `#e7e8e9` | white | 1.23:1 | n/a | n/a | Fail (decorative only) |
| amber ink in the app `#8a5200` (`theme.js:239`) | white | 6.39:1 | Pass | Pass | Pass |

**What the design must do with amber.**
1. Never as text on white or surface. The approved images already comply: no amber text appears.
2. Amber on the charcoal button (the play and "+" icons) passes at 8.51:1; that is the one place amber may sit on its own.
3. On white, amber marks fail 1.4.11 (2.03:1). They are acceptable only where amber is not the sole carrier of meaning: the ring arcs (the number "1 of 4" beside them carries the meaning), the active-tab bar (the label weight carries it), the Train current-week segment (the "Week 3 of 8" text carries it), the Train "next workout" amber circle (the text "Next workout" carries it), and the amber underline on the selected Community segment (`.community-switch ... ::after`; weight 600 on the selected label carries it). The design system must write this rule down so later screens do not use an amber-only state.
4. Amber filled buttons with white text (the current app's pattern) are banned under this design.
5. The hairline `#e7e8e9` is decorative; any outline that defines a control (the **Scan** button border) must reach 3:1 against white, or the control must also be identified by its icon and label (it is). S9 proposes a stronger outline.

## (d) Typeface

**Observed.**
- Prototype: `font-family: -apple-system, BlinkMacSystemFont, 'Inter', Arial, sans-serif`. In a browser on iPhone this renders **SF Pro**; on Android Chrome, `-apple-system` and `BlinkMacSystemFont` are not recognised, Inter is only used if installed (it is not a system font on Android), so it falls back to Arial's Android alias and in practice **Roboto**. The approved PNGs show a neo-grotesque whose letterforms are consistent with Inter or SF Pro; I cannot tell which from the bitmap alone.
- The app today ships **Inter**: `assets/fonts/` holds Inter-Regular, Medium, SemiBold, Bold, ExtraBold and InterDisplay-Bold, ExtraBold (with `INTER_LICENSE.txt`, SIL OFL); `src/styles/fontFamily.js` maps regular/medium/semibold/bold/heavy to those faces; `expo-font` is a dependency (`package.json:98`). React Native does not read CSS stacks, so whatever the design system names is what renders on both platforms.

**Finding.** The prototype's stack would make iPhone and Android look different (SF Pro vs Roboto). The app already bundles the prototype's own fallback, Inter, so the design system should specify **Inter for all text on both platforms**: Regular 400 body, Medium 500 labels and eyebrows, SemiBold 600 headings, values and buttons; no Bold or ExtraBold in this design (the approved images use nothing heavier than 600). InterDisplay is not needed at 25 to 26 px. Tabular figures should be requested for numeric values (`fontVariant: ['tabular-nums']` in React Native). This gives identical appearance on both platforms with no new dependency.
