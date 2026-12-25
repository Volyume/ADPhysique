/**
 * coachText: the texts nobody asks for (founder 25 Dec 2026). Pins that each is asked for once and kept, that every
 * failure is silence, that a closed state hides even a kept one, which facts go, and the voice, with 'strict' read as
 * 'straight' where it is not offered.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import useCoachText from '../../../hooks/useCoachText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deriveSafetyState } from '../../safetyState';
import { changeFacts, coachText, factsHash, forgetCoachSlots, noteFacts, openCoachText, peekCoachSlot, preloadCoachWords, reviewFacts, textKey } from '../coachText';
import { CHECKING, checkingLines } from '../checkingLines';
import { planChangeFacts } from '../facts';
import { COACH_VOICE_KEY, effectiveVoice } from '../voice';
import {
  COACH_WORDS_KEY, answerCoachWords, hostCoachWordsNotice, leaveCoachWordsNotice, peekCoachWords, setCoachWordsOff,
} from '../consent';
import { decrementOpenSheets, incrementOpenSheets } from '../../sheetA11yIsolation';

const mockStore = new Map();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k) => (mockStore.has(k) ? mockStore.get(k) : null)),
    setItem: jest.fn(async (k, v) => { mockStore.set(k, v); }),
    removeItem: jest.fn(async (k) => { mockStore.delete(k); }),
    getAllKeys: jest.fn(async () => [...mockStore.keys()]),
    multiGet: jest.fn(async (keys) => keys.map((k) => [k, mockStore.has(k) ? mockStore.get(k) : null])),
  },
}));
const mockState = { userProfile: { scoffScore: 0 }, healthConsent: true, session: {} };
jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockState } }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockSafety = jest.fn();
jest.mock('../../safetyState', () => ({ ...jest.requireActual('../../safetyState'), readSafetyState: (...a) => mockSafety(...a) }));
const mockLatestWorkout = jest.fn();
const mockLatestOutput = jest.fn();
jest.mock('../../database', () => ({
  getUserBodyProfile: async () => null, getMorningWeights: async () => [],
  getLatestCompletedWorkoutId: (...a) => mockLatestWorkout(...a), getLatestCoachOutput: (...a) => mockLatestOutput(...a),
}));
jest.mock('../../maintenanceInputs', () => ({ readMaintenanceInputs: async () => ({ ageYears: 30, heightCm: 180, weightKg: 80 }) }));
jest.mock('../../effectiveMaintenanceService', () => ({ normaliseMaintenanceInputs: (x) => x }));
jest.mock('../../coachOutput/readTrainingAsDrawn', () => ({ readTrainingAsDrawn: async () => null }));
const mockLoad = jest.fn();
jest.mock('../../feedbackWorkout', () => ({ loadFeedbackWorkout: (...a) => mockLoad(...a) }));
const mockInvoke = jest.fn();
jest.mock('../../supabase', () => ({ getSupabaseClient: () => ({ functions: { invoke: mockInvoke } }), hasLiveSession: async () => true }));
jest.mock('../../sync/signOutGuard', () => ({ isSignOutWiping: () => false }));

const state = (over) => deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0, ...over });
const FACTS = [
  { label: 'This workout', value: 'This workout: all planned sets done, inside the planned reps.', kind: 'result', rank: 2, names: [] },
  { label: 'Squat', value: 'Squat: your coach raised the weight.', kind: 'why', rank: 0, lift: 'Squat', move: 'up', names: [] },
];
const NOTE = 'You did every planned set. [[f1]] Your coach raised the weight on the Squat. [[f2]]';
const SHOWN = 'You did every planned set. Your coach raised the weight on the Squat.';
const load = jest.fn(async () => FACTS);
const ask = (over) => coachText({ kind: 'note', userId: 'u1', id: 'w1', units: 'kg', load, ...over });
const reply = (data) => mockInvoke.mockResolvedValue({ data: { v: 1, remaining: 5, ...data }, error: null });
const refuse = (status, body) => mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context: { status, json: async () => body } } });
const sent = () => mockInvoke.mock.calls[0][1].body;

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  mockStore.set(COACH_WORDS_KEY, JSON.stringify({ answered: true, off: false }));
  mockState.healthConsent = true;
  mockSafety.mockResolvedValue(state());
  reply({ answer: NOTE });
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('asked for once, then kept: no question, the facts and the kind, and reopening never calls again', async () => {
  expect(await ask()).toEqual({ words: SHOWN, stored: false });
  expect(sent()).toEqual({
    v: 1, kind: 'note', voice: 'straight', surface: 'summary', units: 'kg',
    facts: FACTS.map((f, i) => ({ id: `f${i + 1}`, label: f.label, value: f.value })),
  });
  expect(await ask()).toEqual({ words: SHOWN, stored: true });
  expect(mockInvoke).toHaveBeenCalledTimes(1);
});

test('two openings at once make one call', async () => {
  await Promise.all([ask(), ask()]);
  expect(mockInvoke).toHaveBeenCalledTimes(1);
});

describe('silence, and no second try', () => {
  test.each([
    ['the cap', () => refuse(429, { error: 'cap', resetsOn: '2027-01-01' })],
    ['a failed check or judge', () => reply({ fallback: true })],
    ['words the phone\'s own check refuses', () => reply({ answer: 'You pressed 80 kg. [[f1]] Your coach raised the weight. [[f2]]' })],
    ['a changed direction', () => reply({ answer: 'You did every planned set. [[f1]] Your coach lowered the weight on the Squat. [[f2]]' })],
  ])('%s', async (_name, set) => {
    set();
    expect(await ask()).toBeNull();
    expect(await ask()).toBeNull();
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  test('offline: nothing is sent or marked, so it is asked for next time', async () => {
    jest.spyOn(NetInfo, 'fetch').mockResolvedValue({ isConnected: false });
    expect(await ask()).toBeNull();
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(mockStore.has(textKey('u1', 'note', 'w1'))).toBe(false);
  });

  test('a call that never reached the service is not counted as asked', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError' } });
    expect(await ask()).toBeNull();
    expect(mockStore.has(textKey('u1', 'note', 'w1'))).toBe(false);
  });

  test.each([404, 500, 503])('answered %i (not deployed, not set up or failing): the mark comes off and the next opening asks again', async (status) => {
    refuse(status, { error: 'unavailable' });
    expect(await ask()).toBeNull();
    expect(mockStore.has(textKey('u1', 'note', 'w1'))).toBe(false);
    reply({ answer: NOTE });
    expect(await ask()).toEqual({ words: SHOWN, stored: false });
    expect(mockInvoke).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['no consent', () => { mockState.healthConsent = null; }],
    ['a workout that may not ask', () => load.mockResolvedValueOnce(null)],
  ])('%s: nothing is sent', async (_name, set) => {
    set();
    expect(await ask()).toBeNull();
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  test.each([['calm mode', { mode: 'calm' }], ['an open flag', { edFlag: { id: 'x' } }], ['a positive screener', { scoffScore: 2 }]])('%s: nothing is sent, and a kept text is not shown', async (_name, over) => {
    mockStore.set(textKey('u1', 'note', 'w1'), JSON.stringify({ v: 1, words: SHOWN }));
    mockSafety.mockResolvedValue(state(over));
    expect(await ask()).toBeNull();
    expect(await ask({ id: 'w2' })).toBeNull();
    expect(mockInvoke).not.toHaveBeenCalled();
  });
});

describe('a kept text is shown only beside the facts it was written from', () => {
  const rated = FACTS.map((f) => ({ ...f, value: `${f.value} Then more.` }));
  const again = FACTS.map((f) => ({ ...f, value: `${f.value} And more.` }));

  test('changed facts: not shown, one fresh request, and after a second change nothing more is asked', async () => {
    await ask();
    load.mockResolvedValue(rated);
    expect(await ask()).toEqual({ words: SHOWN, stored: false });
    expect(mockInvoke).toHaveBeenCalledTimes(2);
    expect(await ask()).toEqual({ words: SHOWN, stored: true });
    load.mockResolvedValue(again);
    expect(await ask()).toBeNull();
    expect(mockInvoke).toHaveBeenCalledTimes(2);
    load.mockResolvedValue(FACTS);
  });

  test('a note whose workout may no longer ask is not shown', async () => {
    await ask();
    load.mockResolvedValueOnce(null);
    expect(await ask()).toBeNull();
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  test('a text kept with no hash is never shown', async () => {
    mockStore.set(textKey('u1', 'note', 'w1'), JSON.stringify({ v: 1, words: 'Old words.' }));
    expect(await ask()).toEqual({ words: SHOWN, stored: false });
  });

  test('a text too long for its place is not kept', async () => {
    reply({ answer: `${'Considerably '.repeat(30)}[[f1]] Your coach raised the weight on the Squat. [[f2]]` });
    expect(await ask()).toBeNull();
    expect(JSON.parse(mockStore.get(textKey('u1', 'note', 'w1'))).words).toBeUndefined();
  });
});

describe('the place on the screen, from this phone alone', () => {
  const HEAD = FACTS[0].value; // every planned set done comes before a reason
  const slot = (over) => openCoachText({ kind: 'note', userId: 'u1', id: 'w1', load, send: false, ...over }).slot;
  beforeEach(() => forgetCoachSlots());

  test('a first request: a place, with the engine\'s sentence ready and nothing sent', async () => {
    expect(await slot()).toEqual({ words: null, headline: HEAD });
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(peekCoachSlot('u1', 'note', 'w1')).toEqual({ words: null, headline: HEAD });
  });

  test('a kept text: there with its words, and only for the latest item read', async () => {
    await ask();
    expect(await slot()).toEqual({ words: SHOWN, headline: HEAD });
    await slot({ id: 'w2' });
    expect(peekCoachSlot('u1', 'note', 'w1')).toBeNull();
  });

  test.each([
    ['the notice not answered', () => mockStore.delete(COACH_WORDS_KEY)],
    ['turned off', () => mockStore.set(COACH_WORDS_KEY, JSON.stringify({ answered: true, off: true }))],
    ['calm mode', () => mockSafety.mockResolvedValue(state({ mode: 'calm' }))],
    ['no consent', () => { mockState.healthConsent = null; }],
  ])('%s: no place', async (_name, set) => {
    set();
    expect(await slot()).toBeNull();
  });

  test('asked before and got nothing: marked as spent, and not remembered as a place', async () => {
    mockStore.set(textKey('u1', 'note', 'w1'), JSON.stringify({ v: 2, hash: 'x' }));
    expect(await slot()).toEqual({ words: null, headline: HEAD, spent: true });
    expect(peekCoachSlot('u1', 'note', 'w1')).toBeNull();
  });

  test('turned off: what was remembered is forgotten', async () => {
    await slot();
    await setCoachWordsOff(true);
    expect(peekCoachSlot('u1', 'note', 'w1')).toBeNull();
  });
});

describe('the one-time notice', () => {
  const tick = () => new Promise((r) => { setImmediate(r); });
  let show;
  let stop;
  beforeEach(() => { mockStore.delete(COACH_WORDS_KEY); show = jest.fn(); stop = hostCoachWordsNotice(show); });
  afterEach(() => stop());
  const nothingYet = () => {
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(mockStore.has(textKey('u1', 'note', 'w1'))).toBe(false);
  };

  test('it is shown when a note would be sent, and nothing is sent or marked until OK', async () => {
    const asking = ask();
    for (let i = 0; i < 20 && !show.mock.calls.length; i += 1) await tick(); // eslint-disable-line no-await-in-loop
    expect(show).toHaveBeenCalledWith(true);
    nothingYet();
    await answerCoachWords(true);
    expect(await asking).toEqual({ words: SHOWN, stored: false });
    expect(await ask({ id: 'w2' })).toEqual({ words: SHOWN, stored: false });
    expect(show.mock.calls.filter(([v]) => v === true)).toHaveLength(1);
  });

  test.each([['Turn this off', () => answerCoachWords(false), 0], ['closed with neither', () => leaveCoachWordsNotice(), 1]])('%s: nothing is sent', async (_name, press, shownAgain) => {
    const asking = ask();
    for (let i = 0; i < 20 && !show.mock.calls.length; i += 1) await tick(); // eslint-disable-line no-await-in-loop
    await press();
    expect(await asking).toBeNull();
    nothingYet();
    show.mockClear();
    const again = ask();
    for (let i = 0; i < 20; i += 1) await tick(); // eslint-disable-line no-await-in-loop
    expect(show.mock.calls.filter(([v]) => v === true)).toHaveLength(shownAgain);
    leaveCoachWordsNotice();
    expect(await again).toBeNull();
  });

  test('with another sheet up it is not shown over it: nothing is sent or marked', async () => {
    incrementOpenSheets();
    expect(await ask()).toBeNull();
    decrementOpenSheets();
    expect(show).not.toHaveBeenCalled();
    nothingYet();
  });

  test('with nowhere to show it, nothing is sent', async () => {
    stop();
    expect(await ask()).toBeNull();
    nothingYet();
  });

  test('turned off: a kept note is not shown; on again from settings, the unanswered notice still comes', async () => {
    mockStore.set(textKey('u1', 'note', 'w1'), JSON.stringify({ v: 1, words: SHOWN }));
    await setCoachWordsOff(true);
    expect(await ask()).toBeNull();
    await setCoachWordsOff(false);
    const asking = ask({ id: 'w2' });
    for (let i = 0; i < 20 && !show.mock.calls.length; i += 1) await tick(); // eslint-disable-line no-await-in-loop
    expect(show).toHaveBeenCalledWith(true);
    leaveCoachWordsNotice();
    expect(await asking).toBeNull();
  });
});

describe('the engine\'s own sentence on a finished workout', () => {
  const BEST = { label: 'Squat', value: 'Squat: you set a personal best today.', kind: 'record', rank: 4, lift: 'Squat', names: [] };
  const NEXT = { label: 'Squat', value: 'Squat: next time, the coach will keep 100 kg.', kind: 'next', rank: 0, lift: 'Squat', move: 'held', names: [] };
  const MISSED = { label: 'This workout', value: 'This workout: some planned sets were not done.', kind: 'result', rank: 2, names: [] };
  test.each([
    ['a personal best first', [FACTS[1], NEXT, FACTS[0], BEST], BEST.value],
    ['then all planned sets done', [FACTS[1], NEXT, FACTS[0]], FACTS[0].value],
    ['then what comes next', [FACTS[1], NEXT, MISSED], NEXT.value],
    ['else the most telling', [MISSED, FACTS[1]], FACTS[1].value],
  ])('%s', async (_name, facts, headline) => {
    forgetCoachSlots();
    expect((await openCoachText({ kind: 'note', userId: 'u1', id: 'w1', load: async () => facts, send: false }).slot).headline).toBe(headline);
  });
});

describe('the note is kept by what happened, not by how the day words it', () => {
  const { CASES } = require('../../askForFeedback/__tests__/fixtures');
  const feedback = (change = (x) => x) => change(CASES.normal());
  const later = (input) => ({ ...input, session: { ...input.session, when: 'earlier', daysAgo: 1 } });
  const rate = (difficulty) => (input) => ({ ...input, session: { ...input.session, difficulty } });
  const facts = async (change, difficulty = null) => {
    mockLoad.mockResolvedValue({ input: feedback(change) });
    return noteFacts({ request: { userId: 'u1', workoutId: 'w1', ratings: { difficulty } } });
  };
  beforeEach(() => mockLatestWorkout.mockResolvedValue('w1'));

  test('the next day and after rating the workout: the same hash', async () => {
    const first = await facts();
    const hash = factsHash(first);
    expect(first.some((f) => /today/.test(f.value))).toBe(true);
    const nextDay = await facts(later);
    expect(nextDay.map((f) => f.value)).not.toEqual(first.map((f) => f.value));
    expect(factsHash(nextDay)).toBe(hash);
    for (const difficulty of [2, 3, 5]) expect([difficulty, factsHash(await facts(rate(difficulty), difficulty))]).toEqual([difficulty, hash]);
  });

  test('a set edited or a record lost: a different hash', async () => {
    const hash = factsHash(await facts());
    const edited = (input) => ({ ...input, lifts: input.lifts.map((l, i) => (i ? l : { ...l, sets: l.sets.map((s, j) => (j ? s : { ...s, actualReps: (s.actualReps ?? s.reps) + 1, reps: (s.actualReps ?? s.reps) + 1 })) })) });
    expect(factsHash(await facts(edited))).not.toBe(hash);
    expect(feedback().records.length).toBeGreaterThan(0);
    expect(factsHash(await facts((input) => ({ ...input, records: [] })))).not.toBe(hash);
  });

  test('the kept words come back the next day and after rating, and go when a "next time" they were sent no longer holds', async () => {
    const held = (move, value) => ({ label: 'Squat', value: `Squat: next time, ${value}`, kind: 'next', rank: 1, lift: 'Squat', move, key: ['next', 'Squat', move], names: [] });
    load.mockResolvedValue([...FACTS, held('held', 'the coach will keep 100 kg.')]);
    await ask();
    load.mockResolvedValue([...FACTS, held('held', 'the coach will keep 100 kg, as before.'), held('up', 'the coach will move to 105 kg.')]);
    expect(await ask()).toEqual({ words: SHOWN, stored: true });
    load.mockResolvedValue([...FACTS, held('down', 'the coach will ease to 95 kg.')]);
    expect(await ask()).toEqual({ words: SHOWN, stored: false });
    expect(mockInvoke).toHaveBeenCalledTimes(2);
    load.mockResolvedValue(FACTS);
  });

  test('what rests on a rating or an answer is not sent, and stays in the sentences on the screen', async () => {
    const { summaryFacts, pickFacts } = require('../facts');
    const input = feedback(rate(5));
    const all = summaryFacts(input, input.safety);
    const kept = all.filter((f) => !f.onPhone);
    expect(all.some((f) => /you rated the whole session/.test(f.value))).toBe(true);
    expect(kept.map((f) => f.value).join(' ')).not.toMatch(/you rated|if you rate today|effort rating|did not rate/);
    mockLoad.mockResolvedValue({ input });
    await ask({ load: () => noteFacts({ request: { userId: 'u1', workoutId: 'w1', ratings: {} } }) });
    expect(JSON.stringify(sent().facts)).not.toMatch(/you rated|if you rate today|effort rating|did not rate/);
    expect(pickFacts(kept).length).toBeGreaterThan(0);
  });

  test.each([['readiness', 'eased'], ['a joint', 'privateHold']])('a lift held or eased for %s: neither its reason nor its next time is sent', (_name, what) => {
    const { summaryFacts } = require('../facts');
    const input = feedback();
    const decision = { code: 'match_load_add_rep', weightKg: 60, fromWeightKg: 60, topReps: 8, repsMin: 8, repsMax: 10, eased: null, [what]: what === 'eased' ? 'readiness' : true };
    const lifts = input.lifts.map((l, i) => (i ? l : { ...l, decision }));
    const own = summaryFacts({ ...input, lifts }, input.safety).filter((f) => f.lift === lifts[0].name && ['why', 'next'].includes(f.kind));
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter((f) => !f.onPhone)).toEqual([]);
  });
});

describe('the voice', () => {
  test.each(['encouraging', 'strict'])('%s is sent', async (voice) => {
    mockStore.set(COACH_VOICE_KEY, voice);
    await ask();
    expect(sent().voice).toBe(voice);
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(COACH_VOICE_KEY, expect.anything());
  });

  test('strict is straight where it is not offered, and the stored choice stays', () => {
    expect(effectiveVoice('strict', false)).toBe('straight');
    expect(effectiveVoice('strict', true)).toBe('strict');
    expect(effectiveVoice('encouraging', false)).toBe('encouraging');
  });
});

describe('which facts', () => {
  const lift = { exerciseId: 'b', name: 'Bench Press' };
  const request = (difficulty) => ({ userId: 'u1', workoutId: 'w1', ratings: { difficulty } });

  test('only the latest finished workout may ask for a note', async () => {
    mockLatestWorkout.mockResolvedValue('w9');
    expect(await noteFacts({ request: request(3) })).toBeNull();
    expect(mockLoad).not.toHaveBeenCalled();
    expect(lift.name).toBeTruthy();
  });

  test('no past sessions or rules, and no next raise while the workout is unrated', async () => {
    const facts = jest.requireActual('../facts');
    mockLatestWorkout.mockResolvedValue('w1');
    const client = require('../client');
    jest.spyOn(client, 'openAskCoach').mockResolvedValue({ candidates: [
      { kind: 'past' }, { kind: 'rule' }, { kind: 'detail' }, { kind: 'why', move: 'up' }, { kind: 'next', move: 'up' }, { kind: 'next', move: 'held' },
    ] });
    expect((await noteFacts({ request: request(null) })).map((f) => `${f.kind}:${f.move}`)).toEqual(['why:up', 'next:held']);
    expect((await noteFacts({ request: request(3) })).map((f) => `${f.kind}:${f.move}`)).toEqual(['why:up', 'next:up', 'next:held']);
    expect(facts.summaryFacts).toBeDefined();
  });

  const OUTPUT = { weekStart: 100, volumeSignal: 2, sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 1, adjustments: { calories: { change: -150 } }, whyThisWeek: 'Your calories come down by 150 kcal.' };

  test('the weekly opening is worded from the training decision only: no food, calories or weight', async () => {
    mockLatestOutput.mockResolvedValue({ weekStart: 100 });
    const values = (await reviewFacts({ userId: 'u1', output: OUTPUT, profile: null })).map((f) => f.value);
    expect(values.length).toBeGreaterThan(1);
    expect(values.join(' ')).not.toMatch(/calor|kcal|food|body|150/i);
  });

  test('an earlier week asks for nothing', async () => {
    mockLatestOutput.mockResolvedValue({ weekStart: 200 });
    expect(await reviewFacts({ userId: 'u1', output: OUTPUT, profile: null })).toBeNull();
    expect(await changeFacts({ userId: 'u1', output: OUTPUT })).toBeNull();
  });

  test('why it changed: only once a change has been applied', async () => {
    mockLatestOutput.mockResolvedValue({ weekStart: 100 });
    expect(await changeFacts({ userId: 'u1', output: OUTPUT })).toBeNull();
    const applied = { ...OUTPUT, appliedAdjustments: { training: { appliedAt: 1 } } };
    expect((await changeFacts({ userId: 'u1', output: applied })).map((f) => f.kind)).toEqual(['training', 'state']);
  });

  test('a rebuilt plan\'s note sends no exercise or workout name', () => {
    const facts = planChangeFacts([
      { id: 'changes', text: 'Secret Name is now Other Secret.' },
      { id: 'order', text: 'Your sessions now run in this order: Dave day.' },
      { id: 'block', text: 'Your block carries on from where it is.' },
    ]);
    expect(facts.map((f) => f.value).join(' ')).not.toMatch(/Secret|Dave/);
    expect(facts.map((f) => f.value)[0]).toBe('Your plan: some exercises were swapped, added or taken out.');
  });
});

describe('the checking lines name only what was done', () => {
  const of = (...kinds) => kinds.map((kind) => ({ kind }));
  test.each([
    ['a first workout', of('did', 'result', 'next'), {}, [CHECKING.sets, CHECKING.next]],
    ['one with history', of('result', 'why', 'next'), { history: true }, [CHECKING.sets, CHECKING.last, CHECKING.records, CHECKING.next]],
    ['a week', of('sessions', 'training'), {}, [CHECKING.week, CHECKING.decision]],
    ['only one true line', of('result'), {}, []],
  ])('%s', (_name, facts, opts, lines) => expect(checkingLines(facts, opts)).toEqual(lines));

  test('told once, before the call, and never again for the same workout', async () => {
    const onChecking = jest.fn();
    mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError' } });
    load.mockResolvedValue([...FACTS, { label: 'Squat', value: 'Squat: next time, your coach will keep the weight.', kind: 'next', rank: 1, lift: 'Squat', move: 'held', names: [] }]);
    await ask({ onChecking });
    await ask({ onChecking });
    expect(onChecking.mock.calls).toEqual([[[CHECKING.sets, CHECKING.next]]]);
    load.mockResolvedValue(FACTS);
  });
});

describe('the place from preloaded memory: the workout just finished, and after a restart', () => {
  const trees = [];
  const flush = () => act(async () => { for (let i = 0; i < 20; i += 1) await new Promise((r) => { setImmediate(r); }); }); // eslint-disable-line no-await-in-loop
  const restart = async () => { await preloadCoachWords(null); await preloadCoachWords('u1'); };
  const FINISHED = { justFinished: true, hasSets: true };

  function Probe({ drawn, opts, facts, enabled = true }) {
    const out = useCoachText(enabled, { kind: 'note', userId: 'u1', id: 'w1', units: 'kg', load: async () => facts }, opts);
    drawn.push(out);
    return <Text>{out.words ?? ''}</Text>;
  }
  async function mount(opts = FINISHED, facts = FACTS) {
    const drawn = [];
    let tree;
    await act(async () => { tree = create(<Probe drawn={drawn} opts={opts} facts={facts} />); });
    trees.push(tree);
    return { drawn, tree };
  }

  beforeEach(async () => { mockLatestWorkout.mockResolvedValue('w1'); await restart(); });
  afterEach(async () => { await act(async () => { trees.splice(0).forEach((t) => t.unmount()); }); await preloadCoachWords(null); });

  test('the place is in the first draw, one request is made, and a remount with changed facts makes no second', async () => {
    const first = await mount();
    expect(first.drawn[0].exists).toBe(true);
    await flush();
    expect(mockInvoke).toHaveBeenCalledTimes(1);
    await act(async () => { first.tree.unmount(); });
    await mount(FINISHED, [FACTS[0], { ...FACTS[1], value: 'Squat: your coach kept the weight.', move: 'held' }]);
    await flush();
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  test('the notice not answered: no place, no notice and no request', async () => {
    mockStore.delete(COACH_WORDS_KEY);
    await restart();
    const show = jest.fn();
    const unhost = hostCoachWordsNotice(show);
    const { drawn } = await mount();
    await flush();
    expect(drawn.some((d) => d.exists)).toBe(false);
    expect(show).not.toHaveBeenCalled();
    expect(mockInvoke).not.toHaveBeenCalled();
    unhost();
  });

  test('after a restart the latest summary has its place on the first opening, and an older one has none', async () => {
    await ask();
    await restart();
    const reopened = await mount({});
    expect(reopened.drawn[0]).toMatchObject({ exists: true, words: null });
    await flush();
    expect(reopened.drawn.at(-1).words).toBe(SHOWN);
    forgetCoachSlots();
    mockLatestWorkout.mockResolvedValue('w2');
    await restart();
    expect((await mount({})).drawn[0].exists).toBe(false);
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  test('not loaded yet: no place on this visit', async () => {
    await preloadCoachWords(null);
    expect((await mount()).drawn[0].exists).toBe(false);
  });

  test('on the real screen it is not enabled at first draw: the place is there all the same, then one request', async () => {
    const drawn = [];
    let tree;
    await act(async () => { tree = create(<Probe drawn={drawn} opts={FINISHED} facts={FACTS} enabled={false} />); });
    trees.push(tree);
    expect(drawn[0].exists).toBe(true);
    expect(mockInvoke).not.toHaveBeenCalled();
    await act(async () => { tree.update(<Probe drawn={drawn} opts={FINISHED} facts={FACTS} enabled />); });
    await flush();
    expect(drawn.every((d) => d.exists)).toBe(true);
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  test('calm mode when loaded: no place at first draw', async () => {
    mockSafety.mockResolvedValue(state({ mode: 'calm' }));
    await restart();
    expect((await mount()).drawn[0].exists).toBe(false);
  });

  test('an item that turns up after the screen has drawn never holds it again', async () => {
    const drawn = [];
    function Screen({ applied }) {
      const out = useCoachText(applied, { kind: 'change', userId: 'u1', id: applied ? '1|training' : null, load: async () => FACTS }, { ready: true, waits: true, keptOnly: true });
      drawn.push(out.pending);
      return <Text>{out.words ?? ''}</Text>;
    }
    let tree;
    await act(async () => { tree = create(<Screen applied={false} />); });
    trees.push(tree);
    await act(async () => { tree.update(<Screen applied />); });
    await flush();
    expect(drawn).not.toContain(true);
    // There at the first draw, it is still waited for.
    const before = drawn.length;
    await act(async () => { trees.push(create(<Screen applied />)); });
    expect(drawn.slice(before)).toContain(true);
  });

  test('sign-out empties it', async () => {
    expect(peekCoachSlot('u1', 'note', 'w1', { hasSets: true })).not.toBeNull();
    await preloadCoachWords(null);
    expect(peekCoachWords()).toEqual({ answered: false, off: false });
    expect(peekCoachSlot('u1', 'note', 'w1', { hasSets: true })).toBeNull();
  });
});
