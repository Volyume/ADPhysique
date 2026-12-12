/**
 * The redesign shell's tab tables and routing (LOC-742 Step 3, decision D232,
 * decisions register docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md).
 *
 * Pins, against the real modules (pure, so both values of the one redesign flag
 * are read here):
 *   - the exact tab set and order for each shell: flag off is D231's (Today,
 *     Train, Nutrition, Coach, Community, all on the bar); flag on is D232's
 *     (Today, Train, Nutrition, Progress, Coach on the bar, Community registered
 *     and off the bar);
 *   - with the flag OFF resolveTabTarget changes nothing, for any input, so the
 *     live app's routing is exactly what it was;
 *   - with the flag ON the screens the Progress tab holds route to it, the
 *     Today weigh-in trend door goes to the Progress root, and nothing else
 *     (Coach, Community and every other tab) is touched;
 *   - navigateCrossTab hands the resolved target to the tab navigator, and
 *     still clears a retained stack first;
 *   - every tab either shell has is a tab the navigator renders (a stack
 *     function exists), and the redesign flag ships ON (4.0.0).
 */
const fs = require('fs');
const path = require('path');

const { getShellTabs, getBarTabNames, getHiddenTabNames } = require('../shellTabs');
const { resolveTabTarget, PROGRESS_TAB_SCREENS, PROGRESS_ROOT } = require('../shellRouting');
const { navigateCrossTab } = require('../navigateCrossTab');

describe('the two shells', () => {
  test('flag off: Today, Train, Nutrition, Coach, Community, all on the bar', () => {
    expect(getShellTabs(false).map((t) => t.title)).toEqual(['Today', 'Train', 'Nutrition', 'Coach', 'Community']);
    expect(getBarTabNames(false)).toEqual(['HomeTab', 'PlansTab', 'DiaryTab', 'ProfileTab', 'CommunityTab']);
    expect(getHiddenTabNames(false)).toEqual([]);
  });

  test('flag on: exactly Today, Train, Nutrition, Progress, Coach on the bar, in that order; Community registered but hidden', () => {
    expect(getShellTabs(true).filter((t) => t.inBar).map((t) => t.title)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);
    expect(getBarTabNames(true)).toEqual(['HomeTab', 'PlansTab', 'DiaryTab', 'ProgressTab', 'ProfileTab']);
    expect(getHiddenTabNames(true)).toEqual(['CommunityTab']);
  });

  test('every tab names a stack the navigator defines', () => {
    const nav = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');
    for (const tab of [...getShellTabs(false), ...getShellTabs(true)]) {
      expect(nav).toMatch(new RegExp(`function ${tab.stack}\\(`));
    }
  });

  test('the redesign flag ships on', () => {
    expect(require('../../lib/redesign').REDESIGN_ENABLED).toBe(true);
  });
});

describe('resolveTabTarget', () => {
  const inputs = [
    { tab: 'ProfileTab', screen: 'ExerciseDetail', params: { exerciseId: 'x' } },
    { tab: 'ProfileTab', screen: 'LiftProgress' },
    { tab: 'ProfileTab', screen: 'You', params: { focusWeightTrend: true } },
    { tab: 'ProfileTab', screen: 'You' },
    { tab: 'ProfileTab', screen: 'CoachOutput' },
    { tab: 'ProfileTab', screen: 'NutritionTargets' },
    { tab: 'CommunityTab', screen: 'Community' },
    { tab: 'PlansTab' },
    { tab: 'ProfileTab' },
  ];

  test.each(inputs)('flag off: %j comes back unchanged', (input) => {
    expect(resolveTabTarget(input, false)).toEqual(input);
  });

  test.each(PROGRESS_TAB_SCREENS)('flag on: a Coach jump to %s lands on the Progress tab, params kept', (screen) => {
    expect(resolveTabTarget({ tab: 'ProfileTab', screen, params: { a: 1 } }, true))
      .toEqual({ tab: 'ProgressTab', screen, params: { a: 1 } });
  });

  test('flag on: the Today weigh-in trend door goes to the Progress root with its param', () => {
    expect(resolveTabTarget({ tab: 'ProfileTab', screen: 'You', params: { focusWeightTrend: true } }, true))
      .toEqual({ tab: 'ProgressTab', screen: PROGRESS_ROOT, params: { focusWeightTrend: true } });
  });

  test.each([
    { tab: 'ProfileTab', screen: 'You' },
    { tab: 'ProfileTab', screen: 'CoachOutput' },
    { tab: 'ProfileTab', screen: 'WeeklyCheckIn' },
    { tab: 'ProfileTab', screen: 'NutritionTargets' },
    { tab: 'ProfileTab', screen: 'BlockReflection' },
    { tab: 'ProfileTab', screen: 'CoachReview' },
    { tab: 'CommunityTab', screen: 'Community' },
    { tab: 'DiaryTab', screen: 'Diary' },
    { tab: 'ProfileTab' },
  ])('flag on: %j is not a Progress destination and is untouched', (input) => {
    expect(resolveTabTarget(input, true)).toEqual(input);
  });

  test('the table is the screens the retired Progress stack held, no more', () => {
    expect([...PROGRESS_TAB_SCREENS].sort()).toEqual([
      'BodyMetrics', 'Consistency', 'ExerciseDetail', 'LiftProgress', 'ProgressPhotos',
      'RecapStory', 'Recovery', 'VolumeHeatmap', 'YearOfLifts',
    ]);
  });
});

describe('navigateCrossTab goes through the shell table', () => {
  function make() {
    const parent = { navigate: jest.fn(), dispatch: jest.fn(), getState: jest.fn(() => ({ routes: [] })) };
    return { parent, navigation: { getParent: () => parent } };
  }

  test('flag on (as shipped): a Coach jump to a Progress screen goes to the Progress tab', () => {
    const { parent, navigation } = make();
    navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: 'x' });
    expect(parent.navigate).toHaveBeenCalledWith('ProgressTab', { screen: 'ExerciseDetail', params: { exerciseId: 'x' }, initial: false });
  });

  test('a tab root jump and a Community jump are unchanged', () => {
    const { parent, navigation } = make();
    navigateCrossTab(navigation, 'PlansTab');
    expect(parent.navigate).toHaveBeenCalledWith('PlansTab');
    navigateCrossTab(navigation, 'CommunityTab', 'Community');
    expect(parent.navigate).toHaveBeenCalledWith('CommunityTab', { screen: 'Community', initial: false });
  });

  describe('flag off (the old path, mocked explicitly: the flag ships on)', () => {
    beforeEach(() => { jest.resetModules(); });
    afterEach(() => { jest.dontMock('../../lib/redesign'); jest.resetModules(); });

    test('a Coach jump to a Progress screen still goes to Coach', () => {
      jest.doMock('../../lib/redesign', () => ({ REDESIGN_ENABLED: false }));
      // eslint-disable-next-line global-require
      const { navigateCrossTab: off } = require('../navigateCrossTab');
      const { parent, navigation } = make();
      off(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: 'x' });
      expect(parent.navigate).toHaveBeenCalledWith('ProfileTab', { screen: 'ExerciseDetail', params: { exerciseId: 'x' }, initial: false });
    });
  });

  describe('flag on (mocked explicitly, so this pins the clearing of a retained stack)', () => {
    beforeEach(() => { jest.resetModules(); });
    afterEach(() => { jest.dontMock('../../lib/redesign'); jest.resetModules(); });

    test('a Coach jump to a Progress screen lands on the Progress tab, after clearing its retained stack', () => {
      jest.doMock('../../lib/redesign', () => ({ REDESIGN_ENABLED: true }));
      // eslint-disable-next-line global-require
      const { navigateCrossTab: on } = require('../navigateCrossTab');
      const parent = {
        navigate: jest.fn(),
        dispatch: jest.fn(),
        getState: () => ({ routes: [{ name: 'ProgressTab', state: { key: 'stack-progress', index: 2 } }] }),
      };
      on({ getParent: () => parent }, 'ProfileTab', 'LiftProgress');
      expect(parent.dispatch).toHaveBeenCalledWith(expect.objectContaining({ target: 'stack-progress' }));
      expect(parent.navigate).toHaveBeenCalledWith('ProgressTab', { screen: 'LiftProgress', initial: false });
    });
  });
});

describe('F-336: the Coach tab keeps its historical internal ids', () => {
  const ROOT = path.resolve(__dirname, '..', '..', '..');
  const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  test.each([false, true])('the tab labelled Coach is route ProfileTab on ProfileStack (flag %s)', (flag) => {
    const coach = getShellTabs(flag).filter((t) => t.title === 'Coach');
    expect(coach).toEqual([expect.objectContaining({ name: 'ProfileTab', stack: 'ProfileStack', inBar: true })]);
  });

  test('its root screen is registered as You (YouScreen), and the links that depend on the ids still point at them', () => {
    const nav = readSrc('src/navigation/RootNavigator.js');
    expect(nav).toMatch(/<Stack\.Screen name="You" component=\{YouScreen\}/);
    // The linking config keys the Coach tab by its route name, so a rename would orphan every coach link.
    expect(nav).toMatch(/\n\s{6}ProfileTab: \{\n\s+screens: \{/);
    // A weekly-check-in push opens the Coach tab through the same id.
    expect(readSrc('src/lib/notifications/notificationRoute.js')).toMatch(/tab: 'ProfileTab', screen: 'WeeklyCheckIn'/);
  });

  test('the file that defines the ids says why they stay', () => {
    expect(readSrc('src/navigation/shellTabs.js')).toMatch(/`ProfileTab` as "the Coach tab"/);
  });
});
