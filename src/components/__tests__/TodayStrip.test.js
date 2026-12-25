/**
 * TodayStrip tests (COMP-027 Part B).
 *
 * The top Home strip is weight-only. These tests cover the weight states and
 * guard against cardio, meal, or step shortcuts returning to this slot.
 */
import { create, act } from 'react-test-renderer';
import fs from 'fs';
import path from 'path';

jest.mock('../../lib/database', () => ({}));
jest.mock('../Sparkline', () => 'Sparkline');
// D214 addendum 4: the quick entry's plausibility prompt goes through appAlert.
jest.mock('../AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const mockShould = jest.fn();
const mockSnooze = jest.fn();
const mockTurnOn = jest.fn();
jest.mock('../../lib/weighInReminderOffer', () => ({
  shouldOfferWeighInReminder: (...a) => mockShould(...a),
  snoozeWeighInOffer: (...a) => mockSnooze(...a),
  turnOnWeighInReminder: (...a) => mockTurnOn(...a),
}));

import TodayStrip from '../TodayStrip';
import BottomSheet from '../BottomSheet';
import { appAlert } from '../AppAlert';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'TodayStrip.js'), 'utf8');

let lastTree = null;
async function render(props = {}) {
  let tree;
  await act(async () => {
    tree = create(<TodayStrip bwu="kg" onLogWeight={() => {}} {...props} />);
  });
  lastTree = tree;
  return tree;
}

function json(tree) { return JSON.stringify(tree.toJSON()); }
function findByLabel(tree, label) {
  return tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
}

beforeEach(() => { mockShould.mockResolvedValue(false); });

afterEach(() => {
  if (lastTree) { act(() => { lastTree.unmount(); }); lastTree = null; }
  jest.clearAllMocks();
});

const kgBox = (tree) => tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];

describe('weight cell', () => {
  // LOC-869 (F-093): the logged row used to be a tap to the trend with a long
  // press to edit (and Home stopped drawing it once the weight was in, so a
  // fat-fingered reading was four taps away on Body metrics). It now stays, with
  // its own visible Edit; the trend is one tap away under "View progress".
  test('logged: the row stays with the value, no sparkline, and its own Edit', async () => {
    const tree = await render({ todayWeight: 82.4 });
    expect(json(tree)).toContain('Morning weight');
    expect(json(tree)).toContain('82.4 kg');
    expect(json(tree)).not.toContain('Sparkline');
    expect(findByLabel(tree, 'Edit morning weight, 82.4 kg')).toBeTruthy();
  });

  test('logged: Edit opens the sheet with today\'s own reading in it, and closing it saves nothing', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: 82.4, onLogWeight });
    act(() => findByLabel(tree, 'Edit morning weight, 82.4 kg').props.onPress());
    expect(kgBox(tree).props.value).toBe('82.4');
    expect(findByLabel(tree, 'Save weight')).toBeTruthy();
    act(() => tree.root.findByType(BottomSheet).props.onClose());
    expect(findByLabel(tree, 'Save weight')).toBeFalsy();
    expect(findByLabel(tree, 'Edit morning weight, 82.4 kg')).toBeTruthy();
    expect(onLogWeight).not.toHaveBeenCalled();
  });

  test('logged: a corrected weight is saved through the same handler', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: 182, onLogWeight, lastWeighInKg: 82 });
    act(() => findByLabel(tree, 'Edit morning weight, 182 kg').props.onPress());
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    act(() => input.props.onChangeText('82.4'));
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledWith(82.4);
  });

  test('logged under a withhold (calm mode, an open flag, a failed read): no figure on the row, and Edit opens an empty box', async () => {
    const tree = await render({ todayWeight: 82.4, withholdFigures: true });
    expect(json(tree)).toContain('Logged today');
    expect(json(tree)).not.toContain('82.4');
    const edit = findByLabel(tree, 'Edit morning weight');
    expect(edit).toBeTruthy();
    expect(edit.props.accessibilityLabel).not.toMatch(/\d/);
    act(() => edit.props.onPress());
    expect(kgBox(tree).props.value).toBe('');
    expect(json(tree)).not.toContain('82.4');
  });

  test('the row no longer has a trend door of its own (the trend lives under View progress)', async () => {
    const tree = await render({ todayWeight: 82.4, onOpenTrend: jest.fn() });
    expect(tree.root.findAll((n) => n.props.accessibilityLabel?.includes('Tap to see your trend')).length).toBe(0);
  });

  test('stone and pounds: two digits of stone move the cursor to the pounds box, and the whole reading saves', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ bwu: 'st', todayWeight: null, onLogWeight });
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    const focus = jest.fn();
    const pounds = tree.root.findAll((n) => n.props.accessibilityLabel === 'Morning weight remaining pounds' && 'value' in n.props)[0];
    expect(pounds).toBeTruthy();
    const stone = tree.root.findAll((n) => n.props.accessibilityLabel === 'Morning weight in stones' && typeof n.props.onChangeText === 'function')[0];
    expect(stone.props.maxLength).toBe(2);
    act(() => stone.props.onChangeText('1'));
    act(() => stone.props.onChangeText('12'));
    expect(json(tree)).toContain('"value":"12"');
    expect(focus).not.toHaveBeenCalled(); // (the host ref in this renderer is not focusable; the source guard below pins the advance)
    act(() => pounds.props.onChangeText('7'));
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledTimes(1);
    expect(onLogWeight.mock.calls[0][0]).toBeCloseTo(12 * 6.35029 + 7 * 0.453592, 1);
  });

  test('source: the stone box hands focus to the pounds box at two digits', () => {
    expect(SOURCE).toMatch(/if \(digits\.length >= 2\) poundsRef\.current\?\.focus\?\.\(\)/);
    expect(SOURCE).toMatch(/ref=\{poundsRef\}/);
  });

  test('no log: compact weight prompt, not auto-expanded', async () => {
    const tree = await render({ todayWeight: null, lastWeightKg: 80 });
    expect(json(tree)).toContain('Morning weight');
    expect(findByLabel(tree, 'Log morning weight')).toBeTruthy();
    expect(findByLabel(tree, 'Morning weight in stones')).toBeFalsy();
  });

  test('empty weight prompt uses neutral contained chrome, not an amber text link', () => {
    // R9/D70 (design-cohesion sweep, 2026-07-11): the hand-rolled
    // metricAction/metricActionText fill+ink pair (asserted here up to
    // 2026-07-11) was converted onto the shared <Button variant="primary">
    // primitive per docs/remediation-2026-07-11/FOOD-DESIGN-STANDARD.md
    // section 4. The RULE this test pins is UNCHANGED -- a contained solid
    // action, never a bare amber text link -- Button's primary variant IS
    // that solid primaryFill/onPrimary treatment (Button.js:53), just
    // expressed through the shared primitive instead of a bespoke style
    // block, so there is no longer a static metricActionText to assert
    // byte-for-byte.
    expect(SOURCE).toContain('metricRow: {');
    expect(SOURCE).toContain('metricIcon: {');
    expect(SOURCE).toContain('metricAction: {');
    expect(SOURCE).toContain('borderColor: colors.border');
    expect(SOURCE).toContain('backgroundColor: colors.surface2');
    // C5-P37-01 (D96): the Log button dropped from primary to secondary so
    // the session hero owns Home's single primary action. The law this pin
    // holds is unchanged - contained button chrome, never an amber text
    // link - and secondary is contained chrome.
    expect(SOURCE).toMatch(/variant="secondary"[\s\S]{0,300}title="Log"/);
    expect(SOURCE).toContain('logPrompt: { ...type.label, color: colors.textPrimary }');
    expect(SOURCE).not.toContain('emptyLogBox: {');
    expect(SOURCE).not.toContain('logPrompt: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.primary }');
  });

  test('tapping weight opens input; submitting calls onLogWeight with parsed kg', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: null, onLogWeight });
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    act(() => input.props.onChangeText('80'));
    // The new look (LOC-742 Step 4): the entry's one action is "Save weight".
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledWith(80);
  });
});

describe('R2 radius cohesion (2026-07-11)', () => {
  // Lead-ruled one-liner: the "Logged" pill joins the pill/chip/badge class at
  // radius.full (FOOD-DESIGN-STANDARD.md section 4). The strip's OTHER inner sm
  // radii (metricIcon/weightField/logBtn) are a recorded density decision and
  // deliberately stay radius.sm; pinned here so neither side drifts.
  test('loggedPill is a full-radius badge; density-exception radii stay sm', () => {
    expect(SOURCE).toMatch(/loggedPill:\s*\{[\s\S]*?borderRadius:\s*radius\.full/);
    expect(SOURCE).toMatch(/metricIcon:\s*\{[\s\S]*?borderRadius:\s*radius\.sm/);
    expect(SOURCE).toMatch(/weightField:\s*\{[\s\S]*?borderRadius:\s*radius\.sm/);
    expect(SOURCE).toMatch(/logBtn:\s*\{[\s\S]*?borderRadius:\s*radius\.sm/);
  });
});

describe('no first-time weight sentence (LOC-855 ruling Q4, R232)', () => {
  test('the empty state never explains how to weigh, whatever the history', async () => {
    const tree = await render({ todayWeight: null });
    expect(json(tree)).not.toContain('each reading is comparable');
    expect(json(tree)).not.toContain('Before breakfast');
    expect(json(tree)).toContain('Morning weight');
    expect(json(tree)).toContain('Not logged today');
    expect(findByLabel(tree, 'Log morning weight')).toBeTruthy();
  });

  test('the logged state shows no tutorial line either', async () => {
    const tree = await render({ todayWeight: 82.4 });
    expect(json(tree)).not.toContain('each reading is comparable');
  });
});

describe('weight-only top slot', () => {
  test('does not render cardio, meal or step shortcuts', async () => {
    const tree = await render({ todayWeight: 80 });
    const txt = json(tree);
    expect(txt).toContain('Morning weight');
    expect(txt).not.toContain('CARDIO');
    expect(txt).not.toContain('MEAL');
    expect(txt).not.toContain('STEPS');
    expect(findByLabel(tree, 'Log cardio')).toBeFalsy();
    expect(findByLabel(tree, 'Log food')).toBeFalsy();
  });
});

// ─── D214 addendum 4 (Body metrics, lane 7): the quick entry's floor and plausibility prompt ──────
// Spec docs/audit/progress-recovery-consistency-audit-2026-10-01/
// 04-BODY-METRICS-AUDIT-AND-SPEC.md section 3 item 3: "the same check on Home's
// quick entry, which also gains the form's 20 kg floor" (BM-40: 28.4 kg was
// accepted, the gate was `0 < kg <= 300`). The strip owns the draft, so the
// prompt comes BEFORE the draft is cleared: a person who cancels keeps what
// they typed. TodayStrip.inputFocusStability.test.js still pins that no
// component is declared inside a render.
describe('quick entry: the 20 kg floor and the plausibility prompt (BM-40)', () => {
  async function type(tree, value) {
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    act(() => input.props.onChangeText(value));
    return input;
  }
  // The new look: the entry's one action is "Save weight"; the same submit path, floor and prompt.
  const submit = (tree) => act(() => findByLabel(tree, 'Save weight').props.onPress());

  test('the form\'s floor: under 20 kg is not logged, 20 kg is', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: null, onLogWeight });
    await type(tree, '19.9');
    submit(tree);
    expect(onLogWeight).not.toHaveBeenCalled();
    // Said, never swallowed (lane 7 review S10): the form's own words.
    expect(appAlert).toHaveBeenCalledWith('Is that weight right?', expect.stringMatching(/looks off/));
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    act(() => input.props.onChangeText('20'));
    submit(tree);
    expect(onLogWeight).toHaveBeenCalledWith(20);
  });

  test('a weight 54 kg from the last weigh-in asks first, in the spec\'s words, and logs nothing yet', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: null, onLogWeight, lastWeighInKg: 82.4 });
    await type(tree, '28.4');
    submit(tree);
    expect(onLogWeight).not.toHaveBeenCalled();
    expect(appAlert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = appAlert.mock.calls[0];
    expect(title).toBe('Check this weigh-in');
    expect(message).toBe('That is 54 kg below your last weigh-in of 82.4 kg. Save it anyway?');
    expect(buttons.map((b) => b.text)).toEqual(['Change it', 'Save anyway']);
    expect(buttons[0].style).toBe('cancel');
    // the draft is still in the field: the person can change it
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    expect(input.props.value).toBe('28.4');
    // "Save anyway" logs what was typed
    act(() => buttons[1].onPress());
    expect(onLogWeight).toHaveBeenCalledWith(28.4);
  });

  test('"Change it" logs nothing and keeps the draft', async () => {
    const onLogWeight = jest.fn();
    const tree = await render({ todayWeight: null, onLogWeight, lastWeighInKg: 82.4 });
    await type(tree, '90');
    submit(tree);
    const [, , buttons] = appAlert.mock.calls[0];
    expect(appAlert.mock.calls[0][1]).toBe('That is 7.6 kg above your last weigh-in of 82.4 kg. Save it anyway?');
    act(() => buttons[0].onPress?.());
    expect(onLogWeight).not.toHaveBeenCalled();
  });

  test('a plausible weight, or no last weigh-in, or only a prefill, never asks', async () => {
    const a = jest.fn();
    let tree = await render({ todayWeight: null, onLogWeight: a, lastWeighInKg: 82.4 });
    await type(tree, '82.9');
    submit(tree);
    expect(a).toHaveBeenCalledWith(82.9);
    act(() => { tree.unmount(); lastTree = null; });

    const b = jest.fn();
    tree = await render({ todayWeight: null, onLogWeight: b, lastWeighInKg: null });
    await type(tree, '60');
    submit(tree);
    expect(b).toHaveBeenCalledWith(60);
    act(() => { tree.unmount(); lastTree = null; });

    // lastWeightKg alone is the prefill (it may be the profile's setup weight): it never calls itself "your last weigh-in"
    const c = jest.fn();
    tree = await render({ todayWeight: null, onLogWeight: c, lastWeightKg: 82.4 });
    await type(tree, '60');
    submit(tree);
    expect(c).toHaveBeenCalledWith(60);
    expect(appAlert).not.toHaveBeenCalled();
  });

  test('a stone reader reads stones and pounds in the sentence', async () => {
    const tree = await render({ bwu: 'st', todayWeight: null, lastWeighInKg: 82.4 });
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    const st = tree.root.findAll((n) => n.props.accessibilityLabel === 'Morning weight in stones' && typeof n.props.onChangeText === 'function')[0];
    const lbs = tree.root.findAll((n) => n.props.accessibilityLabel === 'Morning weight remaining pounds' && typeof n.props.onChangeText === 'function')[0];
    act(() => st.props.onChangeText('9'));
    act(() => lbs.props.onChangeText('0'));
    submit(tree);
    expect(appAlert.mock.calls[0][1]).toBe('That is 3 st 13.5 lb below your last weigh-in of 12 st 13.5 lb. Save it anyway?');
  });

  test('Home\'s handler holds the same floor, and hands the strip the last REAL weigh-in only', () => {
    const home = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'HomeScreen.js'), 'utf8');
    expect(home).toMatch(/import \{ BODY_WEIGHT_MIN_KG, BODY_WEIGHT_MAX_KG, BODY_WEIGHT_RANGE_MESSAGE \} from '\.\.\/lib\/bodyMetricValidate';/); // the form's own ceiling too (closing review); the range message is said, never swallowed
    expect(home).toMatch(/weightKg < BODY_WEIGHT_MIN_KG \|\| weightKg > BODY_WEIGHT_MAX_KG\) \{\s*\n[^\n]*\n\s*appAlert\('Is that weight right\?', BODY_WEIGHT_RANGE_MESSAGE\);\s*\n\s*return;/);
    expect(home).toMatch(/lastWeighInKg=\{recentWeights\.length \? recentWeights\[recentWeights\.length - 1\] : null\}/);
    // the prefill keeps its own prop; the profile's setup weight is never "your last weigh-in"
    expect(home).toMatch(/lastWeightKg=\{recentWeights\.length \? recentWeights\[recentWeights\.length - 1\] : \(userProfile\?\.weightKg \?\? null\)\}/);
  });

  test('the strip shares the rule and the floor with the form, from the one module', () => {
    expect(SOURCE).toMatch(/BODY_WEIGHT_MIN_KG, BODY_WEIGHT_MAX_KG, BODY_WEIGHT_RANGE_MESSAGE, weighInPlausibility, plausibilityMessage,\n\} from '\.\.\/lib\/bodyMetricValidate';/);
    expect(SOURCE).toMatch(/kg < BODY_WEIGHT_MIN_KG \|\| kg > BODY_WEIGHT_MAX_KG/);
    expect(SOURCE).toMatch(/weighInPlausibility\(kg, lastWeighInKg\)\.implausible/);
  });
});

// D214 addendum 7 (lane 7 open question 14): under Home's own withhold the
// strip passes withholdFigures, and the shared sentence then names no figure.
describe('TodayStrip plausibility prompt under a withhold', () => {
  const { plausibilityMessage: msg } = require('../../lib/bodyMetricValidate');
  test('the withheld sentence carries no digit', () => {
    expect(msg({ kg: 28.4, lastKg: 82.4, bwu: 'st', withholdFigures: true })).not.toMatch(/\d/);
  });
  test('the strip forwards withholdFigures into the prompt (source)', () => {
    const fs2 = require('fs'); const path2 = require('path');
    const src = fs2.readFileSync(path2.join(__dirname, '..', 'TodayStrip.js'), 'utf8');
    expect(src).toMatch(/plausibilityMessage\(\{ kg, lastKg: lastWeighInKg, bwu, withholdFigures \}\)/);
    const home = fs2.readFileSync(path2.join(__dirname, '..', '..', 'screens', 'HomeScreen.js'), 'utf8');
    expect(home).toMatch(/withholdFigures=\{firstReviewFacts\?\.edFlagOpen !== false\}/);
  });
});

// D228 item 2, tier c (founder 2026-10-15): under an open flag the box opens
// EMPTY instead of carrying the last weight in. Home hands the strip
// prefillLastWeight; the default is true so any other caller is unchanged.
describe('TodayStrip prefill of the last weight under the safety state (D228 item 2, tier c)', () => {
  const { deriveSafetyState, SAFETY_STATE_UNKNOWN, withholdsWeightFigures } = require('../../lib/safetyState');

  async function open(props = {}) {
    const tree = await render({ todayWeight: null, lastWeightKg: 80, ...props });
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    return tree;
  }

  test('the prop is omitted (every other caller): the last weight is in the box, as before', async () => {
    expect(kgBox(await open()).props.value).toBe('80');
  });

  test('prefillLastWeight true (Home, not suppressed): the last weight is in the box', async () => {
    expect(kgBox(await open({ prefillLastWeight: true })).props.value).toBe('80');
  });

  test('prefillLastWeight false (Home, suppressed): the box opens empty, in every body-weight unit', async () => {
    expect(kgBox(await open({ prefillLastWeight: false })).props.value).toBe('');
    act(() => { lastTree.unmount(); lastTree = null; });
    const lbs = await open({ prefillLastWeight: false, bwu: 'lbs' });
    expect(lbs.root.findAll((n) => n.props.placeholder === 'lb' && typeof n.props.onChangeText === 'function')[0].props.value).toBe('');
    act(() => { lastTree.unmount(); lastTree = null; });
    const st = await open({ prefillLastWeight: false, bwu: 'st' });
    const field = (label) => st.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function')[0];
    expect(field('Morning weight in stones').props.value).toBe('');
    expect(field('Morning weight remaining pounds').props.value).toBe('');
  });

  test('an empty box still logs what the person types', async () => {
    const onLogWeight = jest.fn();
    const tree = await open({ prefillLastWeight: false, onLogWeight });
    act(() => kgBox(tree).props.onChangeText('81.2'));
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledWith(81.2);
  });

  test('the withhold is about the LAST weight: editing today\'s own entry still shows it', async () => {
    const tree = await render({ todayWeight: 82.4, lastWeightKg: 80, prefillLastWeight: false });
    act(() => findByLabel(tree, 'Edit morning weight, 82.4 kg').props.onPress());
    expect(kgBox(tree).props.value).toBe('82.4');
  });

  test('Home\'s hand-off: not flagged prefills, calm alone included; an open flag, a failed read, the unknown state and no facts do not', () => {
    // The FLAG tier (D228 item 2, tier c; the lead's ruling at landing): the
    // last weight is a figure, and calm keeps its figures, so Home passes
    // withholdsWeightFigures(safety), not its broader prompt formula.
    const prop = (facts) => facts?.weightFiguresWithheld === false; // the expression Home passes (source-pinned below)
    const factsFor = (s) => ({ weightFiguresWithheld: withholdsWeightFigures(s) });
    expect(prop(factsFor(deriveSafetyState({ mode: 'normal', edFlag: null })))).toBe(true);
    expect(prop(factsFor(deriveSafetyState({ mode: 'calm', edFlag: null })))).toBe(true);
    expect(prop(factsFor(deriveSafetyState({ mode: 'normal', edFlag: { id: 'f' } })))).toBe(false);
    expect(prop(factsFor(deriveSafetyState({ mode: 'normal', edFlag: 'read_failed' })))).toBe(false);
    expect(prop(factsFor(deriveSafetyState({ mode: 'read_failed', edFlag: null })))).toBe(false);
    expect(prop(factsFor(SAFETY_STATE_UNKNOWN))).toBe(false);
    expect(prop(null)).toBe(false); // the loader threw: no facts at all, fail closed
  });

  test('source: Home passes the prop from the same facts as withholdFigures, failing closed; the strip defaults it to true', () => {
    const home = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'HomeScreen.js'), 'utf8');
    expect(home).toMatch(/withholdFigures=\{firstReviewFacts\?\.edFlagOpen !== false\}/);
    expect(home).toMatch(/weightFiguresWithheld: withholdsWeightFigures\(safety\),/);
    expect(home).toMatch(/prefillLastWeight=\{firstReviewFacts\?\.weightFiguresWithheld === false\}/);
    expect(SOURCE).toMatch(/prefillLastWeight = true,/);
    expect(SOURCE).toMatch(/const own = withholdFigures \? null : todayWeight;\s+setDraftFromKg\(own \|\| \(prefillLastWeight \? lastWeightKg : null\)\);/);
  });
});

// F3-1 (N-018, N-019), usability round: the morning weigh-in in one motion.
describe('F3-1 weigh-in sheet: number pad up, replace on type, step, and a day', () => {
  const open = async (props) => {
    const tree = await render({ todayWeight: null, lastWeightKg: 82.4, lastWeighInKg: 82.4, ...props });
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    return tree;
  };

  test('the box is focused on open, selects its prefill, and uses the decimal pad', async () => {
    const tree = await open({});
    const box = kgBox(tree);
    expect(box.props.autoFocus).toBe(true);
    expect(box.props.selectTextOnFocus).toBe(true);
    expect(box.props.keyboardType).toBe('decimal-pad');
    expect(box.props.value).toBe('82.4');
  });

  test('the stone box is the one focused for stones and pounds', async () => {
    const tree = await open({ bwu: 'st' });
    const stone = tree.root.findAll((n) => n.props.accessibilityLabel === 'Morning weight in stones' && typeof n.props.onChangeText === 'function')[0];
    expect(stone.props.autoFocus).toBe(true);
    expect(stone.props.selectTextOnFocus).toBe(true);
    expect(findByLabel(tree, 'Increase weight by 0.1 st')).toBeFalsy();
    expect(tree.root.findAll((n) => String(n.props.accessibilityLabel || '').startsWith('Increase weight')).length).toBe(0);
  });

  test('the reminder path (openWeightSignal) lands in the same focused, prefilled state', async () => {
    const tree = await render({ todayWeight: null, lastWeightKg: 82.4, openWeightSignal: 12345 });
    expect(kgBox(tree).props.autoFocus).toBe(true);
    expect(kgBox(tree).props.value).toBe('82.4');
  });

  test('the stepper steps 0.1 down and up and saves the stepped figure', async () => {
    const onLogWeight = jest.fn();
    const tree = await open({ onLogWeight });
    act(() => findByLabel(tree, 'Increase weight by 0.1 kg').props.onPress());
    expect(kgBox(tree).props.value).toBe('82.5');
    act(() => findByLabel(tree, 'Decrease weight by 0.1 kg').props.onPress());
    act(() => findByLabel(tree, 'Decrease weight by 0.1 kg').props.onPress());
    expect(kgBox(tree).props.value).toBe('82.3');
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledWith(82.3);
  });

  test('under the withhold: no prefill, no stepper', async () => {
    const tree = await open({ withholdFigures: true, prefillLastWeight: false });
    expect(kgBox(tree).props.value).toBe('');
    expect(JSON.stringify(tree.toJSON())).toContain('Enter a weight to save');
    expect(tree.root.findAll((n) => String(n.props.accessibilityLabel || '').startsWith('Increase weight')).length).toBe(0);
  });

  test('Today is the default day and writes as before; Yesterday passes the day offset', async () => {
    const onLogWeight = jest.fn();
    const tree = await open({ onLogWeight });
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenLastCalledWith(82.4);
    act(() => findByLabel(tree, 'Log morning weight').props.onPress());
    const chips = tree.root.findAll((n) => n.props.accessibilityLabel === 'Day of this weigh-in');
    expect(chips.length).toBeGreaterThan(0);
    const seg = tree.root.findAll((n) => n.props.options && n.props.accessibilityLabel === 'Day of this weigh-in')[0];
    act(() => seg.props.onChange(-1));
    expect(json(tree)).toContain("Log yesterday's weight.");
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenLastCalledWith(82.4, { dayOffset: -1 });
  });

  test('Home writes a Yesterday weigh-in at the previous local day and leaves today alone (source)', () => {
    const home = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'HomeScreen.js'), 'utf8');
    expect(home).toMatch(/opts\?\.dayOffset === -1/);
    expect(home).toMatch(/if \(!forYesterday\) setTodayWeight\(weightKg\)/);
    expect(home).toMatch(/logMorningWeight\(user\.id, \{ weightKg, loggedAt \}\)/);
  });
});

/**
 * Lane F4-5 (2026-12-20): the morning weigh-in reminder offer under the weight row.
 * Pins: nothing is shown before a weigh-in is saved; after a save the card is drawn only when the offer's own
 * eligibility (which reads the ED gate) says yes; "Not now" snoozes and hides it; "Turn on reminder" turns the
 * reminder on and hides it; a later withhold removes it at once.
 */
describe('F4-5 morning weigh-in reminder offer', () => {

  let tree; // reminder-offer suite's own tree
  async function mount(props = {}) {
    await act(async () => { tree = create(<TodayStrip bwu="kg" onLogWeight={() => {}} asRows {...props} />); });
  }
  const byLabel = (label) => tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  const card = () => tree.root.findAll((n) => n.props.testID === 'today-weighin-reminder-offer');
  async function saveWeight() {
    await act(async () => { byLabel('Log morning weight').props.onPress(); });
    const input = tree.root.findAll((n) => n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
    await act(async () => { input.props.onChangeText('82.4'); });
    await act(async () => { byLabel('Save weight').props.onPress(); });
  }

  beforeEach(() => { jest.clearAllMocks(); mockShould.mockResolvedValue(true); mockTurnOn.mockResolvedValue(true); });
  afterEach(() => { if (tree) { act(() => tree.unmount()); tree = null; } });

  test('no card before a weigh-in is saved, and the eligibility is not even asked', async () => {
    await mount();
    expect(card()).toHaveLength(0);
    expect(mockShould).not.toHaveBeenCalled();
  });

  test('after a saved weigh-in the card is drawn with its words, and "Not now" snoozes it', async () => {
    await mount();
    await saveWeight();
    expect(mockShould).toHaveBeenCalledTimes(1);
    expect(card().length).toBeGreaterThan(0);
    expect(JSON.stringify(tree.toJSON())).toContain('Get a reminder to weigh in each morning?');
    expect(byLabel('Turn on morning weigh-in reminder')).toBeTruthy();
    await act(async () => { byLabel('Not now').props.onPress(); });
    expect(mockSnooze).toHaveBeenCalledTimes(1);
    expect(card()).toHaveLength(0);
  });

  test('when the offer says no (the ED gate, an earlier ask, a denial) no card is drawn', async () => {
    mockShould.mockResolvedValue(false);
    await mount();
    await saveWeight();
    expect(card()).toHaveLength(0);
  });

  test('"Turn on reminder" turns it on once and the card goes', async () => {
    await mount();
    await saveWeight();
    await act(async () => { byLabel('Turn on morning weigh-in reminder').props.onPress(); });
    expect(mockTurnOn).toHaveBeenCalledTimes(1);
    expect(card()).toHaveLength(0);
  });

  test('a withhold arriving later removes the card at once', async () => {
    await mount();
    await saveWeight();
    expect(card().length).toBeGreaterThan(0);
    await act(async () => { tree.update(<TodayStrip bwu="kg" onLogWeight={() => {}} asRows withholdFigures />); });
    expect(card()).toHaveLength(0);
  });

});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: a logged morning reads "Logged today" with no figure, and Edit opens an empty box that still saves', async () => {
  const useAppStore = require('../../store/useAppStore').default;
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = useAppStore.getState().userProfile;
  const onLogWeight = jest.fn();
  try {
    const tree = await expectNumbersHidden({
      mount: (hideNumbers) => { useAppStore.setState({ userProfile: { ...before, hideNumbers } }); return render({ todayWeight: 82.4, lastWeightKg: 82, onLogWeight }); },
      keeps: ['Logged today'],
    });
    act(() => findByLabel(tree, 'Edit morning weight').props.onPress());
    expect(kgBox(tree).props.value).toBe('');
    act(() => kgBox(tree).props.onChangeText('82.6'));
    act(() => findByLabel(tree, 'Save weight').props.onPress());
    expect(onLogWeight).toHaveBeenCalledWith(82.6);
    // At launch, before the profile is read, this phone's own last-known switch decides.
    useAppStore.setState({ userProfile: null, numbersHiddenLastKnown: true });
    expect(json(await render({ todayWeight: 82.4 }))).not.toContain('82.4');
  } finally { useAppStore.setState({ userProfile: before, numbersHiddenLastKnown: false }); }
});
