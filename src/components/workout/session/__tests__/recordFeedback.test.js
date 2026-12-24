/**
 * recordFeedback (D220 addendum 36, LOC-863, LOC-1016 L2): what the logger says the moment a record is earned.
 *
 * The approved frame draws nothing under the set table for a record (LOC-1016, L2: the "Most reps at 70 kg · 9"
 * line, the pre-set offer and the Share action went with their line); the earning row carries its own
 * "Personal best" marker and the toast names the set. What stays is the feedback, pinned here against the REAL
 * module:
 *   - celebrateRecord (called by the screen the moment a record is earned) announces it as a record and plays the
 *     record haptic ladder; a first lift is announced as the honest first with the light tick and no record
 *     wording; calm mode and reduce-motion keep the light tick;
 *   - recordSetText and toastRecord word the approved toast ("New personal best: 34 kg × 9"): once, never for a
 *     first lift, never under calm mode, never after a failed calm-mode read;
 *   - the module draws nothing: no component, no animation, no glyph map.
 */
jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), prAchieved: jest.fn() }));
jest.mock('../../../../lib/wellbeing', () => ({
  getWellbeingMode: jest.fn(() => Promise.resolve('standard')),
  isCalm: jest.fn((m) => m === 'calm'),
}));

const ReactNative = require('react-native');
const announce = jest.fn();
ReactNative.AccessibilityInfo = {
  announceForAccessibility: announce,
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

const haptics = require('../../../../lib/haptics');
const wellbeing = require('../../../../lib/wellbeing');
const { celebrateRecord } = require('../recordFeedback');

const flush = () => Promise.resolve().then(() => Promise.resolve());

const RECORD = { type: 'heaviest_weight', weight: 72.5, reps: 8, value: 72.5, units: 'kg', label: 'New heaviest weight: 72.5kg × 8 reps', setId: 's2' };
const RECORD_TEXT = 'New heaviest weight \u00B7 72.5\u00A0kg\u2009\u00D7\u20098';
const FIRST = { type: 'first_lift', weight: 70, reps: 8, units: 'kg', setId: 's1' };
const FIRST_TEXT = 'First lift logged \u00B7 70\u00A0kg\u2009\u00D7\u20098';

beforeEach(() => {
  announce.mockClear();
  haptics.selection.mockClear();
  haptics.prAchieved.mockClear();
  wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('standard'));
});

describe('the feedback the moment a record is earned', () => {
  test('celebrateRecord: announced as a record with the PR ladder', async () => {
    celebrateRecord(RECORD, { reduceMotion: false });
    await flush();
    expect(announce).toHaveBeenCalledWith(`Personal record. ${RECORD_TEXT}.`);
    expect(haptics.prAchieved).toHaveBeenCalledTimes(1);
    expect(haptics.selection).not.toHaveBeenCalled();
    const better = { type: '1rm_estimate', weight: 80, reps: 8, value: 95.04, units: 'kg', label: 'New estimated max: 95.0kg', setId: 's3' };
    celebrateRecord(better, { reduceMotion: false });
    await flush();
    expect(announce).toHaveBeenLastCalledWith('Personal record. New estimated max \u00B7 95\u00A0kg.');
    expect(haptics.prAchieved).toHaveBeenCalledTimes(2);
  });

  test('a first lift is the honest first: light tick, no record wording', async () => {
    celebrateRecord(FIRST, { reduceMotion: false });
    await flush();
    // The opening is said once: the record words already start with it.
    expect(announce).toHaveBeenCalledWith(`${FIRST_TEXT.replace(' \u00B7 ', '. ')}.`);
    expect(announce.mock.calls.join(' ')).not.toMatch(/record/i);
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
  });

  test('calm mode and reduce-motion keep the light tick for a real record', async () => {
    wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('calm'));
    celebrateRecord(RECORD, { reduceMotion: false });
    await flush();
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    haptics.selection.mockClear();
    wellbeing.getWellbeingMode.mockClear();
    wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('standard'));
    celebrateRecord(RECORD, { reduceMotion: true });
    await flush();
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    expect(wellbeing.getWellbeingMode).not.toHaveBeenCalled();
  });

  test('nothing without a record', () => {
    celebrateRecord(null);
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('the module draws nothing (LOC-1016, L2)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'recordFeedback.js'), 'utf8');
  const exportsOf = require('../recordFeedback');

  test('no component, no animation, no glyph map', () => {
    expect(exportsOf.default).toBeUndefined();
    expect(Object.keys(exportsOf).sort()).toEqual(['celebrateRecord', 'recordBeatsText', 'recordLinesWithBefore', 'recordSetText', 'recordText', 'recordTexts', 'recordWasText', 'recordsOf', 'toastRecord', 'withSetRecords']);
    expect(src).not.toMatch(/Animated|Easing|StyleSheet|recordGlyph|volyume-record-line|RecordLine\b/);
  });
});

// LOC-863 (review of piece 6): the approved personal-best moment, "New personal best: 34 kg × 9".
describe('the personal-best toast', () => {
  const { recordSetText, toastRecord } = require('../recordFeedback');
  const tick = () => new Promise((r) => setImmediate(r));
  const HEAVIEST = { type: 'heaviest_weight', weight: 34, reps: 9, units: 'kg' };

  test('the set is worded as the approved toast words it; an estimated max names itself', () => {
    // The set comes from the one producer (kgByReps): no-break space before the unit, thin spaces round the cross.
    expect(recordSetText(HEAVIEST)).toBe('34\u00A0kg\u2009\u00D7\u20099');
    expect(recordSetText({ type: '1rm_estimate', value: 129.4, units: 'kg' })).toBe('129.4\u00A0kg estimated max');
    expect(recordSetText(null)).toBe('');
    expect(recordSetText({ type: 'heaviest_weight' })).toBe('');
  });

  test('a real record shows "New personal best: ..." once', async () => {
    const show = jest.fn();
    toastRecord(HEAVIEST, show);
    await tick();
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0][0]).toBe('New personal best: 34\u00A0kg\u2009\u00D7\u20099');
  });

  test('it says what was beaten, in the figure that was beaten', async () => {
    const said = async (record) => { const show = jest.fn(); toastRecord({ units: 'kg', ...record }, show); await tick(); return show.mock.calls[0][0].replace(/[\u00A0\u2009]/g, ' '); };
    expect(await said({ type: 'heaviest_weight', weight: 62.5, reps: 6, previousValue: 60 })).toBe('New personal best: 62.5 kg × 6, was 60 kg');
    expect(await said({ type: 'most_reps_at_weight', weight: 60, reps: 8, previousValue: 7 })).toBe('New personal best: 60 kg × 8, was 7 reps');
    expect(await said({ type: '1rm_estimate', weight: 60, reps: 8, value: 75.96, previousValue: 71.1 })).toBe('New personal best: 76 kg estimated max, was 71.1 kg');
    // Nothing before it, nothing to say.
    expect(await said({ type: 'heaviest_weight', weight: 62.5, reps: 6, previousValue: null })).toBe('New personal best: 62.5 kg × 6');
  });

  test('with a Share action the toast carries it and holds longer; without one it is called as before', async () => {
    const action = { label: 'Share', onPress: jest.fn() };
    const withAction = jest.fn();
    toastRecord(HEAVIEST, withAction, action);
    await tick();
    expect(withAction).toHaveBeenCalledTimes(1);
    expect(withAction.mock.calls[0][0]).toBe('New personal best: 34\u00A0kg\u2009\u00D7\u20099');
    expect(withAction.mock.calls[0][1]).toEqual({ action, duration: 6000 });
    const plain = jest.fn();
    toastRecord(HEAVIEST, plain, null);
    await tick();
    expect(plain.mock.calls[0]).toHaveLength(1);
  });

  test('a first lift stays quiet, and nothing without words to say', async () => {
    const show = jest.fn();
    toastRecord({ type: 'first_lift', weight: 20, reps: 10, units: 'kg' }, show);
    toastRecord(null, show);
    toastRecord({ type: 'heaviest_weight' }, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
  });

  test('under calm mode there is no toast', async () => {
    jest.resetModules();
    jest.doMock('../../../../lib/wellbeing', () => ({ getWellbeingMode: () => Promise.resolve('calm'), isCalm: (m) => m === 'calm' }));
    const { toastRecord: calmToast } = require('../recordFeedback');
    const show = jest.fn();
    calmToast(HEAVIEST, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
    jest.dontMock('../../../../lib/wellbeing');
  });

  test('a failed calm-mode read shows no toast (fails closed)', async () => {
    jest.resetModules();
    jest.doMock('../../../../lib/wellbeing', () => ({ getWellbeingMode: () => Promise.reject(new Error('read failed')), isCalm: () => false }));
    const { toastRecord: failToast } = require('../recordFeedback');
    const show = jest.fn();
    failToast(HEAVIEST, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
    jest.dontMock('../../../../lib/wellbeing');
  });

  test('the screen shows it where a record is earned (noteRecord), through the toast', () => {
    const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', '..', '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
    expect(SRC).toContain('if (share) toastRecord(record, (message, options) => toast.show(message, options), { label: CLIP_STRINGS.prShareAction, a11y: CLIP_STRINGS.prShareA11y, onPress: share });');
  });
});

describe('what the record beat, in the row', () => {
  const { recordBeatsText } = require('../recordFeedback');
  const estimate = { type: '1rm_estimate', value: 34.6, previousValue: 31.4, units: 'kg' };
  test('an estimated max is never shown as a weight that was lifted', () => {
    expect(recordBeatsText(estimate).replace(/\s/g, ' ')).toBe('max 31.4');
  });
  test('a lifted figure comes before an estimate', () => {
    const heaviest = { type: 'heaviest_weight', value: 27.5, previousValue: 25, units: 'kg' };
    expect(recordBeatsText({ ...estimate, records: [estimate, heaviest] }).replace(/\s/g, ' ')).toBe('25 kg');
  });
});
