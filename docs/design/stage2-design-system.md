# Stage 2 design system and shared kit

LOC-764 (LOC-742 stage 2, piece 1). Written 2026-11-28. Builds to the approved prototype (`volyume_tabs_reviewed.html`) and the six approved screens; no design decision reopened. Code: `src/preview/` and `index.preview.js`. Tokens: `src/preview/kit/tokens.js` (the one place a colour or size is written down).

## Colours (two palettes: Graphite dark by default, light selectable)

**Owner order 18 Dec 2026 supersedes D1 ("light only").** The app ships two palettes of the one design: Graphite dark is the DEFAULT and light is selectable in Settings > Display > Appearance (saved under its own key, `accessibility.appearance`, never the old `theme`, so a stale `light` or `system` left by an older install still opens in dark). Same layout, type and components; only colours change. Graphite: background `#1b1b19`, card `#262623`, raised and input `#30302c` (owner-given), warm-neutral greys, warm off-white ink `#eae6dd`, muted `#ada89c`, a cream primary fill `#f2e9da` with graphite ink on it (the brightest thing on a screen), control outline `#8a867b` (3:1 or better on all three surfaces), the amber marker `#f5a623` unchanged and never text. Elevation is by surface step and outline, with no shadow. The table below is the LIGHT palette, unchanged and still pinned. The dark table is `designColorDark` and `redesignColorsDark` in `src/styles/theme.js`, pinned in `src/styles/__tests__/graphiteDark.test.js`.

### Light palette

| Token | Value | Use | Contrast |
|---|---|---|---|
| `ink` | `#191b1e` | text, primary button fill, active tab label | 17.3:1 on white |
| `muted` | `#5c6269` | eyebrows, details, links, inactive tabs | 6.2:1 on white, 5.6:1 on panel |
| `surface` | `#f4f5f5` | grey panel, skeleton blocks | |
| `line` / `lineInPanel` | `#e7e8e9` / `#dedfe0` | hairlines (decoration only) | 1.2:1, never defines a control |
| `outline` | `#7a8187` | outlined button border (Scan), S9, and the `border` token | at least 3:1 on white, on surface and on both grey steps (was `#858b91`, 2.81 and 2.62 on the grey steps; LOC-873, F-313) |
| `amber` | `#f5a623` | marker only: arc, current segment, bar fill, tab bar, icon inside the primary button | 2.03:1 on white, 8.5:1 on ink |
| `amberTint` | `#fff4df` | attention line background | |
| `track`, `ringTrack` | `#dfe1e2`, `#e7e8e9` | empty bar and ring | |

Rules, enforced in `previewTokens.test.js`: amber is never a text colour and never the only carrier of meaning (a number or label always sits beside it); ink and muted clear 4.5:1 on white and on the panel; no red or alarm colour exists because the approved design has none (failures use the ink toast).

## Type

Inter on both phones (the app already ships it, `src/styles/fontFamily.js`; no new dependency). Three faces only: Regular 400, Medium 500, SemiBold 600. Roles (size / line / tracking): `screenTitle` 25/30/-0.9, `pageTitle` 24, `subject` 26/31/-1.03, `section` 18/-0.4, `sheetTitle` 22, `big` 28, `bigCompact` 22, `stat` 30, `value` 17, `valueSmall` 15, `label` 15 (500), `body` 15, `eyebrow` 14 (500), `sub` 14, `detail` 13, `detailSmall` 12, `action` 14 (600), `link` 13 (500), `button` 16 (600), `tab` 11. Numeric roles use tabular figures. Text size: reading roles follow the phone up to 2.0x, titles 1.3x, tab and switch labels and big numerals 1.15x (the app's `fontScaleCaps`). Long copy wraps; rows restack instead of colliding (S2).

## Spacing, shape, touch

Page side padding 24, or 16 at 360 wide and under (`pv.space.pageSide`). Radii: panel 12, button 10 (the outlined Scan button uses the same), attention line 8, sheet 18. Primary button 52 high. S3: `pv.hit.min` is 48 on Android and 44 on iOS; `pv.hit.slop(h)` widens the hit area of a smaller control without changing how it looks.

## Shared blocks and where they map in the existing app

| Kit block (`src/preview/kit/`) | Draws | Existing component it replaces in the real build |
|---|---|---|
| `PrimaryButton`, `SecondaryButton`, `TextAction`, `TextLink` (Buttons.js) | one charcoal fill per screen with amber icon; outlined Scan; quiet "+ Log weight"; section link | `components/Button.js` (primary, secondary, tertiary) |
| `Page`, `ScreenHeader`, `CommunityEntry`, `Eyebrow`, `SectionHead`, `Panel`, `RowLink`, `Divider` (Layout.js) | page and header, people icon with badge, grey panel, hairline rows | `ScreenHeader.js`, `Card.js`, `NavRow.js`, `SectionLabel.js` |
| `Ring`, `SegmentBar`, `MacroBar`, `CountBadge`, `Dot` (Indicators.js) | progress ring with start tick, eight-segment week bar, labelled macro bar, ink count and dot | `VolyumeChart.js`, `Sparkline.js` |
| `NutritionSummary`, `MealRow` (Nutrition.js) | full panel, compact summary with numbers, meal with foods | the calorie card and meal rows in `DiaryScreen.js` |
| `TabBar`, `TABS` (TabBar.js) | five tabs, amber marker plus ink label | `components/VolyumeTabBar.js` |
| `Sheet`, `SheetSurface`, `SheetChoice` (Sheet.js) | bottom sheet with named rows | `components/BottomSheet.js` |
| `SkeletonPage`, `OfflineNotice`, `Toast`, `EmptyBlock`, `AttentionLine`, `CalmNote` (States.js) | loading, offline, failed save, empty, attention, withheld | `Skeleton.js`, `Toast.js`, `EmptyState.js` |
| `ClampedName`, `distinguisher` (Names.js) | two-line names, look-alike distinguisher | new |
| `SegmentedSwitch` (Switch.js) | Feed / People / Groups / You | `SegmentedControl.js` |
| `formatLoad`, `formatCount` (format.js) | weights in the person's unit | `lib/units.js` |

The kit is presentational: it never computes a target, floor or safety verdict. Screens pass text produced by the app's own code, so the ED-safety logic stays where it is.

## The 14 improvements and two requirements, placed

| Item | Where it lives |
|---|---|
| S1 five tabs | `TabBar` (Today, Train, Nutrition, Progress, Coach); `CommunityEntry` on Today; Community `RowLink` on Coach (placeholder shows both) |
| S2 largest text | text caps in tokens; `RowLink` puts its action under the label at 1.3x and over; `NutritionSummary` stacks its macro cells; `SectionHead` wraps its link; switch and tab labels capped so they never touch. Render evidence: kit sheet at 360 wide, 2.0x text |
| S3 48 dp targets | `pv.hit` and `hitSlop` on every small control |
| S4 compact summary | `NutritionSummary` auto mode: full on an empty day, compact once anything is logged, tap to open |
| S5 empty ring | `Ring startTick`; "Nothing logged yet" in the full panel |
| S6 named "..." menus | `Sheet` with `SheetChoice` rows; screens pass the accessible name ("Workout options") |
| S7, S8 | screen content (Train and Coach rows, Coach profile line): piece 2a Train, piece 2b Coach |
| S9 Scan outline | `SecondaryButton` border `outline` |
| S10 long names | `ClampedName` (two lines, ellipsis) |
| S11 calm states | `SkeletonPage`, `OfflineNotice`, `Toast`, `EmptyBlock` |
| S12 Progress strength line | screen copy: piece 2a (text from the suggestions document) |
| S13 weight units | `formatLoad` and `formatBodyWeight` (`lib/units.js`); every weight on a screen uses one of them |
| S14 new counts | `CountBadge` and `Dot` on the Community entry, tab bar and switch; nothing at zero |
| S15 calm and safety states | `CalmNote` for a withheld figure; screens read each surface's own gate (table in `LOC-754-suggestions.md` S15) and pass the result; the kit has no gate logic |
| Requirement 1, numbers on a full diary | compact summary shows kcal remaining and remaining protein, carbs and fat as numbers, each with a label and a thin bar; verified in `previewKit.test.js` and the render sheet |
| Requirement 2, look-alike names | `ClampedName`: two lines and the full name as the accessibility label, optional tap to expand; list rows reach the full name on their detail screen. A "Variant: A" line appears only for real look-alikes (rule below) |

Carried earlier findings (the 447) are handled by LOC-756's register, not here.

### Look-alike rule (`distinguisher`)

A name gets the extra "Variant:" line only when two lines could hide what tells it from a sibling: it is at least 30 characters long and it shares its first three or more words (15 or more characters) with another name in the same list. The line shows the words left after removing what the two share at the start and the end ("A" and "B", or "B, long variant"). Names that only share a first word ("Upper Chest & Arms" beside "Upper Back & Shoulders"), short names, and names that differ in case or punctuation ("Full body", "Full Body A", "Full Body: Bands") never get a line, so the approved Today title is unchanged. It does not measure the text, so it also shows in pictures. Pinned in `previewKit.test.js`.

## The preview

`index.preview.js` registers `src/preview/PreviewApp.js`: React Navigation (tabs and stacks), Inter, react-native-svg, all already in the app. Five tabs, each with its own stack so the tab bar stays under pushed screens; a root stack above the tabs for Community and for full-screen screens (the logger). Pieces 2a and 2b register screens in `src/preview/screensA.js` and `screensB.js` (slots `tabs`, `stack`, `full`); the registry throws if both register the same name. Until a tab is built it shows a placeholder with the kit header, the Community entry (Today), the Community row (Coach) and a link to `KitGallery`, the one page that draws every block.

The preview is isolated: nothing in `src/` outside `src/preview/` imports it, `App.js`, `index.js` and `RootNavigator.js` are unchanged, and it imports no store, database, sync or engine module (`previewIsolation.guard.test.js`).

### Running the preview

Expo reads the entry file only from `package.json` `main` (`index.js`); there is no command-line or environment override, and this task may not change `package.json`. So the working route is a local change that is never committed. UNVERIFIED on a device: the server may not build, and no dev client was available.

1. On a developer machine with a Volyume dev client installed, from the repo root: `npm pkg set main=index.preview.js` (this edits `package.json` in the working tree only).
2. `npx expo start --dev-client`, open the dev client on the project. The five-tab shell opens on Today; Kit gallery is the link on every tab.
3. When done: `git checkout package.json` so the change is never committed. `git diff --name-only` must not list `package.json` before any commit.

A build for the founder's phone would need `main` changed on a separate, never-merged branch; that is a decision for the founder and not part of this piece.

## Render sheet

`PAPER_RENDER_SET=preview-kit bash scripts/paper-render/run.sh` renders `KitGallery`. The harness gained `PAPER_RENDER_WIDTH` (320 to 480, default 412) and the cherry-picked font-scale support (`eabbd2d16`). Sheets: 412 wide, 360 wide, 360 wide at 2.0x text.

## For the owner and the reviewer to know

1. **Light only.** The approved design is white. The live app defaults to dark and offers Light, Match phone, higher contrast and colour-blind palettes (`SettingsDisplay`). The kit draws only the approved light look. Whether the redesign replaces the dark option, or needs a dark version, is not decided anywhere I read; it must be decided before the build plan.
2. **Navigators are not mounted under Jest** (the repo's Jest mock cannot load them; the app's own tests mock them too). The shell is tested as registry, placeholder screens against a fake navigation, gallery contents and a source check.
3. **Weight units.** `formatLoad` covers gym loads (kg or lbs). Body weight has its own setting (stones too) and stays on `formatBodyWeight`.
4. Sample figures on the kit sheet are the approved Nutrition numbers (3,802 kcal, 228 / 547 / 78 g) and plain arithmetic on them, labelled "Sample data".

---

## Production kit and the design-system sweep (LOC-861, piece 4)

Written 1 Dec 2026 on `origin/main` `541118a9e` (redesign flag on). The kit above was a preview; the production kit is `src/components/`. Step 2 had already restyled most legacy components in place behind `theme.redesign`, so this piece reconciled instead of copying, and added the parts that had no production twin. **There is exactly one surviving component for each kit block**; a legacy twin that remains is a thin alias with a deprecation comment (piece 17 deletes it).

### Kit block to surviving component

| Kit block (`src/preview/kit/`, tag `loc742-samples`) | Surviving production component | Status |
|---|---|---|
| `tokens` (`pv`) | `redesignTokens` in `styles/theme.js` (+ `iconRole`, `typeTiers`, `press`) | one table |
| `T` (type by role) | `components/Type.js` (role + tone over `styles/designRole.js`); raw `Text.js` underneath | NEW |
| `Icon` | `components/Icon.js`: kit glyphs, Ionicons fallback, role sizes only | NEW |
| `Press` | `components/Press.js` over `PressableCard.js` (one spring, one dim: `redesignTokens.press`) | NEW |
| `PrimaryButton`, `SecondaryButton`, `TextAction` | `components/Button.js` (variants) with named exports of the same three names; `TextLink` stays a tertiary `Button` | one component |
| `Page`, `Divider` | `components/Page.js` | NEW |
| `ScreenHeader` | `components/ScreenHeader.js` `variant` tab / stack / sheet; `BackHeader.js` and `ModalHeader.js` are thin aliases | one family |
| `Eyebrow`, `SectionHead` | `components/SectionLabel.js` (`inPanel` forces the title form) | existing |
| `Panel` | `components/Card.js` (borderless, 12) | existing |
| `RowLink` | `components/NavRow.js` / `SettingsPrimitives.js`; label and value rows are `LabelValueRow.js` | existing + NEW |
| figure with unit (display) | `components/DisplayFigure.js`; inline lockup `components/Numeral.js` | existing + NEW |
| `Ring`, `SegmentBar`, `MacroBar`, `BarRows`, `CountBadge`, `StatusMark` | `components/Indicators.js` | existing |
| `NutritionSummary`, `MealRow` | `components/food/NutritionSummary.js` (screen-level) | existing |
| `TabBar` | `components/VolyumeTabBar.js` | existing |
| `Sheet`, `SheetSurface`, `SheetChoice` | `components/BottomSheet.js` | existing |
| `SkeletonPage`, `OfflineNotice`, `AttentionLine` | `components/States.js` | NEW |
| `Toast`, `EmptyBlock`, `CalmNote` | `components/Toast.js`, `EmptyState.js`, `progress/ProgressHome.js` | existing |
| `ClampedName`, `distinguisher` | `components/ClampedName.js` | existing |
| `SegmentedSwitch` | `components/SegmentedControl.js` | existing |
| `formatLoad`, `formatSet`, `joinSep` ... | `lib/displayFormat.js` | existing |
| (none) scale and choice picker | `components/ScalePicker.js` | NEW (F-222) |
| (none) dismiss cross | `components/DismissButton.js` | NEW (F-160) |

### The cross-app rules

1. **Page.** Side padding comes from `redesignTokens.space.pageSide(width)` (24, or 16 at 360 and under), through `Page` or `usePageSide()`. No screen types its own.
2. **Type.** A call names a role, never a size. Tiers: `headline` (titles and hero figures), `body` (reading copy), `small` (`detail`, `detailSmall`, `link`, `tab`: captions and chrome, never a paragraph). Three Inter faces only. The deprecated `type.caption*` roles are not used in new code.
3. **Numbers.** A figure with a unit is one lockup: tabular SemiBold figure, smaller muted unit (`Numeral`; `DisplayFigure` for a hero). A weight is written by `lib/displayFormat.js`, never by hand.
4. **Spacing.** Scale `0 1 2 4 6 8 12 16 24 32 48` (the theme's `spacing`). Off-scale padding, margin or gap is a violation. The approved kit's own few off-scale values are named tokens, read by name and never typed as a number: `space.panel` 14 (the food panel's inset), `space.snug` 10, `space.fine` 5 (a bar to its label, the inside of a count badge), `space.row` 9 (what makes a 52 high row), and the radii `round.track` 3 and `round.badge` 9. The sweep holds every file to the scale for literal numbers, and reports (`kit-inset-outside-kit`) any file other than the kit components that draw these insets (`Indicators`, `NavRow`, `SettingsPrimitives`, `Skeleton`, `food/NutritionSummary`) that reads one of the six names, so a screen can neither type one of these numbers nor borrow the token.
5. **Buttons.** One hierarchy: primary 52 high solid ink, outlined secondary, tertiary text. One main action per screen. A disabled main button says why on a line under it (`Button disabledReason`). No local button styles.
6. **Icons.** Through `Icon` at a role: inline 16, row 22, control 24, feature 32.
7. **Press.** `Press` (or `PressableCard`) for every tappable; its hit area is at least 48 dp (`hitSlopFor(visual)`), and it has a spoken name. `TouchableOpacity` is reported by the sweep.
8. **Selected.** One grammar (`styles/selected.js`): SemiBold ink label, a tick that is not a colour, an ink edge; segment switches use the same rule with the amber marker bar. Never colour alone.
9. **Containers.** The borderless grey panel or hairline rows. A box edge on a container is reported by the sweep; the control outline (`border`) belongs to inputs, outlined buttons and switch tracks only, and such a site says so in the source with `// sweep-allow container-border: <reason>` (see the sweep section: every allowance is printed).
10. **Colour.** Amber is a marker, never text. The warning ink `#574D00` is a **palette addition made under F-315**: the approved palette has no warning ink, and with the amber ink retired from text the old warning yellow and the trophy ink were the pair a colour-blind user could not tell apart (6.5 apart under protanopia). The new ink is at least 13 from the trophy, error and success inks under normal, protan and deutan vision and clears 7:1 on white (pinned in `designSystemRules.test.js`); it is open to the owner to replace. The trophy ink beside the error ink (deutan, 6.7) and beside success (protan, 11.9) is a separate pair that this piece did not change; it is reported to ceo-fable-1. The warning ink is not a status carrier on its own; `AttentionLine` is the approved attention row. The status inks are told apart under protan and deutan vision (`designSystemRules.test.js`).
11. **Text size.** Reading roles follow the phone to 2.0x, titles 1.3x, tab and switch labels 1.15x (`fontScaleCaps`); label and value rows restack at 1.3x and never cut a word (`LabelValueRow`).
12. **Headers.** One family: `ScreenHeader` (tab, stack, sheet). The title is printed once, as the screen's heading; a body heading with the same words is a duplicate. The stack and sheet headers pad their sides by one rule: inside a `Page` (its `header` prop) the page token (24, or 16 at 360 and under), so header and content share one edge; outside a `Page` a fixed 16 at every width, exactly what they drew before. They do not follow `t.screenPadding` there: it is width-dependent (12 under 390) and the screens under these headers do not all pad with it. A screen whose content pads with `t.screenPadding` keeps the offset it has at narrow widths, and a screen that pads a fixed 16 stays aligned, until each adopts `Page` in pieces 6 to 14; this piece moves no screen's header. The old look keeps its 16. A tab header has no settings gear or other trailing control of its own.
13. **Doors (F-335, F-337).** One door per destination: a screen reaches a destination from its owning tab, and any other entry is a contextual link that returns to where it came from. **Settings has one door, a row on Coach** (`YouScreen`); no tab header carries a gear. `node scripts/redesign-sweep/design-system-sweep.js --doors` lists every file that opens each destination and exits 1 if a second file opens Settings. Moving the doors of plan library, nutrition targets, weekly check-in and the rest belongs to the screen pieces; the list tells them what is left.

### Running the sweep (every piece, on its changed files)

```
node scripts/redesign-sweep/design-system-sweep.js --changed          # files changed against origin/main, plus the working tree
node scripts/redesign-sweep/design-system-sweep.js src/screens/X.js src/components/Y.js
node scripts/redesign-sweep/design-system-sweep.js <files>             # exit 1 on any violation (0 clean, 2 no files)
node scripts/redesign-sweep/design-system-sweep.js --report-only <files>  # print, always exit 0
node scripts/redesign-sweep/design-system-sweep.js --json <files>
node scripts/redesign-sweep/design-system-sweep.js --doors            # F-335 and F-337
```

It reports, per file, these rules: `off-token-spacing`, `off-token-radius`, `off-token-colour`, `warning-colour` (the warning ink as a text colour, F-316), `kit-inset-outside-kit`, `local-button-style`, `touchable-opacity`, `literal-icon-size`, `non-role-type`, `uppercase-label`, `pill-radius`, `container-border`, `competing-primary`, `disabled-no-reason`, `unnamed-touchable`. A site that is right on purpose is marked in the source, `// sweep-allow <rule>: <reason>` on the line or one or two lines above it; a marker with no reason does nothing, and every allowed site is printed under its file and counted in the total line, so an allowance is visible in review (today: three control outlines, the TextField well and field and the old-look switch track). It reads source text only. It does **not** cover styles built at run time, colours read from a variable, anything it has no rule for, or how a screen looks: it complements the paper-render and the pair sheet, it does not replace them. `theme.js`, `designRole.js`, tests and `src/preview` are exempt by path. The older `jest.redesign-on.config.js` in the same folder (the whole suite with the flag on) is unchanged.

### Register rows this piece owns, and where each lands

| Row | Shared part | Test |
|---|---|---|
| F-008 | one muted grey; borderless panel; hairline vs control outline | `designSystemRules.test.js` F-008 |
| F-012, F-365 | `TextField` well is 48 high with the 3:1 outline | `TextField.well.test.js` |
| F-128, F-129 | `ScreenHeader` family | `designSystemKit.test.js` "one header family" |
| F-160 | `DismissButton`, 48 dp; `HeaderAction` 48 dp | `designSystemKit.test.js`, `HeaderAction.test.js` |
| F-208 | `SectionLabel inPanel` | `designSystemKit.test.js` |
| F-221 | `LabelValueRow` | `designSystemKit.test.js` |
| F-222 | `ScalePicker` | `designSystemKit.test.js` |
| F-308, F-309 | tab zone 56; ink dot | `designSystemRules.test.js`, `tabBarGeometry.guard.test.js` |
| F-311 | `Press` needs a label; `FeedbackSheet` wrapper not a button; `ComposerInput` named | `designSystemKit.test.js`, sweep `unnamed-touchable` |
| F-315, F-316, F-320 | warning ink (a palette addition, named above); `AttentionLine`; one-ink macros; body tier | `designSystemRules.test.js` |
| F-321, F-324 | panel, `Page`, spacing scale in the sweep | `designSystemSweep.test.js` |
| F-322 | `styles/selected.js` in `Chip`, `OptionCard`, `ScalePicker` | `designSystemKit.test.js` |
| F-323 | chip and header action radius 10 | `designSystemKit.test.js` |
| F-325 | `Icon` roles | `designSystemKit.test.js` |
| F-326, F-327 | `Numeral`, `Type`, `typeTiers` | `designSystemKit.test.js` |
| F-331 | `Press` + `redesignTokens.press` | `designSystemKit.test.js` |
| F-335, F-337 | rule 13 and `--doors` | `designSystemSweep.test.js` |
| F-410 | `InfoTooltip` hit area 48 | `InfoTooltip.a11y.test.js` |
| F-423, F-448, F-449 | `Button disabledReason`, sweep `competing-primary` and `disabled-no-reason` | `designSystemKit.test.js`, `designSystemSweep.test.js` |

Screens adopt the kit in pieces 6 to 14; this piece changed no screen file.
