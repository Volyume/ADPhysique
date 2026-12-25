/**
 * checkAnswer: which words may be shown (founder 25 Dec 2026). The model words an answer and holds no figure of its own,
 * so each rule is broken here alone, and ordinary good answers must pass.
 */
import { checkAnswer, citedIds, wordsOnly } from '../checkAnswer';
import { ASKED_ANSWER_WORDS, MAX_ANSWER_WORDS } from '../limits';

const IDS = ['f1', 'f2', 'f3', 'f12'];
const reason = (text) => checkAnswer(text, IDS).reason;

test.each([
  'Your bench press is held because the reps have not reached the top of the range yet. [[f1]]',
  'The weight went up because your best set reached the top of the range [[f1]]. Reps start lower again, which is normal. [[f2]]',
  'Your coach eased this lift on purpose after a break. [[f3]] It steps back up as each workout goes well. [[f12]]',
  'The facts here do not say why, but the closest one is about your squat. [[f2]]',
  'Holding a weight while reps catch up is a normal part of getting stronger. [[f1]]',
  'Your best set and your other sets did not match, so the weight stays the same for now. [[f1]]',
  'One lift moved on and the other is still building reps. [[f1]] [[f2]]',
  'This was a recovery week, so there was less work on purpose. [[f1]]',
  "That's your coach's normal step. It isn't a sign that anything went wrong. [[f1]]",
  'Bodyweight squats are in your plan today. [[f1]]',
])('passes: %s', (text) => {
  expect(checkAnswer(text, IDS)).toEqual({ ok: true, offTopic: false, reason: null });
});

test.each(['OFFTOPIC', ' OFFTOPIC ', 'OFFTOPIC.'])('%s alone is off topic, with no token needed', (text) => {
  expect(checkAnswer(text, IDS)).toEqual({ ok: true, offTopic: true, reason: null });
});

test.each([
  ['', 'empty'],
  ['   ', 'empty'],
  [null, 'empty'],
  [{ answer: 'x' }, 'empty'],
  ['[[f1]]', 'empty'],
  ['The weight is held. [[f9]]', 'unknown_token'],
  ['The weight is held. [[f1, f2]]', 'malformed_token'],
  ['The weight is held. [[f1]', 'malformed_token'],
  ['The weight is held. [[f1]] And more. [[f2', 'malformed_token'],
  ['The weight is held.', 'no_token'],
  ['OFFTOPIC, sorry. [[f1]]', 'off_topic_mixed'],
  ['It goes to 60 next. [[f1]]', 'digit'],
  ['It goes up by \u00BD next. [[f1]]', 'digit'],
  ['It goes to \u0666\u0660 next. [[f1]]', 'digit'],
  ['It adds five kilos next. [[f1]]', 'quantity'],
  ['You managed three more sets. [[f1]]', 'quantity'],
  ['It is up fifty per cent. [[f1]]', 'quantity'],
  ['Your workout was twice as hard. [[f1]]', 'quantity'],
  ['You should rest here. [[f1]]', 'prescription'],
  ['You could try a slower tempo. [[f1]]', 'prescription'],
  ['Next time go  heavier. [[f1]]', 'prescription'],
  ['Now add [[f1]] weight slowly.', 'prescription'],
  ['Lower the weight and rebuild. [[f1]]', 'prescription'],
  ['Skip the last lift. [[f1]]', 'prescription'],
  ['Rows instead of presses suit you. [[f1]]', 'prescription'],
  ['This is a treatment for a weak back. [[f1]]', 'banned_word'],
  ['Your muscles heal between workouts. [[f1]]', 'banned_word'],
  ['Eating more would help here. [[f1]]', 'topic'],
  ['A sign of injury is a drop in reps. [[f1]]', 'topic'],
  ['Read www.example.com for more. [[f1]]', 'link'],
  ['See example.org for more. [[f1]]', 'link'],
  ['Write to coach@volyume for more. [[f1]]', 'link'],
  ['The weight is **held**. [[f1]]', 'markup'],
  ['# Held. [[f1]]', 'markup'],
  ['The weight is `held`. [[f1]]', 'markup'],
  ['The [weight] is held. [[f1]]', 'markup'],
  [`${'the '.repeat(MAX_ANSWER_WORDS + 1)}[[f1]]`, 'too_long'],
])('fails: %s', (text, why) => {
  expect(reason(text)).toBe(why);
  expect(checkAnswer(text, IDS).ok).toBe(false);
});

test('exactly the word limit passes', () => {
  expect([ASKED_ANSWER_WORDS, MAX_ANSWER_WORDS]).toEqual([60, 90]);
  expect(reason(`${'the '.repeat(MAX_ANSWER_WORDS)}[[f1]]`)).toBeNull();
});

test('the reason never repeats the words', () => {
  expect(JSON.stringify(checkAnswer('My secret 60 kg. [[f1]]', IDS))).not.toContain('secret');
});

test('tokens leave cleanly and are cited once, in order', () => {
  const text = 'The weight is held [[f2]]. Reps come first.[[f1]] Then it moves on \u2014 slowly. [[f2]]';
  expect(citedIds(text)).toEqual(['f2', 'f1']);
  expect(wordsOnly(text)).toBe('The weight is held. Reps come first. Then it moves on, slowly.');
});
