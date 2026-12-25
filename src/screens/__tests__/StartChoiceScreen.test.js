/**
 * StartChoiceScreen.test.js
 *
 * Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
 * start). Pins: both paths render; "Set up coaching" replaces to
 * ProOnboarding; each quick-start button saves coachingDeferred, sets the
 * landing tab and open route, then completes first run, in that order; a
 * double tap runs once; a failure logs and toasts without completing first
 * run; an existing draft replaces to ProOnboarding. Plus source guards: no em
 * dash or billing words in the screen, and PlansScreen consumes postSetupOpen
 * once.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

const mockToastShow = jest.fn();
const mockLoadDraft = jest.fn();
const mockLogError = jest.fn();
const mockCalls = [];
let mockStore;

jest.mock('../../store/useAppStore', () => {
  const fn = (sel) => sel(mockStore);
  fn.getState = () => mockStore;
  return { __esModule: true, default: fn };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../lib/errorLog', () => ({ logError: (...a) => mockLogError(...a) }));
jest.mock('../../lib/proOnboardingDraft', () => ({ loadDraft: (...a) => mockLoadDraft(...a) }));
let mockInChallenge = false;
const mockHasFlag = jest.fn(async () => mockInChallenge);
jest.mock('../../lib/challenges/pending', () => ({ hasChallengeActiveFlag: (...a) => mockHasFlag(...a) }));
jest.mock('../../components/BrandMark', () => ({ VolyumeIcon: () => null }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), error: jest.fn() }));
jest.mock('../../components/Button', () => (props) => {
  const React = require('react');
  return React.createElement('Button', props);
});

const StartChoiceScreen = require('../StartChoiceScreen').default;

const navigation = { replace: jest.fn(), navigate: jest.fn() };

function byId(root, id) {
  return root.findAll((n) => n.props && n.props.testID === id && n.props.onPress)[0];
}

async function choose(r, key) {
  await act(async () => { byId(r.root, `start-choice-${key}`).props.onPress(); });
}

async function cont(r) {
  await act(async () => { await byId(r.root, 'start-choice-continue').props.onPress(); });
}

async function mount(route) {
  let r;
  await act(async () => { r = create(<StartChoiceScreen navigation={navigation} route={route} />); });
  return r;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockLoadDraft.mockResolvedValue(null);
  mockStore = {
    user: { id: 'u1' },
    userProfile: { name: 'A' },
    saveLocalProfile: jest.fn(async (...a) => { mockCalls.push(['save', ...a]); }),
    setPostSetupLanding: jest.fn((v) => mockCalls.push(['landing', v])),
    setPostSetupOpen: jest.fn((v) => mockCalls.push(['open', v])),
    completeFirstRun: jest.fn(async () => { mockCalls.push(['complete']); }),
  };
});

describe('StartChoiceScreen', () => {
  // Re-pinned 2026-12-20: usability round one (F4-3): four ways to start, "Set up coaching" preselected so Continue works at once.
  it('offers four ways to start, with "Set up coaching" preselected', async () => {
    const r = await mount();
    ['library', 'builder', 'track'].forEach((k) => {
      expect(byId(r.root, `start-choice-${k}`).props.accessibilityState).toEqual({ selected: false });
    });
    expect(byId(r.root, 'start-choice-coaching').props.accessibilityState).toEqual({ selected: true });
    const btn = r.root.findAll((n) => n.props?.testID === 'start-choice-continue' && n.props?.title === 'Continue')[0];
    expect(btn.props.disabled).toBe(false);
  });

  it('Continue straight away goes to the coaching setup', async () => {
    const r = await mount();
    await cont(r);
    expect(navigation.replace).toHaveBeenCalledWith('ProOnboarding');
    expect(mockStore.completeFirstRun).not.toHaveBeenCalled();
  });

  it('"Just track food and weight" is the last card and finishes first run on Today with startChoice track', async () => {
    const r = await mount();
    const keys = r.root.findAll((n) => /^start-choice-(coaching|library|builder|track)$/.test(n.props?.testID || '') && n.props.accessibilityRole === 'radio').map((n) => n.props.testID);
    expect(keys[keys.length - 1]).toBe('start-choice-track');
    await choose(r, 'track');
    await cont(r);
    expect(mockCalls).toEqual([
      ['save', 'u1', { name: 'A', startChoice: 'track', coachingDeferred: true }],
      ['landing', 'HomeTab'],
      ['complete'],
    ]);
  });

  it('choosing a card marks it selected and makes Continue live', async () => {
    const r = await mount();
    await choose(r, 'library');
    expect(byId(r.root, 'start-choice-library').props.accessibilityState).toEqual({ selected: true });
    expect(byId(r.root, 'start-choice-coaching').props.accessibilityState).toEqual({ selected: false });
    const btn = r.root.findAll((n) => n.props?.testID === 'start-choice-continue' && n.props?.title === 'Continue')[0];
    expect(btn.props.disabled).toBe(false);
  });

  it('coaching then Continue replaces to ProOnboarding', async () => {
    const r = await mount();
    await choose(r, 'coaching');
    await cont(r);
    expect(navigation.replace).toHaveBeenCalledWith('ProOnboarding');
  });

  it.each([
    ['library', 'PlanLibrary'],
    ['builder', 'ManualBuilder'],
  ])('%s then Continue saves, sets landing and route, then completes first run', async (key, route) => {
    const r = await mount();
    await choose(r, key);
    await cont(r);
    expect(mockCalls).toEqual([
      ['save', 'u1', { name: 'A', coachingDeferred: true }],
      ['landing', 'PlansTab'],
      ['open', route],
      ['complete'],
    ]);
  });

  it('a double tap runs once', async () => {
    const r = await mount();
    await choose(r, 'builder');
    const b = byId(r.root, 'start-choice-continue');
    await act(async () => { await Promise.all([b.props.onPress(), b.props.onPress()]); });
    expect(mockStore.completeFirstRun).toHaveBeenCalledTimes(1);
  });

  it('a failure logs and toasts and does not complete first run', async () => {
    mockStore.saveLocalProfile = jest.fn().mockRejectedValue(new Error('boom'));
    const r = await mount();
    await choose(r, 'builder');
    await cont(r);
    expect(mockLogError).toHaveBeenCalledWith('StartChoiceScreen.quickStart', expect.any(Error));
    expect(mockToastShow).toHaveBeenCalled();
    expect(mockStore.completeFirstRun).not.toHaveBeenCalled();
  });

  it('a challenge entrant reads that coaching adds points; nobody else does', async () => {
    // The row is a shared Press, which names itself through `label` (LOC-870).
    const descOf = (r) => { const p = byId(r.root, 'start-choice-coaching').props; return p.label ?? p.accessibilityLabel; };
    mockInChallenge = false;
    expect(descOf(await mount())).not.toContain('In the challenge');
    mockInChallenge = true;
    expect(descOf(await mount())).toContain('In the challenge, coaching adds up to 20 more points.');
    // The flag is kept per person: it is read for the signed-in user only.
    expect(mockHasFlag).toHaveBeenCalledWith('u1');
    mockInChallenge = false;
  });

  // LOC-877 (F-404, owner decision 11 Dec 2026): a draft no longer replaces the
  // screen. The three-way choice always shows, with a resume action when a draft
  // with answers exists.
  it('an existing draft shows the choice and a resume action, and does not redirect', async () => {
    mockLoadDraft.mockResolvedValue({ step: 3, answers: { goal: 'cut' } });
    const r = await mount();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(byId(r.root, 'start-choice-coaching')).toBeTruthy();
    expect(byId(r.root, 'start-choice-library')).toBeTruthy();
    expect(byId(r.root, 'start-choice-builder')).toBeTruthy();
    await act(async () => { byId(r.root, 'start-choice-resume').props.onPress(); });
    expect(navigation.replace).toHaveBeenCalledWith('ProOnboarding');
  });

  it('with no draft (or a draft with no answers) there is no resume action', async () => {
    mockLoadDraft.mockResolvedValue(null);
    const none = await mount();
    expect(byId(none.root, 'start-choice-resume')).toBeUndefined();
    mockLoadDraft.mockResolvedValue({ step: 1, answers: {} });
    const empty = await mount();
    expect(byId(empty.root, 'start-choice-resume')).toBeUndefined();
  });

  // LOC-870 (F-030): step 2 of the wizard has a Back that returns here with
  // `revisit`. It never loops: nothing redirects any more.
  it('arriving from the wizard (revisit) shows the choice, the draft kept and offered', async () => {
    mockLoadDraft.mockResolvedValue({ step: 2, answers: { sex: 'male' } });
    const r = await mount({ params: { revisit: true } });
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(byId(r.root, 'start-choice-coaching')).toBeTruthy();
    expect(byId(r.root, 'start-choice-resume')).toBeTruthy();
    // Choosing coaching again goes back into the wizard, which restores the draft.
    await choose(r, 'coaching');
    await cont(r);
    expect(navigation.replace).toHaveBeenCalledWith('ProOnboarding');
  });
});

describe('source guards', () => {
  const src = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

  it('screen copy has no em dash or billing words', () => {
    const s = src('screens/StartChoiceScreen.js');
    expect(s).not.toMatch(/—/);
    expect(s).not.toMatch(/trial|\bPro\b|upgrade|price|£/i);
  });

  it('PlansScreen consumes postSetupOpen once, then navigates', () => {
    const s = src('screens/PlansScreen.js');
    const read = s.indexOf('useAppStore.getState().postSetupOpen');
    const clear = s.indexOf('setPostSetupOpen(null)', read);
    const nav = s.indexOf('navigation.navigate(openRoute)', clear);
    expect(read).toBeGreaterThan(-1);
    expect(clear).toBeGreaterThan(read);
    expect(nav).toBeGreaterThan(clear);
  });

  it('StartChoice is the first screen in ProOnboardingStack', () => {
    const s = src('navigation/RootNavigator.js');
    const body = s.slice(s.indexOf('function ProOnboardingStack()'));
    expect(body.indexOf('name="StartChoice"')).toBeGreaterThan(-1);
    expect(body.indexOf('name="StartChoice"')).toBeLessThan(body.indexOf('name="ProOnboarding"'));
  });
});

// RE-WRITTEN (LOC-870, F-030 and the design-system sweep). This block used to
// pin that this screen copied the wizard's LOCAL style values character for
// character (`t.type.h2`, a `primaryBtn` style block, a bordered option row
// with `borderWidth: 1.5`, a pill Recommended badge). Those local values are
// exactly what the design system retires (local button styles, a bordered
// container, a pill, `type.caption*`), so copying them is now the defect. The
// founder's rule it protects, "MATCH WHAT IS USED EVERYWHERE", is kept in its
// stronger form: both screens read the SAME shared parts, which this block pins.
describe('matches the onboarding wizard (founder 2026-10-19: match what is used everywhere)', () => {
  const SRC = fs.readFileSync(path.join(__dirname, '../StartChoiceScreen.js'), 'utf8');
  const WIZ = fs.readFileSync(path.join(__dirname, '../ProOnboardingScreen.js'), 'utf8');
  const style = (src, name) => ((src.match(new RegExp(`\\n {2,4}${name}: (\\{[^}]*\\})`)) || [])[1] || '')
    .replace(/\s+/g, ' ').replace(/,\s*\}/, ' }');

  it('the step title is the wizard title role (pageTitle), not a local size', () => {
    expect(SRC).toMatch(/<Type role="pageTitle"/);
    expect(WIZ).toMatch(/<Type role="pageTitle"/);
    expect(SRC).not.toMatch(/type\.h1|type\.h2/);
  });

  it('the page padding block is the wizard\'s, and the option rows, button and hint are the shared parts', () => {
    // The wizard's scroll block is `flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl,
    // paddingBottom: spacing.xxxl`, with the side re-set live from t.screenPadding. This screen pins Continue in a
    // footer outside the scroll (so the foot needs no clearance), takes the same side from t.screenPadding on
    // both the scroll and the footer, and keeps the wizard's top padding and flexGrow exactly.
    expect(style(WIZ, 'scroll')).not.toBe('');
    expect(style(WIZ, 'scroll')).toContain('flexGrow: 1');
    expect(style(WIZ, 'scroll')).toContain('paddingTop: spacing.xl');
    expect(style(SRC, 'scroll')).toBe('{ flexGrow: 1, paddingTop: spacing.xl, paddingBottom: spacing.xl }');
    expect(style(WIZ, 'scroll')).toContain('paddingHorizontal: t.screenPadding');
    expect(SRC).toMatch(/contentContainerStyle=\{\[styles\.scroll, \{ paddingHorizontal: t\.screenPadding \}\]\}/);
    expect(SRC).toMatch(/<View style=\{\[styles\.cta, \{ paddingHorizontal: t\.screenPadding \}\]\}>/);
    // Continue sits after the ScrollView closes, never inside it.
    expect(SRC.indexOf('</ScrollView>')).toBeGreaterThan(-1);
    expect(SRC.indexOf('title="Continue"')).toBeGreaterThan(SRC.indexOf('</ScrollView>'));
    // Rows are Press with the one selected grammar; no TouchableOpacity, no local button, no pill.
    expect(SRC).toMatch(/<Press\b/);
    expect(SRC).toMatch(/selectedChoice\(t, active/);
    expect(SRC).not.toMatch(/TouchableOpacity|primaryBtn|recBadge|radius\.full|borderWidth/);
    expect(SRC).toMatch(/title="Continue"\s+size="lg"\s+fullWidth\s+trailingIcon="arrow-forward"/);
    expect(SRC).not.toMatch(/variant="emphatic"/);
    const button = SRC.slice(SRC.indexOf('<Button'), SRC.indexOf('/>', SRC.indexOf('<Button')));
    expect(button).not.toMatch(/\bstyle=/);
  });

  it('says coaching is free in a full sentence, nothing redundant or clipped', async () => {
    const r = await mount();
    const text = r.root.findAll((n) => typeof n.props?.children === 'string').map((n) => n.props.children).join(' | ');
    expect(text).toContain('Coaching is free, like everything else in Volyume. You can change your mind later.');
    expect(SRC).not.toMatch(/no card|card details|no trial|no subscription|never sold|sell your data|all of it/i);
  });
});

test('history from another app is one quiet action that opens Import and chooses nothing', async () => {
  mockStore = { user: { id: 'u1' } };
  mockLoadDraft.mockResolvedValue(null);
  let r;
  await act(async () => { r = create(<StartChoiceScreen navigation={navigation} route={{}} />); });
  navigation.replace.mockClear();
  await act(async () => { byId(r.root, 'start-choice-import').props.onPress(); });
  expect(navigation.navigate).toHaveBeenCalledWith('Import');
  expect(navigation.replace).not.toHaveBeenCalled();
});
