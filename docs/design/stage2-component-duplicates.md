# Duplicate shared components: what was merged and what was left, with the reason (F-010, F-011)

LOC-874 (LOC-855 piece 17), 5 December 2026, against the integrated head of round 2b, `05174df25` (Coach, plan management, Nutrition and Progress are all on it). Every row names the evidence. "Merged" means the duplicate is gone from the tree.

| Pair named in F-011 | Finding on main | Verdict |
|---|---|---|
| `GradientCard` over `Card` | `GradientCard` was a 39-line forwarding shim ("compatibility shim", `Card` carries the tone). One production caller, `YearOfLiftsScreen`. Under the redesign `Card` ignores `tone` and draws the borderless panel, so the render is identical by construction. 14 test files still mocked it. | **Merged.** The caller uses `Card`; `GradientCard.js`, its test block and the 14 dead mocks are deleted. |
| Three sparkline implementations | Two on main: `Sparkline` (smoothed line, 1 importer `LiftProgressScreen`) and `SvgBarSparkline` (bars, 2 importers `MesocycleBuilderScreen`, `FatigueTrendCard`). Both already draw through the shared `src/lib/chartGeometry.js`. The third (a view-based sparkline) is not on main. | **Kept.** Different chart types (line against bars), one shared geometry module. `LiftProgressScreen` is the only importer of `Sparkline`. |
| `Card` versus `PressableCard` | `Card` with `onPress` already renders through `PressableCard` ("one press model", `Card.js` header). `PressableCard` is the press physics used by `Button`, `Chip`, `Stepper` and `NavRow`. | **Kept.** One is a surface, the other the press behaviour; they are layered, not duplicated. |
| `NavRow` versus `SettingRow` | Both have a redesign branch drawing a hairline row on the grey panel (`SettingRow` in `SettingsPrimitives.js`, `NavRow` in `NavRow.js`). 21 files import `NavRow`, the settings screens import `SettingRow`. The two differ in their trailing parts (value, destructive row, a control as `rightElement` against a door with a sub line). | **Not merged here.** Merging changes the render of every settings and Coach row and needs its own render pairs and an owner look; it is a design-system decision, not a clean-up. Listed for the question set. |
| Three switch-row implementations | `SettingRow` with a `Switch` as `rightElement`; `community/SwitchRow` (3 importers, all Community screens); `ShareCardScreen`'s `ToggleRow` is gone from main. Two remain. `community/SwitchRow` is the banded Community row (56 or 64 dp, a 32 dp mark), `SettingRow` is the settings hairline row. | **Not merged here**, same reason: different row anatomy on different surfaces. |
| `OptionCard` versus `Chip` versus `SegmentedControl` | `OptionCard` (1 importer, `HowYouTrainAddScreen`) is a full-width choice with an icon, label and detail; `Chip` is a small pill (57 importers); `SegmentedControl` is a fixed set switch (9 importers). Three controls with different jobs. | **Kept.** Not duplicates. |
| Local empty-state variants | `EmptyState` is imported by 50 files. Local variants are inline text blocks inside screens that are in other pieces' scope. | **Not touched here.** Each screen's piece owns its empty state. |

## Local card blocks (F-010)

85 distinct `...Card` style keys are defined across 38 files in `src/screens/` (counted by `src/__tests__/localCardBlocks.ratchet.guard.test.js`). The rebuilt Nutrition, Progress, Coach and plan-management screens took the count down from 138 across 42 files, which is what the piece map expected of the screen pieces. One key is unreferenced (`planCardTopRow` is defined once and never read); `cardActions` has a use. Removing a card's geometry is a layout change owned by the screen's own piece, so this piece adds the ratchet instead: the count may only go down. `REDESIGN_ENABLED` is `true` in `src/lib/redesign.js`, so the old layouts survive only as the legacy branches inside each screen file; deleting those branches is a decision about the flag itself (R-6 in the hand-off), not a clean-up.

## Not covered

No render of a settings, Coach or Community row was made, because none of those rows changed. The only screen whose code changed for this note is `YearOfLiftsScreen` (the `GradientCard` call site).
