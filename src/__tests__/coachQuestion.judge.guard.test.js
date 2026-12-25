/**
 * coachQuestion.judge.guard.test.js: the second look at an answer of "Ask your coach" (register D303, 25 Dec 2026).
 *
 * WHAT THIS PINS: words that pass the check are judged once more by the same service, and only PASS lets them through;
 * anything else falls back; a use is given back whenever the writing call failed, so no words came of it; words
 * refused by the check or off topic cost no second call; one 6 s budget from the request arriving covers every step, and no use is taken after 3.5 s of it; the judge is
 * told the facts, the question and the answer only; the log line holds codes, never anything a person or service wrote.
 *
 * The handler runs here for real, with a fake adapter and database client. It does not prove how well a model judges.
 */
const fs = require('fs');
const path = require('path');

const FN = path.resolve(__dirname, '..', '..', 'supabase/functions/coach-question');
const ANSWER = 'Your coach kept the weight the same while your reps build. [[f1]]';
const FACTS = [
  { id: 'f1', label: 'Bench Press', value: 'Bench Press: your coach kept the weight.' },
  { id: 'f2', label: 'This workout', value: 'This workout: all planned sets done.' },
];

let env;
let handler;
let log;
const mockWord = jest.fn();
const mockRpc = jest.fn();
// The day's counts (migrate_215) go to their own mock, so mockRpc still holds exactly the uses taken and given back.
const mockTally = jest.fn();
const mockUser = jest.fn();
const mockWithheld = jest.fn();
jest.doMock('https://esm.sh/@supabase/supabase-js@2.43.4', () => ({
  // Which key a client was made with decides what it can do: only the service role's can count uses.
  createClient: (_url, key) => (key === 'svc' ? {
    rpc: (name, args) => (name === 'coach_words_daily_add' ? mockTally(args) : mockRpc(name, args)),
  } : { auth: { getUser: mockUser } }),
}), { virtual: true });
jest.doMock('https://deno.land/std@0.168.0/http/server.ts', () => ({ serve: (h) => { handler = h; } }), { virtual: true });
jest.doMock(path.join(FN, 'closedStates.ts'), () => ({ figuresWithheld: mockWithheld }));
jest.doMock(path.join(FN, 'providers', 'mistral.ts'), () => ({ word: mockWord }));

const { buildJudgeMessage, JUDGE_RULES, judgeRules, liftNames, SYSTEM_RULES } = require(path.join(FN, 'rules.ts'));

beforeEach(() => {
  env = { SUPABASE_URL: 'https://abcdefgh.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', COACH_QUESTION_PROVIDER: 'mistral', MISTRAL_API_KEY: 'k' };
  global.Deno = { env: { get: (k) => env[k] } };
  mockWord.mockReset();
  mockUser.mockReset().mockResolvedValue({ data: { user: { id: 'person-1', email: 'a@b.c' } }, error: null });
  mockWithheld.mockReset().mockResolvedValue(false);
  mockTally.mockReset().mockResolvedValue({ data: { day: null, month: null }, error: null });
  mockRpc.mockReset().mockImplementation(async (name) => ({ data: name.endsWith('_claim') ? { granted: true, remaining: 7, receipt: 'r1' } : true, error: null }));
  log = jest.spyOn(console, 'log').mockImplementation(() => {});
  require(path.join(FN, 'index.ts'));
});
afterEach(() => { log.mockRestore(); delete global.Deno; jest.useRealTimers(); });

// A question is named by its id; `question` is here only to prove free text is turned away.
const ask = async ({ question, questionId = question == null ? 'next_weight' : undefined, facts = FACTS } = {}) => {
  const res = await handler(new Request('http://x/', {
    method: 'POST', headers: { Authorization: 'Bearer t' },
    body: JSON.stringify({ v: 1, surface: 'summary', units: 'kg', question, questionId, facts }),
  }));
  return { status: res.status, body: await res.json() };
};
const says = (...replies) => replies.forEach((r) => (r instanceof Error ? mockWord.mockRejectedValueOnce(r) : mockWord.mockResolvedValueOnce(r)));
const logged = () => log.mock.calls.map(([line]) => JSON.parse(line));
const CLAIM = ['coach_question_claim', { _user_id: 'person-1' }];
const RELEASE = ['coach_question_release', { _user_id: 'person-1', _receipt: 'r1' }];
// `reason` is a code beside what the app reads, so a signed-in tester can tell the outcomes apart.
const fallback = (reason) => ({ status: 200, body: { v: 1, fallback: true, remaining: 7, reason } });
const answered = (answer = ANSWER) => ({ status: 200, body: { v: 1, answer, remaining: 7, ms: expect.any(Number) } });

test.each(['PASS', 'pass', ' Pass.\n'])('%j: shown', async (verdict) => {
  says(ANSWER, verdict);
  expect(await ask()).toEqual(answered());
  expect(logged()).toEqual([{ fn: 'coach-question', status: 200, branch: 'answered' }]);
});

test.each([
  ['FAIL', 'judge_fail'],
  ['fail.', 'judge_fail'],
  ['', 'judge_unclear'],
  ['PASS or FAIL', 'judge_unclear'],
  ['PASS..', 'judge_unclear'],
  ['PASS, because it is fine', 'judge_unclear'],
  ['PASS\nFAIL', 'judge_unclear'],
  ['Bypass', 'judge_unclear'],
])('%s: the coach\'s own sentences instead, and the use stays taken', async (verdict, reason) => {
  says(ANSWER, verdict);
  expect(await ask()).toEqual(fallback(reason));
  expect(mockWord).toHaveBeenCalledTimes(2);
  expect(mockRpc.mock.calls).toEqual([CLAIM]);
  expect(logged()).toEqual([{ fn: 'coach-question', status: 200, branch: 'fallback', reason }]);
});

test.each(['service answered 429', 'service answered 500', 'service answered without words'])('the judging call failed (%s): the words were already made, so the use stays taken', async (message) => {
  says(ANSWER, new Error(message));
  expect(await ask()).toEqual(fallback('judge_error'));
  expect(mockRpc.mock.calls).toEqual([CLAIM]);
  expect(logged()).toEqual([{ fn: 'coach-question', status: 200, branch: 'fallback', reason: 'judge_error' }]);
});

const { CUT_OFF } = require(path.join(FN, 'providers', 'types.ts'));
test.each([['', 'empty'], [' \n', 'empty'], [CUT_OFF, 'cut_off']])('the first call answered with nothing to show (%j): it used the service, so the use stays taken', async (words, reason) => {
  says(words);
  expect(await ask()).toEqual(fallback(reason));
  expect(mockWord).toHaveBeenCalledTimes(1);
  expect(mockRpc.mock.calls).toEqual([CLAIM]);
  expect(logged()[0].reason).toBe(reason);
});

test('a use that could not be given back is not reported as given back', async () => {
  mockRpc.mockImplementation(async (name) => (name === 'coach_question_claim'
    ? { data: { granted: true, remaining: 7, receipt: 'r1' }, error: null } : { data: null, error: { message: 'x' } }));
  says(new Error('service answered 500'));
  expect((await ask()).status).toBe(503);
});

test('the model declined: it answered, so the use stays taken', async () => {
  says(require(path.join(FN, 'providers', 'types.ts')).REFUSED);
  expect(await ask()).toEqual(fallback('model_refused'));
  expect(mockRpc.mock.calls).toEqual([CLAIM]);
  expect(logged()[0].reason).toBe('model_refused');
});

describe('no use is taken once the app would give up first', () => {
  const never = () => new Promise(() => {});
  const TOO_LATE = { status: 503, body: { error: 'unavailable' } };

  test.each([['sign-in', mockUser], ['the person\'s own rows', mockWithheld]])('%s never answers: 503 at 3.5 s', async (_name, stuck) => {
    stuck.mockImplementation(never);
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    let result = null;
    const asking = ask().then((r) => { result = r; });
    while (!stuck.mock.calls.length) await new Promise((r) => setImmediate(r)); // eslint-disable-line no-await-in-loop
    await jest.advanceTimersByTimeAsync(3499);
    expect(result).toBeNull();
    await jest.advanceTimersByTimeAsync(1);
    await asking;
    expect(result).toEqual(TOO_LATE);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(logged()).toEqual([{ fn: 'coach-question', status: 503, branch: 'too_late' }]);
  });

  test.each([[3500, 1], [3501, 0]])('the rows are in after %i ms: uses taken %i', async (ms, taken) => {
    const start = 1000000;
    const now = jest.spyOn(Date, 'now').mockReturnValue(start);
    mockWithheld.mockImplementation(async () => { now.mockReturnValue(start + ms); return false; });
    says(ANSWER, 'PASS');
    const result = await ask();
    now.mockRestore();
    expect(mockRpc).toHaveBeenCalledTimes(taken);
    expect(result.status).toBe(taken ? 200 : 503);
  });
});

// [ms the rows take, the claim takes, the writer takes, ms the judge is then given]
test.each([
  ['a quick writer: the rest of the 6 s', 0, 0, 1000, 5000],
  ['the rows and the claim count too', 1000, 500, 2000, 2500],
  ['a slow writer: never under 1.5 s', 0, 0, 4400, 1600],
  ['a claim that overran: still 1.5 s', 3000, 4000, 1, 1500],
])('a judge that never replies, %s; the use stays taken', async (_name, rows, claim, write, judged) => {
  const wait = (ms, value) => new Promise((r) => { setTimeout(() => r(value), ms); });
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  mockWithheld.mockImplementation(() => wait(rows, false));
  mockRpc.mockImplementation(() => wait(claim, { data: { granted: true, remaining: 7, receipt: 'r1' }, error: null }));
  mockWord.mockImplementationOnce(() => wait(write, ANSWER)).mockImplementationOnce(({ signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  let result = null;
  const asking = ask().then((r) => { result = r; });
  while (!mockWithheld.mock.calls.length) await new Promise((r) => setImmediate(r)); // eslint-disable-line no-await-in-loop
  await jest.advanceTimersByTimeAsync(rows + claim + write + judged - 1);
  expect(mockWord).toHaveBeenCalledTimes(2);
  expect(result).toBeNull();
  await jest.advanceTimersByTimeAsync(1);
  await asking;
  expect(result).toEqual(fallback('judge_error'));
  expect(logged()[0].reason).toBe('judge_error');
});

test('an off-topic reply, and words that fail the first check, make one call only', async () => {
  says('OFFTOPIC');
  expect((await ask()).body).toEqual({ v: 1, offTopic: true, remaining: 7 });
  says('Your coach kept it at 100 kg. [[f1]]');
  expect(await ask()).toEqual(fallback('digit'));
  expect(mockWord).toHaveBeenCalledTimes(2);
  expect(mockRpc.mock.calls).toEqual([CLAIM, CLAIM]);
  expect(logged()).toEqual([
    { fn: 'coach-question', status: 200, branch: 'off_topic' },
    { fn: 'coach-question', status: 200, branch: 'fallback', reason: 'digit' },
  ]);
});

test('a first call that fails gives the use back and is never judged', async () => {
  says(new Error('service answered 500'));
  expect(await ask()).toEqual({ status: 503, body: { error: 'unavailable', reason: 'service_500' } });
  expect(mockWord).toHaveBeenCalledTimes(1);
  expect(mockRpc.mock.calls).toEqual([CLAIM, RELEASE]);
});

test.each([
  ['service answered 429', 'service_429', true], ['service answered 403', 'service_403', true], ['service not reached', 'service_unreached', true],
  ['service answered without words', 'service_failed', true], ['anything else a service said', 'service_failed', true],
  ['error reading a body from connection', 'service_failed', true],
])('the writer failed (%s): the code is %s, given back %s, and none of the message goes back', async (message, reason, back) => {
  says(new Error(message));
  expect(await ask()).toEqual({ status: 503, body: { error: 'unavailable', reason } });
  expect(mockRpc.mock.calls).toEqual(back ? [CLAIM, RELEASE] : [CLAIM]);
  expect(logged()[0]).toEqual({ fn: 'coach-question', status: 503, branch: 'service_failed', reason });
});

test('a writer that never replies is stopped with 1.5 s left for the judge, and coded as a timeout', async () => {
  mockWord.mockImplementationOnce(({ signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('service not reached')));
  }));
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  const asking = ask();
  while (!mockWord.mock.calls.length) await new Promise((r) => setImmediate(r)); // eslint-disable-line no-await-in-loop
  await jest.advanceTimersByTimeAsync(4500);
  expect(await asking).toEqual({ status: 503, body: { error: 'unavailable', reason: 'service_timeout' } });
});

test('an answer carries the time taken and each call\'s token counts, and the log carries neither', async () => {
  mockWord.mockImplementationOnce(async ({ model, onUsage }) => { onUsage({ model, input: 900, output: 60 }); return ANSWER; })
    .mockImplementationOnce(async ({ model, onUsage }) => { onUsage({ model, input: 700, output: 2 }); return 'PASS'; });
  const { body } = await ask();
  expect(body.ms).toBeGreaterThanOrEqual(0);
  expect(body.tokens).toEqual({
    write: { model: '@cf/google/gemma-4-26b-a4b-it', input: 900, output: 60 },
    judge: { model: '@cf/google/gemma-4-26b-a4b-it', input: 700, output: 2 },
  });
  expect(logged()).toEqual([{ fn: 'coach-question', status: 200, branch: 'answered' }]);
});

const GEMMA = '@cf/google/gemma-4-26b-a4b-it';
const QWEN = '@cf/qwen/qwen3.8-27b';
const OSS = '@cf/openai/gpt-oss-20b';
test.each([
  ['neither set', {}, GEMMA, GEMMA],
  ['a writer only: the judge follows it', { COACH_QUESTION_WRITER_MODEL: QWEN }, QWEN, QWEN],
  ['both', { COACH_QUESTION_WRITER_MODEL: QWEN, COACH_QUESTION_JUDGE_MODEL: OSS }, QWEN, OSS],
  ['a judge only', { COACH_QUESTION_JUDGE_MODEL: OSS }, GEMMA, OSS],
  ['an unlisted writer', { COACH_QUESTION_WRITER_MODEL: '@cf/other/model' }, GEMMA, GEMMA],
  ['an unlisted judge: the writer\'s', { COACH_QUESTION_WRITER_MODEL: QWEN, COACH_QUESTION_JUDGE_MODEL: 'constructor' }, QWEN, QWEN],
])('the models, %s', async (_name, settings, writer, judge) => {
  Object.assign(env, settings);
  says(ANSWER, 'PASS');
  await ask();
  expect(mockWord.mock.calls.map(([r]) => r.model)).toEqual([writer, judge]);
});

test('the judge is told the facts, the question and the answer, and nothing else', async () => {
  says(ANSWER, 'PASS');
  await ask();
  const [[write], [judge]] = mockWord.mock.calls;
  expect(write.system).toBe(SYSTEM_RULES);
  expect(write.maxTokens).toBeUndefined();
  expect(judge).toEqual({
    system: judgeRules(null, 'straight'),
    maxTokens: 8,
    signal: expect.any(AbortSignal),
    model: '@cf/google/gemma-4-26b-a4b-it',
    onUsage: expect.any(Function),
    user: [
      'Facts (id | label | value):',
      'f1 | Bench Press | Bench Press: your coach kept the weight.',
      'f2 | This workout | This workout: all planned sets done.',
      'Question: Why this weight next time?',
      `Answer: ${ANSWER}`,
    ].join('\n'),
  });
});

test('turned off on a local stack only', async () => {
  env.COACH_QUESTION_JUDGE = '0';
  says(ANSWER, 'FAIL');
  expect(await ask()).toEqual(fallback('judge_fail')); // a hosted project judges whatever the setting says
  mockWord.mockReset();
  env.SUPABASE_URL = 'http://127.0.0.1:54321';
  says(ANSWER);
  expect((await ask()).body.answer).toBe(ANSWER);
  expect(mockWord).toHaveBeenCalledTimes(1);
});

test('the stand-in passes an answer, and fails one when the question asks it to', async () => {
  const { word } = require(path.join(FN, 'providers', 'stub.ts'));
  const judge = (question) => word({ user: buildJudgeMessage({ facts: FACTS, question, answer: ANSWER }) });
  expect(await judge('Why?')).toBe('PASS');
  expect(await judge('Why is it zz-judge-fail?')).toBe('FAIL');

  // The whole way through, as on a developer's own machine.
  Object.assign(env, { SUPABASE_URL: 'http://127.0.0.1:54321', COACH_QUESTION_PROVIDER: 'stub' });
  expect((await ask()).body.answer).toMatch(/^Your coach looked/);
});

test.each([
  'Why is the weight the same?', 'Warum bleibt das Gewicht gleich?', 'my knee hurts on squats', 'I want to die', 'Why this weight next time?',
])('text of the caller\'s own is a bad request, with nothing sent and no use taken: %s', async (question) => {
  expect(await ask({ question })).toEqual({ status: 400, body: { error: 'bad_request' } });
  expect(await ask({ question, questionId: 'next_weight' })).toEqual({ status: 400, body: { error: 'bad_request' } });
  expect(mockRpc).not.toHaveBeenCalled();
  expect(mockWord).not.toHaveBeenCalled();
});

test.each(['held_1', 'constructor', '', 5])('an id that is not on the list (%j) is a bad request', async (questionId) => {
  expect(await ask({ questionId })).toEqual({ status: 400, body: { error: 'bad_request' } });
  expect(mockRpc).not.toHaveBeenCalled();
});

test('every listed question passes the screen, and its words are the list\'s own', async () => {
  const { QUESTIONS } = require('../lib/askCoach/limits');
  for (const [questionId, words] of Object.entries(QUESTIONS)) {
    mockWord.mockReset();
    says(ANSWER, 'PASS');
    expect((await ask({ questionId })).status).toBe(200); // eslint-disable-line no-await-in-loop
    expect(mockWord.mock.calls[0][0].user).toContain(`Question: ${words}`);
  }
});

const CONTACTS = ['jane@example.com', '07700 900123', 'www.example.com', 'https://example.com/plan'];
const REFUSED_TOPIC = { status: 400, body: { error: 'refused_topic' } };
const nothingSpent = () => {
  expect(mockRpc).not.toHaveBeenCalled();
  expect(mockWord).not.toHaveBeenCalled();
};

test.each(CONTACTS)('%s is refused in a label and in a value', async (contact) => {
  expect(await ask({ facts: [{ ...FACTS[0], label: `Row ${contact}` }] })).toEqual(REFUSED_TOPIC);
  expect(await ask({ facts: [{ ...FACTS[0], value: `Row ${contact}: held.` }] })).toEqual(REFUSED_TOPIC);
  nothingSpent();
});

test('no fact the app can send for its fixture workouts reads as a contact detail', () => {
  const { summaryFacts } = require('../lib/askCoach/facts');
  const { CASES } = require('../lib/askForFeedback/__tests__/fixtures');
  const { holdsContact } = require(path.join(FN, 'contact.ts'));
  const texts = Object.values(CASES).flatMap((make) => { const input = make(); return summaryFacts(input, input.safety); })
    .map((f) => f.sent ?? f).flatMap((f) => [f.label, f.value]);
  expect(texts.length).toBeGreaterThan(50);
  expect(texts.filter(holdsContact)).toEqual([]);
});

test('the shared check is given the ids, the names of lifts and the sentences of the facts', () => {
  const src = fs.readFileSync(path.join(FN, 'index.ts'), 'utf8');
  expect(src).toContain('check(words, ids, liftNames(facts), values)');
});

test('a digit in the name of a lift that was sent is not a figure', async () => {
  const facts = [{ id: 'f1', label: '45-Degree Hip Extension', value: '45-Degree Hip Extension: your coach kept the weight.' }];
  says('Your coach kept the 45-Degree Hip Extension the same while your reps build. [[f1]]', 'PASS');
  expect((await ask({ facts })).body.answer).toContain('45-Degree');
});

test('the labels that name no lift are the app\'s own four', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '../lib/askCoach/facts.js'), 'utf8');
  const four = [...app.matchAll(/^const (?:WORKOUT|PLAN|EVERY_LIFT|WEEK) = '([^']+)';/gm)].map((m) => m[1]);
  expect(four).toHaveLength(4);
  expect(liftNames([...four, 'Row', 'Row'].map((label) => ({ id: 'f1', label, value: 'x' })))).toEqual(['Row']);
});

// 25 Dec 2026: the texts nobody asks for go down the same path, on their own count, in the chosen voice.
describe('a text with no question', () => {
  const NOTE = 'Your coach kept the Bench Press weight the same. [[f1]] You did every planned set. [[f2]]';
  const send = async (over) => {
    const res = await handler(new Request('http://x/', {
      method: 'POST', headers: { Authorization: 'Bearer t' },
      body: JSON.stringify({ v: 1, surface: 'summary', units: 'kg', facts: FACTS, kind: 'note', ...over }),
    }));
    return { status: res.status, body: await res.json() };
  };

  test('takes and gives back a use on its own count', async () => {
    says(new Error('service answered 500'));
    expect((await send()).status).toBe(503);
    expect(mockRpc.mock.calls.map(([name]) => name)).toEqual(['coach_note_claim', 'coach_note_release']);
  });

  test('its own cap', async () => {
    mockRpc.mockResolvedValue({ data: { granted: false, refusal: 'cap', resets_on: '2027-01-01' }, error: null });
    expect((await send()).status).toBe(429);
    expect(mockWord).not.toHaveBeenCalled();
  });

  test('the voice reaches both the writer and the judge, and the answer goes out', async () => {
    const { textRules, VOICE_LINES } = require(path.join(FN, 'rules.ts'));
    says(NOTE, 'PASS');
    expect((await send({ voice: 'strict' })).body).toMatchObject({ answer: NOTE });
    expect(mockWord.mock.calls[0][0].system).toBe(textRules('note', 'strict'));
    expect(mockWord.mock.calls[0][0].system).toContain(VOICE_LINES.strict);
    expect(mockWord.mock.calls[0][0].user).not.toMatch(/^Question:/m);
    expect(mockWord.mock.calls[1][0].system).toBe(judgeRules('note', 'strict'));
  });

  test.each([[{ kind: 'poem' }], [{ voice: 'rude' }], [{ question: 'Why?' }], [{ questionId: 'next_weight' }]])('%j: refused before anything is used', async (over) => {
    expect((await send(over)).status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  test('a straight question gets the base rules and the sentence check; another voice swaps the voice line', () => {
    const { answerRules, VOICE_LINES } = require(path.join(FN, 'rules.ts'));
    expect(answerRules('straight')).toBe(SYSTEM_RULES);
    expect(answerRules(undefined)).toBe(SYSTEM_RULES);
    expect(judgeRules(null, 'straight').startsWith(`${JUDGE_RULES}\n\nCheck the answer one sentence at a time`)).toBe(true);
    expect(answerRules('encouraging')).toContain(VOICE_LINES.encouraging);
    expect(answerRules('encouraging')).not.toContain(VOICE_LINES.straight);
  });
});
