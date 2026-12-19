/**
 * Source guard for the Wave A C7 "hold" discoverability hints (2026-07-03).
 *
 * Three long-press-only fast paths had no visible affordance for a sighted
 * user (accessibilityHint/accessibilityLabel only): editing a food's portion
 * from a re-log row (FoodSearchScreen), moving water in 500ml steps here, and
 * starting multi-select on a diary entry here. Each now gets a one-time
 * caption (the '@volyume_seen_*' convention already used by
 * ActiveWorkoutScreen's info-button tip), shown until the user performs the
 * gesture it describes or dismisses it directly.
 *
 * This is a source-level regex guard, matching DiaryScreen.daySwipe.guard's
 * style: DiaryScreen mounts a large dependency graph (sync, coaching engine,
 * store) that a full render harness would need to stub extensively for a
 * screen with no existing render test, so the contract worth pinning here is
 * the source wiring itself — in particular that discovering the hints is
 * wired WITHOUT touching enterSelection's body, the MealSection long-press
 * wiring, or the water row's own long-press handlers (do-not-touch list from
 * the task: the gesture, the selection bar logic, ED-flag areas, read-only
 * lapse mode).
 *
 * RE-POINTED (D230 R4 and R14, food level-up 2026-10-16): WaterRow moved out
 * of DiaryScreen.js into src/components/food/WaterRow.js with the same props,
 * and its +/- are now the house Stepper's 48 dp buttons. The water pins
 * below read that file. The truths are the same: a hold still moves 500 ml
 * each way (the Stepper's hold actions now carry onSub(500) / onAdd(500)),
 * the one-time "Hold to add 500 ml." caption still renders inside WaterRow,
 * and the hint is still dismissed at DiaryScreen's call site.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'DiaryScreen.js'),
  'utf8',
);
const WATER_SRC = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'food', 'WaterRow.js'),
  'utf8',
);

describe('DiaryScreen hold-to-discover hints (Wave A C7)', () => {
  // RE-POINTED (D231, app layout rework batch 3): the Diary's two planned-
  // meals hint captions are retired (one planned-meals line replaces them),
  // so the screen itself no longer imports HintCaption; the water caption
  // still renders inside WaterRow (pinned below).
  test('the Diary itself no longer imports the shared HintCaption component', () => {
    expect(SRC).not.toMatch(/HintCaption/);
  });

  test('one-time hint flags follow the existing @volyume_seen_* convention', () => {
    expect(SRC).toMatch(/const DIARY_FOOD_HINT_KEY = '@volyume_seen_diary_food_hint';/);
    expect(SRC).toMatch(/const DIARY_WATER_HINT_KEY = '@volyume_seen_diary_water_hint';/);
  });

  test('the water hint defaults hidden and only shows when the stored flag is not "true"', () => {
    // Founder order (2026-07-13): the FOOD caption is removed outright (it
    // stacked on the mark-eaten hint as notification noise), so only the
    // water hint's read remains.
    expect(SRC).toMatch(
      /AsyncStorage\.getItem\(DIARY_WATER_HINT_KEY\)\.then\(\(v\) => \{\s*if \(active && v !== 'true'\) setShowWaterHint\(true\);\s*\}\)/,
    );
    expect(SRC).not.toMatch(/setShowFoodHint/);
  });

  test('dismissing either hint persists the flag so it never returns', () => {
    expect(SRC).toMatch(
      /const dismissFoodHint = useCallback\(\(\) => \{\s*AsyncStorage\.setItem\(DIARY_FOOD_HINT_KEY, 'true'\)\.catch\(\(\) => \{\}\);(?: \/\/[^\n]*)?\s*\}, \[\]\);/,
    );
    expect(SRC).toMatch(
      /const dismissWaterHint = useCallback\(\(\) => \{\s*setShowWaterHint\(false\);\s*AsyncStorage\.setItem\(DIARY_WATER_HINT_KEY, 'true'\)\.catch\(\(\) => \{\}\);(?: \/\/[^\n]*)?\s*\}, \[\]\);/,
    );
  });

  test('enterSelection itself is untouched (selection bar logic unchanged)', () => {
    expect(SRC).toMatch(
      /const enterSelection = useCallback\(\(entry\) => \{\s*setSelectionMode\(true\);\s*setSelectedIds\(new Set\(\[entry\.id\]\)\);\s*\}, \[\]\);/,
    );
  });

  test('the food hint is dismissed by watching selectionMode, not by editing enterSelection', () => {
    expect(SRC).toMatch(
      /useEffect\(\(\) => \{\s*if \(selectionMode\) dismissFoodHint\(\);\s*\}, \[selectionMode, dismissFoodHint\]\);/,
    );
  });

  test('MealSection still wires the long-press straight to enterSelection', () => {
    expect(SRC).toMatch(/onLongPressEntry=\{enterSelection\}/);
  });

  test('the water row long-press handlers are unchanged (still onSub(500) / onAdd(500))', () => {
    expect(WATER_SRC).toMatch(/onDecreaseLongPress=\{\(\) => onSub\(500\)\}/);
    expect(WATER_SRC).toMatch(/onIncreaseLongPress=\{\(\) => onAdd\(500\)\}/);
  });

  test('the water hint is dismissed via the onAdd/onSub wrapper at the call site, not inside WaterRow', () => {
    expect(SRC).toMatch(
      /onAdd=\{\(amount\) => \{ logWaterDelta\(amount\); if \(amount >= 500\) dismissWaterHint\(\); \}\}/,
    );
    expect(SRC).toMatch(
      /onSub=\{\(amount\) => \{ logWaterDelta\(-amount\); if \(amount >= 500\) dismissWaterHint\(\); \}\}/,
    );
  });

  test('the food multi-select caption stays REMOVED (founder order 2026-07-13)', () => {
    // It stacked on top of the mark-eaten hint and read as notification
    // noise. Do not re-add without a founder decision.
    expect(SRC).not.toMatch(/Hold a food to select several/);
  });

  test('the water caption renders inside WaterRow', () => {
    // RE-PINNED 19 Dec 2026 (design round 2, V-052): the hint sits inside a data card, so it passes `crossless` (no stray
    // cross; tapping the words dismisses it through the same onDismissHint). Text, dismissal and style are unchanged.
    expect(WATER_SRC).toMatch(
      /\{showHint \? \(\s*<HintCaption\s*text="Hold to add 500 ml\."\s*onDismiss=\{onDismissHint\}\s*crossless\s*style=\{styles\.waterHint\}\s*\/>\s*\) : null\}/,
    );
  });

  test('WaterRow accepts the hint props and DiaryScreen passes them through', () => {
    expect(WATER_SRC).toMatch(/showHint = false, onDismissHint,/);
    expect(SRC).toMatch(/import WaterRow from '\.\.\/components\/food\/WaterRow';/);
    expect(SRC).toMatch(/showHint=\{showWaterHint\}/);
    expect(SRC).toMatch(/onDismissHint=\{dismissWaterHint\}/);
  });
});
