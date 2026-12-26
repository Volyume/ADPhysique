/**
 * Mount + snapshot tests for the src/components/food/ component set
 * per UI_FLOWS_LOCKED.md lines 18-28. Covers SourceChip and FeatureRow plus
 * the three extracted from inline DiaryScreen / FoodSearchScreen
 * (MealSection, EntryRow, FoodRow).
 *
 * D138: HeldDecisionCard and ServingPicker were deleted (zero live
 * importers - the coach's held-decision copy and the serving picker both
 * live inside their real surfaces now), so their blocks went with them.
 *
 * RE-POINTED (D230 R1, food level-up 2026-10-16): EmptyDiary is retired;
 * the workspace is the same on every day. Its block here pinned three
 * truths, and each now lives where the thing itself lives: an empty meal
 * still offers "Add food" (the MealSection block below); the day's doors
 * ("Meal builder", "Copy yesterday") are FeatureRow, pinned below with its
 * ink tile (D230 R2); and "Copy yesterday" appears only when yesterday has
 * food, which is a DiaryScreen decision pinned mounted in
 * src/screens/__tests__/DiaryScreen.foodLevelUp.test.js.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { act, create } from 'react-test-renderer';
import { Platform, Text as RNText } from 'react-native';

// Several of these components reach the themed in-app dialog (appAlert)
// rather than the native Alert.alert.
jest.mock('../../AppAlert', () => ({ appAlert: jest.fn(), AppAlertHost: () => null }));

// MealSection's "Add food" is the house Button, which reaches the haptic
// vocabulary. Expo's native haptics module is not loadable in this bare
// component test env.
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
  NotificationFeedbackType: { Success: 'Success', Warning: 'Warning', Error: 'Error' },
}));

jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  return function MockSwipeable(props) {
    return React.createElement('Swipeable', props, props.children);
  };
});

import FeatureRow from '../FeatureRow';
import SyncedTrackerBlock from '../SyncedTrackerBlock';
import { mealBreakdown } from '../MacroBreakdownSheet';
import { trackerBlocks } from '../../../lib/food/trackerSync/sources';
import SourceChip from '../SourceChip';
import CuratedMealSheet from '../CuratedMealSheet';
import MealSection from '../MealSection';
import { EntryRow, SwipeableEntryRow, friendlyFoodName } from '../EntryRow';
import FoodRow, { SOURCE_LABEL, kcalForServing, rowPortion } from '../FoodRow';
import { resolveTheme } from '../../../styles/theme';

// Flag on: the one light palette. The live theme (not the frozen static
// `colors` export, which is the old dark palette) is the source of truth.
const colors = resolveTheme({}).colors;

// With the redesign on, a figure and its unit are joined by U+00A0 so they
// never split across lines. The tests that pin the figures read the text with
// plain spaces; the spacing character itself is pinned in displayFormat's suite.
const nb = (s) => s.replace(/\u00a0/g, ' ');

describe('FeatureRow (the diary doors, D230 R1 and R2)', () => {
  // The empty day's "Meal builder" and "Copy yesterday" were EmptyDiary's
  // actions; both are FeatureRow doors now, so the door itself is pinned.
  test('renders its title and one-line sub, and speaks its own label', () => {
    const tree = create(
      <FeatureRow
        icon="copy-outline"
        title="Copy yesterday"
        sub="Copy yesterday's foods into this day, under the same meals."
        onPress={() => {}}
        accessibilityLabel="Copy yesterday's entries"
        bordered={false}
      />,
    );
    const txt = JSON.stringify(tree.toJSON());
    expect(txt).toContain('Copy yesterday');
    expect(txt).toContain("Copy yesterday's foods into this day, under the same meals.");
    const row = tree.root.findAll(
      (n) => n.props?.accessibilityRole === 'button' && n.props?.accessibilityLabel === "Copy yesterday's entries",
    );
    expect(row.length).toBeGreaterThan(0);
  });

  // RE-WRITTEN (LOC-865 piece 8): the approved row has no icon tile; its glyph is the plain muted one the kit's
  // RowLink draws. The rule this guarded (D230 R2: a list of doors carries no accent of its own) still holds.
  test('the glyph is plain muted ink with no tile, never amber', () => {
    const tree = create(
      <FeatureRow icon="nutrition" title="Meal builder" sub="Build a day or week from your targets." onPress={() => {}} />,
    );
    const txt = JSON.stringify(tree.toJSON());
    expect(txt).toContain(`"stroke":"${colors.textMuted}"`);
    expect(txt).not.toContain(`"backgroundColor":"${colors.surface2}"`);
    // Flag on: `primary` is itself ink (the title shares it), so "never amber"
    // is pinned against the amber marker colour and its tint.
    expect(txt).not.toContain(colors.marker);
    expect(txt).not.toContain(colors.markerTint);
    expect(txt).not.toContain(colors.primaryBg);
  });
});

describe('SourceChip', () => {
  // RE-POINTED (D230 R15, food level-up 2026-10-16): the one source vocabulary.
  // The chip said "OFF", "OCR" and "Custom" and had no name for a curated
  // staple or a recipe; it now says what FoodRow says. Same truth: every
  // source the chip knows renders its plain label. (SourceChip.test.js pins
  // the full set against FoodRow's SOURCE_LABEL and the unknown-source case.)
  test.each([
    ['off',      'Food Facts'],
    ['usda',     'USDA'],
    ['cofid',    'CoFID'],
    ['user_ocr', 'From a label'],
    ['custom',   'Yours'],
    ['curated',  'Volyume'],
    ['recipe',   'Recipe'],
  ])('source %s renders label %s', (source, label) => {
    const tree = create(<SourceChip source={source} />).toJSON();
    expect(JSON.stringify(tree)).toContain(label);
  });
});

describe('friendlyFoodName', () => {
  test('uses resolved _name when present', () => {
    expect(friendlyFoodName({ _name: 'Greek yoghurt' })).toBe('Greek yoghurt');
  });
  test('falls back to "Custom food" for custom: refs', () => {
    expect(friendlyFoodName({ food_ref: 'custom:abc' })).toBe('Custom food');
  });
  test('labels quick-add entries "Quick add"', () => {
    expect(friendlyFoodName({ food_ref: 'quick:adhoc' })).toBe('Quick add');
  });
  test('falls back to "Food" for everything else', () => {
    expect(friendlyFoodName({ food_ref: 'off:12345' })).toBe('Food');
    expect(friendlyFoodName({})).toBe('Food');
    expect(friendlyFoodName(null)).toBe('Food');
  });
});

describe('EntryRow', () => {
  const baseEntry = {
    id: 'e1',
    _name: 'Greek yoghurt',
    _brand: 'Fage',
    kcal: 142.7,
    protein_g: 10.4,
    carbs_g: 4.1,
    fat_g: 9.8,
    quantity_g: 170,
    food_ref: 'off:abc',
  };

  // Review round 1 (LOC-865 piece 8): the row lost its background, so the red Delete panel that Swipeable keeps
  // behind it showed through the figure while a swipe was under way. The row itself carries the page background
  // (or the selected tint), so it is always opaque.
  test('the row is opaque: the page background unselected, the selected tint when selected', () => {
    const rowBackground = (props) => {
      const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} {...props} />);
      const styled = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.style != null);
      const flat = styled.map((n) => [].concat(n.props.style).flat(Infinity).filter(Boolean).reduce((a, x) => ({ ...a, ...x }), {}));
      // RE-POINTED (LOC-977, N4): the row is no longer found by its 48 dp minHeight (the approved 30 dp row, LOC-992).
      const row = flat.find((st) => st.flexDirection === 'row' && st.backgroundColor != null);
      return row && row.backgroundColor;
    };
    const unselected = rowBackground({});
    expect(unselected).toBeTruthy();
    expect(unselected).not.toBe('transparent');
    expect(unselected.toLowerCase()).toBe(colors.surface.toLowerCase());
    expect(rowBackground({ selectionMode: true, selected: true }).toLowerCase()).toBe(colors.surface2.toLowerCase());
  });

  test('rounds kcal + macros to integers', () => {
    const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} />).toJSON();
    const txt = nb(JSON.stringify(tree));
    // RE-POINTED (LOC-865 piece 8, F-265, the approved Diary food row): one line, "170 g · 143 kcal" (142.7
    // rounded). The rounded 10 / 4 / 10 macros are the row's spoken label and the entry sheet's, not a second line.
    // RE-ANCHORED (founder ruling, 26 Dec 2026): two lines, the energy alone on the right and the amount under the name.
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): the row's figure is the number alone.
    expect(txt).toContain('"143"');
    expect(txt).not.toContain('143 kcal');
    // RE-ANCHORED (founder ruling 26 Dec 2026: flat diary by default, grouping optional): the line under the name is the amount alone.
    expect(txt).toContain('"170 g"');
    expect(txt).not.toContain('170 g · Fage');
    expect(txt).toContain('10 grams of protein, 4 carbs, 10 fat');
  });

  // RE-WRITTEN (LOC-865 piece 8, the approved one-line row): the eaten time is no longer drawn on the row; it is
  // the time the entry sheet (EatenTimePicker) shows and edits, one tap away. The row stays one honest line.
  test('the eaten time is not drawn on the one-line row (it lives in the entry sheet)', () => {
    const tree = create(<EntryRow entry={{ ...baseEntry, eaten_at: new Date('2026-06-29T13:42:00').getTime() }} onEdit={() => {}} />).toJSON();
    const txt = nb(JSON.stringify(tree));
    expect(txt).not.toContain('13:42');
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): the number alone.
    expect(txt).toContain('"143"');
  });

  // ED-safety non-goal (Ultimate-Audit item 15, D22 15a/15b timeline food
  // logging). Re-anchored here (Campaign 4, coherence-cleanup-2026-08-10,
  // AUDIT-MODULES-FLAGS.md §1.1) from the deleted src/lib/food/diaryTimeline.js
  // suite onto EntryRow, the LIVE meal-card row that actually renders entries:
  // a bulk-confirmed entry with no eaten_at never gets an invented displayed
  // time, and no derived "time since"/gap/hour judgement text is ever shown
  // for it -- only its quantity, same as any other row.
  test('an untimed (bulk-confirmed) entry shows no invented time and no derived time-since/gap judgement', () => {
    const tree = create(
      <EntryRow entry={{ ...baseEntry, eaten_at: null }} onEdit={() => {}} />,
    ).toJSON();
    const txt = nb(JSON.stringify(tree));
    expect(txt).toContain('170 g');
    expect(txt).not.toMatch(/\d{1,2}:\d{2}/); // no clock time rendered
    expect(txt).not.toMatch(/ago|since|time since|hours? (ago|since)/i);
  });

  test('renders resolved name and brand', () => {
    const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} />).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Greek yoghurt');
    expect(txt).toContain('Fage');
  });

  test('omits brand when missing', () => {
    const tree = create(
      <EntryRow entry={{ ...baseEntry, _brand: null }} onEdit={() => {}} />
    ).toJSON();
    expect(JSON.stringify(tree)).not.toContain('Fage');
  });

  test('accessibilityLabel includes name and rounded kcal', () => {
    const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} />).toJSON();
    const txt = JSON.stringify(tree);
    // RE-POINTED (D230 R16, 4.3): the spoken label now also says the
    // macros in words, so the caption's letters are never read out. Food
    // Diary audit 2026-10-16, item 12: energy as a word, "grams of protein".
    expect(txt).toContain('Greek yoghurt, 143 calories, 10 grams of protein, 4 carbs, 10 fat. Fage. Tap to edit.');
  });

  // RE-WRITTEN (LOC-865 piece 8): the P / C / F caption left the row with the second line; the macros are said in
  // words in the row's spoken label (D230 R15/R16, never the letters) and shown in the entry sheet.
  test('the row draws no "P · C · F" letters caption; the macros are in its spoken label', () => {
    const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} />);
    const txt = nb(JSON.stringify(tree.toJSON()));
    expect(txt).not.toContain('10 P · 4 C · 10 F');
    expect(txt).toContain('10 grams of protein, 4 carbs, 10 fat');
  });

  // Item 9 (campaign 2026-07-10): quiet inline weighing-basis chip. Shown
  // ONLY for an explicit raw/cooked weight_state -- never for the
  // as_weighed default or a missing value, so the vast majority of rows
  // carry no extra noise. ED-safety bound: states the weighing basis only,
  // no calorie/portion emphasis, no colour-coding.
  describe('weight_state chip', () => {
    // RE-ANCHORED (founder ruling 26 Dec 2026: flat diary by default, grouping optional): the row draws the amount alone, so the basis is in its spoken label and in the sheet a tap opens.
    test('says "Weighed raw" when weight_state is raw', () => {
      const tree = create(<EntryRow entry={{ ...baseEntry, weight_state: 'raw' }} onEdit={() => {}} />).toJSON();
      expect(JSON.stringify(tree)).toContain('Weighed raw.');
    });

    test('says "Weighed cooked" when weight_state is cooked', () => {
      const tree = create(<EntryRow entry={{ ...baseEntry, weight_state: 'cooked' }} onEdit={() => {}} />).toJSON();
      expect(JSON.stringify(tree)).toContain('Weighed cooked.');
    });

    test('renders no chip for the as_weighed default (no noise)', () => {
      const tree = create(<EntryRow entry={{ ...baseEntry, weight_state: 'as_weighed' }} onEdit={() => {}} />).toJSON();
      const txt = JSON.stringify(tree);
      expect(txt).not.toMatch(/raw\b/i);
      expect(txt).not.toMatch(/cooked/i);
    });

    test('renders no chip when weight_state is missing/null', () => {
      const tree = create(<EntryRow entry={baseEntry} onEdit={() => {}} />).toJSON();
      const txt = JSON.stringify(tree);
      expect(txt).not.toMatch(/raw\b/i);
      expect(txt).not.toMatch(/cooked/i);
    });

    test('the chip uses only neutral tokens, no colour-coding (ED-safety bound)', () => {
      const tree = create(<EntryRow entry={{ ...baseEntry, weight_state: 'cooked' }} onEdit={() => {}} />).toJSON();
      const txt = JSON.stringify(tree);
      // RE-POINTED (LOC-865 piece 8): the basis is plain words on the row's quiet line, no chip box at all.
      expect(txt).toContain('Weighed cooked.');
      expect(txt).not.toContain(colors.error);
      expect(txt).not.toContain(colors.success);
      expect(txt).not.toContain(colors.warning);
    });
  });
});

// L05-D1/D6 (design-usability audit 2026-07-09): re-confirmed by the
// write-affordance build. The action-hub assertions below (single add-food
// action, no saved/scan/quick-add buttons) still hold unchanged; MealSection
// separately gained a decorative per-row edit chevron (entries.map block),
// which carries no accessibilityLabel and cannot match any assertion here.
describe('MealSection', () => {
  const slot = { key: 'breakfast', label: 'Breakfast' };
  const entries = [
    { id: 'a', _name: 'Oats', kcal: 200, protein_g: 7, carbs_g: 30, fat_g: 4, quantity_g: 50, food_ref: 'off:1' },
    { id: 'b', _name: 'Banana', kcal: 105, protein_g: 1, carbs_g: 27, fat_g: 0, quantity_g: 120, food_ref: 'off:2' },
  ];

  test('renders the meal name + a kcal and protein subtotal', () => {
    const tree = create(
      <MealSection slot={slot} entries={entries} onAdd={() => {}} onEdit={() => {}} onDelete={() => {}} />
    ).toJSON();
    const txt = nb(JSON.stringify(tree));
    // Title case, not the old shouty uppercase (diary-tab redesign).
    expect(txt).toContain('Breakfast');
    expect(txt).not.toContain('BREAKFAST');
    expect(txt).toContain('305'); // summed kcal
    expect(txt).toContain('kcal');
    // RE-POINTED (D230 R15): "305 kcal · 8 g protein", a word not a letter.
    // RE-ANCHORED (founder ruling, 26 Dec 2026): the energy stands alone on the right and the macros are one line under the name.
    expect(txt).toContain('"305 kcal"');
    expect(txt).toContain('P 8 g · C 57 g · F 4 g');
  });

  test('an empty section shows the name and Add food, no zero subtotal', () => {
    const tree = create(
      <MealSection
        slot={slot}
        entries={[]}
        onAdd={() => {}}
        onQuickAdd={() => {}}
        onSavedMeals={() => {}}
        onScan={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    ).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Breakfast');
    expect(txt).toContain('Add food');
    expect(txt).not.toContain('Add saved meal to Breakfast');
    expect(txt).not.toContain('Scan barcode for Breakfast');
    expect(txt).not.toContain('Quick add to Breakfast');
    expect(txt).not.toContain('Nothing logged yet.');
    expect(txt).not.toContain('kcal'); // no "0 kcal" noise on an empty section
  });

  test('Add food button carries the slot label in its a11y label', () => {
    const tree = create(
      <MealSection slot={slot} entries={[]} onAdd={() => {}} onEdit={() => {}} onDelete={() => {}} />
    ).toJSON();
    expect(JSON.stringify(tree)).toContain('Add food to Breakfast');
  });

  // RE-POINTED (D230 R3, explanation on demand): the standing line "Your
  // usual foods are below..." is gone. The chip's own label says what it
  // logs and its accessibility hint says how to change the portion first,
  // so the same fast path is still explained, at the chip.
  test('empty slots with usuals explain their fast path at the chip, not in a standing line', () => {
    const tree = create(
      <MealSection
        slot={slot}
        entries={[]}
        usuals={[{ food_ref: 'off:9', name: 'Eggs' }]}
        onAdd={() => {}}
        onQuickAdd={() => {}}
        onSavedMeals={() => {}}
        onScan={() => {}}
        onLogUsual={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    ).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Eggs');
    expect(txt).not.toContain('Your usual foods are below');
    expect(txt).toContain('Hold to change the portion first');
  });

  test('meal action hub stays focused on the single add-food action', () => {
    const tree = create(
      <MealSection
        slot={slot}
        entries={entries}
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    );
    const add = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Add food to Breakfast')[0];
    expect(add).toBeDefined();
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Add saved meal to Breakfast')).toHaveLength(0);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Scan barcode for Breakfast')).toHaveLength(0);
  });
});

// E10 read-only lapse views (founder decision 2026-07-02, "view yes, log no"):
// a lapsed/free user's diary renders these components with readOnly, and NO
// write affordance may survive it. These pins are against the REAL components:
// if any add/edit/delete/swipe path reappears under readOnly, a free user has
// regained a Pro write and this suite must fail.
describe('read-only diary components (E10 lapse views)', () => {
  const slot = { key: 'breakfast', label: 'Breakfast' };
  const entries = [
    { id: 'a', _name: 'Oats', kcal: 200, protein_g: 7, carbs_g: 30, fat_g: 4, quantity_g: 50, food_ref: 'off:1' },
  ];

  test('MealSection readOnly still shows the food, subtotal and meal name', () => {
    const tree = create(
      <MealSection slot={slot} entries={entries} onAdd={() => {}} onEdit={() => {}} onDelete={() => {}} readOnly />
    ).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Breakfast');
    expect(txt).toContain('Oats');
    expect(txt).toContain('200');
  });

  test('MealSection readOnly renders NO add, quick add, saved, scan or usuals affordance', () => {
    const usuals = [{ food_ref: 'off:9', name: 'Eggs' }];
    const tree = create(
      <MealSection
        slot={slot} entries={[]} usuals={usuals}
        onAdd={() => {}} onQuickAdd={() => {}} onSavedMeals={() => {}} onScan={() => {}} onLogUsual={() => {}}
        onEdit={() => {}} onDelete={() => {}} readOnly
      />
    ).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).not.toContain('Add food');
    expect(txt).not.toContain('Quick add');
    expect(txt).not.toContain('Add saved meal');
    expect(txt).not.toContain('Scan barcode');
    expect(txt).not.toContain('Eggs'); // usuals are one-tap writes
  });

  test('SwipeableEntryRow readOnly disables the swipe-to-delete gesture', () => {
    const tree = create(
      <SwipeableEntryRow entry={entries[0]} onEdit={() => {}} onDelete={() => {}} readOnly />
    );
    const swipeable = tree.root.findAll((n) => n.type === 'Swipeable')[0];
    expect(swipeable.props.enabled).toBe(false);
  });

  test('EntryRow readOnly carries no tap-to-edit: disabled, no onPress, plain label', () => {
    const tree = create(<EntryRow entry={entries[0]} onEdit={() => {}} readOnly />);
    const row = tree.root.findAll(
      (n) => typeof n.type === 'string' && n.props.accessibilityLabel?.startsWith('Oats') && 'disabled' in n.props,
    )[0];
    expect(row.props.disabled).toBe(true);
    expect(row.props.onPress).toBeUndefined();
    expect(row.props.onLongPress).toBeUndefined();
    expect(row.props.accessibilityLabel).not.toContain('Tap to edit');
  });

  test('without readOnly the write affordances stay (the Pro diary is unchanged)', () => {
    const tree = create(
      <MealSection
        slot={slot}
        entries={entries}
        onAdd={() => {}}
        onQuickAdd={() => {}}
        onSavedMeals={() => {}}
        onScan={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    ).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Add food');
    expect(txt).not.toContain('Add saved meal to Breakfast');
    expect(txt).not.toContain('Scan barcode for Breakfast');
    expect(txt).not.toContain('Quick add to Breakfast');
  });
});

describe('FoodRow', () => {
  const baseFood = {
    food_ref: 'off:abc',
    name: 'Wholemeal bread',
    brand: 'Hovis',
    serving_g: 36,
    serving_label: '1 slice',
    kcal_100g: 247,
    source: 'off',
  };

  test('renders name, brand, serving and source label', () => {
    const tree = create(<FoodRow food={baseFood} isFav={false} onPress={() => {}} />).toJSON();
    const txt = JSON.stringify(tree);
    expect(txt).toContain('Wholemeal bread');
    expect(txt).toContain('Hovis');
    expect(txt).toContain('1 slice');
    // O18 (comprehension/trust audit 2026-08-06): 'OFF' read as "food gone
    // off" to a first-time user; renamed to the readable 'Food Facts'.
    expect(txt).toContain('Food Facts');
  });

  test('names the favourite state when isFav', () => {
    const tree = create(<FoodRow food={baseFood} isFav={true} onPress={() => {}} />).toJSON();
    expect(JSON.stringify(tree)).toContain('Starred');
  });

  test('omits favourite marker when not isFav', () => {
    const tree = create(<FoodRow food={baseFood} isFav={false} onPress={() => {}} />).toJSON();
    expect(JSON.stringify(tree)).not.toContain('Starred');
  });

  // RE-POINTED (D230 R6, food level-up 2026-10-16): the row's portion now
  // reads in the diary row's grammar, a space before the unit ("36 g", as
  // EntryRow's "60 g"). Same truth: with no serving name the row shows the
  // serving's grams, never "nullg".
  test('falls back to "<serving_g> g" when no serving_label', () => {
    const tree = create(
      <FoodRow food={{ ...baseFood, serving_label: null }} isFav={false} onPress={() => {}} />
    ).toJSON();
    expect(JSON.stringify(tree)).toContain('36 g');
    expect(JSON.stringify(tree)).not.toContain('nullg');
  });

  test('shows computed kcal-per-serving', () => {
    // 247 kcal/100g * 36g / 100 = 88.92 → rounded 89
    const tree = create(<FoodRow food={baseFood} isFav={false} onPress={() => {}} />).toJSON();
    const txt = nb(JSON.stringify(tree));
    expect(txt).toContain('89 kcal');
  });

  // D138: the fastest path (a bare row + button, no sheet) must be named
  // plainly -- "Add", not the internal "Plate" concept the multi-add tray
  // used to leak into the label.
  // RE-POINTED (D230 R6): the control is now the bare "+" glyph (ink, on a
  // 48 dp target) with no visible word, so the plain name lives where a
  // glyph's name lives, its accessibility label, and the visible "Add" pill
  // text is gone. Same truth: named "Add <food>", never "Plate".
  test('the plus-button reads as "Add <food>", never the internal "Plate"', () => {
    const tree = create(<FoodRow food={baseFood} isFav={false} onPress={() => {}} onAdd={() => {}} />);
    const btn = tree.root.findByProps({ accessibilityLabel: 'Add Wholemeal bread' });
    expect(btn).toBeTruthy();
    expect(btn.props.accessibilityRole).toBe('button');
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/Plate/);
  });

  // RE-POINTED (D230 R6): `addLabel` (the visible pill word) went with the
  // pill; the override that remains is the accessibility label's.
  test('an explicit addAccessibilityLabel still overrides the default', () => {
    const tree = create(
      <FoodRow food={baseFood} isFav={false} onPress={() => {}} onAdd={() => {}} addAccessibilityLabel="Custom label" />
    );
    const btn = tree.root.findByProps({ accessibilityLabel: 'Custom label' });
    expect(btn).toBeTruthy();
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Add Wholemeal bread')).toHaveLength(0);
  });

  // D138 item 6: the More tab's edit affordance -- a trailing pencil, never
  // gated behind the row's own long-press (already the favourite/exclude
  // preference cycle).
  test('onEdit renders a trailing pencil with a plain a11y label, independent of onAdd', () => {
    const tree = create(
      <FoodRow food={baseFood} isFav={false} onPress={() => {}} onLongPress={() => {}} onEdit={() => {}} />
    );
    const editBtn = tree.root.findByProps({ accessibilityLabel: 'Edit Wholemeal bread' });
    expect(editBtn).toBeTruthy();
    expect(editBtn.props.accessibilityRole).toBe('button');
  });

  test('no onEdit prop renders no edit affordance', () => {
    const tree = create(<FoodRow food={baseFood} isFav={false} onPress={() => {}} />);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Edit Wholemeal bread')).toHaveLength(0);
  });

  test('tapping the edit pencil calls onEdit without touching onPress/onLongPress', () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const onEdit = jest.fn();
    const tree = create(
      <FoodRow food={baseFood} isFav={false} onPress={onPress} onLongPress={onLongPress} onEdit={onEdit} />
    );
    const editBtn = tree.root.findByProps({ accessibilityLabel: 'Edit Wholemeal bread' });
    editBtn.props.onPress();
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    expect(onLongPress).not.toHaveBeenCalled();
  });
});

// D230 R6 (food level-up 2026-10-16): every search row speaks the diary row's
// grammar. Line one the name; line two the brand, the portion and its energy;
// line three the macros for that same portion as a quiet caption, spoken in
// words. The "+" adds exactly the portion shown, an ink glyph on a 48 dp
// target, and a "don't suggest" row carries none.
describe('FoodRow three-line grammar (D230 R6)', () => {
  const { touchTarget } = require('../../../styles/layout');
  // 247 kcal, 8.9 g protein, 47 g carbs, 2.4 g fat per 100 g; one slice is 36 g:
  // 89 kcal, 3.2 P, 16.9 C, 0.9 F for the slice.
  const bread = {
    food_ref: 'off:abc',
    name: 'Wholemeal bread',
    brand: 'Hovis',
    serving_g: 36,
    serving_label: 'slice',
    kcal_100g: 247,
    protein_100g: 8.9,
    carbs_100g: 47,
    fat_100g: 2.4,
    source: 'off',
  };
  const texts = (tree) => tree.root.findAll((n) => typeof n.type === 'string'
    && Array.isArray(n.children) && n.children.every((c) => typeof c === 'string'))
    .map((n) => nb(n.children.join('')));

  test('name, then brand · portion · energy (source last), then the macro caption', () => {
    const tree = create(<FoodRow food={bread} onPress={() => {}} onAdd={() => {}} />);
    const lines = texts(tree);
    expect(lines).toContain('Wholemeal bread');
    expect(lines).toContain('Hovis · 1 slice (36 g) · 89 kcal · Food Facts');
    expect(lines).toContain('3 P · 17 C · 1 F');
  });

  test('the macro line is a caption and the row speaks the macros in words', () => {
    const tree = create(<FoodRow food={bread} onPress={() => {}} onAdd={() => {}} />);
    const macroNode = tree.root.findAll((n) => typeof n.type === 'string'
      && Array.isArray(n.children) && n.children.join('') === '3 P · 17 C · 1 F')[0];
    const flat = Object.assign({}, ...[].concat(macroNode.props.style).flat(Infinity).filter(Boolean));
    // LOC-865: the macro caption is the shared `detail` role (13, muted), not the retired type.caption.
    expect(flat.fontSize).toBe(require('../../../styles/theme').redesignTokens.text.detail.fontSize);
    const row = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith('Wholemeal bread'))[0];
    expect(row.props.accessibilityLabel).toBe(
      // Re-pinned 2026-10-16: spoken energy says kilocalories and protein reads "N grams of protein".
      // Re-pinned 2026-10-16 (food audit follow-up): it now says "calories", the word EntryRow
      // speaks; "kilocalories" and "kcal" were never what a person says aloud.
      'Wholemeal bread, Hovis, 1 slice, 36 grams, 89 calories, 3 grams of protein, 17 carbs, 1 fat.',
    );
    expect(row.props.accessibilityLabel).not.toMatch(/\b\d+ ?[PCF]\b/);
  });

  test('a remembered portion is the portion shown, and the macros follow it', () => {
    const tree = create(<FoodRow food={{ ...bread, last_quantity_g: 72 }} onPress={() => {}} onAdd={() => {}} />);
    const lines = texts(tree);
    expect(lines).toContain('Hovis · 72 g · 178 kcal · Food Facts');
    expect(lines).toContain('6 P · 34 C · 2 F');
  });

  test('the "+" is an ink glyph on a 48 dp target and calls onAdd', () => {
    const onAdd = jest.fn();
    const onPress = jest.fn();
    const tree = create(<FoodRow food={bread} onPress={onPress} onAdd={onAdd} />);
    const btn = tree.root.findByProps({ accessibilityLabel: 'Add Wholemeal bread' });
    const flat = Object.assign({}, ...[].concat(btn.props.style).flat(Infinity).filter(Boolean));
    expect(flat.width).toBeGreaterThanOrEqual(touchTarget.minimum);
    expect(flat.height).toBeGreaterThanOrEqual(touchTarget.minimum);
    // LOC-865: the glyph is the shared Icon `plus` at the control role, in ink (never amber).
    const glyph = btn.findAll((n) => n.props?.name === 'plus')[0];
    expect(glyph.props.color).toBe(colors.textPrimary);
    expect(glyph.props.color).not.toBe(colors.marker);
    expect(btn.props.accessibilityHint).toBe('Adds 1 slice, 36 grams now. You can undo it.');
    btn.props.onPress();
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  test('a "don\'t suggest" row carries no "+" (its body still opens the sheet)', () => {
    const onPress = jest.fn();
    const tree = create(<FoodRow food={bread} preference="dislike" onPress={onPress} onAdd={() => {}} />);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Add Wholemeal bread')).toHaveLength(0);
    const row = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith('Wholemeal bread'))[0];
    expect(row.props.accessibilityLabel).toMatch(/Not suggested\.$/);
    row.props.onPress();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a favourite shows a small ink star beside the name; the word is spoken, not shown', () => {
    const tree = create(<FoodRow food={bread} preference="fav" onPress={() => {}} onAdd={() => {}} />);
    expect(texts(tree).some((t) => t.includes('Starred'))).toBe(false);
    const star = tree.root.findAll((n) => n.props?.name === 'star')[0];
    expect(star).toBeTruthy();
    expect(star.props.color).toBe(colors.textPrimary);
    const row = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith('Wholemeal bread'))[0];
    expect(row.props.accessibilityLabel).toMatch(/ Starred\.$/);
  });
});

describe('rowPortion (D230 R6: the portion shown is the portion the "+" adds)', () => {
  test('one named serving reads "1 slice (36 g)"; a counted label keeps its count', () => {
    expect(rowPortion({ serving_g: 36, serving_label: 'slice' }).text).toBe('1 slice (36 g)');
    expect(rowPortion({ serving_g: 36, serving_label: '1 slice' }).text).toBe('1 slice (36 g)');
    expect(rowPortion({ serving_g: 30, serving_label: '2 tbsp' }).text).toBe('2 tbsp (30 g)');
  });
  test('a label that already states its amount is shown as it is', () => {
    expect(rowPortion({ serving_g: 30, serving_label: '30 g' }).text).toBe('30 g');
    expect(rowPortion({ serving_g: 36, serving_label: '1 slice (36g)' }).text).toBe('1 slice (36g)');
  });
  test('a unit-only label names the serving figure ("330 ml")', () => {
    expect(rowPortion({ serving_g: 330, serving_label: 'ml' })).toEqual(
      expect.objectContaining({ grams: 330, text: '330 ml', spoken: '330 millilitres' }),
    );
  });
  test('no named serving reads in grams; no serving at all is 100 g', () => {
    expect(rowPortion({ serving_g: 36, serving_label: null }).text).toBe('36 g');
    expect(rowPortion({}).text).toBe('100 g');
    expect(rowPortion({}).grams).toBe(100);
  });
  test('a remembered portion wins and reads in grams unless it is exactly one serving', () => {
    expect(rowPortion({ serving_g: 36, serving_label: 'slice', last_quantity_g: 72 })).toEqual(
      expect.objectContaining({ grams: 72, text: '72 g', spoken: '72 grams' }),
    );
    expect(rowPortion({ serving_g: 36, serving_label: 'slice', last_quantity_g: 36 }).text).toBe('1 slice (36 g)');
  });
  test('a saved meal shows its own label, never a gram figure', () => {
    expect(rowPortion({ food_ref: 'meal:sm-1', savedMealId: 'sm-1', serving_g: null, serving_label: '3 foods' }).text)
      .toBe('3 foods');
  });
});

describe('kcalForServing', () => {
  test('rounds (kcal_100g * serving_g) / 100', () => {
    expect(kcalForServing({ kcal_100g: 247, serving_g: 36 })).toBe(89);
    expect(kcalForServing({ kcal_100g: 100, serving_g: 50 })).toBe(50);
  });
  test('falls back to a 100g basis when there is no serving size', () => {
    // Per-100g foods (curated staples) carry no serving_g; show per-100g
    // kcal rather than "nullg".
    expect(kcalForServing({ kcal_100g: 100 })).toBe(100);
    expect(kcalForServing({ kcal_100g: 100, serving_g: 0 })).toBe(100);
  });
  test('handles missing food', () => {
    expect(kcalForServing(null)).toBe(null);
  });
});

describe('SOURCE_LABEL', () => {
  // O18 (comprehension/trust audit 2026-08-06): 'off' renamed 'OFF' ->
  // 'Food Facts' (readable short form; 'OFF' read as "food gone off" to a
  // first-time user). The other four sources were already plain language.
  // RE-POINTED (D230 R15, food level-up 2026-10-16): the one source
  // vocabulary. "Snapped" becomes "From a label", "You" becomes "Yours", and
  // the two sources that had no name at all (a curated staple, a recipe) gain
  // one. Same truth: every source the row shows is named in plain words.
  test('matches the locked source vocabulary', () => {
    expect(SOURCE_LABEL).toEqual({
      off: 'Food Facts',
      cofid: 'CoFID',
      usda: 'USDA',
      user_ocr: 'From a label',
      custom: 'Yours',
      curated: 'Volyume',
      recipe: 'Recipe',
    });
  });
});

describe('CuratedMealSheet', () => {
  // The parent drops the meal to close the sheet, and the portions chosen for it
  // were read once more with no meal: Fits today crashed on Close.
  test('closing a meal opened at another size than one portion does not crash', () => {
    const meal = { id: 'own', kind: 'recipe', name: 'Chilli', factor: 0.5, itemsAt: () => [], macrosAt: () => null };
    let tree;
    act(() => { tree = create(<CuratedMealSheet visible meal={meal} onClose={() => {}} />); });
    expect(() => act(() => { tree.update(<CuratedMealSheet visible={false} meal={null} onClose={() => {}} />); })).not.toThrow();
    act(() => tree.unmount());
  });
});

// Food synced from a tracker: its block on the Meals card, and its name away from it.
// RE-ANCHORED (founder ruling, 26 Dec 2026): the block is a card drawn as a meal is, so its macros read "P 133 g · C 254 g · F 27 g".
// What is said is unchanged.
describe('SyncedTrackerBlock', () => {
  const entry = (id, extra) => ({
    id, meal_slot: 'meal_4', food_ref: 'quick:sync:cronometer', quantity_g: 0, note: 'Meal',
    kcal: 1781, protein_g: 133, carbs_g: 254, fat_g: 27, _synced: true, _macrosKnown: true, ...extra,
  });
  const NAMED = [
    entry('b', { note: 'Breakfast', kcal: 400, protein_g: 30, carbs_g: 50, fat_g: 7 }),
    entry('l', { note: 'Lunch', kcal: 600, protein_g: 40, carbs_g: 60, fat_g: 20 }),
  ];

  function renderBlocks(entries, extra) {
    const onOpen = jest.fn();
    let tree;
    act(() => {
      tree = create(
        <>
          {trackerBlocks(entries).map((block) => (
            <SyncedTrackerBlock key={block.tracker} block={block} onOpen={onOpen} thisPhoneSyncs {...extra} />
          ))}
        </>,
      );
    });
    return { tree, onOpen };
  }
  const blockText = (tree) => tree.root.findAllByType(RNText)
    .map((n) => [].concat(n.props.children).join('')).join(' | ').replace(/\u00a0/g, ' ');
  const hosts = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string');
  const labels = (tree) => [...new Set(hosts(tree).map((n) => n.props.accessibilityLabel))];
  const pressables = (tree) => tree.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.label === 'string');

  const realOS = Platform.OS;
  beforeEach(() => { Platform.OS = 'ios'; });
  afterAll(() => { Platform.OS = realOS; });

  test('one unnamed group: the header is the whole block, with one spoken label', () => {
    const at = new Date(); at.setHours(7, 15, 0, 0);
    const { tree, onOpen } = renderBlocks([entry('a')], { syncedAt: at.getTime() });
    const text = blockText(tree);
    expect(text).toBe('Cronometer | 1,781 kcal | P 133 g · C 254 g · F 27 g | Synced from Apple Health · 07:15');
    expect(labels(tree)).toContain('Cronometer, 1,781 kilocalories, 133 grams protein, 254 grams carbs, 27 grams fat, synced from Apple Health at 07:15. Tap for details.');
    act(() => { pressables(tree)[0].props.onPress(); });
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
  });

  test('one named group: its name leads the macros line, shown and spoken', () => {
    const { tree } = renderBlocks([entry('a', { note: 'Breakfast' })]);
    expect(blockText(tree)).toContain('1,781 kcal | Breakfast · P 133 g · C 254 g · F 27 g | Synced from');
    expect(labels(tree).join()).toContain('Cronometer, Breakfast, 1,781 kilocalories');
    const own = renderBlocks([entry('a', { note: 'Pre-workout', protein_g: 0, carbs_g: 0, fat_g: 0, _macrosKnown: false })]).tree;
    expect(blockText(own)).toContain('Pre-workout · Calories only');
  });

  test('a time from another day, or none, is left out', () => {
    const { tree } = renderBlocks([entry('a')], { syncedAt: Date.now() - 3 * 86400000 });
    expect(blockText(tree)).toMatch(/Synced from Apple Health$/);
  });

  test('two named groups: day totals on the header, a row each, and the rows open', () => {
    const { tree, onOpen } = renderBlocks(NAMED);
    const text = blockText(tree);
    expect(text).toContain('Cronometer | 1,000 kcal | P 70 g · C 110 g · F 27 g');
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): a row under the header is the number alone.
    expect(text).toContain('Breakfast | 400 | Lunch | 600');
    expect(pressables(tree).map((n) => n.props.label)).toEqual([
      'Breakfast, 400 kilocalories. Tap for details.',
      'Lunch, 600 kilocalories. Tap for details.',
    ]);
    act(() => { pressables(tree)[1].props.onPress(); });
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'l' }));
  });

  test('several unnamed groups read "Logged in Cronometer"', () => {
    const { tree } = renderBlocks([entry('a'), entry('b')]);
    expect(blockText(tree).match(/Logged in Cronometer/g)).toHaveLength(2);
  });

  test('calories only', () => {
    const { tree } = renderBlocks([entry('a', { protein_g: 0, carbs_g: 0, fat_g: 0, _macrosKnown: false })]);
    expect(blockText(tree)).toContain('1,781 kcal | Calories only');
    expect(labels(tree).join()).toContain('calories only');
  });

  test('an unknown macro is left out; a known zero is shown', () => {
    expect(blockText(renderBlocks([entry('a', { fat_g: 0, _macrosKnown: false })]).tree)).not.toMatch(/F \d|g fat/);
    expect(blockText(renderBlocks([entry('a', { fat_g: 0 })]).tree)).toContain('F 0 g');
  });

  test('two trackers, one block each', () => {
    const { tree } = renderBlocks([entry('a'), entry('m', { food_ref: 'quick:sync:mfp', kcal: 100 })]);
    const text = blockText(tree);
    expect(text.indexOf('MyFitnessPal')).toBeGreaterThan(-1);
    expect(text).toContain('Cronometer | 1,781 kcal');
  });

  test('figures withheld: no calorie or macro figure, shown or spoken', () => {
    for (const rows of [[entry('a')], NAMED]) {
      const { tree } = renderBlocks(rows, { figuresWithheld: true });
      const all = `${blockText(tree)} | ${labels(tree).join(' | ')}`;
      expect(all).not.toMatch(/kcal|calorie|protein|carbs|\bfat\b|[PCF]\s\d|1,781|1,000|400|600/i);
      expect(all).toContain('Synced from Apple Health');
    }
  });

  test('a phone that does not sync names no store and no time', () => {
    const { tree } = renderBlocks([entry('a')], { thisPhoneSyncs: false, syncedAt: Date.now() });
    // With neither there is nothing to add, so no third line; it is still spoken as synced.
    expect(blockText(tree)).toBe('Cronometer | 1,781 kcal | P 133 g · C 254 g · F 27 g');
    expect(labels(tree).join()).toContain('27 grams fat, synced. Tap for details.');
    expect(labels(tree).join()).not.toMatch(/Apple Health|Health Connect| at /);
  });

  test('the by-meal sheet says "Not sent" instead of 0 g, and names what a mixed total is missing', () => {
    const bare = entry('a', { protein_g: 0, carbs_g: 0, fat_g: 0 });
    const oats = { id: 'o', meal_slot: 'meal_1', food_ref: 'global:oats', kcal: 100, protein_g: 4, carbs_g: 15, fat_g: 2 };
    const Sheet = require('../MacroBreakdownSheet').default;
    let tree;
    act(() => { tree = create(<Sheet visible entries={[bare, oats]} noMacrosRef="quick:sync:cronometer" onClose={() => {}} />); });
    // The text nodes are read whole, split figures joined.
    const text = tree.root.findAllByType(RNText)
      .map((n) => [].concat(n.props.children).filter((c) => typeof c !== 'object').join('')).join(' | ');
    expect(text.replace(/ \| /g, '')).toContain('Not sent by Cronometer');
    expect(text).toContain('plus food from Cronometer with no macros');
    act(() => tree.unmount());
  });

  test('Android names Health Connect', () => {
    Platform.OS = 'android';
    const { tree } = renderBlocks([entry('a')]);
    expect(blockText(tree)).toContain('Synced from Health Connect');
    expect(labels(tree).join()).toContain('synced from Health Connect');
  });

  test('away from the block an unnamed group takes the tracker name, a named one keeps its own', () => {
    expect(friendlyFoodName(entry('a'))).toBe('Cronometer');
    expect(friendlyFoodName(entry('b', { note: 'Lunch' }))).toBe('Lunch');
    const { rows } = mealBreakdown([entry('a'), { id: 'o', meal_slot: 'meal_1', food_ref: 'global:oats', kcal: 100 }]);
    expect(rows.map((r) => r.label)).toEqual(['Cronometer', 'Meal 1']);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
describe('Hide numbers: the food parts', () => {
  const useAppStore = require('../../../store/useAppStore').default;
  const { expectNumbersHidden, figuresIn } = require('../../../__tests__/helpers/hiddenNumbers');
  const NutritionSummary = require('../NutritionSummary').default;
  const MacroBreakdownSheet = require('../MacroBreakdownSheet').default;
  const FoodDetailSheet = require('../FoodDetailSheet').default;
  const CopyFromDaySheet = require('../CopyFromDaySheet').default;
  const RecipeDetailSheet = require('../RecipeDetailSheet').default;
  const OwnTargetsSheet = require('../OwnTargetsSheet').default;
  const SavedMealDetailSheet = require('../SavedMealDetailSheet').default;
  const SavedMealEditSheet = require('../SavedMealEditSheet').default;
  const before = useAppStore.getState().userProfile;
  afterEach(() => { act(() => { useAppStore.setState({ userProfile: before, numbersHiddenLastKnown: false }); }); });

  const entry = { id: 'a', _name: 'Oats', kcal: 200, protein_g: 7, carbs_g: 30, fat_g: 4, quantity_g: 50, food_ref: 'off:1', meal_slot: 'breakfast' };
  const food = { food_ref: 'off:abc', name: 'Wholemeal bread', brand: 'Hovis', serving_g: 36, serving_label: '1 slice', kcal_100g: 247, protein_100g: 10, carbs_100g: 41, fat_100g: 3, source: 'off' };
  const TARGETS = { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80 };
  const LOGGED = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 };
  const saved = { id: 'm1', name: 'Oats and milk', itemCount: 1, totals: { kcal: 525, protein: 66, carbs: 42, fat: 7 }, items: [{ foodRef: 'off:1', name: 'Oats', quantityG: 50, kcal: 200, proteinG: 7, carbsG: 30, fatG: 4 }] };

  const recipe = { id: 'r1', name: 'Chilli', total_servings: 4, totals: { kcal: 800, protein: 60, carbs: 80, fat: 20 } };
  const ready = { id: 'own', kind: 'recipe', name: 'Chilli', factor: 1, itemsAt: () => [{ foodRef: 'off:1', name: 'Beans', quantityG: 200, kcal: 180 }], macrosAt: () => ({ kcal: 400, protein: 30, carbs: 40, fat: 10 }) };
  const [block] = trackerBlocks([{ id: 's', meal_slot: 'meal_4', food_ref: 'quick:sync:cronometer', quantity_g: 0, note: 'Meal', kcal: 1781, protein_g: 133, carbs_g: 254, fat_g: 27, _synced: true, _macrosKnown: true }]);

  test('your own targets: the boxes open empty, and a number left alone is kept on save', async () => {
    const row = { bmrMethod: 'own', targetKcal: 2300, proteinG: 150 };
    const { ownTargetsFormValues } = require('../../../lib/ownTargets');
    const stored = ownTargetsFormValues(row, 'kcal');
    const onSave = jest.fn(async () => {});
    let tree;
    await act(async () => { useAppStore.setState({ userProfile: { ...before, hideNumbers: true } }); });
    await act(async () => { tree = create(<OwnTargetsSheet visible row={row} floorKcal={1500} onClose={() => {}} onSave={onSave} onRemove={() => {}} />); });
    const box = (id) => tree.root.findAll((n) => n.props?.testID === id && typeof n.props.onChangeText === 'function')[0];
    expect([box('own-targets-kcal').props.value, box('own-targets-protein').props.value]).toEqual(['', '']);
    expect(require('../../../__tests__/helpers/hiddenNumbers').drawnStrings(tree).join('\n')).not.toMatch(/\b(?:2,?300|150)\b/);
    await act(async () => { box('own-targets-kcal').props.onChangeText('2400'); });
    await act(async () => { await tree.root.findAll((n) => n.props?.testID === 'own-targets-save' && typeof n.props.onPress === 'function')[0].props.onPress(); });
    expect(stored.protein).toBe('150');
    expect(onSave).toHaveBeenCalledWith({ kcal: 2400, proteinG: 150 });
  });

  test.each([
    ['a recipe', () => <RecipeDetailSheet visible recipe={recipe} items={[{ name: 'Beans', quantityG: 200, kcal: 180 }]} onClose={() => {}} />, ['Chilli', 'Beans', '4 servings']],
    ['a ready meal', () => <CuratedMealSheet visible meal={ready} onLog={() => {}} onClose={() => {}} />, ['Chilli', 'Beans']],
    ['food from another tracker', () => <SyncedTrackerBlock block={block} onOpen={() => {}} thisPhoneSyncs />, ['Cronometer']],
    ['a diary row', () => <EntryRow entry={entry} onEdit={() => {}} />, ['Oats, 50 g. Tap to edit.']],
    ['a meal', () => <MealSection slot={{ key: 'breakfast', label: 'Breakfast' }} entries={[entry]} onAdd={() => {}} onEdit={() => {}} onDelete={() => {}} />, ['Breakfast', 'Oats']],
    ['a food in a list', () => <FoodRow food={food} isFav={false} onPress={() => {}} onAdd={() => {}} />, ['Wholemeal bread']],
    ["the day's panel", () => <NutritionSummary targets={TARGETS} rollup={LOGGED} onOpenBreakdown={() => {}} />, ['Your numbers are hidden.']],
    ['the breakdown', () => <MacroBreakdownSheet visible targets={TARGETS} rollup={LOGGED} entries={[entry]} onClose={() => {}} />, ['Hidden']],
    ['a food opened to log', () => <FoodDetailSheet visible food={food} onClose={() => {}} onLog={() => {}} onConfirm={() => {}} />, ['Wholemeal bread']],
    ['copy from another day', () => <CopyFromDaySheet figuresWithheld={false} days={[{ entry_date: '2026-10-15', count: 3, kcal: 1850 }]} onClose={() => {}} onPick={() => {}} />, ['3 foods']],
    ['a saved meal', () => <SavedMealDetailSheet visible meal={saved} onClose={() => {}} onLog={() => {}} />, ['Oats']],
    ['a saved meal being edited', () => <SavedMealEditSheet visible seed={{ name: saved.name, drafts: require('../../../lib/food/savedMealItems').draftsFromItems(saved.items) }} onClose={() => {}} onSave={() => {}} onAddFood={() => {}} />, ['Oats']],
  ])('%s', async (_name, element, keeps) => {
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        let tree;
        await act(async () => { useAppStore.setState({ userProfile: { ...before, hideNumbers } }); });
        await act(async () => { tree = create(element()); });
        return tree;
      },
      keeps,
    });
    // At launch: the switch was on when this phone was last open and the profile is not read yet. The first frame has none.
    act(() => { useAppStore.setState({ userProfile: null, numbersHiddenLastKnown: true }); });
    let tree;
    act(() => { tree = create(element()); });
    expect(figuresIn(tree)).toEqual([]);
    // The profile then says it is off, and the figures come.
    act(() => { useAppStore.setState({ userProfile: { ...before, hideNumbers: false } }); });
    expect(figuresIn(tree).length).toBeGreaterThan(0);
  });
});
