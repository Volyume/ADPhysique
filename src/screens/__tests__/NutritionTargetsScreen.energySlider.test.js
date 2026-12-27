/**
 * NutritionTargetsScreen, D226 energy slider. Pins: the slider and the
 * private training-status row are hidden while calm mode is on, while an ED
 * flag is open, and when either read fails (fail closed); with neither they
 * show, and the slider is bounded by the range (its top is the range's top).
 * Driven against the real screen with its data boundary mocked.
 */
import { create, act } from 'react-test-renderer';
// The meals control shows only with the diary grouped by meal (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
let mockGrouped = true;
jest.mock('../../lib/food/diaryGrouping', () => {
  const actual = jest.requireActual('../../lib/food/diaryGrouping');
  return { ...actual, isDiaryGrouped: () => mockGrouped };
});
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/BottomSheet', () => {
  const { createContext } = require('react');
  return {
    __esModule: true,
    default: () => null,
    InsideBottomSheetContext: createContext(false),
  };
});
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/database', () => ({
  saveNutritionTargets: jest.fn(async () => {}),
  getNutritionTargets: jest.fn(async () => ({
    targetKcal: 4077, kcalMin: 3669, kcalMax: 4485, proteinG: 180, fatG: 90, carbsG: 637,
    tdee: 3700, maintenanceKcal: 3700, goal: 'lean_gain',
  })),
  logBodyMetric: jest.fn(async () => {}),
  getUserBodyProfile: jest.fn(async () => ({ sex: 'male', heightCm: 178, dateOfBirth: '1990-01-01' })),
  getLatestBodyWeight: jest.fn(async () => ({ weightKg: 80 })),
  getLatestBodyComposition: jest.fn(async () => null),
  getOpenEdPatternFlag: jest.fn(async () => null),
}));
jest.mock('../../components/EnergySlider', () => {
  const { createElement } = require('react');
  return { __esModule: true, default: (props) => createElement('EnergySliderMarker', props) };
});
jest.mock('../../lib/food/mealPlanService', () => ({
  reviewTargetChangeAgainstActivePlan: jest.fn(async () => ({ action: 'KEEP' })),
  commitReconciledPlan: jest.fn(async () => ({})),
  regenerateActiveMealPlan: jest.fn(async () => ({})),
  CONTINUITY_ACTION: { KEEP: 'KEEP', ADJUST: 'ADJUST', REBUILD: 'REBUILD' },
  REBUILD_REASON: {},
}));
jest.mock('../../lib/effectiveMaintenanceService', () => ({
  resolveEffectiveMaintenanceForUser: jest.fn(async () => ({ resolved: null })),
}));
jest.mock('../../lib/maintenanceInputs', () => ({
  readMaintenanceInputs: jest.fn(async () => ({ weightKg: 80 })),
}));


import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import { getOpenEdPatternFlag } from '../../lib/database';
import NutritionTargetsScreen from '../NutritionTargetsScreen';

const store = { user: { id: 'user-1' }, userProfile: { weightKg: 80 }, units: 'metric', accessibility: { reduceMotion: true } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => () => {}), getParent: () => ({}) };

async function mount() {
  let tree;
  await act(async () => { tree = create(<NutritionTargetsScreen navigation={nav} route={{ params: {} }} />); });
  await act(async () => {});
  return tree;
}
const sliders = (tree) => tree.root.findAll((n) => n.type === 'EnergySliderMarker');
const text = (tree) => JSON.stringify(tree.toJSON());

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.mockImplementation((sel) => (typeof sel === 'function' ? sel(store) : store));
  AsyncStorage.getItem.mockImplementation(() => Promise.resolve(null));
  getOpenEdPatternFlag.mockImplementation(async () => null);
});

describe('energy slider visibility', () => {
  test('shown when neither calm mode nor an ED flag is on', async () => {
    const tree = await mount();
    const s = sliders(tree);
    expect(s).toHaveLength(1);
    expect(s[0].props.max).toBeLessThanOrEqual(Math.round(4077 * 1.1));
    expect(s[0].props.min).toBeLessThan(s[0].props.max);
  });
  test('hidden under calm mode', async () => {
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === '@volyume_wellbeing_mode' || /wellbeing/i.test(k) ? 'calm' : null));
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(0);
  });
  test('hidden under an open ED flag', async () => {
    getOpenEdPatternFlag.mockImplementation(async () => ({ id: 'f1' }));
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(0);
    expect(text(await mount())).not.toContain('Training status');
  });
  test('hidden when the ED flag read fails', async () => {
    getOpenEdPatternFlag.mockImplementation(async () => { throw new Error('db'); });
    expect(sliders(await mount())).toHaveLength(0);
  });
  test('hidden when the wellbeing read fails', async () => {
    AsyncStorage.getItem.mockImplementation((k) => (/wellbeing/i.test(k) ? Promise.reject(new Error('x')) : Promise.resolve(null)));
    expect(sliders(await mount())).toHaveLength(0);
  });
});

// Founder ruling 24 Dec 2026: a concerning Wellbeing check score hides what an open flag hides here, and on
// the target itself only ever raises a choice that is below the engine's.
describe('a concerning Wellbeing check score', () => {
  const { saveNutritionTargets } = require('../../lib/database');
  const originalGetState = useAppStore.getState;
  afterEach(() => { useAppStore.getState = originalGetState; });
  const withScore = (scoffScore) => useAppStore.mockImplementation((sel) => {
    const s = { ...store, userProfile: { ...store.userProfile, scoffScore } };
    useAppStore.getState = () => s;
    return typeof sel === 'function' ? sel(s) : s;
  });
  const rerender = (tree) => act(async () => { tree.update(<NutritionTargetsScreen navigation={nav} route={{ params: {} }} />); });

  // The Training status row is in the form, which is folded away once there are targets.
  const openForm = (tree) => act(async () => {
    tree.root.findAll((n) => typeof n.props?.onPress === 'function' && /^Adjust/.test(n.props.accessibilityLabel ?? n.props.label ?? ''))[0].props.onPress();
  });

  test('hides the slider and the training status row, and with nothing chosen writes nothing', async () => {
    withScore(2);
    const tree = await mount();
    await openForm(tree);
    expect(text(tree)).toContain('About you');
    expect(sliders(tree)).toHaveLength(0);
    expect(text(tree)).not.toContain('Training status');
    expect(text(tree)).toContain('Estimated range');
    expect(saveNutritionTargets).not.toHaveBeenCalled();
  });
  describe('a chosen target', () => {
    const { ENERGY_CHOICE_KEY } = require('../../lib/energyChoiceEnforce');
    const { choicePosition } = require('../../lib/energyChoice');
    const { getNutritionTargets } = require('../../lib/database');
    const originalTargets = getNutritionTargets.getMockImplementation();
    afterEach(() => getNutritionTargets.mockImplementation(originalTargets));
    // A chosen target is drawn from its rounded macros, so 4,000 reads 4,002.
    const seed = (chosenKcal, engine) => {
      getNutritionTargets.mockImplementation(async () => ({ ...(await originalTargets()), targetKcal: chosenKcal }));
      const position = choicePosition(chosenKcal, engine.targetKcal);
      const rec = JSON.stringify({ position, appliedPosition: position, chosenKcal, base: { proteinG: 180, fatG: 90, floorApplied: false, ...engine } });
      AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === ENERGY_CHOICE_KEY ? rec : null));
    };
    test('below the engine: shown and saved at the engine target, once', async () => {
      seed(4000, { targetKcal: 4200, carbsG: 668 });
      withScore(0);
      const tree = await mount();
      expect(sliders(tree)[0].props.value).toBe(4000);
      expect(text(tree)).toContain('4,002');
      expect(saveNutritionTargets).not.toHaveBeenCalled();
      withScore(2);
      await rerender(tree);
      await rerender(tree);
      expect(text(tree)).toContain('4,200');
      expect(text(tree)).not.toContain('4,002');
      expect(saveNutritionTargets).toHaveBeenCalledTimes(1);
      expect(saveNutritionTargets.mock.calls[0][1]).toMatchObject({ targetKcal: 4200, carbsG: 668 });
    });
    test('above the engine: left alone', async () => {
      seed(4100, { targetKcal: 3900, carbsG: 593 });
      withScore(2);
      const tree = await mount();
      expect(text(tree)).toContain('4,102');
      expect(saveNutritionTargets).not.toHaveBeenCalled();
    });
  });
  test('a score below the level hides nothing', async () => {
    withScore(1);
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(1);
    await openForm(tree);
    expect(text(tree)).toContain('Training status');
  });
  test('raised while the page is up it applies on that render; lowered, it stays until the page is opened again', async () => {
    withScore(0);
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(1);
    withScore(3);
    await rerender(tree);
    expect(sliders(tree)).toHaveLength(0);
    withScore(0);
    await rerender(tree);
    expect(sliders(tree)).toHaveLength(0);
    expect(sliders(await mount())).toHaveLength(1);
  });
});

// Usability round one (R1-8, presentation only): the hero's "Estimated range" line and the slider's own Lowest / Highest ends were
// two near-identical pairs. With the slider drawn the estimate line is not; with no slider the line is exactly as it was.
describe('hero "Estimated range" line against the slider', () => {
  test('slider drawn: the line is not drawn, the slider ends are the only range', async () => {
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(1);
    expect(text(tree)).not.toContain('Estimated range');
    expect(text(tree)).toContain('Lowest');
    expect(text(tree)).toContain('Highest');
  });
  test('calm mode (no slider): the line is kept', async () => {
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === '@volyume_wellbeing_mode' || /wellbeing/i.test(k) ? 'calm' : null));
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(0);
    expect(text(tree)).toContain('Estimated range');
  });
  test('open ED flag (no slider): the line is kept', async () => {
    getOpenEdPatternFlag.mockImplementation(async () => ({ id: 'f1' }));
    const tree = await mount();
    expect(sliders(tree)).toHaveLength(0);
    expect(text(tree)).toContain('Estimated range');
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the targets, their range, the slider and the working are not drawn', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = store.userProfile;
  try {
    await expectNumbersHidden({
      mount: async (hidden) => { store.userProfile = { ...before, hideNumbers: hidden }; return mount(); },
      keeps: ['Recalculate', 'Diary meals per day'],
    });
  } finally { store.userProfile = before; }
});

test('Hide numbers: the goals lose their percentages, and Recalculate writes the same targets with it on and off', async () => {
  const { drawnStrings } = require('../../__tests__/helpers/hiddenNumbers');
  const { saveNutritionTargets, getNutritionTargets } = require('../../lib/database');
  const row = await getNutritionTargets();
  const before = store.userProfile;
  const byLabel = (tree, re) => tree.root.findAll((n) => typeof n.props?.onPress === 'function' && re.test(n.props.accessibilityLabel ?? n.props.label ?? ''))[0];
  const run = async (hideNumbers) => {
    store.userProfile = { ...before, hideNumbers };
    saveNutritionTargets.mockClear();
    getNutritionTargets.mockResolvedValue({ ...row, gdprConsented: true });
    const tree = await mount();
    await act(async () => { byLabel(tree, /^Adjust/).props.onPress(); });
    const words = drawnStrings(tree).join('\n');
    await act(async () => { await byLabel(tree, /^Recalculate$/).props.onPress(); });
    await act(async () => {});
    return { words, saved: saveNutritionTargets.mock.calls };
  };
  try {
    const off = await run(false);
    const on = await run(true);
    expect(off.words).toMatch(/\d\s?%/);
    expect(on.words).not.toMatch(/\d\s?%/);
    expect(off.saved).toHaveLength(1);
    expect(on.saved).toEqual(off.saved);
  } finally { store.userProfile = before; getNutritionTargets.mockResolvedValue(row); }
});

// Founder ruling 26 Dec 2026: the diary is one list unless it is grouped, so nothing here is said per meal until then.
test('the "Per meal" figures and wording are there only while the diary is grouped by meal; the switch always is', async () => {
  try {
    mockGrouped = false;
    const flat = text(await mount());
    expect(flat).toContain('Group diary by meal');
    expect(flat).not.toMatch(/per meal|per-meal|meals per day/i);
  } finally { mockGrouped = true; }
  const grouped = text(await mount());
  expect(grouped).toContain('Per meal');
  expect(grouped).toContain('protein per meal');
  expect(grouped).toContain('Diary meals per day');
});

// Option A (founder approval, 27 Dec 2026): Recalculate with the goal unchanged never lowers a target under the
// lean-mass line, and the engine's own figure is held with it, because calm mode puts that figure back.
describe('Recalculate and the lean-mass line', () => {
  const { saveNutritionTargets, getNutritionTargets, getUserBodyProfile, getLatestBodyWeight } = require('../../lib/database');
  const { computeFFMFloor } = require('../../lib/nutritionEngine');
  const { ENERGY_CHOICE_KEY } = require('../../lib/energyChoiceEnforce');
  const { choicePosition } = require('../../lib/energyChoice');
  const mocks = [getNutritionTargets, getUserBodyProfile, getLatestBodyWeight].map((m) => [m, m.getMockImplementation()]);
  const originalProfile = store.userProfile;
  const line = computeFFMFloor(90, { sex: 'female' }).floorKcal;
  afterEach(() => { mocks.forEach(([m, impl]) => m.mockImplementation(impl)); store.userProfile = originalProfile; });
  const press = async (tree, re) => act(async () => {
    await tree.root.findAll((n) => typeof n.props?.onPress === 'function' && re.test(n.props.accessibilityLabel ?? n.props.label ?? ''))[0].props.onPress();
  });
  /** Recalculate from a saved target; `base` is the engine figure when the target was chosen on the slider. */
  async function recalculated({ targetKcal, base = null, calm = false, goal = 'aggressive_cut' }) {
    store.userProfile = { weightKg: 90 };
    getUserBodyProfile.mockImplementation(async () => ({ sex: 'female', heightCm: 165, dateOfBirth: '1986-01-01' }));
    getLatestBodyWeight.mockImplementation(async () => ({ weightKg: 90 }));
    getNutritionTargets.mockImplementation(async () => ({
      targetKcal, kcalMin: Math.round(targetKcal * 0.9), kcalMax: Math.round(targetKcal * 1.1), proteinG: 130, fatG: 50, carbsG: 125,
      tdee: 1884, maintenanceKcal: 1884, goal, gdprConsented: true,
    }));
    const position = base ? choicePosition(targetKcal, base) : 0;
    const rec = base ? JSON.stringify({ position, appliedPosition: position, chosenKcal: targetKcal, base: { targetKcal: base, proteinG: 130, fatG: 50, carbsG: 125, floorApplied: false } }) : null;
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === ENERGY_CHOICE_KEY ? rec : (calm && /wellbeing/i.test(k) ? 'calm' : null)));
    const tree = await mount();
    await press(tree, /^Adjust/);
    saveNutritionTargets.mockClear();
    AsyncStorage.setItem.mockClear();
    await press(tree, /^Recalculate$/);
    await act(async () => {});
    const choice = AsyncStorage.setItem.mock.calls.filter(([k]) => k === ENERGY_CHOICE_KEY).at(-1);
    return { saved: saveNutritionTargets.mock.calls[0][1], choice: JSON.parse(choice[1]) };
  }

  test('the target and the engine figure behind it both stay where they were', async () => {
    const { saved, choice } = await recalculated({ targetKcal: 1920 });
    expect(saved.targetKcal).toBe(1920);
    expect(choice.base.targetKcal).toBe(1920);
    expect(saved.warnings.join(' ')).toMatch(/not lowered further/);
  });
  test('a target above the line comes down to the line and no lower', async () => {
    expect((await recalculated({ targetKcal: 2300 })).saved.targetKcal).toBe(line);
  });
  test('a target already lower than the fresh figure takes the fresh figure, as before', async () => {
    const { saved } = await recalculated({ targetKcal: 1300 });
    expect(saved.targetKcal).toBeGreaterThan(1300);
    expect(saved.targetKcal).toBeLessThan(line);
    expect((saved.warnings ?? []).join(' ')).not.toMatch(/not lowered further/);
  });
  test('a chosen target: neither it nor the engine figure under it goes down', async () => {
    const { saved, choice } = await recalculated({ targetKcal: 1935, base: 1920 });
    expect(saved.targetKcal).toBeGreaterThanOrEqual(1935);
    expect(saved.targetKcal).toBeLessThanOrEqual(line);
    expect(choice.base.targetKcal).toBe(1920);
  });
  test('calm mode: the engine figure, held the same', async () => {
    expect((await recalculated({ targetKcal: 1920, calm: true })).saved.targetKcal).toBe(1920);
  });
});
