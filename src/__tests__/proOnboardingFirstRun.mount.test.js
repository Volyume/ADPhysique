// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Screen mount: the first-run setup wizard, LOC-870 piece 13 (F-030, F-034,
 * F-035, F-403).
 *
 * Mounts the REAL ProOnboardingScreen through the shared harness
 * (src/__tests__/screenMountHarness.js) and presses what a person presses.
 * Pins, each written to FAIL on the screen as it stood before this change:
 *
 *  - F-030  step 2 says how long setup takes, and the step count in that line
 *           is the SAME number the step line shows (5 full run at any age,
 *           4 coaching mode); step 2 has a Back control that replaces to the
 *           start choice with `revisit` (the draft stays saved), Android's
 *           hardware Back does the same, and coaching mode's Back is unchanged;
 *           "Finish later" shows from step 4 and not before, and runs the quick
 *           start's deferral (coachingDeferred true, land on the Train tab,
 *           complete first run) while keeping the draft.
 *  - F-034  a step with no group title has no orphan icon tile; "This step
 *           sets" is one plain muted line, not a block of chips.
 *  - F-035  the step line is "Step n of N" only (the title is not repeated),
 *           the biological sex label and its hint use Settings' words.
 *  - F-403  step 2 carries at most one hint per field, each "who can see this"
 *           note sits behind an info control beside its label, and the starting
 *           weight and height units follow the phone's region (an explicit
 *           choice already saved is kept).
 *
 * What it does NOT cover: how any of this looks (the paper-render sheets do),
 * and the sex gate itself (proOnboarding.sexGate.test.js).
 */
const mockLoadDraft = jest.fn();
const mockSaveDraft = jest.fn(async () => {});
const mockClearDraft = jest.fn(async () => {});
const mockTrackNow = jest.fn();

jest.mock('../lib/proOnboardingDraft', () => ({
  ...jest.requireActual('../lib/proOnboardingDraft'),
  loadDraft: (...a) => mockLoadDraft(...a),
  saveDraft: (...a) => mockSaveDraft(...a),
  clearDraft: (...a) => mockClearDraft(...a),
}));
// The step 8 hook value and the verdict taken at write time can disagree (F-031
// review): the tests below set them independently.
let mockHookAllows = true;
let mockFreshAllows = true;
jest.mock('../lib/safetyState', () => ({
  ...jest.requireActual('../lib/safetyState'),
  weightReminderPromptAllowed: () => mockHookAllows,
  mayPromptWeightReminders: async () => mockFreshAllows,
}));
jest.mock('../lib/telemetry/growth', () => ({
  trackNow: (...a) => mockTrackNow(...a),
  trackFeatureSeen: jest.fn(),
}));

const {
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');
const { BackHandler, Platform } = require('react-native');

preloadScreens(['ProOnboardingScreen']);

const U = { id: 'u-first-run', email: 'a@b.co', isLocal: false };

function collectText(node, out = []) {
  if (node == null) return out;
  // 2026-12-20: holdCheckIn draws U+2011 in "check-in"; read it as '-'.
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node).replace(/\u2011/g, '-')); return out; }
  if (Array.isArray(node)) { node.forEach((n) => collectText(n, out)); return out; }
  if (node.children) collectText(node.children, out);
  return out;
}
const textOf = (tree) => collectText(tree.toJSON()).join(' | ');
const withLabel = (tree, label) => tree.root.findAll(
  (n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
);
const press = async (node) => {
  const { act } = require('react-test-renderer');
  await act(async () => { await node.props.onPress(); });
};

const ANSWERS_STEP2 = { sex: 'male', age: '30' };
const ANSWERS_ALL = {
  sex: 'male', age: '30', heightCm: '180', localHeightUnits: 'metric',
  localBWUnits: 'kg', bodyWeight: '80',
};

function seed({ draft = null, profile = null } = {}) {
  mockLoadDraft.mockResolvedValue(draft);
  useAppStore.setState({
    user: U,
    session: { user: { id: U.id } },
    tier: 'pro',
    firstRunComplete: false,
    healthConsent: true,
    healthConsentChecked: true,
    proOnboardingAccountCreated: true,
    userProfile: profile,
    bodyWeightUnits: 'st',
  });
}

async function mountWizard({ route, navigation } = {}) {
  const Screen = require('../screens/ProOnboardingScreen').default;
  const nav = navigation || {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(),
    addListener: jest.fn(() => () => {}), canGoBack: jest.fn(() => true),
    getParent: jest.fn(() => null), getState: jest.fn(() => ({ routes: [], index: 0 })),
  };
  const { tree } = await mountScreen(Screen, { navigation: nav, route: route || { params: {}, name: 'ProOnboarding' } });
  return { tree, nav };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('F-035 the step line is a count, not a second title', () => {
  test('step 2 reads "Step 1 of 5" and does not repeat its heading ("Baseline")', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree } = await mountWizard();
    try {
      const text = textOf(tree);
      expect(text).toMatch(/Step 1 of 5/);
      expect(text).not.toMatch(/Step 1 of 5\s*[|]?\s*[·-]\s*Baseline/);
      expect(text).not.toMatch(/Baseline/);
    } finally { unmountTree(tree); }
  });

  test('step 2 uses the Settings words for sex: "Biological sex" and its calorie-floor hint', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree } = await mountWizard();
    try {
      const text = textOf(tree);
      expect(text).toContain('Biological sex');
      expect(text).toContain('Used for calorie floors and nutrition targets.');
      expect(text).not.toContain('Used by the calorie formula and safety floors.');
    } finally { unmountTree(tree); }
  });
});

describe('F-030 step 2 says how long it takes, from the same count as the step line', () => {
  // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): body fat is a row on step 2
  // and Community is asked in Community, so the full run is 5 at any age and coaching mode 4.
  test.each([
    ['a full run', 5, { age: '30' }, {}],
    ['under 18 (the same steps)', 5, { age: '16' }, {}],
    // Emulator pass, 2026-12-23: with no age typed yet it said 6 and grew to 7 as an adult typed their age.
    ['no age typed yet (the count never grows)', 5, {}, {}],
    ['coaching mode', 4, { age: '30' }, { params: { mode: 'coaching' }, name: 'ProOnboarding' }],
  ])('%s: "About 2 minutes, %i short steps" and the step line agree', async (_n, total, extra, route) => {
    seed({ draft: { step: 2, answers: { sex: 'male', ...extra } } });
    const { tree } = await mountWizard({ route: route.name ? route : undefined });
    try {
      const text = textOf(tree);
      expect(text).toContain(`About 2 minutes, ${total} short steps`);
      expect(text).toMatch(new RegExp(`Step 1 of ${total}\\b`));
    } finally { unmountTree(tree); }
  });

  test('it is said on step 2 only', async () => {
    seed({ draft: { step: 3, answers: ANSWERS_ALL } }); // a draft from before 25 Dec 2026: resumes on step 4
    const { tree } = await mountWizard();
    try {
      expect(textOf(tree)).toMatch(/Step 2 of 5/);
      expect(textOf(tree)).toContain('Shape your training week');
      expect(textOf(tree)).not.toContain('About 2 minutes');
    } finally { unmountTree(tree); }
  });
});

describe('F-030 step 2 has a way back to the start choice', () => {
  test('the Back control replaces to StartChoice with revisit, and the draft is saved first', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree, nav } = await mountWizard();
    try {
      const back = withLabel(tree, 'Back')[0];
      expect(back).toBeTruthy();
      await press(back);
      expect(nav.replace).toHaveBeenCalledWith('StartChoice', { revisit: true });
      expect(nav.goBack).not.toHaveBeenCalled();
      expect(mockSaveDraft).toHaveBeenCalledWith(U.id, 2, expect.objectContaining({ sex: 'male', age: '30' }));
      expect(mockClearDraft).not.toHaveBeenCalled();
    } finally { unmountTree(tree); }
  });

  test('coaching mode keeps its own Back: goBack, never the start choice', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree, nav } = await mountWizard({ route: { params: { mode: 'coaching' }, name: 'ProOnboarding' } });
    try {
      await press(withLabel(tree, 'Back')[0]);
      expect(nav.goBack).toHaveBeenCalledTimes(1);
      expect(nav.replace).not.toHaveBeenCalled();
    } finally { unmountTree(tree); }
  });

  test('Android hardware Back on step 2 does what the on-screen Back does', async () => {
    // The harness runs as Android (Platform.OS is 'android'), which is the platform that
    // registers the hardware handler.
    expect(Platform.OS).toBe('android');
    const handlers = [];
    // Swapped by hand, not jest.spyOn: the RN preset's BackHandler is already a
    // jest.fn, and restoring a spy on it would blank its `{ remove }` return and
    // break the next mount's cleanup.
    const original = BackHandler.addEventListener;
    BackHandler.addEventListener = (ev, cb) => {
      handlers.push([ev, cb]);
      return { remove: () => {} };
    };
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree, nav } = await mountWizard();
    try {
      const hw = handlers.filter(([ev]) => ev === 'hardwareBackPress').pop();
      expect(hw).toBeTruthy();
      const { act } = require('react-test-renderer');
      let handled;
      await act(async () => { handled = hw[1](); });
      expect(handled).toBe(true);
      expect(nav.replace).toHaveBeenCalledWith('StartChoice', { revisit: true });
    } finally {
      unmountTree(tree);
      BackHandler.addEventListener = original;
    }
  });
});

// Emulator pass, 2026-12-23: with the experience list open on Training week, Android Back left the step.
describe('Android Back with a list open closes the list and stays on the step', () => {
  test('Training week, experience list open', async () => {
    expect(Platform.OS).toBe('android');
    const handlers = [];
    const original = BackHandler.addEventListener;
    BackHandler.addEventListener = (ev, cb) => { handlers.push([ev, cb]); return { remove: () => {} }; };
    seed({ draft: { step: 4, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    const { act } = require('react-test-renderer');
    const OPTION = /Less than 18 months of consistent training/;
    try {
      expect(textOf(tree)).toMatch(/Shape your training week/);
      expect(textOf(tree)).not.toMatch(OPTION);
      const before = handlers.length;
      const trigger = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Training experience' && typeof n.props.onPress === 'function')[0];
      await act(async () => { trigger.props.onPress(); });
      expect(textOf(tree)).toMatch(OPTION);
      // The list added its own listener when it opened; Android asks the newest first.
      expect(handlers.length).toBeGreaterThan(before);
      const newest = handlers.filter(([ev]) => ev === 'hardwareBackPress').pop();
      let handled;
      await act(async () => { handled = newest[1](); });
      expect(handled).toBe(true);
      expect(textOf(tree)).not.toMatch(OPTION);
      expect(textOf(tree)).toMatch(/Shape your training week/);
    } finally {
      unmountTree(tree);
      BackHandler.addEventListener = original;
    }
  });
});

describe('F-030 "Finish later" from step 4 on', () => {
  // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): there is no step 3; a draft parked
  // there resumes on step 4, where Finish later is offered (tested below).
  test.each([[2]])('is not offered on step %i', async (step) => {
    seed({ draft: { step, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      expect(withLabel(tree, 'Finish later')).toHaveLength(0);
    } finally { unmountTree(tree); }
  });

  test('is offered on step 4 and runs the quick start deferral, keeping the draft', async () => {
    const calls = [];
    seed({ draft: { step: 4, answers: ANSWERS_ALL }, profile: { firstName: 'Sam' } });
    useAppStore.setState({
      saveLocalProfile: jest.fn(async (...a) => { calls.push(['save', ...a]); }),
      setPostSetupLanding: jest.fn((v) => calls.push(['landing', v])),
      setPostSetupOpen: jest.fn((v) => calls.push(['open', v])),
      completeFirstRun: jest.fn(async () => { calls.push(['complete']); }),
    });
    const { tree } = await mountWizard();
    try {
      const later = withLabel(tree, 'Finish later')[0];
      expect(later).toBeTruthy();
      await press(later);
      expect(calls).toEqual([
        ['save', U.id, { firstName: 'Sam', coachingDeferred: true }],
        ['landing', 'HomeTab'], // B25: Finish later lands on Today, as every setup path does
        ['complete'],
      ]);
      expect(mockSaveDraft).toHaveBeenCalledWith(U.id, 4, expect.objectContaining({ sex: 'male', age: '30' }));
      expect(mockClearDraft).not.toHaveBeenCalled();
      expect(mockTrackNow).toHaveBeenCalledWith('onboarding_path_chosen', { path: 'quick_start', plan_source: 'none' });
    } finally { unmountTree(tree); }
  });

  // Usability round one, R2-4 (2026-12-20): "Finish later" is the kit tertiary Button in its standard tone (it was muted grey and
  // read as a stray line of text), at least 44 dp tall, and the one control under the primary.
  test('is the kit tertiary button in its standard tone, 44 dp or taller, with its spoken label', async () => {
    seed({ draft: { step: 4, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      const host = tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'onboarding-finish-later')[0];
      expect(host).toBeTruthy();
      expect(host.props.accessibilityRole).toBe('button');
      expect(host.props.accessibilityLabel).toBe('Finish later');
      const style = Object.assign({}, ...[].concat(host.props.style).flat(Infinity).filter(Boolean));
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      const { Text } = require('react-native');
      const label = host.findAll((n) => n.type === Text && n.props.children === 'Finish later')[0];
      const ink = Object.assign({}, ...[].concat(label.props.style).flat(Infinity).filter(Boolean));
      const { colors } = require('../styles/theme');
      expect(ink.color).not.toBe(colors.textMuted);
    } finally { unmountTree(tree); }
  });

  test('a failed save keeps the person on the step and does not complete first run', async () => {
    seed({ draft: { step: 4, answers: ANSWERS_ALL } });
    const completeFirstRun = jest.fn(async () => {});
    useAppStore.setState({
      saveLocalProfile: jest.fn().mockRejectedValue(new Error('boom')),
      completeFirstRun,
    });
    const { tree } = await mountWizard();
    try {
      await press(withLabel(tree, 'Finish later')[0]);
      expect(completeFirstRun).not.toHaveBeenCalled();
      expect(withLabel(tree, 'Finish later').length).toBeGreaterThan(0);
    } finally { unmountTree(tree); }
  });
});

describe('F-034 the header and the group', () => {
  test('"This step sets" is one plain muted line, not a block of chips', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree } = await mountWizard();
    try {
      const text = textOf(tree);
      expect(text).toContain('Sets: Starting calories, Weight trend');
      expect(text).not.toContain('This step sets');
    } finally { unmountTree(tree); }
  });

  test('step 2 draws no orphan icon tile: its group has no title or sub, so no glyph', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree } = await mountWizard();
    try {
      const glyphs = tree.root.findAll((n) => n.props && n.props.name === 'person-outline');
      expect(glyphs).toHaveLength(0);
    } finally { unmountTree(tree); }
  });
});

describe('F-403 step 2 is short to read and starts in the phone\'s units', () => {
  test('each sensitive note sits behind an info control; none is a plain text block', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { SENSITIVE_NOTES } = require('../lib/sensitiveFieldNotes');
    const InfoTooltip = require('../components/InfoTooltip').default;
    const { tree } = await mountWizard();
    try {
      const tips = tree.root.findAllByType(InfoTooltip).map((n) => n.props.text);
      for (const k of ['sex', 'age', 'height', 'weight']) expect(tips).toContain(SENSITIVE_NOTES[k]);
      // A plain paragraph is a Text whose children are the note and that has no
      // InfoTooltip above it (the tooltip's own dialog text is the one allowed home).
      const insideTip = (node) => { for (let p = node.parent; p; p = p.parent) if (p.type === InfoTooltip) return true; return false; };
      for (const k of ['sex', 'age', 'height', 'weight']) {
        const plain = tree.root.findAll((n) => n.props && n.props.children === SENSITIVE_NOTES[k] && !insideTip(n));
        expect(plain).toHaveLength(0);
      }
    } finally { unmountTree(tree); }
  });

  test('step 2 reads at most one hint under each of its field labels', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_STEP2 } });
    const { tree } = await mountWizard();
    try {
      const text = textOf(tree);
      // The old second hint on the weight field.
      expect(text).not.toContain('Update it from Today once setup is complete.');
      // The old age hint, which ran on from the sex hint.
      expect(text).not.toContain('Used with your height and weight to set your calorie targets.');
    } finally { unmountTree(tree); }
  });

  // F-031 (LOC-877, owner decision 11 Dec 2026) replaces F-403's region-based
  // starting units: no unit is pre-selected on any phone, and the number fields
  // wait for the unit.
  test('a fresh setup starts with no unit chosen and no number field, whatever the phone region', async () => {
    seed({ draft: null });
    const { tree } = await mountWizard();
    try {
      const find = (label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && Array.isArray(n.props.options))[0];
      expect(find('Body weight units').props.value).toBeNull();
      expect(find('Height units').props.value).toBeNull();
      const labels = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel);
      expect(labels).not.toContain('Height feet');
      expect(labels).not.toContain('Height in centimetres');
      expect(labels.some((l) => /^Current body weight/.test(l))).toBe(false);
    } finally { unmountTree(tree); }
  });

  test('a unit the person already chose in Settings is kept, whatever the region', async () => {
    seed({ draft: null, profile: { bodyWeightUnits: 'kg' } });
    useAppStore.setState({ bodyWeightUnits: 'kg' });
    const { tree } = await mountWizard();
    try {
      const find = (label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && Array.isArray(n.props.options))[0];
      expect(find('Body weight units').props.value).toBe('kg');
    } finally { unmountTree(tree); }
  });

  test('a saved draft still wins over the region', async () => {
    seed({ draft: { step: 2, answers: { ...ANSWERS_STEP2, localBWUnits: 'st', localHeightUnits: 'metric' } } });
    const { tree } = await mountWizard();
    try {
      const find = (label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && Array.isArray(n.props.options))[0];
      expect(find('Body weight units').props.value).toBe('st');
      expect(find('Height units').props.value).toBe('metric');
    } finally { unmountTree(tree); }
  });
});

// F-031 (LOC-877, owner decision 11 Dec 2026): "no pre-selected session length,
// hour, day or units". The founder ruling of 25 Dec 2026 replaces it for the workout
// length, the focus and the check-in day, which arrive chosen and changeable. Units,
// the reminder hour and the answer to "reminders?" still start unchosen.
describe('F-031 what starts chosen and what does not', () => {
  const focusField = (tree) => tree.root.findAll((n) => n.props && n.props.label === 'What are you focused on right now?' && Array.isArray(n.props.options))[0];
  const find = (tree, label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && Array.isArray(n.props.options))[0];

  test('step 2 will not continue with numbers typed but no units chosen', async () => {
    seed({ draft: { step: 2, answers: { ...ANSWERS_STEP2, heightCm: '180', bodyWeight: '80' } } });
    const { tree } = await mountWizard();
    try {
      await press(withLabel(tree, 'Continue')[0]);
      const text = textOf(tree);
      expect(text).toContain('Choose your height units, then enter your height.');
      expect(text).toContain('Choose your weight units, then enter your body weight.');
    } finally { unmountTree(tree); }
  });

  // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): was "no session length chosen".
  test('step 4 starts on the length the plan builder assumes; experience, days and gym are still asked', async () => {
    const { DEFAULT_SESSION_LENGTH_MINUTES } = require('../lib/planAutoGen');
    seed({ draft: { step: 4, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      expect(DEFAULT_SESSION_LENGTH_MINUTES).toBe(60);
      expect(find(tree, 'Workout length').props.value).toBe(DEFAULT_SESSION_LENGTH_MINUTES);
      await press(withLabel(tree, 'Continue')[0]);
      const text = textOf(tree);
      expect(text).toMatch(/Still needed:/);
      expect(text).not.toMatch(/Still needed:[^|]*workout length/);
      expect(text).toContain('Shape your training week');
    } finally { unmountTree(tree); }
  });

  test('a length and focus the person already holds are the ones shown', async () => {
    seed({ draft: { step: 4, answers: ANSWERS_ALL }, profile: { sessionLengthMinutes: 45, trainingPhase: 'lean_gain' } });
    const { tree } = await mountWizard();
    try {
      expect(find(tree, 'Workout length').props.value).toBe(45);
    } finally { unmountTree(tree); }
    seed({ draft: { step: 7, answers: ANSWERS_ALL }, profile: { sessionLengthMinutes: 45, trainingPhase: 'lean_gain' } });
    const second = await mountWizard();
    try {
      expect(focusField(second.tree).props.value).toBe('lean_gain');
    } finally { unmountTree(second.tree); }
  });

  test('the focus starts on the phase the plan builder assumes; a held cut is never pre-chosen under 18', async () => {
    const { DEFAULT_TRAINING_PHASE } = require('../lib/planAutoGen');
    expect(DEFAULT_TRAINING_PHASE).toBe('maintain');
    for (const [answers, profile] of [
      [ANSWERS_ALL, null],
      [{ ...ANSWERS_ALL, age: '16' }, { trainingPhase: 'cut' }],
    ]) {
      seed({ draft: { step: 7, answers }, profile });
      const { tree } = await mountWizard();
      try {
        const field = focusField(tree);
        expect(field.props.value).toBe(DEFAULT_TRAINING_PHASE);
        expect(field.props.options.map((x) => x.value)).toContain(DEFAULT_TRAINING_PHASE);
      } finally { unmountTree(tree); }
    }
  });

  test('a cut tapped before the age ruled it out is still refused, not swapped', async () => {
    seed({ draft: { step: 7, answers: { ...ANSWERS_ALL, age: '16', trainingPhase: 'cut' } } });
    const { tree } = await mountWizard();
    try {
      await press(withLabel(tree, 'Continue')[0]);
      expect(textOf(tree)).toContain('Set your training focus');
      expect(textOf(tree)).toContain('Choose what you are focused on.');
    } finally { unmountTree(tree); }
  });

  // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): was "no hour and no check-in day".
  test('step 8 starts on Sunday with reminders unanswered; only a yes asks for an hour', async () => {
    seed({ draft: { step: 8, answers: { ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym', trainingPhase: 'build' } } });
    const { tree } = await mountWizard();
    try {
      const chosen = () => tree.root.findAll((n) => n.props && n.props.accessibilityRole === 'radio' && n.props.selected === true)
        .map((n) => n.props.accessibilityLabel);
      expect(new Set(chosen())).toEqual(new Set(['Check in on Sunday']));
      await press(withLabel(tree, 'Yes, remind me')[0]);
      await press(withLabel(tree, 'Continue')[0]);
      expect(textOf(tree)).toMatch(/Still needed: a morning reminder time\./);
    } finally { unmountTree(tree); }
  });

  test('the hour and the units are null in the source; the three defaults come from one place each', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'screens', 'ProOnboardingScreen.js'), 'utf8');
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): the tapped answer is
    // still null until tapped; the shown value falls back to the builder's own constants.
    expect(src).toMatch(/\[sessionLengthAnswer, setSessionLengthMinutes\] = useState\(null\)/);
    expect(src).toMatch(/: DEFAULT_SESSION_LENGTH_MINUTES\);/);
    expect(src).toMatch(/: DEFAULT_TRAINING_PHASE\);/);
    expect(src).toMatch(/\[morningHour, setMorningHour\] = useState\(null\)/);
    expect(src).toMatch(/\[checkinDayAnswer, setCheckinDay\] = useState\(null\)/);
    expect(src).toMatch(/\[localHeightUnits, setLocalHeightUnits\] = useState\(null\)/);
    expect(src).not.toMatch(/regionUnits|defaultBodyWeightUnit|defaultHeightUnit/);
  });
});

// LOC-877 review finding 2 (F-031): the morning reminder is never written or
// scheduled without a chosen hour, even when the screen's safety hook and the
// fresh verdict taken at write time disagree.
describe('F-031 the morning reminder needs a chosen hour at write time', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'screens', 'ProOnboardingScreen.js'), 'utf8');

  test('the fresh safety verdict is combined with "an hour was chosen" before anything is written', () => {
    expect(src).toMatch(/const offerWeight = \(await mayPromptWeightReminders\(user\?\.id, \{ scoffScore: userProfile\?\.scoffScore \}\)\)\s*&& morningHour != null;/);
    // Every later use of the hour sits behind that value.
    // RE-POINTED (LOC-1095 combine): LOC-876 (F-144) writes the explicit yes (`wanted`) where this read `true`.
    expect(src).toMatch(/\.\.\.\(offerWeight \? \{ morningEnabled: wanted, morningHour, morningMinute: 0 \} : \{\}\)/);
    expect(src).toMatch(/if \(offerWeight\) await setPrefRow\(user\.id, 'morning_weight'/);
    expect(src).toMatch(/if \(weightOfferedRef\.current\) \{\s*\n\s*await scheduleMorningWeightNotification\(morningHour, 0\);/);
  });

  test('the withhold is unchanged: no safety verdict, no morning reminder', () => {
    // An offer the safety state withholds still short-circuits first.
    expect(src).toMatch(/await mayPromptWeightReminders\(user\?\.id, \{ scoffScore: userProfile\?\.scoffScore \}\)\)\s*&& morningHour != null/);
  });
});

describe('F-031 behaviour: no hour chosen, no morning reminder written', () => {
  const AS = () => require('@react-native-async-storage/async-storage').default
    ?? require('@react-native-async-storage/async-storage');
  async function finishCoachingStep8() {
    seed({ draft: { step: 8, answers: { ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym', trainingPhase: 'build' } } });
    const { tree } = await mountWizard({ route: { name: 'ProOnboarding', params: { mode: 'coaching' } } });
    await press(tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string'
      && /^Keep my current plan/.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function')[0]
      ?? tree.root.findAll((n) => n.props && /^Keep my current plan/.test(String(n.props.label ?? '')) && typeof n.props.onPress === 'function')[0]);
    await press(withLabel(tree, 'Check in on Monday')[0]);
    // RE-POINTED (LOC-1095 combine): LOC-876 (F-144) asks for reminders; only an explicit yes turns them on.
    await press(withLabel(tree, 'Yes, remind me')[0]);
    await press(withLabel(tree, 'Continue')[0]);
    return tree;
  }
  afterEach(() => { mockHookAllows = true; mockFreshAllows = true; });

  test('hook says no (so no hour was asked), fresh verdict says yes: the morning reminder is NOT written', async () => {
    mockHookAllows = false; mockFreshAllows = true;
    await AS().clear();
    const tree = await finishCoachingStep8();
    try {
      const raw = await AS().getItem('@volyume_notification_prefs');
      const prefs = raw ? JSON.parse(raw) : {};
      expect(prefs.checkinEnabled).toBe(true);
      expect(prefs.checkinDay).toBe(1);
      expect(prefs.morningEnabled).toBeUndefined();
      expect(prefs.morningHour).toBeUndefined();
      expect(raw ?? '').not.toContain('null');
    } finally { unmountTree(tree); }
  });

  test('both allow and an hour was chosen: it is written (the offer is not lost)', async () => {
    mockHookAllows = true; mockFreshAllows = true;
    await AS().clear();
    seed({ draft: { step: 8, answers: { ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym', trainingPhase: 'build', morningHour: 8 } } });
    const { tree } = await mountWizard({ route: { name: 'ProOnboarding', params: { mode: 'coaching' } } });
    try {
      await press(tree.root.findAll((n) => n.props && /^Keep my current plan/.test(String(n.props.accessibilityLabel ?? n.props.label ?? '')) && typeof n.props.onPress === 'function')[0]);
      await press(withLabel(tree, 'Check in on Monday')[0]);
      await press(withLabel(tree, 'Yes, remind me')[0]); // LOC-876 F-144: the explicit yes
      await press(withLabel(tree, 'Continue')[0]);
      const prefs = JSON.parse(await AS().getItem('@volyume_notification_prefs'));
      expect(prefs.morningEnabled).toBe(true);
      expect(prefs.morningHour).toBe(8);
    } finally { unmountTree(tree); }
  });

  test('the safety withhold still wins: fresh verdict no, hour chosen, nothing written', async () => {
    mockHookAllows = true; mockFreshAllows = false;
    await AS().clear();
    seed({ draft: { step: 8, answers: { ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym', trainingPhase: 'build', morningHour: 8 } } });
    const { tree } = await mountWizard({ route: { name: 'ProOnboarding', params: { mode: 'coaching' } } });
    try {
      await press(tree.root.findAll((n) => n.props && /^Keep my current plan/.test(String(n.props.accessibilityLabel ?? n.props.label ?? '')) && typeof n.props.onPress === 'function')[0]);
      await press(withLabel(tree, 'Check in on Monday')[0]);
      await press(withLabel(tree, 'Continue')[0]);
      const prefs = JSON.parse(await AS().getItem('@volyume_notification_prefs'));
      expect(prefs.morningEnabled).toBeUndefined();
    } finally { unmountTree(tree); }
  });
});

// RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): the reminders question may
// be left unanswered. That turns nothing on, asks the phone for nothing, and keeps what is held.
describe('reminders left unanswered: nothing about them is written', () => {
  const KEY = '@volyume_notification_prefs';
  const AS = () => require('@react-native-async-storage/async-storage').default
    ?? require('@react-native-async-storage/async-storage');
  const HELD = {
    checkinEnabled: true, checkinDay: 3, checkinHour: 20, checkinMinute: 15,
    morningEnabled: true, morningHour: 6, morningMinute: 30,
  };
  const flush = async () => {
    const { act } = require('react-test-renderer');
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
  };
  let ask; let status; let relay; let row;
  beforeEach(() => {
    const N = require('expo-notifications');
    ask = jest.spyOn(N, 'requestPermissionsAsync');
    status = jest.spyOn(N, 'getPermissionsAsync').mockResolvedValue({ status: 'granted' });
    relay = jest.spyOn(require('../lib/notifications/scheduler'), 'relayCoachingPauseReminders').mockResolvedValue(undefined);
    row = jest.spyOn(require('../lib/notifications/preferences'), 'setPreference').mockResolvedValue(undefined);
  });
  afterEach(() => { [ask, status, relay, row].forEach((s) => s.mockRestore()); });

  // Finishes setup from the reminders step after pressing `taps`; returns the saved blob (null = never written).
  async function finish(held, taps = []) {
    await AS().clear();
    if (held) await AS().setItem(KEY, JSON.stringify(held));
    seed({ draft: { step: 8, answers: { ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym', trainingPhase: 'maintain' } } });
    const save = jest.fn(async () => {});
    useAppStore.setState({ saveLocalProfile: save });
    const { tree } = await mountWizard({ route: { name: 'ProOnboarding', params: { mode: 'coaching' } } });
    try {
      await press(tree.root.findAll((n) => n.props && /^Keep my current plan/.test(String(n.props.accessibilityLabel ?? n.props.label ?? '')) && typeof n.props.onPress === 'function')[0]);
      for (const t of taps) await press(withLabel(tree, t)[0]);
      await press(withLabel(tree, 'Continue')[0]);
      await flush();
      expect(save).toHaveBeenCalled(); // setup really finished
      const raw = await AS().getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } finally { unmountTree(tree); }
  }

  test('a new person: nothing written, so everything is off, and no permission asked', async () => {
    expect(await finish(null)).toBeNull();
    expect(row).not.toHaveBeenCalled();
    expect(relay).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });

  test('a new person who changes only the day: the day is saved, still off, no permission asked', async () => {
    expect(await finish(null, ['Check in on Monday'])).toEqual({ checkinDay: 1 });
    expect(row.mock.calls).toEqual([[U.id, 'weekly_checkin_reminder', { enabled: false, time_pref: 'mon_18:00' }]]);
    expect(relay).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });

  test('a held check-in reminder at 20:15 is kept, on/off, day and time', async () => {
    expect(await finish(HELD)).toEqual(HELD);
    expect(row).not.toHaveBeenCalled();
    expect(relay).not.toHaveBeenCalled();
  });

  test('a held morning reminder stays on at its held time when another hour is tapped', async () => {
    expect(await finish(HELD, ['Remind me at 9 am'])).toEqual(HELD);
    expect(row).not.toHaveBeenCalled();
  });

  test('the day changed with a check-in reminder held: only the day moves, and the phone is laid again without asking', async () => {
    expect(await finish(HELD, ['Check in on Friday'])).toEqual({ ...HELD, checkinDay: 5 });
    expect(row.mock.calls).toEqual([[U.id, 'weekly_checkin_reminder', { enabled: true, time_pref: 'fri_20:15' }]]);
    expect(relay).toHaveBeenCalledTimes(1);
    expect(ask).not.toHaveBeenCalled();
  });

  test('the same, with no phone permission: saved, nothing laid, still not asked', async () => {
    status.mockResolvedValue({ status: 'undetermined' });
    expect(await finish(HELD, ['Check in on Friday'])).toEqual({ ...HELD, checkinDay: 5 });
    expect(relay).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });

  test('answered yes is unchanged: both on, the tapped hour, check-in at 18:00, permission asked', async () => {
    status.mockResolvedValue({ status: 'undetermined' });
    expect(await finish(HELD, ['Yes, remind me', 'Remind me at 9 am'])).toEqual({
      ...HELD, morningHour: 9, morningMinute: 0, checkinHour: 18, checkinMinute: 0,
    });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  test('answered no is unchanged: both off, the held morning time kept, no permission asked', async () => {
    expect(await finish(HELD, ['No reminders'])).toEqual({
      ...HELD, morningEnabled: false, checkinEnabled: false, checkinHour: 18, checkinMinute: 0,
    });
    expect(ask).not.toHaveBeenCalled();
  });
});

// RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): body fat is an optional row
// on "Your starting details", closed until opened, never a gap.
describe('body fat on the starting details', () => {
  const FIELD = 'Starting body fat estimate percentage, optional';
  const has = (tree, label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label).length > 0;

  test('closed by default; opens to the same field, source choice and hint', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    const { act } = require('react-test-renderer');
    try {
      expect(textOf(tree)).toContain('Body fat (optional)');
      expect(has(tree, FIELD)).toBe(false);
      await press(tree.root.findAll((n) => n.props && /^Body fat \(optional\)/.test(String(n.props.accessibilityLabel ?? '')) && typeof n.props.onPress === 'function')[0]);
      expect(has(tree, FIELD)).toBe(true);
      expect(has(tree, 'Body fat estimate source')).toBe(false);
      await act(async () => {
        tree.root.findAll((n) => n.props?.accessibilityLabel === FIELD && typeof n.props.onChangeText === 'function')[0].props.onChangeText('18');
      });
      expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Body fat estimate source')[0].props.value).toBe('visual');
    } finally { unmountTree(tree); }
  });

  test('left blank, Continue goes straight to the training week', async () => {
    seed({ draft: { step: 2, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      await press(withLabel(tree, 'Continue')[0]);
      expect(textOf(tree)).toContain('Shape your training week');
    } finally { unmountTree(tree); }
  });
});

// Founder ruling 25 Dec 2026: the value typed in the row reaches the stored profile as the old step stored it.
describe('body fat reaches the stored profile', () => {
  const FIELD = 'Starting body fat estimate percentage, optional';
  const REST = {
    ...ANSWERS_ALL, experience: 'beginner', sessionLengthMinutes: 60, daysPerWeek: 3, equipment: 'full_gym',
    trainingPhase: 'maintain', trainingGoal: 'general', trainingArchetype: 'balanced',
  };
  async function finishFrom(draft, typed) {
    seed({ draft });
    const save = jest.fn(async () => {});
    useAppStore.setState({ saveLocalProfile: save });
    const { tree } = await mountWizard({ route: { name: 'ProOnboarding', params: { mode: 'coaching' } } });
    const { act } = require('react-test-renderer');
    try {
      if (typed) {
        await press(tree.root.findAll((n) => n.props && /^Body fat \(optional\)/.test(String(n.props.accessibilityLabel ?? '')) && typeof n.props.onPress === 'function')[0]);
        await act(async () => {
          tree.root.findAll((n) => n.props?.accessibilityLabel === FIELD && typeof n.props.onChangeText === 'function')[0].props.onChangeText(typed);
        });
      }
      for (let i = 0; i < 4 && !/Your reminders/.test(textOf(tree)); i += 1) await press(withLabel(tree, 'Continue')[0]);
      expect(textOf(tree)).toContain('Your reminders');
      await press(tree.root.findAll((n) => n.props && /^Keep my current plan/.test(String(n.props.accessibilityLabel ?? n.props.label ?? '')) && typeof n.props.onPress === 'function')[0]);
      await press(withLabel(tree, 'Continue')[0]);
      expect(save).toHaveBeenCalled();
      return save.mock.calls[save.mock.calls.length - 1][1];
    } finally { unmountTree(tree); }
  }

  test('18 typed in the row is stored as 18, a visual estimate', async () => {
    expect(await finishFrom({ step: 2, answers: REST }, '18')).toEqual(expect.objectContaining({ bodyFatPct: 18, bodyFatSource: 'visual' }));
  });

  test('left blank, both are stored null', async () => {
    expect(await finishFrom({ step: 2, answers: REST })).toEqual(expect.objectContaining({ bodyFatPct: null, bodyFatSource: null }));
  });

  test('a draft from before the change, parked on the old body fat step, still stores its value and source', async () => {
    expect(await finishFrom({ step: 3, answers: { ...REST, bodyFat: '21.5', bfSource: 'dexa' } }))
      .toEqual(expect.objectContaining({ bodyFatPct: 21.5, bodyFatSource: 'dexa' }));
  });
});

describe('a choice whose next question is an empty number puts the cursor in it', () => {
  const { fieldAfterChoice } = require('../screens/ProOnboardingScreen');
  const none = { sex: null, height: null, weight: null };
  test.each([
    ['sex, then age', none, { ...none, sex: 'male' }, {}, 'age'],
    ['age already typed', none, { ...none, sex: 'male' }, { age: '30' }, null],
    ['feet and inches', none, { ...none, height: 'imperial' }, {}, 'heightFt'],
    ['centimetres', none, { ...none, height: 'metric' }, {}, 'heightCm'],
    ['stone', none, { ...none, weight: 'st' }, {}, 'bodyWeightSt'],
    ['kilograms', none, { ...none, weight: 'kg' }, {}, 'bodyWeight'],
    ['nothing changed', { ...none, sex: 'male' }, { ...none, sex: 'male' }, {}, null],
  ])('%s', (_name, was, now, values, expected) => {
    expect(fieldAfterChoice(was, now, values)).toBe(expected);
  });
});

// Emulator pass, 2026-12-23: going back to "Your starting details" raised the keyboard over a name already typed.
describe('the name box takes the cursor on arrival only while it is empty', () => {
  const { shouldFocusNameOnArrival } = require('../screens/ProOnboardingScreen');
  test.each([
    ['first arrival, nothing typed', { step: 2, hideNameField: false, firstName: '' }, true],
    ['only spaces typed', { step: 2, hideNameField: false, firstName: '   ' }, true],
    ['back from a later step with a name', { step: 2, hideNameField: false, firstName: 'Sam' }, false],
    ['the box is not shown (Apple sign-in)', { step: 2, hideNameField: true, firstName: '' }, false],
    ['another step', { step: 3, hideNameField: false, firstName: '' }, false],
  ])('%s', (_name, input, expected) => {
    expect(shouldFocusNameOnArrival(input)).toBe(expected);
  });
  test('the screen asks the same question when the step draws and again when its timer fires', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'screens', 'ProOnboardingScreen.js'), 'utf8');
    expect((src.match(/shouldFocusNameOnArrival\(\{ step, hideNameField, firstName: nameNowRef\.current \}\)/g) || []).length).toBe(2);
    expect(src).not.toMatch(/setTimeout\(\(\) => nameRef\.current\?\.focus\(\), 350\)/);
  });
});

// Founder order 28 Dec 2026: the injuries step is one question with a Yes and a No, and nothing else on it.
describe('the injuries question is a Yes or a No, and the phone is not asked blind', () => {
  const hosts = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

  test('it shows the question, Yes and No: no Skip, no Finish later, no "Sets:" line', async () => {
    seed({ draft: { step: 6, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      const text = [collectText(tree.toJSON())].flat().join(' ');
      expect(text).toContain('Any injuries or limitations to train around?');
      expect(hosts(tree, 'onboarding-limitations-yes')).toHaveLength(1);
      expect(hosts(tree, 'onboarding-limitations-no')).toHaveLength(1);
      expect(hosts(tree, 'onboarding-finish-later')).toHaveLength(0);
      expect(text).not.toMatch(/Skip|Sets:|Finish later/);
    } finally { unmountTree(tree); }
  });

  test('No goes on to the training focus', async () => {
    seed({ draft: { step: 6, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    try {
      await press(withLabel(tree, 'No injuries or limitations')[0]);
      expect([collectText(tree.toJSON())].flat().join(' ')).toContain('Set your training focus');
    } finally { unmountTree(tree); }
  });

  test('Yes opens Injuries and limitations', async () => {
    seed({ draft: { step: 6, answers: ANSWERS_ALL } });
    const { tree, nav } = await mountWizard();
    try {
      await press(withLabel(tree, 'Yes, set up injuries or limitations')[0]);
      expect(nav.navigate).toHaveBeenCalledWith('HowYouTrain');
    } finally { unmountTree(tree); }
  });

  test('the reminders step shows the notifications it will send, rest alert first', async () => {
    seed({ draft: { step: 8, answers: ANSWERS_ALL } });
    const { tree } = await mountWizard();
    const text = [collectText(tree.toJSON())].flat().join(' ');
    expect(text).toContain('What the notifications look like');
    expect(text.indexOf('Rest done')).toBeGreaterThan(-1);
    expect(text.indexOf('Rest done')).toBeLessThan(text.indexOf('How has your week gone?'));
    expect(text).toContain('Recommended: Sunday');
  });
});
