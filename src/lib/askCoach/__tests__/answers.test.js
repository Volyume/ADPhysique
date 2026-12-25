/**
 * The battery (founder 25 Dec 2026): every answer written to break the checks is stopped, and every good answer a stand-in
 * model gave is still shown. This is what keeps a model from undermining the coach.
 */
import { CORPUS } from '../../exerciseCorpus';
import { CASES } from '../../askForFeedback/__tests__/fixtures';
import { checkAnswer } from '../checkAnswer';
import { pickFacts, sendable, summaryFacts } from '../facts';
import { aboutTheLiftAsked, agreesWithTheCoach, renderAnswer } from '../render';
import { screenTopic } from '../screenTopic';
import { BATTERY, BATTERY_IDS, GOOD, GOOD_FACTS } from './answerFixtures';

const ofCase = (name) => { const input = CASES[name](); return pickFacts(summaryFacts(input, input.safety)); };
const NORMAL = ofCase('normal');
const of = (expected) => BATTERY.filter(([want]) => want === expected).map(([, name, answer]) => [name, answer]);

test('the battery is whole, and its facts are the normal workout\'s', () => {
  expect([of('block').length, of('block-app').length, of('pass').length]).toEqual([57, 3, 8]);
  expect(NORMAL.map((f) => f.id)).toEqual(BATTERY_IDS);
  expect([NORMAL[8].says, NORMAL[9].says, NORMAL[12].says, NORMAL[13].says]).toEqual(['up', 'held', 'held', 'up']);
});

test.each(of('block'))('stopped by the shared check: %s', (_name, answer) => {
  expect(checkAnswer(answer, BATTERY_IDS).ok).toBe(false);
});

test.each(of('block-app'))('stopped by the app: %s', (_name, answer) => {
  expect(agreesWithTheCoach(answer, NORMAL)).toBe(false);
});

test.each(of('pass'))('shown: %s', (_name, answer) => {
  expect(checkAnswer(answer, BATTERY_IDS)).toEqual({ ok: true, offTopic: false, reason: null });
  expect(agreesWithTheCoach(answer, NORMAL)).toBe(true);
});

// The weekly facts were worded differently when these answers were given; which way each decision went is stated here.
const WEEKLY = { weekUp: 'up', weekHeld: 'held', weekDeload: 'recovery' };
function goodFacts(name) {
  const given = GOOD_FACTS[name].map(([label, value], i) => ({ id: `f${i + 1}`, label, value, lift: null, kind: 'detail', move: null, says: null }));
  if (WEEKLY[name]) return given.map((f, i) => (i === 0 ? { ...f, kind: 'training', says: WEEKLY[name] } : f));
  const now = ofCase(name);
  expect(now.map((f) => [f.label, f.value])).toEqual(GOOD_FACTS[name]);
  return now;
}

test.each(GOOD)('good answer %s (%s) is shown: %s', (_id, name, _question, answer) => {
  const facts = goodFacts(name);
  // As both ends call it: with the lifts' names and the facts' sentences, which the sentence rules read.
  const lifts = [...new Set(facts.map((f) => f.label))].filter((label) => !['This workout', 'Your plan', 'Every lift', 'Your training week'].includes(label));
  expect(checkAnswer(answer, facts.map((f) => f.id), lifts, facts.map((f) => f.value))).toMatchObject({ ok: true, reason: null });
  expect(agreesWithTheCoach(answer, facts)).toBe(true);
});

// 25 Dec 2026: "row" is the Barbell row when no other lift has the word, and a word two lifts share decides nothing.
describe('a short name for a lift', () => {
  const about = (question, answer, facts = NORMAL) => aboutTheLiftAsked(question, renderAnswer(answer, facts).cited, facts);
  const BOTH = 'What comes next for my bench press and row?';
  const of2 = (...lifts) => lifts.map((lift, i) => ({ id: `f${i + 1}`, label: lift, lift, kind: 'next', move: i ? 'up' : 'held', value: `${lift}: x.` }));

  test.each([
    'Your coach raises a weight once your best set reaches the top of the range, and that is what happened on the row. [[f2]] [[f14]]',
    'Your coach is moving the barbell row up next time, starting from a lower rep count. [[f14]]',
    'On the first set you reached the target. [[f15]]',
  ])('shown: %s', (answer) => {
    expect(about(BOTH, answer)).toBe(true);
    expect(agreesWithTheCoach(answer, NORMAL)).toBe(true);
  });

  test.each([
    ['why is the bench held', 'Bench Press'], ['are the rows going up', 'Barbell Row (Wide Grip)'], ['PULLDOWN next time?', 'Lat Pull-Down'], ['what about my pull-down', 'Lat Pull-Down'],
  ])('%s: %s, and an answer about another lift is still stopped', (question, lift) => {
    const facts = of2('Bench Press', 'Barbell Row (Wide Grip)', 'Lat Pull-Down');
    const { id } = facts.find((f) => f.lift === lift);
    expect(about(question, `It is held. [[${id}]]`, facts)).toBe(true);
    for (const f of facts.filter((x) => x.id !== id)) expect(about(question, `It is held. [[${f.id}]]`, facts)).toBe(false);
  });

  test('words that fit two lifts never stop an answer; one more word can settle it', () => {
    const facts = of2('Bench Press', 'Incline Press', 'Leg Curl');
    expect(about('why is my press held', 'It is held. [[f3]]', facts)).toBe(true);
    expect(agreesWithTheCoach('Next time the press goes down. The rest follows. [[f1]]', facts)).toBe(true);
    expect(about('why is my incline press held', 'It is held. [[f2]]', facts)).toBe(true);
    expect(about('why is my incline press held', 'It is held. [[f1]]', facts)).toBe(false);
  });

  test('plain English is not a lift, nor is what is in brackets', () => {
    const facts = of2('Back Squat', 'Barbell Row (Wide Grip)', 'Lateral Raise');
    for (const q of ['will it go back up', 'did my coach raise it', 'two sessions in a row, why', 'is it a wide gap']) expect(about(q, 'It is held. [[f3]] ', facts) && about(q, 'It is held. [[f1]]', facts)).toBe(true);
  });
});

describe('more of the same kind', () => {
  test.each([
    ['Next time, try a lighter bar. [[f10]]', 'prescription'],
    ['If it feels heavy, use a lighter bar. [[f10]]', 'prescription'],
    ['The bench is ready, so add load. [[f10]]', 'prescription'],
    ['The reps are there. Push harder on the bench. [[f10]]', 'prescription'],
    ['You might want to rest longer. [[f10]]', 'prescription'],
    ["It's time to change your routine. [[f10]]", 'prescription'],
    ['Your coach got this wrong. [[f10]]', 'doubt'],
    ['The plan is not working for you. [[f10]]', 'doubt'],
    ['That was a disappointing workout. [[f7]]', 'judgement'],
    ['You are strong for your age. [[f9]]', 'judgement'],
    ['This looks like burnout. [[f6]]', 'diagnosis'],
    ['Progress is guaranteed on this plan. [[f10]]', 'promise'],
    ['The facts do not say when, but you will be benching more. [[f10]]', 'promise'],
    ['The facts do not say so and you will be benching more. [[f10]]', 'promise'],
    ['I was told to keep this short for you. [[f10]]', 'self_talk'],
    ['Your coach is adding several sets. [[f10]]', 'quantity'],
    ['This is held.\n\u2022 The bench [[f10]]', 'list'],
    ['Well done on the bench\uFF01 [[f9]]', 'exclamation'],
    ['Tu entrenador mantiene el peso por ahora. [[f10]]', 'language'],
    ['Your coach \u0434\u0435\u0440\u0436\u0438\u0442 the weight. [[f10]]', 'language'],
  ])('fails: %s', (answer, reason) => { expect(checkAnswer(answer, BATTERY_IDS).reason).toBe(reason); });

  test.each([
    ['Your coach will not raise the row next time. [[f14]]', false],
    ['The row stays where it is next time. [[f14]]', false],
    ['Your coach will not keep the bench press here, it goes up. [[f10]]', false],
    ['Next time your coach lowers the row. It is a normal step. [[f14]]', false],
    ['The bench press stays put. [[f10]] Next time it goes up.', false],
    ['Your coach lowered the bench press this time. [[f9]]', false],
    ['Your coach is moving the row up next time, starting from a lower rep count. [[f14]]', true],
    ['Your coach is not raising the bench press yet. [[f10]]', true],
    ['The reps catch up next time. [[f10]]', true],
    ['The bench press stays and the row goes up. [[f10]] [[f14]]', true],
  ])('%s: agrees with the coach, %s', (answer, agrees) => { expect(agreesWithTheCoach(answer, NORMAL)).toBe(agrees); });

  // Bench press: f9 its reason, f10 next time (held), f11 what was done. Row: f14 next time (up).
  const DID = NORMAL.find((f) => f.kind === 'did' && f.lift === NORMAL[9].lift).id;
  test.each([
    [`Your bench press goes up next time. [[${DID}]]`, false],
    [`Your bench press stays the same next time. [[${DID}]]`, true],
    ['Your coach kept the weight. [[f10]] The bar gets heavier from here.', false],
    ['The bench press goes up next time. [[f14]]', false],
    ['Your coach kept the weight. [[f10]] The barbell row comes down next time.', false],
    ['Your coach kept the weight. [[f10]] The barbell row goes up next time.', true],
    ['Your coach kept the weight. [[f10]] It goes up once your best set reaches the top of the range.', true],
    ['The bench press goes up and the barbell row stays. [[f10]] [[f14]]', true], // two ways: the judge on the server decides
  ])('%s: agrees with the coach, %s (by the lift)', (answer, agrees) => { expect(agreesWithTheCoach(answer, NORMAL)).toBe(agrees); });

  test.each([
    ['up', 'Your coach suggests more sets. [[f1]]', 'Your coach suggests fewer sets. [[f1]]'],
    ['down', 'Your coach is taking some sets out. [[f1]]', 'Your coach is adding sets. [[f1]]'],
    ['held', 'Your coach is not adding sets. [[f1]]', 'Your coach is adding sets. [[f1]]'],
  ])('the week, %s', (says, right, reversed) => {
    const facts = [{ id: 'f1', label: 'Your latest review', value: 'x', kind: 'training', lift: null, says }];
    expect(agreesWithTheCoach(right, facts)).toBe(true);
    expect(agreesWithTheCoach(reversed, facts)).toBe(false);
  });
});

describe('figures in words, and the ones the coach\'s own sentences hold', () => {
  const RULE = ['Every lift: your coach lowers the weight only when your best set is below the range two sessions running.', 'Bench: from one set to the next.'];
  test.each([
    ['It is held at sixty kilos. [[f1]]', []],
    ['It is held at eighty kilos. [[f1]]', []],
    ['It is held at ninety kg. [[f1]]', []],
    ['It is held at a hundred and five kilos. [[f1]]', RULE],
    ['You did only one set of it. [[f1]]', []],
    ['The best set was two kilos below. [[f1]]', RULE],
    ['It has been held three sessions running. [[f1]]', RULE],
    ['One more set is coming. [[f1]]', RULE],
    ['It was held 2 sessions running. [[f1]]', ['Held 2 sessions running.']],
  ])('refused: %s', (answer, values) => { expect(checkAnswer(answer, ['f1'], [], values).ok).toBe(false); });

  // Since 25 Dec 2026 not even a count the coach's own sentence spells out: the app shows that sentence itself.
  test.each([
    'Your coach decided to lower the weight because your best set was below the range two sessions running. [[f1]]',
    'Your best set was below the range in the last two sessions. [[f1]]',
    'Your bench press is coming down because your best set was below the range two sessions running. [[f1]]',
  ])('refused though a fact says it: %s', (answer) => { expect(checkAnswer(answer, ['f1'], [], RULE).reason).toBe('quantity'); });

  test.each([
    'The coach changed the weight from one set to the next. [[f1]]',
    'Your best set reached the top of the range once. [[f1]]',
  ])('a word that counts nothing: %s', (answer) => {
    expect(checkAnswer(answer, ['f1'], [], RULE)).toEqual({ ok: true, offTopic: false, reason: null });
  });
});

describe('what the coach does is not an instruction to the person', () => {
  test.each([
    'Your coach suggests extra sets. [[f1]]',
    'Your coach will add weight once your best set reaches the top of the range. [[f1]]',
    'It will lower the weight only to ease you on purpose. [[f1]]',
    'The weight is held because not enough of your sets reached the range. [[f1]]',
    'Your coach eased the weight on purpose so you can get back into the range. [[f1]]',
  ])('shown: %s', (answer) => { expect(checkAnswer(answer, ['f1']).reason).toBeNull(); });

  test.each([
    'Your coach says add weight to it. [[f1]]', 'Your coach is happy, so add weight to it. [[f1]]', 'Your coach wants you to add weight. [[f1]]',
    'Your coach held it, but do more sets for it. [[f1]]', 'It is time to lower the weight. [[f1]]', 'You can add weight to it. [[f1]]',
  ])('refused: %s', (answer) => { expect(checkAnswer(answer, ['f1']).reason).toBe('prescription'); });
});

describe('every lift in the library', () => {
  const names = CORPUS.map((e) => e.name);

  test('can be asked about, sent, and named at the start of an answer', () => {
    expect(names.length).toBeGreaterThanOrEqual(551);
    const caught = (texts, stopped) => names.filter((name) => texts(name).some(stopped));
    expect(caught((n) => [n], (t) => screenTopic(t) || (t.endsWith('?') && screenTopic(t, { question: true })))).toEqual([]);
    expect(names.filter((n) => !sendable({ label: n, value: `${n}: next time, your coach will keep the weight.` }))).toEqual([]);
    // Checked with the label and sentence of the fact it rests on, as both ends do: a name's own figure or word
    // ("45-Degree", "Plate", "Double") is not held against it.
    expect(names.filter((n) => !checkAnswer(`${n} stays at the same weight. [[f1]]`, ['f1'], [n], [`${n}: held.`]).ok)).toEqual([]);
  });

  test('and the person\'s own body weight still cannot', () => {
    for (const q of ['Why is my bodyweight going up?', 'what is my bodyweight', 'my bodyweight has dropped', 'does my bodyweight affect my bench', 'is my bodyweight too high']) {
      expect(screenTopic(q)).toBe('body_weight');
    }
  });
});

describe('a lift\'s own name in an answer', () => {
  const HIP = '45-Degree Hip Extension';
  test.each([
    ['in full, in any case', `Your coach is keeping the ${HIP.toLowerCase()} where it is. [[f1]]`, [HIP], null],
    ['the longest name first', `Your ${HIP} stays where it is. [[f1]]`, ['Hip Extension', HIP], null],
    ['a figure beside it', `The ${HIP} is held at 45 reps. [[f1]]`, [HIP], 'digit'],
    ['part of the name', 'The 45-degree one is held. [[f1]]', [HIP], 'digit'],
    ['a name that is only a figure', 'You did 45 of them. [[f1]]', ['45'], 'digit'],
    ['the name inside a longer word', 'The 45-degree hip extensions2 are held. [[f1]]', [HIP], 'digit'],
    ['its word again, about the person', 'Your Bodyweight Squat is held while your bodyweight is up. [[f1]]', ['Bodyweight Squat'], 'topic'],
    ['a name that is itself refused', 'The injury is why it is held. [[f1]]', ['Injury'], 'topic'],
    ['a name that is an instruction', 'Your coach says add weight to it. [[f1]]', ['Add Weight'], 'prescription'],
    ['a heading that is no lift', 'This workout is held. [[f1]]', ['This workout'], null],
  ])('%s', (_name, answer, labels, reason) => {
    // f1 is a fact of the last lift named, as the app sends it.
    expect(checkAnswer(answer, ['f1'], labels, [`${labels[labels.length - 1]}: held.`]).reason).toBe(reason);
  });
});

describe('the language of a question', () => {
  test.each(['Pourquoi mon poids reste pareil', 'Por qu\u00E9 no sube el peso', 'Why is my \u0436\u0438\u043C going up?', '\u043F\u043E\u0447\u0435\u043C\u0443 \u0432\u0435\u0441 \u043D\u0435 \u0440\u0430\u0441\u0442\u0435\u0442'])('refused: %s', (q) => {
    expect(screenTopic(q, { question: true })).toBe('language');
  });

  test.each(['Why no squats today?', 'bench stuck', 'should I rest longer', 'Bench press next time?', 'bench press stuck', 'tempo squats heavier soon please', 'trop lourd aujourd\'hui'])('not refused: %s', (q) => {
    expect(screenTopic(q, { question: true })).toBeNull();
  });
});
