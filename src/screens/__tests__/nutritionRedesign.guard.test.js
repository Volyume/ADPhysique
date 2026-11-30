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
    const row = DIARY.match(/<FeatureRow\s+icon="([^"]+)"\s+title="Higher-calorie day"/);
    expect(row).not.toBeNull();
    const icon = row[1];
    const tabIcons = ROOT_NAV.match(/ProfileTab: focused \? '([^']+)' : '([^']+)'/).slice(1);
    expect(tabIcons).toContain('pulse');
    expect(tabIcons).not.toContain(icon);
    const trends = DIARY.match(/icon="(analytics-outline)"\s+label="Trends"/);
    expect(trends).not.toBeNull();
    expect(icon).not.toBe(trends[1]);
    const mealBuilder = DIARY.match(/<FeatureRow\s+icon="([^"]+)"\s+title="Meal builder"/);
    expect(icon).not.toBe(mealBuilder[1]);
  });
});

describe('item 23: the reminder offer is gated by the lib and drawn last', () => {
  test('it renders only on mealReminderOfferVisible, which is set from the lib gate with both reads failing closed', () => {
    expect(DIARY).toMatch(/\{mealReminderOfferVisible \? \(/);
    expect(DIARY).toMatch(/setMealReminderOfferVisible\(resolveMealReminderOfferEligible\(\{/);
    expect(DIARY).toMatch(/calmMode: wellbeingRaw === 'read_failed' \|\| isCalm\(wellbeing\)/);
    expect(DIARY).toMatch(/edFlagOpen: !!edFlagOpen/);
  });

  test('the offer sits after the tools and nothing follows it inside the scroll', () => {
    const offer = DIARY.indexOf('{mealReminderOfferVisible ? (');
    expect(offer).toBeGreaterThan(DIARY.indexOf('title="Higher-calorie day"'));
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
    expect(SEARCH.match(/You are offline, so live search cannot check the food library/g)).toHaveLength(1);
    expect(SEARCH.match(/icon=\{searchOffline \? 'cloud-offline-outline' : 'search-outline'\}/g)).toHaveLength(1);
  });

  test('the header names the meal through mealSlotLabel and never a fixed "Meal 2"', () => {
    expect(SEARCH).toMatch(/`Add to \$\{mealSlotLabel\(mealSlot\)\}`/);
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
    expect(EDU).toMatch(/<BulletRow num="A">\s*<Body>\s*<Strong>Log it in the app\.<\/Strong>/);
    expect(EDU).toMatch(/<BulletRow num="B">\s*<Body>\s*<Strong>Weigh the protein source dry\/raw,<\/Strong>/);
    expect(EDU).toMatch(/<BulletRow num="C">\s*<Body>\s*<Strong>Or repeat meals\.<\/Strong>/);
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

  test('AdherenceRow hands the redesigned path to that row, and the live row is left as it was', () => {
    expect(INSIGHTS).toMatch(/if \(t\.redesign\) return <RedesignAdherenceRow /);
    expect(INSIGHTS).toMatch(/adherenceLabel: \{ color: colors\.textSecondary, fontSize: fontSize\.sm, width: 72 \}/);
  });

  test('the Nutrition targets hero figure is a wrapping row of whole pieces on the redesigned path', () => {
    expect(TARGETS).toMatch(/import DisplayFigure from '\.\.\/components\/DisplayFigure';/);
    expect(TARGETS).toMatch(/\{t\.redesign \? \(\s*[\s\S]*?<DisplayFigure role="stat" testID="hero-kcal">/);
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
  const TARGETS_SHRINK = ['whyHeaderLeft', 'whyHeaderLabel', 'heroFloorText', 'awarenessTitle', 'expandTitle', 'calcKey', 'calcValue', 'perMealHeading', 'easeNudgeText'];

  test.each(TARGETS_SHRINK)('NutritionTargetsScreen %s can shrink', (name) => {
    const blk = styleBlock(TARGETS, name);
    expect(blk).not.toBeNull();
    expect(blk).toMatch(/flexShrink: 1|flex: 1/);
  });

  test('the "Open the full calculation" group also has a zero minimum width, so the chevron stays on the line', () => {
    expect(styleBlock(TARGETS, 'whyHeaderLeft')).toMatch(/minWidth: 0/);
  });

  test.each([['targetsChangedText'], ['targetModeText']])('DiaryScreen %s can shrink', (name) => {
    expect(styleBlock(DIARY, name)).toMatch(/flexShrink: 1/);
  });

  test.each([['nutrientLabel'], ['nutrientValue']])('FoodInsightsScreen %s can shrink', (name) => {
    expect(styleBlock(INSIGHTS, name)).toMatch(/flexShrink: 1/);
  });
});
