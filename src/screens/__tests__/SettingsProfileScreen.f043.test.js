/**
 * F-043 and the Profile half of F-046 (LOC-870 piece 13): Settings > Profile.
 *
 * What it pins, written to fail on the screen before:
 *   - one privacy footnote at the end of the personal-details panel, not one
 *     under each of sex, height and age (the wording is SENSITIVE_NOTES,
 *     unmodified: the same "who can see this" sentence, said once);
 *   - the name field carries a visible "First name" label;
 *   - height can be entered in cm as well as ft + in, saved ALWAYS as cm through
 *     the same range check (100 to 250) and the same dual write as before;
 *   - the four diet chips are gone from Profile and replaced by one "Diet" row
 *     whose line shows the current diet and which opens Dietary needs (diet is
 *     edited there only; the editor's own chips are pinned in
 *     DietaryPreferencesEditor.test.js);
 *   - no hand-sized icon on the screen (the five literal sizes are retired).
 * The amber icon tile part of F-043 is already absent with the redesign flag on:
 * SettingsPrimitives.js `useSettingsStyles` redesign branch sets
 * `settingIcon: { display: 'none' }`, cited and unchanged here.
 */
import fs from 'fs';
import path from 'path';
import { act, create } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../lib/database', () => ({
  getUserBodyProfile: jest.fn(),
  saveUserBodyProfile: jest.fn(async () => 'row-1'),
}));

const database = require('../../lib/database');
const useAppStore = require('../../store/useAppStore').default;
const { SENSITIVE_NOTES } = require('../../lib/sensitiveFieldNotes');
const SettingsProfileScreen = require('../SettingsProfileScreen').default;

const saveLocalProfile = jest.fn(async () => {});
const flush = async () => { await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); }); };

async function renderScreen({ userProfile = {}, bodyProfile = null } = {}) {
  const navigation = { navigate: jest.fn() };
  useAppStore.mockImplementation((sel) => sel({
    bodyWeightUnits: 'st',
    user: { id: 'u-test' },
    userProfile,
    saveLocalProfile,
    setDietPreference: jest.fn(),
  }));
  database.getUserBodyProfile.mockResolvedValue(bodyProfile);
  let tree;
  await act(async () => { tree = create(<SettingsProfileScreen navigation={navigation} />); });
  await flush();
  return { tree, navigation };
}

const hostTexts = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [n.props.children].flat().join(''));
const input = (tree, label) => tree.root.findByProps({ accessibilityLabel: label });
const chip = (tree, label) => tree.root.find((n) => n.type && n.type.name === 'Chip' && n.props.accessibilityLabel === label);

async function typeCm(tree, text) {
  await act(async () => { input(tree, 'Height, centimetres').props.onChangeText(text); });
  await act(async () => { await input(tree, 'Height, centimetres').props.onBlur(); });
  await flush();
}

beforeEach(() => { jest.clearAllMocks(); });

describe('one privacy footnote at the end of the personal-details panel', () => {
  test('the shared sentence appears once, after the Age block, not under sex, height and age', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male', heightCm: 178 } });
    const texts = hostTexts(tree);
    const hits = texts.filter((t) => t === SENSITIVE_NOTES.sex);
    expect(hits).toHaveLength(1);
    // sex, height and age notes are one sentence for sex and height; age's own
    // longer note is not stacked beside it.
    expect(SENSITIVE_NOTES.sex).toBe(SENSITIVE_NOTES.height);
    expect(texts).not.toContain(SENSITIVE_NOTES.age);
    expect(texts.indexOf(SENSITIVE_NOTES.sex)).toBeGreaterThan(texts.indexOf('Age'));
    expect(texts.filter((t) => /No other Volyume user can see it\./.test(t))).toHaveLength(1);
  });
});

describe('the name field has a visible label', () => {
  test('"First name" is drawn as text, not only as a placeholder', async () => {
    const { tree } = await renderScreen({ userProfile: { firstName: 'Alex' } });
    expect(hostTexts(tree)).toContain('First name');
  });
});

describe('height in cm (saved always as cm)', () => {
  test('a segment offers "ft + in" and "cm"; ft + in is the start', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male', heightCm: 178 } });
    expect(chip(tree, 'ft + in').props.selected).toBe(true);
    expect(chip(tree, 'cm').props.selected).toBe(false);
    expect(() => input(tree, 'Height, feet')).not.toThrow();
  });

  test('switching to cm shows the saved height in cm and hides the ft and in fields', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male', heightCm: 178 } });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    expect(input(tree, 'Height, centimetres').props.value).toBe('178');
    expect(() => input(tree, 'Height, feet')).toThrow();
  });

  test('a typed cm value saves exactly as cm, preserving sex and date of birth, with the same dual write', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'female', heightCm: 160, dateOfBirth: '1995-06-01' } });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    await typeCm(tree, '182');
    expect(mockToastShow).not.toHaveBeenCalledWith(expect.anything(), { variant: 'error' });
    expect(database.saveUserBodyProfile).toHaveBeenCalledWith(
      'u-test',
      expect.objectContaining({ sex: 'female', dateOfBirth: '1995-06-01', heightCm: 182 }),
    );
    expect(saveLocalProfile).toHaveBeenCalledWith('u-test', expect.objectContaining({ heightCm: 182 }));
  });

  test.each(['99', '251', '900', '30'])('%s cm is outside 100 to 250 and is rejected with the same calm toast, nothing saved', async (value) => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male' } });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    await typeCm(tree, value);
    expect(database.saveUserBodyProfile).not.toHaveBeenCalled();
    expect(saveLocalProfile).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.stringMatching(/height/i), expect.objectContaining({ variant: 'error' }));
  });

  test.each(['100', '250'])('%s cm, the ends of the range, is accepted', async (value) => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male' } });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    await typeCm(tree, value);
    expect(mockToastShow).not.toHaveBeenCalledWith(expect.anything(), { variant: 'error' });
    expect(saveLocalProfile).toHaveBeenCalledWith('u-test', expect.objectContaining({ heightCm: Number(value) }));
  });

  test('a blank cm field saves nothing (same as a blank ft + in)', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male', heightCm: 178 } });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    await typeCm(tree, '');
    expect(database.saveUserBodyProfile).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalledWith(expect.anything(), { variant: 'error' });
  });

  test('typed ft and in carry over to cm when you switch, and switching alone saves nothing', async () => {
    const { tree } = await renderScreen({ bodyProfile: { sex: 'male' } });
    await act(async () => { input(tree, 'Height, feet').props.onChangeText('5'); });
    await act(async () => { input(tree, 'Height, inches').props.onChangeText('11'); });
    await act(async () => { chip(tree, 'cm').props.onPress(); });
    expect(input(tree, 'Height, centimetres').props.value).toBe('180');
    expect(database.saveUserBodyProfile).not.toHaveBeenCalled();
    await act(async () => { chip(tree, 'ft + in').props.onPress(); });
    expect(input(tree, 'Height, feet').props.value).toBe('5');
    expect(input(tree, 'Height, inches').props.value).toBe('11');
  });
});

describe('Diet is one row into Dietary needs', () => {
  test('no diet chips on Profile; one "Diet" row shows the current diet and opens Dietary needs', async () => {
    const { tree, navigation } = await renderScreen({ userProfile: { dietPreference: 'pescatarian' } });
    expect(tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Diet preference '))).toHaveLength(0);
    const row = tree.root.find((n) => typeof n.type !== 'string' && n.props?.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Diet: Pescatarian' && typeof n.props.onPress === 'function');
    expect(hostTexts(tree)).toContain('Pescatarian');
    act(() => { row.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('SettingsDietary');
  });

  test('a person with no diet set sees Omnivore, the store default', async () => {
    const { tree } = await renderScreen({ userProfile: {} });
    expect(hostTexts(tree)).toContain('Omnivore');
  });
});

describe('source: no hand-sized icon, no second privacy sentence', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'SettingsProfileScreen.js'), 'utf8');
  test('Ionicons is gone and every icon is the shared Icon role', () => {
    expect(src).not.toMatch(/Ionicons/);
    expect(src).not.toMatch(/size=\{\d+\}/);
    // Re-pinned 19 Dec 2026 (design audit r13 V-110): the row icon tiles are gone, so the screen draws no icon at all.
    expect(src).not.toMatch(/<Icon\b/);
  });
  test('only one SENSITIVE_NOTES line is drawn', () => {
    expect((src.match(/\{SENSITIVE_NOTES\./g) || [])).toHaveLength(1);
  });
});

describe('typed profile fields say what happened', () => {
  test('a changed name says Saved; an unchanged one says nothing; a failed save says so', async () => {
    const { tree } = await renderScreen({ userProfile: { firstName: 'Ann' } });
    const field = () => tree.root.findByProps({ accessibilityLabel: 'Your first name' });
    await act(async () => { await field().props.onBlur(); });
    expect(mockToastShow).not.toHaveBeenCalled();
    await act(async () => { field().props.onChangeText('Anna'); });
    await act(async () => { await field().props.onBlur(); });
    expect(mockToastShow).toHaveBeenCalledWith('Saved.', { variant: 'success' });
    saveLocalProfile.mockRejectedValueOnce(new Error('disk'));
    await act(async () => { field().props.onChangeText('Annie'); });
    await act(async () => { await field().props.onBlur(); });
    expect(mockToastShow).toHaveBeenCalledWith('That was not saved. Try again in a moment.', { variant: 'error' });
  });
});
