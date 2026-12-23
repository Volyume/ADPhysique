/**
 * Campaign 3 discoverability audit, finding #2 (docs/discoverability-audit-
 * 2026-08-10/SETTINGS-INVENTORY.md §4 #2 and §2.2 "Diet preference" row):
 * SettingsProfileScreen used to hardcode a 3-option diet list (omnivore /
 * vegetarian / vegan) while the canonical DIETS list
 * (lib/food/curatedMeals.js, also consumed by DietaryPreferencesEditor.js)
 * has a 4th value, pescatarian. A pescatarian user saw no chip selected here
 * and any tap silently overwrote their stored diet.
 *
 * REWRITTEN (LOC-870 piece 13, F-046): the second set of diet chips on Profile
 * is gone. Diet is edited in Dietary needs only (DietaryPreferencesEditor, whose
 * own chips and store write are pinned in DietaryPreferencesEditor.test.js).
 * Profile now has one "Diet" row whose line shows the current diet and which
 * opens Dietary needs. The finding #2 defect cannot come back by that route (no
 * chips here to overwrite anything), but its sibling can: a diet the row has no
 * word for would read as its raw key. So this suite now pins that
 *   1. every value in the shared DIETS list has a plain label on Profile, the
 *      same label the editor uses (a pescatarian reads "Pescatarian");
 *   2. Profile writes no diet at all (no setDietPreference, no chips);
 *   3. the row opens Dietary needs.
 * The behaviour of the row is also pinned in SettingsProfileScreen.f043.test.js.
 */
const fs = require('fs');
const path = require('path');

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('SettingsProfileScreen diet row: source guard', () => {
  const source = fs.readFileSync(path.join(__dirname, '../SettingsProfileScreen.js'), 'utf8');
  const editor = fs.readFileSync(path.join(__dirname, '../../components/food/DietaryPreferencesEditor.js'), 'utf8');

  test('Profile has no diet chips and writes no diet', () => {
    expect(source).not.toMatch(/Diet preference/);
    expect(source).not.toMatch(/setDietPreference/);
    expect(source).not.toMatch(/DIET_OPTIONS/);
  });

  test('the editor is the one place a diet is chosen, from the shared DIETS list', () => {
    expect(editor).toMatch(/const DIET_OPTIONS = DIETS\.map\(/);
    expect(editor).toMatch(/Diet preference \$\{opt\.label\}/);
  });

  test('the row opens Dietary needs', () => {
    expect(source).toMatch(/label="Diet"/);
    expect(source).toContain("navigation?.navigate?.('SettingsDietary')");
  });
});

describe('SettingsProfileScreen diet row: render pin', () => {
  jest.resetModules();
  jest.doMock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
  jest.doMock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
  jest.doMock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn() }));
  jest.doMock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
  jest.doMock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
  jest.doMock('../../lib/database', () => ({
    getUserBodyProfile: jest.fn(async () => null),
    saveUserBodyProfile: jest.fn(async () => 'row-1'),
  }));

  const { DIETS } = require('../../lib/food/curatedMeals');
  const useAppStore = require('../../store/useAppStore').default;
  const { act, create } = require('react-test-renderer');
  const SettingsProfileScreen = require('../SettingsProfileScreen').default;

  const EXPECTED_LABELS = {
    omnivore: 'Omnivore',
    pescatarian: 'Pescatarian',
    vegetarian: 'Vegetarian',
    vegan: 'Vegan',
  };

  async function renderScreen(dietPreference) {
    useAppStore.mockImplementation((sel) => sel({
      bodyWeightUnits: 'st',
      user: { id: 'u-test' },
      userProfile: { dietPreference },
      saveLocalProfile: jest.fn(async () => {}),
    }));
    let tree;
    await act(async () => { tree = create(<SettingsProfileScreen navigation={{ navigate: jest.fn() }} />); });
    await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
    return tree;
  }

  test.each(DIETS)('a person on %s sees that diet named on the Diet row, never a raw key', async (diet) => {
    expect(EXPECTED_LABELS[diet]).toBeTruthy();
    const tree = await renderScreen(diet);
    const row = tree.root.find((n) => typeof n.type !== 'string' && n.props?.accessibilityRole === 'button'
      && n.props.accessibilityLabel === `Diet: ${EXPECTED_LABELS[diet]}`);
    expect(row).toBeTruthy();
  });
});
