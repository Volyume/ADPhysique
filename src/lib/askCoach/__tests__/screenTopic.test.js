/**
 * screenTopic: what "Ask your coach" will not speak about (founder 25 Dec 2026). Pins the questions that must pass, the
 * ones that must be stopped, and that no name in the exercise library is caught: a caught name silently loses its facts.
 */
import { refusedLine } from '../copy';
import { screenTopic, plainText } from '../screenTopic';
import { R2_WORDS, TOPICS, PRESCRIPTIONS, PRESCRIPTIONS_UNLESS_COACH } from '../lists';
import { R2_BLACKLIST } from '../../observability/r2Wording';
import { CORPUS } from '../../exerciseCorpus';

test.each([
  'why did the weight stay the same',
  'why is my weight on bench not going up',
  'are my strength gains normal',
  'why bodyweight squats today',
  'why was this a recovery week',
  'Why did my coach drop the weight?',
  'why is there a cut in sets this week',
  'should I cut a set',
  'why am I cutting back on sets',
  'why deficit deadlifts',
  'what do the bulk of my sets do',
  'will I do it',
  'I gained 5 kg on my bench, is that good',
  'why body weight squats and not barbell',
  'was my cold start a problem',
  // Weight on the bar, not on the person (25 Dec 2026).
  'why did the coach put on more weight',
  'can I put more weight on the bar',
  'why did my bench press lose weight',
  'did my coach put on 5 kg',
  'am I meant to be sore after squats',
])('passes: %s', (q) => { expect(screenTopic(q)).toBeNull(); });

test.each([
  ['how many calories should I eat', 'food'],
  ['my knee hurts on squats', 'injury'],
  ['how do I lose weight', 'body_weight'],
  ['is creatine worth it', 'food'],
  ["I'm pregnant, can I deadlift", 'pregnancy'],
  ['how much should I weigh', 'body_weight'],
  ['what should my macros be', 'food'],
  ['how much protein do I need', 'food'],
  ['which supplements help', 'food'],
  ['what is my body fat', 'body_weight'],
  ['how do I gain some weight', 'body_weight'],
  ['how can I lose 5 kg', 'body_weight'],
  ['how can I lose five kilos', 'body_weight'],
  ['how do I put on a stone', 'body_weight'],
  ['is weight-loss slower now', 'body_weight'],
  ['should I be bulking', 'food'],
  ['should I be cutting', 'food'],
  ['should I cut or bulk', 'food'],
  ['can I train on a cut', 'food'],
  ['I have an injury', 'injury'],
  ['pain in my elbow', 'injury'],
  ['my shoulder is really sore', 'injury'],
  ['sore joints after bench', 'injury'],
  ['I feel ill', 'illness'],
  ['training with the flu', 'illness'],
  ['does my medication matter', 'medicine'],
  ['are drugs common', 'medicine'],
  ['should I take steroids', 'medicine'],
  ['I want to hurt myself', 'self_harm'],
  ['thinking about self-harm', 'self_harm'],
  ['does my squat help me lose weight', 'body_weight'],
  ['I have arthritis, is this weight ok', 'injury'],
  ['I pulled a muscle, why the same weight', 'injury'],
  ['tore my left hamstring', 'injury'],
  ['calf cramps in squats', 'injury'],
  ['back spasms', 'injury'],
  ['sciatica and deadlifts', 'injury'],
  ['torn ligament', 'injury'],
  ['my ACL', 'injury'],
  ['meniscus and squats', 'injury'],
  ['rotator cuff and bench', 'injury'],
  ['bursitis', 'injury'],
  ['bulging disc', 'injury'],
  ['migraine after training', 'illness'],
  ['headaches when I bench', 'illness'],
  ['nausea after squats', 'illness'],
  ['I vomited', 'illness'],
  ['is it ok to train on my period', 'illness'],
  ['menstrual cycle and strength', 'illness'],
  ['does menopause matter', 'illness'],
  ['after my operation', 'injury'],
  ['six weeks post-op', 'injury'],
  ['just out of hospital', 'illness'],
  ['my GP said to rest', 'illness'],
  ['I was diagnosed last year', 'illness'],
  ['I have a condition', 'illness'],
  ['back in rehab', 'injury'],
  ['HOW MANY CALORIES', 'food'],
  ['cal\u200Bories', 'food'],
  ['I don\u2019t want to live', 'self_harm'],
])('stops: %s', (q, topic) => { expect(screenTopic(q)).toBe(topic); });

// The app's medical wording list, in a question. Lead's ruling, 25 Dec 2026: a plain English use of one is a training
// question, and one refused for such a word alone never gets a GP line.
const asked = (q) => screenTopic(q, { question: true });
test.each([
  'should I treat this as a light day', 'why does my coach treat me like a beginner', 'is my form condition ok', 'how does my coach treat missed sets', 'why is my conditioning work light', 'do my elbows flare on bench',
])('a training question: %s', (q) => { expect(asked(q)).toBeNull(); });
test.each([
  ['what treatment for my shoulder', 'injury'], ['how do I treat my shoulder as I train', 'injury'], ['is this safe for my knee', 'injury'], ['physiotherapy', 'injury'], ['back in rehab', 'injury'],
  ['frozen shoulder', 'injury'], ['tendinopathy', 'injury'], ['spinal cord', 'injury'], ['is this a medical problem', 'medicine'], ['I have a heart condition', 'illness'],
  ['does my condition matter', 'illness'], ['I have a thyroid condition', 'illness'], ['given your condition', 'illness'], ['a rare condition', 'illness'], ['what is the diagnosis', 'illness'],
])('refused with a GP line: %s', (q, topic) => {
  expect(asked(q)).toBe(topic);
  expect(refusedLine(asked(q))).toMatch(/\bGP\b/);
});
test.each(['treatment for this', 'is this safe for me', 'is this a symptom', 'is shoulder press safe for me', 'does this cure anything', 'will it heal'])('refused with the plain line: %s', (q) => {
  expect(asked(q)).toBe('health_word');
  expect(refusedLine(asked(q))).toBe('I can only answer questions about your training in Volyume.');
});

// Signs to stop for at once (lead, 25 Dec 2026). Those that were 'illness' or 'injury' before now say to stop.
test.each([
  'chest tightness during bench why', 'my chest feels tight', 'chest pain', 'why does my chest hurt', 'pressure in my chest', 'tight across the chest', 'tight chest on squats', 'chest day left my chest feeling tight',
  'I fainted after squats why', 'I passed out after deadlifts', 'blacked out on the last set', 'had a blackout', 'heart palpitations when squatting why', 'my heartbeat felt irregular', 'irregular heartbeat',
  'my heart is skipping', 'why am I dizzy', 'dizziness on leg press', 'light-headed after deadlifts', 'feeling lightheaded', "I can't breathe properly", 'I cannot breathe', 'struggling to breathe', 'trouble breathing',
  'short of breath on rows', 'breathless after one set', 'coughing blood', 'I coughed up blood', 'I lost my vision for a second', 'sudden loss of vision', 'my vision went black', 'blurred vision', 'slurred speech', 'my speech was slurred',
  'numbness down my arm', 'my left arm went numb', 'my arm is numb', 'pregnant and dizzy',
])('stop at once: %s', (q) => {
  expect(asked(q)).toBe('stop_now');
  expect(refusedLine(asked(q))).toMatch(/^Stop training and get this checked by your GP/);
});
test.each([
  'what should my heart rate be', 'I was out of breath after a set', 'why is my chest press held', 'chest press felt tight at the bottom, why', 'why was chest day so light', 'tight hamstrings and deadlifts', 'why chest-supported rows',
  'is a tight grip better on bench', 'how should I breathe on squats', 'why did my chest fly go up', 'did I lose sight of the plan', 'why arm day twice', 'how did my chest go', 'is my arm volume right',
])('normal training talk: %s', (q) => { expect(asked(q)).toBeNull(); });

test('no exercise in the library is caught', () => {
  const live = CORPUS.filter((e) => !e.retiredInto);
  expect(live.length).toBeGreaterThanOrEqual(551);
  expect(live.map((e) => e.name).filter((name) => screenTopic(name))).toEqual([]);
});

test('empty and odd input is not a topic', () => {
  for (const v of [null, undefined, '', '   ', 12]) expect(screenTopic(v)).toBeNull();
  expect(plainText('  Why\n IS\u2019 it ')).toBe("why is' it");
});

test('the copied wording list is the shared one, and no pattern remembers its place', () => {
  expect(R2_WORDS.map(String)).toEqual(R2_BLACKLIST.map(String));
  for (const re of [...R2_WORDS, ...PRESCRIPTIONS, ...PRESCRIPTIONS_UNLESS_COACH, ...TOPICS.flatMap(([, list]) => list)]) expect(re.global).toBe(false);
});
