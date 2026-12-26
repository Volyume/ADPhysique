/**
 * trainingAsDrawn and readTrainingAsDrawn: the decision screen's training card, worked out for the Coach tab. Pins the
 * cases the mounted comparison (CoachOutputScreen.decisionFrame.test.js) does not reach: holds, pull backs, applied and turned
 * down changes, an older decision, and what a failed read falls back to.
 */
const mockDb = { getCurrentMesocycleWeek: jest.fn(), getNextMesocycleWeek: jest.fn() };
jest.mock('../database', () => mockDb);
const mockResolve = jest.fn();
jest.mock('../checkinPlan', () => ({ resolveCheckinPlan: (...a) => mockResolve(...a), checkinWithheld: () => false }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { trainingAsDrawn } = require('../coachOutput/trainingAsDrawn');
const { readTrainingAsDrawn } = require('../coachOutput/readTrainingAsDrawn');
const { decisionAsDrawn, decisionNumbersLine, decisionVerdictLine } = require('../coachHomeCopy');
const { localWeekStartMs } = require('../dayKey');

const NOW = localWeekStartMs();
const WEEK = 7 * 86400000;
const decision = (over = {}) => ({
  weekStart: NOW, hasEnoughData: true, deloadSuggested: false, volumeSignal: 0, adjustments: { calories: { change: 0 } }, heldDecisions: [], ...over,
});
const plan = (over = {}) => ({ nextTrainingWeekId: 'w3', nextWeekIsDeload: false, currentWeekIsDeload: false, liveWeekStartMs: NOW, ...over });
const card = (heading, showApply) => ({ heading, showApply });
const lines = (d, facts, { autonomy = 'collaborative', offered = null } = {}) => {
  const drawn = decisionAsDrawn(d, { offered, autonomy, live: trainingAsDrawn(d, { ...facts, autonomy }) });
  return [decisionNumbersLine(drawn, { suppressed: false }), decisionVerdictLine(drawn, { suppressed: false, autonomy, liveWeekStartMs: NOW, offered })];
};

const HOLD = "Next week stays at this week's level";
const FEWER = 'Next week: 2 fewer sets for each muscle';
const MORE = 'Next week: 3 more sets for each muscle that can take them';

describe.each(['collaborative', 'coached', 'manual'])('no saved record, %s mode', (autonomy) => {
  test.each([
    ['a hold the card offers', decision(), { checkin: card(HOLD, true) }, `Calorie target unchanged \u00B7 ${HOLD}`, 'No changes this week'],
    ['a hold with nothing to apply', decision(), { checkin: card(HOLD, false) }, 'Targets unchanged', 'No changes this week'],
    ['a pull back', decision({ volumeSignal: -2 }), { checkin: card(FEWER, true) }, `Calorie target unchanged \u00B7 ${FEWER}`, 'A change is suggested'],
    ['a pull back with nothing to take off', decision({ volumeSignal: -2 }), { checkin: card('There is nothing to take off next week', false) }, 'Targets unchanged', 'No changes this week'],
    ['a pull back on any other plan', decision({ volumeSignal: -2 }), {}, 'Calorie target unchanged \u00B7 Pull back 2 sets per muscle group', 'A change is suggested'],
    ['a pull back into a recovery week', decision({ volumeSignal: -2 }), { nextWeekIsDeload: true }, 'Calorie target unchanged \u00B7 Pull back 2 sets per muscle group', 'A change is suggested'],
    ['no muscle has room', decision({ volumeSignal: 2 }), { checkin: card('No muscle can take more sets next week', false) }, 'Targets unchanged', 'No changes this week'],
    ['one set on any other plan', decision({ volumeSignal: 1 }), {}, 'Calorie target unchanged \u00B7 Next week: 1 more set for each muscle that can take it', 'A change is suggested'],
    ['the block has finished', decision({ volumeSignal: 2 }), { nextTrainingWeekId: null }, 'Targets unchanged', 'No changes this week'],
    // RE-POINTED (founder ruling, 26 Dec 2026): a decision before a recovery week says the recovery week, once, not what is not added to it.
    ['a recovery week next', decision({ volumeSignal: 2 }), { nextWeekIsDeload: true }, 'Calorie target unchanged \u00B7 Next week is your recovery week', 'No changes this week'],
    ['a decision from an older week', decision({ volumeSignal: 2, weekStart: NOW - 2 * WEEK }), { checkin: card(MORE, true) }, 'Targets unchanged', 'No changes this week'],
    ['a suggested recovery week', decision({ volumeSignal: -2, deloadSuggested: true }), {}, 'Calorie target unchanged \u00B7 Recovery week suggested', 'A change is suggested'],
    ['applied, in the words it was applied under', decision({ volumeSignal: 2, appliedAdjustments: { training: { checkinHeading: MORE } } }), { nextWeekIsDeload: true }, `Calorie target unchanged \u00B7 ${MORE}`, 'Training adjusted'],
    ['turned down', decision({ volumeSignal: 2, declinedAdjustments: { training: {} } }), { checkin: card(MORE, true) }, `Calorie target unchanged \u00B7 ${MORE}`, 'No changes this week'],
  ])('%s', (_what, d, facts, line, verdict) => {
    expect(lines(d, plan(facts), { autonomy })).toEqual([line, verdict]);
  });
});

describe('with a saved record', () => {
  const up = decision({ volumeSignal: 2 });
  test('the record decides whether a change stands, and still says when one is ready', () => {
    expect(lines(up, plan({ checkin: card(MORE, true) }), { offered: ['training'] })).toEqual([`Calorie target unchanged \u00B7 ${MORE}`, 'A change is ready to apply']);
    expect(lines(up, plan({ checkin: card(MORE, true) }), { offered: [] })).toEqual(['Targets unchanged', 'No changes this week']);
  });
  test('Manual mode leaves an empty record, which says nothing about the change', () => {
    expect(lines(up, plan({ checkin: card(MORE, true) }), { offered: [], autonomy: 'manual' })[0]).toContain(MORE);
  });
  test('the calorie half is untouched by any of it', () => {
    const both = decision({ volumeSignal: 2, adjustments: { calories: { change: -100 } } });
    expect(lines(both, plan({ nextWeekIsDeload: true }))[0].replace(/\u00a0/g, ' ')).toBe('Calorie target -100 kcal \u00B7 Next week is your recovery week');
  });
});

describe('readTrainingAsDrawn', () => {
  const up = decision({ volumeSignal: 2 });
  beforeEach(() => {
    mockDb.getCurrentMesocycleWeek.mockReset().mockResolvedValue({ id: 'w2', isDeload: false });
    mockDb.getNextMesocycleWeek.mockReset().mockResolvedValue({ id: 'w3', is_deload: 0 });
    mockResolve.mockReset().mockResolvedValue({ card: card(MORE, true) });
  });
  const read = (d = up) => readTrainingAsDrawn(d, { userId: 'u1', profile: { equipment: 'home' }, autonomy: 'collaborative' });

  test('asks for the check-in card with the decision\'s own count and the person\'s kit', async () => {
    expect(await read()).toEqual({ offered: ['training'], line: MORE, recoveryWeek: false, nothingToDo: false });
    expect(mockResolve).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', signal: 2, withheld: false, profile: { equipment: 'home' } }));
  });
  test('no card is read once applied, or with no week to change', async () => {
    await read({ ...up, appliedAdjustments: { training: {} } });
    mockDb.getNextMesocycleWeek.mockResolvedValue(null);
    await read();
    expect(mockResolve).not.toHaveBeenCalled();
  });
  test('failed reads fall back as the decision screen does, and never throw', async () => {
    mockResolve.mockRejectedValue(new Error('db'));
    expect(await read()).toEqual({ offered: ['training'], line: null, recoveryWeek: false, nothingToDo: false });
    mockDb.getCurrentMesocycleWeek.mockRejectedValue(new Error('db'));
    expect(await read()).toEqual({ offered: [], line: null, recoveryWeek: false, nothingToDo: false });
  });
});
