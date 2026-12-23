/**
 * Source guard for BUG-1 (day-load race) and NAV-3 (date-jump), both from the
 * elite audit 2026-07-04 failure register, both on DiaryScreen.js.
 *
 * BUG-1: `load()` (around DiaryScreen.js:127-190 pre-fix) had no in-flight
 * guard, so rapid date navigation (or the focus-effect/plain-effect double
 * trigger landing mid-flight) could put two loads for different days in
 * flight at once; whichever resolved LAST used to win regardless of which
 * day it was for, briefly painting a stale day's calories/entries under the
 * newer, currently-selected date. The fix: a monotonic request token from
 * `createRaceGuard()` (src/lib/food/loadRaceGuard.js, unit-tested directly in
 * loadRaceGuard.test.js) captured at the TOP of `load()`, checked again
 * before every commit of state. This suite pins DiaryScreen's WIRING of that
 * guard (not the guard's own logic — that promise is proven behaviourally in
 * loadRaceGuard.test.js against DiaryScreen's much heavier dependency graph,
 * matching the rationale in DiaryScreen.holdHints.guard.test.js).
 *
 * NAV-3: the diary only ever had single-day chevrons for the whole history,
 * so correcting food from three weeks ago meant ~21 chevron taps. The fix:
 * tapping the date label opens DiaryDatePicker (src/components/food/
 * DiaryDatePicker.js, a thin wrapper over the real
 * `@react-native-community/datetimepicker` already used elsewhere via
 * PhotoDatePicker — no new dependency), which is unit-tested directly in
 * DiaryDatePicker.test.js. This suite pins that DiaryScreen imports it, wires
 * the date label to open it, and passes the picker through to selectedDate,
 * and that the chevrons + swipe are untouched.
 */
import fs from 'fs';
import path from 'path';

const DAY_TOOLS_SRC = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'food', 'DayToolsSheet.js'),
  'utf8',
);
const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'DiaryScreen.js'),
  'utf8',
);

describe('DiaryScreen BUG-1 day-load race guard wiring', () => {
  test('imports the shared race guard, not a bespoke one-off', () => {
    expect(SRC).toMatch(/import \{ createRaceGuard \} from '\.\.\/lib\/food\/loadRaceGuard';/);
  });

  test('a guard instance is created once per screen instance (lazy ref init)', () => {
    expect(SRC).toMatch(/const loadGuardRef = useRef\(null\);/);
    expect(SRC).toMatch(/if \(!loadGuardRef\.current\) loadGuardRef\.current = createRaceGuard\(\);/);
  });

  test('load() takes a token at its very top, before the first await', () => {
    const start = SRC.indexOf('const load = useCallback(async () => {');
    expect(start).toBeGreaterThan(-1);
    const body = SRC.slice(start, start + 400);
    expect(body).toMatch(/if \(!userId\) return;\s*\n\s*const loadToken = loadGuardRef\.current\.next\(\);/);
  });

  test('the result is dropped (not committed) if a newer load has since started, checked at both await boundaries', () => {
    const matches = SRC.match(/if \(!loadGuardRef\.current\.isCurrent\(loadToken\)\) return;/g) || [];
    // Once right after the first Promise.all, once again after the
    // enrichment Promise.all, immediately before any setState.
    expect(matches.length).toBe(2);
  });

  test('the guard check happens before setEntries (the first state commit), not after', () => {
    const checkIdx = SRC.lastIndexOf('if (!loadGuardRef.current.isCurrent(loadToken)) return;');
    const setEntriesIdx = SRC.indexOf('setEntries(enriched);');
    expect(checkIdx).toBeGreaterThan(-1);
    expect(setEntriesIdx).toBeGreaterThan(checkIdx);
  });

  test('the redundant focus/plain-effect double trigger is collapsed to one', () => {
    // EP-07/UI-02 (Codex end-user-polish audit): load() is now fully
    // try/catch/finally-wrapped internally and never rejects, but the focus
    // caller still `.catch`es defensively so a future throw here can never
    // surface as an unhandled rejection instead of the screen's own error
    // state.
    expect(SRC).toMatch(/useFocusEffect\(useCallback\(\(\) => \{ load\(\)\.catch\(\(\) => \{\}\); \}, \[load\]\)\);/);
    // The old bare `useEffect(() => { load(); }, [load]);` sibling trigger
    // must be gone; useFocusEffect alone already re-fires on every load()
    // dependency change while the screen is focused.
    expect(SRC).not.toMatch(/useEffect\(\(\) => \{ load\(\); \}, \[load\]\);/);
  });

  test('the ED-flag read this screen feeds is untouched (do-not-touch carve-out)', () => {
    // ED-2 fix (fail-closed): the read maps a transient error to the truthy
    // 'read_failed' sentinel, which setEdFlagOpen(!!edFlag) treats as flag-open.
    // The Diary race-guard / date-jump change leaves this read exactly as-is.
    expect(SRC).toMatch(/getOpenEdPatternFlag\(userId\)\.catch\(\(\) => 'read_failed'\)/);
    expect(SRC).toMatch(/setEdFlagOpen\(!!edFlag\)/);
  });
});

describe('DiaryScreen NAV-3 date-jump wiring', () => {
  test('imports DiaryDatePicker, the DateTimePicker wrapper (no new dependency)', () => {
    expect(SRC).toMatch(/import DiaryDatePicker from '\.\.\/components\/food\/DiaryDatePicker';/);
  });

  test('a controlled visible state opens and closes the picker', () => {
    expect(SRC).toMatch(/const \[datePickerVisible, setDatePickerVisible\] = useState\(false\);/);
    // Haptics completion pass (2026-07-10): a haptics.selection() call was
    // added inside the handler (not at the onPress={openDatePicker}
    // callsite below, which the next test still pins as a bare reference),
    // so the regex tolerates that one extra leading statement.
    expect(SRC).toMatch(/const openDatePicker = useCallback\(\(\) => \{ (?:haptics\.selection\(\); )?setDatePickerVisible\(true\); \}, \[\]\);/);
    expect(SRC).toMatch(/const closeDatePicker = useCallback\(\(\) => setDatePickerVisible\(false\), \[\]\);/);
  });

  test('picking a date sets selectedDate directly, the same state the chevrons drive', () => {
    expect(SRC).toMatch(/const onPickDate = useCallback\(\(iso\) => setSelectedDate\(iso\), \[\]\);/);
  });

  test('the date label is wrapped in a labelled pressable that opens the picker', () => {
    expect(SRC).toMatch(/const dateHeading = isViewingToday \? 'Today' : friendlyDate\(selectedDate\);/);
    // Food Diary audit 2026-10-16, item 12: a day named by its date is not
    // repeated under itself ("Tue 15 Sept / Tue 15 Sept").
    expect(SRC).toMatch(/const dateSubCopy = selectedDateDetail === dateHeading \? null : selectedDateDetail;/);
    // RE-POINTED (LOC-865 piece 8): the date row is a shared `Press`, so its spoken name is `label` (the
    // same words, before `onPress`); the rule is unchanged: a labelled control that opens the picker.
    expect(SRC).toMatch(
      /label=\{`\$\{dateSubCopy \? `\$\{dateHeading\}, \$\{dateSubCopy\}` : dateHeading\}\. Jump to a date`\}\s+onPress=\{openDatePicker\}/,
    );
  });

  test('DiaryDatePicker is rendered wired to selectedDate and the open/close/change handlers', () => {
    expect(SRC).toMatch(
      /<DiaryDatePicker\s*\n\s*visible=\{datePickerVisible\}\s*\n\s*valueIso=\{selectedDate\}\s*\n\s*onChange=\{onPickDate\}\s*\n\s*onClose=\{closeDatePicker\}\s*\n\s*\/>/,
    );
  });

  test('the chevrons are untouched: still call gotoYesterday / gotoTomorrow directly', () => {
    // RE-POINTED (LOC-865 piece 8): `Press` names the control with `label`.
    expect(SRC).toMatch(/label="Previous day" onPress=\{gotoYesterday\}/);
    expect(SRC).toMatch(/label="Next day" onPress=\{gotoTomorrow\}/);
  });

  test('the day-swipe gesture wiring is untouched', () => {
    expect(SRC).toMatch(/<GestureDetector gesture=\{daySwipe\}>/);
    expect(SRC).toMatch(/Gesture\.Fling\(\)\.direction\(Directions\.LEFT\)\.onEnd\(\(\) => \{ runOnJS\(next\)\(\); \}\)/);
  });
});

describe('DiaryScreen empty-day add flow', () => {
  // RE-POINTED (D230 R1, food level-up 2026-10-16): EmptyDiary is retired;
  // an empty day shows the same meal cards as any day. Its one "Add food"
  // (to the clock's likely meal) is now the "Add food" on every meal card,
  // each to its own meal, and its meal-builder promo is the Meal builder
  // door. The truths are the same: an empty day adds food in one tap into a
  // named meal, meal planning stays one plain route carrying the day, and
  // the scan button still files to the clock's likely meal.
  test('the empty diary uses the same inferred meal slot as barcode scanning and keeps meal planning primary', () => {
    expect(SRC).toMatch(/const likelyMealSlot = useMemo\(\(\) => \{/);
    expect(SRC).toMatch(/inferMealSlotForHour\(new Date\(\)\.getHours\(\), keys\)/);
    expect(SRC).not.toMatch(/<EmptyDiary/);
    expect(SRC).toMatch(/onAdd=\{\(\) => addFood\(slot\.key\)\}/);
    // RE-POINTED (LOC-865 piece 8): the door's glyph is the kit's `nutrition` (the approved Diary's own).
    expect(SRC).toMatch(/<FeatureRow\s+icon="nutrition"\s+title="Meal builder"[\s\S]{0,240}navigation\.navigate\('MealPlan', \{ entryDate: selectedDate \}\)/);
    // Re-pinned 2026-12-20: usability round one (F2-5): the one place the Diary opens the Fits today tab is the summary
    // card's "Find foods that fit what is left" row; the empty day's add (addFood) still opens plain search.
    expect(SRC.match(/initialTab: 'suggested'/g)).toHaveLength(1);
    expect(SRC).toMatch(/title="Find foods that fit what is left"|label="Find foods that fit what is left"/);
    expect(SRC.slice(SRC.indexOf('function addFood(slot)'), SRC.indexOf('function addFood(slot)') + 400)).not.toMatch(/initialTab/);
    expect(SRC).not.toMatch(/likelyMealLabel/);
    expect(SRC).toMatch(/navigation\.navigate\('ScanBarcode', \{ entryDate: selectedDate, mealSlot: likelyMealSlot \}\)/);
  });
});

describe('DiaryScreen macro detail entry points', () => {
  test('the macro rings open breakdown details without a duplicate day-summary card', () => {
    expect(SRC).toMatch(/<NutritionSummary[\s\S]*onOpenBreakdown=\{viewEntries\.length \? \(\) => setBreakdownVisible\(true\) : undefined\}/);
    expect(SRC).not.toMatch(/DiaryDaySummaryCard/);
    expect(SRC).not.toMatch(/Today at a glance/);
  });
});

describe('DiaryScreen diary tools', () => {
  // RE-POINTED (D230 R4, 4.1 and 4.7, food level-up 2026-10-16): the Day
  // tools sheet moved out of DiaryScreen.js into DayToolsSheet.js, its rows
  // are the house NavRow (ink tiles) and its title is a heading. The truths
  // are the same: copy and trends live in one clear tools sheet opened from
  // the day pager, never a generic alert. The sheet's old intro line is now
  // carried by each row's own sub line, and "Trends and export" reads
  // "Trends", one name for the screen everywhere (D230 R15).
  // RE-POINTED (D231, app layout rework batch 3): Day tools keeps only "Copy
  // from another day" and "Meals". Trends (the header door stays) and
  // Nutrition targets (the calorie card's target) leave it, so a screen has
  // one door to a place. The sheet is still one clear tools sheet opened from
  // the day pager, never a generic alert.
  test('copy lives in a clear tools sheet, not a generic alert, and Trends is not repeated in it', () => {
    expect(SRC).toMatch(/onLongPress=\{openDiaryActions\}/);
    expect(SRC).toMatch(/<DayToolsSheet\s+visible=\{diaryToolsOpen\}/);
    expect(DAY_TOOLS_SRC).toMatch(/accessibilityLabel="Diary tools"/);
    expect(DAY_TOOLS_SRC).toMatch(/<SectionLabel heading style=\{styles\.title\}>Day tools<\/SectionLabel>/);
    expect(DAY_TOOLS_SRC).toMatch(/<NavRow\s+icon="copy-outline"\s+label="Copy from another day"/);
    expect(DAY_TOOLS_SRC).toMatch(/<NavRow\s+icon="restaurant-outline"\s+label="Meals"/);
    expect(DAY_TOOLS_SRC).not.toMatch(/label="Trends"/);
    expect(DAY_TOOLS_SRC).not.toMatch(/label="Nutrition targets"/);
    expect(SRC).not.toMatch(/onTrends=|onNutritionTargets=/);
    expect(SRC).not.toMatch(/'Diary options'/);
  });
});

describe('DiaryScreen meal-planning entry point', () => {
  // RE-ANCHORED 2026-09-22/23 (founder order, live screenshot of the
  // Nutrition tab: the day-tools Chips read as "ugly pills... only to one
  // side"). The chip row is gone. "Meal builder" (day with entries) and
  // "Higher-calorie day" are now full-width FeatureRow doors in
  // styles.featureRows, the SAME shared component/anatomy EmptyDiary's own
  // promo row uses (never a copy); "Trends" moved into the header's right
  // slot as a HeaderAction. The pinned contract is unchanged in substance:
  // meal planning is still ONE plain route out of the diary carrying the
  // day in view, never another summary block. (D230 R1 retired EmptyDiary,
  // so this one door is the meal builder's only Diary entry, on every day.)
  test('meal planning stays as one plain route, not another summary block', () => {
    expect(SRC).toMatch(/navigation\.navigate\('MealPlan', \{ entryDate: selectedDate \}\)/);
    expect(SRC).toMatch(/accessibilityLabel="Open meal builder for this day or week"/);
    expect(SRC).toMatch(/<FeatureRow\s+icon="nutrition"\s+title="Meal builder"/);
    // No second diary summary block came back with it.
    expect(SRC).not.toMatch(/buildPlanBtn/);
    expect(SRC).not.toMatch(/Create today or the week from your targets/);
  });

  test('the banking gate is unchanged and trends is a row after the tools', () => {
    // RE-ANCHORED 2026-09-22/23: the chip row is gone, but the ED-safety
    // carve-out is unchanged -- "Higher-calorie day" is still gated on
    // bankingAvailable and still announces itself the same way, now as a
    // FeatureRow rather than a Chip.
    expect(SRC).toMatch(/\{bankingAvailable \? \([\s\S]{0,320}accessibilityLabel="Plan training days or a higher-calorie day"/);
    // RE-POINTED (LOC-865 piece 8, the approved Diary frame): "Trends" left the header's right slot for a
    // hairline row after the tools, with the same destination and the same spoken label.
    expect(SRC).not.toMatch(/<HeaderAction/);
    // RE-POINTED (design audit 2026-12-19, #16): Trends is a row of the Plan panel (not a headless second panel).
    expect(SRC).toMatch(/<FeatureRow\s+icon="calendar"\s+title="Trends"\s+accessibilityLabel="Open nutrition trends and export"[\s\S]{0,160}navigation\.navigate\('FoodInsights'\)/);
  });

  test('small diary actions use button chrome instead of loose text links', () => {
    // CP-10 batch E (2026-07-10): live-themed, so each style prop now carries
    // the style-array form with a live.* override alongside the frozen
    // style. Same pins, new shape; the frozen definitions below are untouched.
    // RE-POINTED (LOC-865 piece 8): the offers use the shared buttons with no local button styles: a quiet
    // text action ("Not now") and the outlined one (the CTA), as the approved frame draws them.
    // RE-POINTED (kit pass on the tab roots): "Not now" is the kit's compact outlined button, not bare words.
    // RE-POINTED (design audit 2026-12-19, #15): both offers are the one dismissible prompt card: the action word with
    // its chevron, and "Not now" as the card's cross (same handler, same spoken name). Never loose text.
    expect(SRC).toMatch(/onDismiss=\{dismissMealReminderOffer\}\s+dismissLabel="Not now"/);
    expect(SRC).toMatch(/actionLabel="Set up reminders"/);
    expect(SRC).not.toMatch(/offCardButton|offCardRow/);
    // RE-POINTED (D231, batch 3): the planned banner's button chrome is gone
    // with the banner; its replacement (PlannedMealsLine) wraps and draws its
    // two actions in ink, pinned in DiaryScreen.batch3Nutrition.test.js.
    expect(SRC).not.toMatch(/plannedBtnGhost|plannedBannerRow/);
    // RE-ANCHORED 2026-09-22/23 (founder order): the banking entry
    // (hand-rolled bankRow TouchableOpacity, then a Button, then a Chip in
    // the day-tools row) is now a FeatureRow inside styles.featureRows.
    // The pin moves to the shared FeatureRow primitive, which owns the row
    // chrome, and to the container's own layout-only style: no text/icon
    // colour is set locally for it any more, which is the point of the
    // rule this test guards.
    expect(SRC).not.toMatch(/bankRow/);
    // RE-POINTED (LOC-865 piece 8): the kit's own `trendUp` glyph, and the panel radius is the design token.
    expect(SRC).toMatch(/<FeatureRow\s+icon="trendUp"\s+title="Training days"/);
    expect(SRC).toMatch(/featureRows: \{[\s\S]*borderRadius: redesignTokens\.round\.panel/);
    expect(SRC).not.toMatch(/offCardCta: \{[\s\S]*color: colors\.primary/);
    expect(SRC).not.toMatch(/featureRows: \{[\s\S]*color: colors\.primary/);
    expect(SRC).not.toMatch(/dayToolsRow/);
  });
});

describe('the feature-row list never renders as an empty box, and no chip remains (fresh-eyes review 2026-09-23)', () => {
  // Re-pinned 2026-12-20: usability round one (F4-2): the Meal builder row is drawn only once coaching is set up.
  // RE-POINTED (D230 R1, food level-up 2026-10-16): "Meal builder" is now a
  // door on every day, so it is the list's first, unconditional row and the
  // container needs no "at least one row" clause of its own: it can never be
  // an empty box. Higher-calorie day keeps its own gate.
  // RE-POINTED again (D231, batch 3): "Copy yesterday" is not a row any more
  // (Day tools -> Copy from another day lists yesterday first), and the list
  // now sits below Water.
  test('the container is gated on at least one row rendering', () => {
    // RE-POINTED (LOC-865 piece 8): the doors sit in one grey panel (colour from the theme at the use site).
    expect(SRC).toMatch(/\{loaded && !selectionMode \? \(\s*<View style=\{styles\.section\}>\s*<SectionHeader title="Plan" \/>\s*<View style=\{\[styles\.featureRows, \{ backgroundColor: t\.colors\.surface \}\]\}>[\s\S]{0,400}?<FeatureRow\s+icon="nutrition"\s+title="Meal builder"/);
    // RE-POINTED (LOC-1024, F-279): the retired door stays retired (no FeatureRow, no named const); the one-tap text
    // action above the meals is the owner's p10 answer and sits outside the tools panel.
    expect(SRC).not.toMatch(/showCopyYesterdayDoor|const copyYesterday\b/);
    const panel = SRC.slice(SRC.indexOf('styles.featureRows, { backgroundColor'));
    expect(panel).not.toMatch(/title="Copy yesterday"/);
  });

  test('no Chip is rendered or imported on this screen any more', () => {
    expect(SRC).not.toMatch(/<Chip\b/);
    expect(SRC).not.toMatch(/import Chip\b/);
  });
});

describe('DiaryScreen date navigation polish', () => {
  // RE-WRITTEN (LOC-865 piece 8, item 21 of the approved Diary frame): the date control is a plain row (chevron,
  // calendar, "Today, Tue 24 Nov", chevron), never a boxed rail. What the old test protected still holds: every
  // control carries a full touch target and the date row is not a bordered or filled button.
  test('the date row is plain and every control in it is a full touch target', () => {
    const navStyle = SRC.match(/dayPagerNav: \{[^\n]*\},/)?.[0] || '';
    const rowStyle = SRC.match(/dateRow: \{[^\n]*\},/)?.[0] || '';
    expect(SRC).toMatch(/<Icon name="chevron-back" role="control"/);
    expect(SRC).toMatch(/<Icon name="calendar" role="inline"/);
    expect(SRC).toMatch(/<Icon name="chevron" role="control"/);
    expect(navStyle).toMatch(/minWidth: touchTarget\.minimum/);
    expect(navStyle).toMatch(/minHeight: touchTarget\.minimum/);
    expect(rowStyle).toMatch(/minHeight: touchTarget\.minimum/);
    expect(navStyle + rowStyle).not.toMatch(/borderWidth/);
    expect(navStyle + rowStyle).not.toMatch(/backgroundColor/);
  });
});

describe('DiaryScreen bottom controls', () => {
  test('selection toolbar and barcode FAB respect the device bottom inset', () => {
    expect(SRC).toMatch(/import \{ SafeAreaView, useSafeAreaInsets \} from 'react-native-safe-area-context';/);
    expect(SRC).toMatch(/const insets = useSafeAreaInsets\(\);/);
    // RE-POINTED (LOC-865 piece 8): the floating scan button is gone (Scan is the outlined button under the
    // summary, S9), so only the selection toolbar pads by the inset.
    expect(SRC).not.toMatch(/styles\.scanFab|scanFabStyle/);
    expect(SRC).toMatch(/const selectionBarStyle = useMemo\(/);
    expect(SRC).toMatch(/paddingBottom: redesignTokens\.space\.xl \+ bottomInset/);
  });
});

// Food Diary audit 2026-10-16, item 14: the meal card never rendered its
// Saved, Barcode or Quick add buttons (L05-D1/D6), so the chooser they opened,
// the quick-add sheet and their state could not be reached and are removed.
// Saved meals and recipes are on the add screen; "Save meal" stays.
describe('DiaryScreen saved food entry points', () => {
  test('the unreachable saved-meals chooser, quick-add sheet and scan shortcut are gone', () => {
    expect(SRC).not.toMatch(/savedPickerSlot|addSavedMeal|openSavedFoodRoute|scanForMeal|setQuickAddSlot|confirmQuickAdd/);
    expect(SRC).not.toMatch(/<QuickAddSheet/);
    expect(SRC).not.toMatch(/onSavedMeals=|onScan=|onQuickAdd=/);
    expect(SRC).toMatch(/is in Saved meals/);
  });
});

describe('Save as meal keeps the sheet until the write succeeds', () => {
  test('the sheet is only closed after createSavedMeal resolves', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'DiaryScreen.js'), 'utf8');
    const block = src.slice(src.indexOf('const submitSaveMeal'), src.indexOf('[saveMealName, saveMealItems'));
    const write = block.indexOf('await createSavedMeal(');
    expect(write).toBeGreaterThan(-1);
    expect(block.indexOf('setSaveMealItems(null);\n      exitSelection')).toBeGreaterThan(write);
    expect(block.slice(block.indexOf('savingMealRef.current = true'), write)).not.toContain('setSaveMealItems(null)');
  });
});
