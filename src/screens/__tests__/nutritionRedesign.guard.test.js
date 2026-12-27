/**
 * Step 7 (Nutrition) source guards for the review items whose production side
 * is "already so, keep it so" or "one design, one name" (LOC-742 plan section
 * 3, Step 7; review items 22 to 25 and 56 to 59, 63, 65). Source-level, as the
 * founder-rule guards in this folder are: they fail the moment the screen
 * drifts from what the approved design pins.
 *
 *  - 22  "Higher-calorie day" has its own icon (not the Progress tab's pulse,
 *        not Trends' analytics glyph).
 *  - 23  the "Want a nudge to log?" card is drawn only under the lib's
 *        eligibility (calm mode and an open flag fail closed) and is the LAST
 *        thing in the Diary's scroll, after the tools.
 *  - 24  one offline design and one meal naming in food search: a single empty
 *        state for a search that found nothing offline, and the header names
 *        the meal through `mealSlotLabel`, never a hard-coded "Meal 2".
 *  - 25  food search is a modal, and says so (a close control), not both a
 *        modal and a pushed screen.
 *  - 59  the Trends charts mark every logged day when six or fewer (the live
 *        rule), unchanged.
 *  - 63  Nutrition targets writes gram figures through the one spacing helper
 *        on the redesigned path.
 *  - 65  the education tips stay one paragraph with a bold lead-in (no
 *        production change).
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');
const DIARY = read('screens/DiaryScreen.js');
const SEARCH = read('screens/FoodSearchScreen.js');
const INSIGHTS = read('screens/FoodInsightsScreen.js');
const TARGETS = read('screens/NutritionTargetsScreen.js');
const EDU = read('screens/NutritionEducationScreen.js');
const ROOT_NAV = read('navigation/RootNavigator.js');
const SUMMARY = read('components/food/NutritionSummary.js');

describe('item 22: "Higher-calorie day" has its own icon', () => {
  test('the row does not borrow the Progress tab or Trends glyph', () => {
    const row = DIARY.match(/<FeatureRow\s+icon="([^"]+)"\s+title="Days you train"/);
    expect(row).not.toBeNull();
    const icon = row[1];
    // RE-POINTED (LOC-975, D1): the tab glyphs are the kit's, one per tab, named in shellTabs.js; the Coach tab's is `coach`.
    const { getShellTabs } = require('../../navigation/shellTabs');
    const tabIcons = getShellTabs(true).map((t) => t.icon);
    expect(tabIcons).toContain('coach');
    expect(tabIcons).not.toContain(icon);
    // RE-POINTED (LOC-865 piece 8): Trends is a plain hairline row with no glyph (the approved Diary frame), so
    // there is no Trends glyph to borrow; the kit's own `trendUp` is this door's.
    // RE-POINTED (design audit 2026-12-19, #16): Trends is a row of the Plan panel, in that panel's row style, with
    // a glyph of its own: never a tab's glyph and never this row's trendUp.
    const trends = DIARY.match(/<FeatureRow\s+icon="([^"]+)"\s+title="Trends"/);
    expect(trends).not.toBeNull();
    expect(tabIcons).not.toContain(trends[1]);
    expect(trends[1]).not.toBe(icon);
    expect(icon).toBe('trendUp');
    const mealBuilder = DIARY.match(/<FeatureRow\s+icon="([^"]+)"\s+title="Meal builder"/);
    expect(icon).not.toBe(mealBuilder[1]);
  });
});

describe('item 23: the reminder offer is gated by the lib and drawn last', () => {
  test('it renders only on mealReminderOfferVisible, which is set from the lib gate with both reads failing closed', () => {
    // RE-POINTED (founder ruling, 26 Dec 2026): the offer's condition no longer waits for a dietary question.
    expect(DIARY).toMatch(/\{mealReminderOfferVisible \? \(/);
    // RE-POINTED (founder ruling, 26 Dec 2026): the allergies card is gone, so the offer waits for nothing.
    expect(DIARY).not.toMatch(/dietaryPromptVisible/);
    expect(DIARY).toMatch(/setMealReminderOfferVisible\(resolveMealReminderOfferEligible\(\{/);
    expect(DIARY).toMatch(/calmMode: wellbeingRaw === 'read_failed' \|\| isCalm\(wellbeing\)/);
    expect(DIARY).toMatch(/edFlagOpen: !!edFlagOpen/);
  });

  // RE-POINTED (founder ruling, 26 Dec 2026): the offer's condition is found without the dietary half.
  test('the offer sits after the tools and nothing follows it inside the scroll', () => {
    const offer = DIARY.indexOf('{mealReminderOfferVisible ? (');
    expect(offer).toBeGreaterThan(DIARY.indexOf('title="Days you train"'));
    const afterOffer = DIARY.slice(offer);
    const scrollEnd = afterOffer.indexOf('</ScrollView>');
    expect(scrollEnd).toBeGreaterThan(0);
    // Between the offer block's end and the scroll's end there is only the barcode offer's own branch.
    const tail = afterOffer.slice(0, scrollEnd);
    expect(tail).not.toMatch(/<FeatureRow|<MealSection|<WaterRow|<NutritionSummary|<MacroRings/);
  });
});

describe('items 24 and 25: one offline design, one meal naming, one modal', () => {
  test('a search that found nothing offline has ONE empty state', () => {
    // Re-pinned 2026-12-24: the words and icon moved to lib/food/searchOutcome.js, beside the "could not load" state.
    const OUTCOME = fs.readFileSync(path.resolve(__dirname, '../../lib/food/searchOutcome.js'), 'utf8');
    expect(OUTCOME.match(/You are offline, so live search cannot check the food library/g)).toHaveLength(1);
    expect(OUTCOME.match(/cloud-offline-outline/g)).toHaveLength(1);
    expect(SEARCH).not.toMatch(/You are offline/);
  });

  test('the header names the meal through slotName (mealSlotLabel over foldedMealSlot) and never a fixed "Meal 2"', () => {
    // Re-pinned 2026-12-20: usability round one (N-002): the name is the header control's label, not words in the title.
    expect(SEARCH).toMatch(/<Type role="label" tone="ink">\{slotName\(mealSlot\)\}<\/Type>/);
    expect(SEARCH).toMatch(/`Adding to \$\{slotName\(mealSlot\)\}\. Change meal`/);
    expect(SEARCH).toMatch(/const slotName = useCallback\(\(key\) => mealName\(foldedMealSlot\(key, prefMeals\)\)/);
    expect(SEARCH).not.toMatch(/Add to Meal \d/);
    expect(SEARCH).not.toMatch(/Add to Lunch/);
  });

  test('food search is registered as a modal and carries its close control', () => {
    expect(ROOT_NAV).toMatch(/name="FoodSearch"\s+component=\{FoodSearchScreen\}\s+options=\{\{ headerShown: false, presentation: 'modal' \}\}/);
    expect(SEARCH).toMatch(/<ModalHeader title=.*onClose=\{\(\) => navigation\.goBack\(\)\}/);
  });
});

describe('item 59: the Trends charts mark every logged day when six or fewer', () => {
  test('both charts keep the live dots rule', () => {
    expect(INSIGHTS).toMatch(/showDots=\{calorieLine\.length <= 6\}/);
    expect(INSIGHTS).toMatch(/showDots=\{proteinLine\.length <= 6\}/);
  });
});

describe('item 63: gram figures on Nutrition targets are spaced on the redesigned path', () => {
  test('every gram figure the screen draws goes through gramText with the redesign flag of the theme', () => {
    expect(TARGETS).toMatch(/import \{ gramText \} from '\.\.\/lib\/food\/gramText'/);
    expect(TARGETS).toMatch(/gramText\(`\$\{grams\}g`, !!t\.redesign\)/);
    expect(TARGETS).toMatch(/gramText\(`\$\{perMeal\}g`, !!t\.redesign\)/);
    expect(TARGETS).toMatch(/gramText\(windowHint, !!t\.redesign\)/);
    expect(TARGETS).toMatch(/gramText\(title, !!t\.redesign\)/);
    expect(TARGETS).toMatch(/gramText\(body, !!t\.redesign\)/);
  });

  test('the legacy figure is unchanged: the same unspaced text is built and passed through', () => {
    expect(TARGETS).toContain('`${grams}g`');
  });
});

describe('item 65: the education tips stay one paragraph with a bold lead-in', () => {
  test('each tip is a single Body that opens with a Strong lead-in', () => {
    // RE-POINTED (LOC-865 piece 8): the screen is data-driven now; a tip is ONE `Type` paragraph that opens with a
    // bold (labelStrong) lead-in and runs straight on, the rule item 65 pinned (never a caption over a body).
    expect(EDU).toMatch(/\['A', 'Log it in the app\.',/);
    expect(EDU).toMatch(/\['B', 'Weigh the protein source dry\/raw,',/);
    expect(EDU).toMatch(/\['C', 'Or repeat meals\.',/);
    expect(EDU).toMatch(/<Type role="body" paragraph style=\{styles\.tipBody\}><Type role="labelStrong">\{lead\}<\/Type>\{` \$\{rest\}`\}<\/Type>/);
  });
});

describe('NutritionSummary draws only from the design tokens', () => {
  test('no hard-coded colour or font size, and no tier, wellbeing or coaching import', () => {
    const code = SUMMARY.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/rgba?\(/);
    expect(code).not.toMatch(/fontSize:\s*\d/);
    expect(code).not.toMatch(/proGate|wellbeing|nutritionEngine|weeklyCoach|coachApply|edPatternDetector|safetyState/);
  });
});

describe('the mounted Diary suite leaves nothing running (QA of a8a807347: exit 1 with every test passing)', () => {
  const SUITE = read('screens/__tests__/DiaryScreen.redesign.test.js');
  test('every tree it mounts is unmounted in afterEach, so no render runs after the environment is torn down', () => {
    expect(SUITE).toMatch(/const mounted = \[\];/);
    expect(SUITE).toMatch(/mounted\.push\(tree\);/);
    expect(SUITE).toMatch(/afterEach\(async \(\) => \{[\s\S]*mounted\.pop\(\)\.unmount\(\)/);
  });
  test('the lazily required redesigned parts are loaded at import time, not inside the first test', () => {
    expect(SUITE).toMatch(/^import '\.\.\/\.\.\/components\/food\/NutritionSummary';$/m);
    expect(SUITE).toMatch(/^import '\.\.\/\.\.\/components\/Indicators';$/m);
    expect(SUITE).not.toMatch(/setTimeout\(\s*\d{5}/);
  });
  test('the notification scheduler (a slow, failing require on a cold cache) is supplied by the suite, not walked inside a test (QA of 3b8471fe3)', () => {
    expect(SUITE).toMatch(/jest\.mock\('\.\.\/\.\.\/lib\/notifications\/scheduler', \(\) => \(\{ MEAL_REMINDERS_KEY: '@volyume_meal_reminders' \}\)\);/);
    // The stand-in is the same value the screen falls back to and the scheduler exports.
    expect(read('lib/notifications/scheduler.js')).toMatch(/export const MEAL_REMINDERS_KEY = '@volyume_meal_reminders';/);
    expect(DIARY).toMatch(/let mealRemindersKey = '@volyume_meal_reminders';/);
  });
});

describe('no fixed pixel width on a text cell of the redesigned rows (QA clip check of 6becaf7fd, 360 wide at 2.0x: 4 hits)', () => {
  // The redesigned adherence rows: the label and figure cells take their width
  // from their own text at the size it is drawn (barCellWidth), never from a
  // number, and the redesigned styles hold no `width: <number>`.
  const redesignStyles = INSIGHTS.match(/redesignAdherence\w+: \{[^\n]*\},?/g) || [];

  test('the redesigned adherence row sizes its label and figure cells from their text', () => {
    expect(INSIGHTS).toMatch(/function RedesignAdherenceRow\(/);
    expect(INSIGHTS).toMatch(/const labelW = barCellWidth\(ADHERENCE_LABELS, 'detail', fontScale\);/);
    expect(INSIGHTS).toMatch(/const valueW = barCellWidth\(\[valueText\], 'detail', fontScale\);/);
    expect(INSIGHTS).toMatch(/<View style=\{stacked \? null : \{ width: labelW \}\} testID="adherence-label-cell">/);
    expect(INSIGHTS).toMatch(/<View style=\{\{ width: valueW \}\} testID="adherence-value-cell">/);
  });

  test('the redesigned adherence styles hold no numeric width (a minimum for the TRACK is the one allowed floor)', () => {
    expect(redesignStyles.length).toBeGreaterThanOrEqual(5);
    for (const line of redesignStyles) {
      expect(line).not.toMatch(/[^a-zA-Z]width: \d/);
      expect(line).not.toMatch(/maxWidth: \d/);
    }
  });

  // LOC-865 (piece 8): the flag-off adherence row (the fixed 72 px label cell) is gone with the old
  // look, so AdherenceRow hands every render to the sized row.
  test('AdherenceRow hands every render to that row, and the old fixed-width row is not coming back', () => {
    expect(INSIGHTS).toMatch(/return <RedesignAdherenceRow /);
    expect(INSIGHTS).not.toMatch(/adherenceLabel: \{[^}]*width: 72/);
  });

  test('the Nutrition targets hero figure is a wrapping row of whole pieces on the redesigned path', () => {
    expect(TARGETS).toMatch(/import DisplayFigure from '\.\.\/components\/DisplayFigure';/);
    // LOC-865 (piece 8): the legacy one-line figure is gone with the old look, so the hero is the
    // DisplayFigure outright rather than one branch of `t.redesign ? (...) : (...)`.
    expect(TARGETS).toMatch(/<DisplayFigure role="stat" testID="hero-kcal">/);
    expect(TARGETS).not.toMatch(/styles\.heroKcal/);
  });

  test('NutritionSummary has no numeric width on a text cell either', () => {
    const code = SUMMARY.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const styleBlock = code.slice(code.indexOf('StyleSheet.create({'));
    expect(styleBlock).not.toMatch(/[^a-zA-Z]width: \d/);
  });
});

describe('icon-and-label rows can give way: the label shrinks, the chevron or figure stays at its edge (QA clip check of db4097f74, 360 wide at 2.0x: "Open the full calculation" 60 px past the page)', () => {
  // A Text in a row does not shrink by default, so a long label at a large text size pushed its
  // chevron past the page. These label styles each carry flexShrink, and the group holding the
  // icon and label can shrink too. (The same style serves the live path; it changes nothing
  // until a row cannot fit.)
  const styleBlock = (src, name) => {
    const body = src.slice(src.indexOf('StyleSheet.create'));
    const m = body.match(new RegExp(`\\n  ${name}: \\{([^{}]*)\\}`));
    return m ? m[1] : null;
  };
  // LOC-865 (piece 8): the targets screen no longer carries label styles of its own (the old
  // whyHeaderLabel, heroFloorText, calcKey and the rest are gone with the old look); every label that
  // shares a row with an icon or a chevron is a shared Type that takes the room left (`flexFill`:
  // flex 1, minWidth 0), so the same clip the old guard pinned (60 px past the page at 2.0x) cannot return.
  test('flexFill gives way: it takes the room left and has a zero minimum width', () => {
    const blk = styleBlock(TARGETS, 'flexFill');
    expect(blk).toMatch(/flex: 1/);
    expect(blk).toMatch(/minWidth: 0/);
  });

  test('the "Open the full calculation" label, the why rows, the floor line and the protein guidance label all use it', () => {
    expect(TARGETS).toMatch(/<Type role="label" style=\{styles\.flexFill\}>Open the full calculation<\/Type>/);
    expect(TARGETS).toMatch(/<Type role="label" style=\{styles\.flexFill\}>\{gramText\(title, !!t\.redesign\)\}<\/Type>/);
    expect(TARGETS).toMatch(/<Type role="sub" style=\{styles\.flexFill\}>Held at your safe minimum<\/Type>/);
    expect(TARGETS).toMatch(/<Type role="detail" tone="muted" style=\{styles\.flexFill\}>Different guidelines/);
  });

  test.each([['targetsChangedText']])('DiaryScreen %s can shrink', (name) => {
    expect(styleBlock(DIARY, name)).toMatch(/flexShrink: 1/);
  });

  test.each([['nutrientLabel'], ['nutrientValue']])('FoodInsightsScreen %s can shrink', (name) => {
    expect(styleBlock(INSIGHTS, name)).toMatch(/flexShrink: 1/);
  });
});

// F-292 (LOC-865 piece 8): the education screen used a full stop as a number separator ("1. Calories. Your energy
// budget") and a ">" inside a sentence ("Trend over weeks > perfection on any day"). The sections are numbered by
// their order and the sentence says what it means. Written to fail on the old copy.
describe('F-292: the education copy has no full-stop numbering and no ">" inside a sentence', () => {
  test('no heading starts with a number and a full stop, and no sentence uses > or an equals sign', () => {
    const heads = [...EDU.matchAll(/\{ h: '([^']+)'/g)].map((m) => m[1]);
    expect(heads.length).toBe(6);
    heads.forEach((h) => expect(h).not.toMatch(/^\d+\./));
    expect(heads[0]).toBe('Calories: your energy budget');
    expect(EDU).not.toMatch(/&gt;|perfection on any day\./);
    expect(EDU).toContain('The trend over weeks matters more than perfection on any single day.');
    expect(EDU).not.toMatch(/'[^']* > [^']*'/);
  });
});
