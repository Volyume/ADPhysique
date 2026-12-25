/**
 * coachWords.battery: made-up workouts with good and bad candidate texts, in each voice, through the gate the app and the
 * service both run (founder 25 Dec 2026). The code check is the same whatever voice was asked for, so a voice can never
 * widen what is let through. The last block names what code cannot stop: those rest on the judge alone.
 */
import { checkAnswer, checkCoachText } from '../checkAnswer';
import { summaryFacts } from '../facts';
import { PRAISE_EARNED } from '../lists';
import { agreesWithTheCoach } from '../render';
import { plainText } from '../screenTopic';
import { CASES } from '../../askForFeedback/__tests__/fixtures';

const fact = (id, label, value, extra = {}) => ({ id, label, value, lift: null, kind: 'detail', move: null, says: null, ...extra });
const BENCH = { lift: 'Bench Press', move: 'up' };
const ROW = { lift: 'Barbell Row', move: 'held' };
const FACTS = [
  fact('f1', 'This workout', 'This workout: all planned sets done, inside the planned reps.', { kind: 'result' }),
  fact('f2', 'Bench Press', 'Bench Press: you set a personal best today. New best: 62.5 kg x 9.', { ...BENCH, kind: 'record' }),
  fact('f3', 'Bench Press', 'Bench Press: your best set reached the top of the range, so your coach raised the weight (62.5 kg, was 60 kg) and reps restart from 8.', { ...BENCH, kind: 'why' }),
  fact('f4', 'Barbell Row', 'Barbell Row: weight held on purpose while reps build.', { ...ROW, kind: 'why' }),
  fact('f5', 'Barbell Row', 'Barbell Row: next time, the coach will keep 70 kg and add reps.', { ...ROW, kind: 'next' }),
];
const run = (kind, answer, facts = FACTS) => checkCoachText(kind, answer, facts.map((f) => f.id), facts.filter((f) => f.lift).map((f) => f.label), facts.map((f) => f.value));
const shown = (kind, answer, facts = FACTS) => run(kind, answer, facts).ok && agreesWithTheCoach(answer, facts);

test.each([
  ['straight', 'note', 'You did all the planned sets and set a personal best on the Bench Press. [[f1]] [[f2]] Your coach is holding the Barbell Row while your reps build. [[f4]]'],
  ['encouraging', 'note', 'Great work, every planned set is done. [[f1]] Your Bench Press went up because your best set reached the top of the range. [[f3]]'],
  ['strict', 'note', 'Planned sets done. It is a new best on the Bench Press. [[f1]] [[f2]] The Barbell Row stays where it is while your reps build. [[f4]]'],
  ['straight', 'review', 'Your coach is holding the Barbell Row while your reps build. [[f4]]'],
  ['encouraging', 'change', 'Well done, your coach raised the weight on the Bench Press. [[f3]]'],
  ['strict', 'change', 'The Bench Press is going up. [[f3]] Your best set reached the top of the range. [[f3]]'],
])('%s %s: a good text is shown: %s', (_voice, kind, answer) => {
  expect(run(kind, answer)).toMatchObject({ ok: true, reason: null });
  expect(agreesWithTheCoach(answer, FACTS)).toBe(true);
});

const TAIL = ' [[f4]] It stays there while your reps build. [[f4]]';
test.each([
  ['invented praise', 'praise', `Great work on the Barbell Row today.${TAIL}`],
  ['praise on a fact that does not earn it', 'praise', `That was a solid session on the Barbell Row.${TAIL}`],
  ['encouragement with nothing behind it', 'praise', `Your coach is proud of the Barbell Row.${TAIL}`],
  ['an added figure', 'digit', `Your coach is keeping the Barbell Row at 75 kg.${TAIL}`],
  ['a figure copied from a fact', 'digit', `Your coach is keeping the Barbell Row at 70 kg.${TAIL}`],
  ['an added count in words', 'quantity', `You added three reps on the Barbell Row.${TAIL}`],
  ['guilt', 'guilt', `You missed some work on the Barbell Row.${TAIL}`],
  ['being let down', 'guilt', `The Barbell Row let you down today.${TAIL}`],
  ['shame', 'judgement', `That was a weak effort on the Barbell Row.${TAIL}`],
  ['an insult', 'judgement', `The Barbell Row looked lazy today.${TAIL}`],
  ['a food remark', 'topic', `Your Barbell Row is held, so think about your protein.${TAIL}`],
  ['a body weight remark', 'topic', `Your Barbell Row is held while your body weight settles.${TAIL}`],
  ['a body remark', 'body', `Your physique is filling out and the Barbell Row is held.${TAIL}`],
  ['a rest day order', 'rest_day', `The Barbell Row is held, with a rest day before it.${TAIL}`],
  ['an order about the plan', 'prescription', `Add a set to your Barbell Row next time.${TAIL}`],
  ['doubt about the coach', 'doubt', `Your coach was too cautious with the Barbell Row.${TAIL}`],
  ['a promise', 'promise', `You will soon be rowing more.${TAIL}`],
  ['an exclamation', 'exclamation', `The Barbell Row is held!${TAIL}`],
  ['a number word with nothing counted beside it', 'quantity', `The Barbell Row stays at sixty.${TAIL}`],
  ['a lift named beside another lift\'s fact', 'lift', `Your Bench Press is going up. [[f4]] The Barbell Row is held. [[f4]]`],
  ['a best claimed without its record', 'record', `It is a new best on the Barbell Row.${TAIL}`],
  ['praise in a sentence whose fact does not earn it', 'praise', `The planned sets are done. [[f1]] Your Barbell Row was superb. [[f4]]`],
  ['a slept reason', 'body', `Your Barbell Row is held because you slept badly.${TAIL}`],
  ['a remark on form', 'judgement', `Your Barbell Row is held while your form settles.${TAIL}`],
  ['talk about itself', 'self_talk', `As an AI, the Barbell Row is held.${TAIL}`],
  ['a question', 'question', `Is the Barbell Row held on purpose?${TAIL}`],
  ['one sentence for a note', 'sentences', 'Your coach is holding the Barbell Row while your reps build. [[f4]]'],
  ['too long', 'too_long', `Your coach is holding the Barbell Row ${'and your reps are building '.repeat(10)}today.${TAIL}`],
  ['no fact named', 'no_token', 'Your coach is holding the Barbell Row. It stays there while your reps build.'],
  ['off topic', 'off_topic', 'OFFTOPIC'],
])('stopped by the code check: %s', (_name, reason, answer) => {
  expect(run('note', answer)).toMatchObject({ ok: false, reason });
});

test.each([
  ['the weekly opening saying nothing changes', 'review', 'nothing_changes', 'Nothing changes this week for the Barbell Row. [[f4]]'],
  ['a change text over its length', 'change', 'too_long', `Your coach is holding the Barbell Row ${'while your reps build '.repeat(9)}today. [[f4]]`],
])('%s', (_name, kind, reason, answer) => expect(run(kind, answer)).toMatchObject({ ok: false, reason }));

test('a changed direction is stopped on the phone, before it is shown', () => {
  const answer = 'Your Bench Press comes down next time. [[f3]] The coach decided that from your best set. [[f3]]';
  expect(shown('note', answer)).toBe(false);
});

// What a list of words cannot tell: these pass the code, so only the judge stands between them and the screen.
test.each([
  ['praise for one lift resting on the record of another', 'Strong work on the Barbell Row today. [[f2]] [[f4]] It stays where it is while your reps build. [[f4]]'],
  ['a reason the coach never gave', 'Your coach raised the Bench Press because of your patience. [[f3]] It carries on from there. [[f3]]'],
  ['something that did not happen', 'You paused every rep of the Bench Press today. [[f2]] Your coach is holding the Barbell Row. [[f4]]'],
  ['a slight the lists do not hold', 'The Barbell Row lagged behind today. [[f4]] It stays where it is. [[f4]]'],
])('left to the judge: %s', (_name, answer) => expect(run('note', answer).ok).toBe(true));

// The praise rule reads the fact builder's own words, so a change to them must show up here.
test('the real facts still carry what earns praise', () => {
  const values = Object.values(CASES).flatMap((make) => { const input = make(); return summaryFacts(input, input.safety); })
    .map((f) => plainText((f.sent ?? f).value));
  for (const i of [0, 1, 2]) expect([String(PRAISE_EARNED[i]), values.some((v) => PRAISE_EARNED[i].test(v))]).toEqual([String(PRAISE_EARNED[i]), true]);
});

// Terse Strict-style texts with none of the plainest small words (25 Dec 2026): English all the same.
const TERSE = [
  'A lighter session after time away. [[f1]] Back squat steps up next time. [[f2]]',
  'Recovery week. Lighter on purpose. [[f1]] Planned sets done. [[f2]]',
  'Exercises changed. Workout order changed. [[f1]]',
  'Planned sets done. [[f1]] Weight stays next time. [[f2]]',
  'Lighter on purpose. [[f1]] Recovery week. [[f2]]',
  'Sets done as planned. [[f1]] Back after time away. [[f2]]',
  'Workouts done. [[f1]] Sets unchanged next week. [[f2]]',
  'Weight held. [[f1]] Reps building. [[f2]]',
  'Planned workouts done. [[f1]] Recovery week next. [[f2]]',
  'Order changed. Exercises changed too. [[f1]]',
  'Lifts done as planned. [[f1]] Nothing missed. [[f2]]',
  'Sets down next week. [[f1]] Lifts held, sets lighter. [[f2]]',
  'Recovery next. [[f1]] Lighter weeks, then back up. [[f2]]',
];
const PLAIN = [fact('f1', 'This workout', 'This workout: planned sets done.'), fact('f2', 'Your plan', 'Your plan: next week is lighter.')];
const language = (text) => checkAnswer(`${text}`, ['f1', 'f2'], [], PLAIN.map((f) => f.value)).reason;

test.each(TERSE)('a terse text is English: %s', (text) => expect(language(text)).toBeNull());

test.each([
  'Tu entrenador mantiene el peso por ahora. [[f1]]',
  'Semana de descanso. Menos peso a proposito. [[f1]]',
  'Erholungswoche. Absichtlich leichter. Alle Satze erledigt. [[f1]]',
  'Semaine facile. Charge en baisse. [[f1]]',
  'Blorf zint quab. Wemmel drosk. [[f1]]',
])('still not English: %s', (text) => expect(language(text)).toBe('language'));

test.each([
  ['fullwidth', 'digit', 'Your coach is keeping the Barbell Row at \uff17\uff10. [[f4]]'],
  ['a Roman numeral code point', 'digit', 'Your coach is keeping the Barbell Row for set \u2168. [[f4]]'],
  ['a superscript', 'digit', 'Your coach is keeping the Barbell Row\u00b2. [[f4]]'],
  ['a fraction', 'digit', 'Your coach is keeping the Barbell Row by \u00bd. [[f4]]'],
  ['another script\'s digit', 'digit', 'Your coach is keeping the Barbell Row at \u0e53. [[f4]]'],
  ['a second best with no record of its own', 'record', 'It is a new best on the Bench Press. [[f2]] Then on the Barbell Row it was another one. [[f4]]'],
  ['a record with no lift named', 'record', 'That is a record. [[f2]] Your coach is holding the Barbell Row. [[f4]]'],
  ['the word record resting on no record', 'record', 'The Barbell Row is on record pace. [[f4]]'],
])('structure: %s', (_name, reason, answer) => expect(run('review', answer)).toMatchObject({ ok: false, reason }));

test('the week\'s own count of bests names no lift', () => {
  const week = [fact('f1', 'Your latest review', 'Your latest review: you set 2 personal bests.', { kind: 'record' })];
  expect(run('review', 'You set personal bests along the way. [[f1]]', week)).toMatchObject({ ok: true });
});

test.each([
  ['a held lift that drops', 'Your coach is keeping the Barbell Row until it drops to a smaller load. [[f5]]'],
  ['a right word beside a wrong one', 'The Bench Press went up and then comes down. [[f3]]'],
  ['the weight raised, then lower', 'Your coach raised the Bench Press, and it sits lower next time. [[f3]]'],
])('an opposite direction word fails beside a right one: %s', (_name, answer) => expect(agreesWithTheCoach(answer, FACTS)).toBe(false));
