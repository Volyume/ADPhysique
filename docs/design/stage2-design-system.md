# Stage 2 design system and shared kit

LOC-764 (LOC-742 stage 2, piece 1). Written 2026-11-28. Builds to the approved prototype (`volyume_tabs_reviewed.html`) and the six approved screens; no design decision reopened. Code: `src/preview/` and `index.preview.js`. Tokens: `src/preview/kit/tokens.js` (the one place a colour or size is written down).

## Colours (light only, as approved)

| Token | Value | Use | Contrast |
|---|---|---|---|
| `ink` | `#191b1e` | text, primary button fill, active tab label | 17.3:1 on white |
| `muted` | `#5c6269` | eyebrows, details, links, inactive tabs | 6.2:1 on white, 5.6:1 on panel |
| `surface` | `#f4f5f5` | grey panel, skeleton blocks | |
| `line` / `lineInPanel` | `#e7e8e9` / `#dedfe0` | hairlines (decoration only) | 1.2:1, never defines a control |
| `outline` | `#858b91` | outlined button border (Scan), S9 | at least 3:1 on white and on surface |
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
