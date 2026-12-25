/**
 * coachQuestion.daily.guard.test.js: the counts by day of the coach's words and the warning before a limit is reached
 * (migrate_215, register D303; the owner, 25 Dec 2026).
 *
 * WHAT THIS PINS: the table holds numbers by day and names nobody; only the service role can add to it; every request
 * that reached the count of uses is counted once, whichever way it ended, after the answer and never in its way; a
 * missing migration changes nothing the app sees; the warning email goes to the stored address, else the secret, never
 * one in the source, and carries totals only; a kind switched off in the settings takes no use, and a read that fails
 * switches nothing off.
 *
 * The SQL is read as text: it has not been run here. The handler runs for real, with fake adapter, database and fetch.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const FN = path.join(ROOT, 'supabase/functions/coach-question');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const SQL = read('supabase/migrate_215_coach_words_daily.sql').replace(/^\s*--.*$/gm, '');
const INDEX = read('supabase/functions/coach-question/index.ts').replace(/^\s*\/\/.*$/gm, '');

const SIGNATURE = 'public.coach_words_daily_add(integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, bigint, bigint, numeric)';
const COUNTS = ['notes', 'reviews', 'changes', 'questions', 'shown', 'stopped_code', 'stopped_judge', 'cut_off',
  'service_failed', 'refused_cap', 'refused_ceiling', 'input_tokens', 'output_tokens'];
const ADDED = [...COUNTS, 'switched_off'];

describe('migrate_215', () => {
  test('the table holds numbers by day, with no id and no words', () => {
    const table = /CREATE TABLE IF NOT EXISTS public\.coach_words_daily \(\n([\s\S]*?)\n\);/.exec(SQL)[1];
    const columns = table.split('\n').map((l) => l.trim().split(' ').slice(0, 2));
    expect(columns.map(([name]) => name)).toEqual(['day', ...COUNTS, 'neurons_estimate', 'month_warned', 'switched_off']);
    for (const [name, type] of columns) expect([name, type]).toEqual([name, expect.stringMatching(/^(date|integer|bigint|numeric|smallint)$/)]);
    expect(table).not.toMatch(/\btext\b|jsonb/i);
    expect(SQL).not.toMatch(/uuid|_user_id|user_id|device/i);
  });

  test('closed to the app, and only the service role may add to it', () => {
    expect(SQL).toContain('ALTER TABLE public.coach_words_daily ENABLE ROW LEVEL SECURITY;');
    expect(SQL).toContain('REVOKE ALL ON TABLE public.coach_words_daily FROM PUBLIC, anon, authenticated;');
    expect(SQL).toContain('SECURITY DEFINER\nSET search_path = public, pg_temp');
    expect(SQL).toContain(`REVOKE ALL ON FUNCTION ${SIGNATURE} FROM PUBLIC, anon, authenticated;`);
    expect(SQL.match(/GRANT [^;]*;/g)).toEqual([
      'GRANT SELECT ON TABLE public.coach_words_settings TO service_role;',
      `GRANT EXECUTE ON FUNCTION ${SIGNATURE} TO service_role;`,
    ]);
    expect(SQL).not.toContain('CREATE POLICY');
  });

  test('the settings are closed to the app and the file writes no row or address', () => {
    expect(SQL).toContain('CREATE TABLE IF NOT EXISTS public.coach_words_settings (\n  key text PRIMARY KEY,\n  value text NOT NULL,');
    expect(SQL).toContain('ALTER TABLE public.coach_words_settings ENABLE ROW LEVEL SECURITY;');
    expect(SQL).toContain('REVOKE ALL ON TABLE public.coach_words_settings FROM PUBLIC, anon, authenticated;');
    expect(SQL).not.toMatch(/INSERT INTO public\.coach_words_settings/);
    expect(read('supabase/migrate_215_coach_words_daily.sql')).not.toContain('@');
  });

  test('safe to run over the first draft', () => {
    expect(SQL).toContain('ALTER TABLE public.coach_words_daily ADD COLUMN IF NOT EXISTS switched_off integer NOT NULL DEFAULT 0');
    // The one thing it drops: the draft's function, which had one count fewer.
    expect(SQL.match(/\bDROP\b[^;]*;/g)).toEqual([`DROP FUNCTION IF EXISTS ${SIGNATURE.replace('integer, ', '')};`]);
  });

  test('additive, re-runnable, adds up, and returns each warning once', () => {
    expect(SQL).not.toMatch(/\bTRUNCATE\b|DELETE FROM|ALTER TABLE public\.coach_question/);
    for (const name of [...ADDED, 'neurons_estimate']) expect(SQL).toContain(`${name} = d.${name} + excluded.${name}`);
    // The day: before and after. The month: a flag, since a use given back lowers its count.
    for (const share of ['0.9', '0.7']) {
      expect(SQL).toContain(`v_neurons >= c_day_neurons * ${share} AND v_neurons - _neurons < c_day_neurons * ${share}`);
      expect(SQL).toContain(`v_used >= c_ceiling * ${share}`);
    }
    expect(SQL).toContain('c_day_neurons constant numeric := 10000;');
    expect(SQL).toContain('c_ceiling constant integer := public.coach_question_app_ceiling();');
    expect(SQL).toContain('month_warned >= v_month_at');
    expect(read('supabase/migrate_215_coach_words_daily.sql')).toContain('-- Applied remotely: YES, 2026-12-25');
  });
});

describe('the function counts and warns', () => {
  test('one call, in a finally, never awaited by the answer, with numbers only', () => {
    expect(INDEX).toContain('  } finally {\n    if (tally) countRequest(tally)\n  }');
    expect(INDEX.match(/countRequest\(/g)).toHaveLength(2); // the function and that one call
    expect(INDEX).not.toMatch(/await countRequest|await work\b/);
    expect(INDEX).toContain("if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work)");
    const count = INDEX.slice(INDEX.indexOf('function countRequest('), INDEX.indexOf('const text = (v'));
    expect(count).not.toMatch(/asked|facts|question\b|answer|user|claim|receipt|reason/);
  });

  test('the address is not in the source, and the email carries totals only', () => {
    const email = INDEX.slice(INDEX.indexOf('async function emailOwner('), INDEX.indexOf('function countRequest('));
    expect(email).toContain("const to = stored.trim() || (Deno.env.get('COACH_WORDS_ALERT_EMAIL') ?? '').trim()");
    expect(email).toContain('if (!to) return');
    expect(INDEX.replace(/https:\/\/\S+/g, '')).not.toMatch(/[a-z0-9._+-]+@[a-z0-9-]+\.[a-z]{2,}/i);
    // Only the two limits and the totals are ever put into it; the fixed option that names the kinds is set aside.
    expect([...new Set(email.match(/\$\{[^}]+\}/g))]).toEqual(['${at}', '${limit}', '${totals.day_requests}', '${totals.day_neurons}', '${totals.month_used}', '${totals.month_ceiling}']);
    const rest = email.replace('(note, review, change, question)', '');
    expect(rest).not.toMatch(/asked|facts|\bwords\.|question|answer|user\.|claim|receipt|reason|tokens/);
    expect(email).not.toContain('\u2014');
  });
});

let env;
let handler;
let warn;
const mockWord = jest.fn();
const mockRpc = jest.fn();
const mockTally = jest.fn();
const mockSetting = jest.fn();
let rows;
jest.doMock('https://esm.sh/@supabase/supabase-js@2.43.4', () => ({
  createClient: (_url, key) => (key === 'svc'
    ? {
      rpc: (name, args) => (name === 'coach_words_daily_add' ? mockTally(args) : mockRpc(name, args)),
      from: (table) => ({ select: () => ({ eq: (_column, key) => ({ maybeSingle: () => mockSetting(table, key) }) }) }),
    }
    : { auth: { getUser: async () => ({ data: { user: { id: 'person-1' } }, error: null }) } }),
}), { virtual: true });
jest.doMock('https://deno.land/std@0.168.0/http/server.ts', () => ({ serve: (h) => { handler = h; } }), { virtual: true });
jest.doMock(path.join(FN, 'closedStates.ts'), () => ({ figuresWithheld: async () => false }));
jest.doMock(path.join(FN, 'providers', 'mistral.ts'), () => ({ word: mockWord }));

const ANSWER = 'Your coach kept the weight the same while your reps build. [[f1]]';
const FACTS = [{ id: 'f1', label: 'Bench Press', value: 'Bench Press: your coach kept the weight.' }];
const quiet = { day: null, month: null };
const zero = Object.fromEntries([...ADDED, 'neurons'].map((n) => [`_${n}`, 0]));
const granted = async (name) => ({ data: name.endsWith('_claim') ? { granted: true, remaining: 7, receipt: 'r1' } : true, error: null });
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); }; // eslint-disable-line no-await-in-loop

beforeEach(() => {
  jest.resetModules(); // the switches are remembered for a minute by each loaded copy
  rows = {};
  mockSetting.mockReset().mockImplementation(async (_table, key) => ({ data: key in rows ? { value: rows[key] } : null, error: null }));
  env = { SUPABASE_URL: 'https://abcdefgh.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', COACH_QUESTION_PROVIDER: 'mistral', MISTRAL_API_KEY: 'k' };
  global.Deno = { env: { get: (k) => env[k] } };
  global.fetch = jest.fn(async () => ({ status: 200, json: async () => ({ id: 'e1' }) }));
  mockWord.mockReset().mockResolvedValueOnce(ANSWER).mockResolvedValueOnce('PASS');
  mockRpc.mockReset().mockImplementation(granted);
  mockTally.mockReset().mockResolvedValue({ data: quiet, error: null });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  require(path.join(FN, 'index.ts'));
});
afterEach(() => { jest.restoreAllMocks(); delete global.Deno; delete global.fetch; });

const ask = async (over = {}) => {
  const res = await handler(new Request('http://x/', {
    method: 'POST', headers: { Authorization: 'Bearer t' },
    body: JSON.stringify({ v: 1, surface: 'summary', units: 'kg', questionId: 'next_weight', facts: FACTS, ...over }),
  }));
  const out = { status: res.status, body: await res.json() };
  await settle();
  return out;
};
const counted = () => mockTally.mock.calls.map(([args]) => args);

test('a shown answer, with both calls\' tokens at the model\'s rate', async () => {
  mockWord.mockReset()
    .mockImplementationOnce(async ({ model, onUsage }) => { onUsage({ model, input: 900, output: 60 }); return ANSWER; })
    .mockImplementationOnce(async ({ model, onUsage }) => { onUsage({ model, input: 100, output: 40 }); return 'PASS'; });
  expect((await ask()).body.answer).toBe(ANSWER);
  expect(counted()).toEqual([{
    ...zero, _questions: 1, _shown: 1, _input_tokens: 1000, _output_tokens: 100,
    _neurons: expect.closeTo((1000 * 9091 + 100 * 27273) / 1e6, 6),
  }]);
});

test.each([['note', '_notes'], ['review', '_reviews'], ['change', '_changes']])('a %s is counted by its kind', async (kind, column) => {
  mockWord.mockReset().mockRejectedValue(new Error('service answered 429'));
  expect((await ask({ kind, questionId: undefined })).status).toBe(503);
  expect(counted()).toEqual([{ ...zero, [column]: 1, _service_failed: 1 }]);
});

const { CUT_OFF, REFUSED } = require(path.join(FN, 'providers', 'types.ts'));
test.each([
  ['cut off', [CUT_OFF], '_cut_off'],
  ['empty', [''], '_stopped_code'],
  ['declined', [REFUSED], '_stopped_code'],
  ['off topic', ['OFFTOPIC'], '_stopped_code'],
  ['refused by the check', ['Your coach kept it at 100 kg. [[f1]]'], '_stopped_code'],
  ['judged FAIL', [ANSWER, 'FAIL'], '_stopped_judge'],
  ['the judge failing', [ANSWER, new Error('x')], '_stopped_judge'],
])('%s', async (_name, replies, column) => {
  mockWord.mockReset();
  replies.forEach((r) => (r instanceof Error ? mockWord.mockRejectedValueOnce(r) : mockWord.mockResolvedValueOnce(r)));
  await ask();
  expect(counted()).toEqual([{ ...zero, _questions: 1, [column]: 1 }]);
});

test.each([['cap', 429, '_refused_cap'], ['ceiling', 503, '_refused_ceiling']])('refused by the %s: counted, with no use', async (refusal, status, column) => {
  mockRpc.mockResolvedValue({ data: { granted: false, refusal, resets_on: '2027-01-01' }, error: null });
  expect((await ask()).status).toBe(status);
  expect(counted()).toEqual([{ ...zero, [column]: 1 }]);
});

test('a request refused before the count of uses is not counted', async () => {
  expect((await ask({ questionId: 'nothing' })).status).toBe(400);
  expect(mockTally).not.toHaveBeenCalled();
});

test.each([
  ['the migration is not applied', () => mockTally.mockResolvedValue({ data: null, error: { code: 'PGRST202' } })],
  ['the call rejects', () => mockTally.mockRejectedValue(new Error('x'))],
  ['the call throws', () => mockTally.mockImplementation(() => { throw new Error('x'); })],
])('%s: the answer is the same', async (_name, broken) => {
  broken();
  expect(await ask()).toEqual({ status: 200, body: { v: 1, answer: ANSWER, remaining: 7, ms: expect.any(Number) } });
  expect(warn.mock.calls).toEqual([['coach-words usage: not counted']]);
});

test('a count that never returns does not hold the answer, and is given up after 3 s', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  mockTally.mockImplementation(() => new Promise(() => {}));
  expect((await ask()).status).toBe(200); // the answer is back with the count still open
  expect(warn).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(3000);
  expect(warn.mock.calls).toEqual([['coach-words usage: not counted']]);
  jest.useRealTimers();
});

const crossed = { day: 70, month: 90, day_requests: 812, day_neurons: 7012, month_used: 19800, month_ceiling: 22000 };

test('a crossing is logged and emailed, one email each, to the secret address', async () => {
  Object.assign(env, { RESEND_API_KEY: 're_k', COACH_WORDS_ALERT_EMAIL: 'owner@example.test' });
  mockTally.mockResolvedValue({ data: crossed, error: null });
  await ask();
  expect(warn.mock.calls).toEqual([['coach-words usage: day 70%'], ['coach-words usage: month 90%']]);
  const sent = global.fetch.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)]);
  expect(sent.map(([url]) => url)).toEqual(['https://api.resend.com/emails', 'https://api.resend.com/emails']);
  for (const [, email] of sent) {
    expect(Object.keys(email).sort()).toEqual(['from', 'subject', 'text', 'to']);
    expect(email.to).toEqual(['owner@example.test']);
    expect(email.text).toContain('812 requests, about 7012 of 10000 Neurons');
    expect(email.text).toContain('19800 of 22000 uses');
    expect(email.text).not.toMatch(/Bench|person-1|Why this weight|\u2014/);
  }
  expect(sent[0][1].subject).toBe('Volyume coach words: 70% of the day\'s free allowance');
  expect(sent[1][1].subject).toBe('Volyume coach words: 90% of the month\'s app cap');
});

test.each([['RESEND_API_KEY'], ['COACH_WORDS_ALERT_EMAIL']])('without %s: the line is logged and nothing is sent', async (missing) => {
  Object.assign(env, { RESEND_API_KEY: 're_k', COACH_WORDS_ALERT_EMAIL: 'owner@example.test' });
  delete env[missing];
  mockTally.mockResolvedValue({ data: { ...crossed, month: null }, error: null });
  await ask();
  expect(warn.mock.calls).toEqual([['coach-words usage: day 70%']]);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('an email that fails says so in one line and changes nothing', async () => {
  Object.assign(env, { RESEND_API_KEY: 're_k', COACH_WORDS_ALERT_EMAIL: 'owner@example.test' });
  global.fetch.mockResolvedValue({ status: 422, json: async () => ({ message: 'owner@example.test' }) });
  mockTally.mockResolvedValue({ data: { ...crossed, month: null }, error: null });
  expect((await ask()).status).toBe(200);
  expect(warn.mock.calls).toEqual([['coach-words usage: day 70%'], ['coach-words usage: email not sent']]);
});

test.each([['takes the work', () => {}], ['throws', () => { throw new Error('x'); }]])('a host that keeps work alive and %s: the answer is the same', async (_name, does) => {
  global.EdgeRuntime = { waitUntil: jest.fn(does) };
  try {
    expect((await ask()).status).toBe(200);
    expect(global.EdgeRuntime.waitUntil.mock.calls).toEqual([[expect.any(Promise)]]);
  } finally {
    delete global.EdgeRuntime;
  }
});

describe('a kind switched off', () => {
  const SWITCHED = { status: 503, body: { error: 'unavailable' } };

  test.each([['note', 'note'], ['review', 'review'], ['change', 'change'], ['question', undefined]])('%s: unavailable, no use taken, counted', async (name, kind) => {
    rows.kinds_off = ` ${name.toUpperCase()} , other`;
    expect(await ask(kind ? { kind, questionId: undefined } : {})).toEqual(SWITCHED);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockWord).not.toHaveBeenCalled();
    expect(counted()).toEqual([{ ...zero, _switched_off: 1 }]);
  });

  test('the other kinds carry on', async () => {
    rows.kinds_off = 'note,review,change';
    expect((await ask()).status).toBe(200);
    expect(mockSetting.mock.calls).toEqual([['coach_words_settings', 'kinds_off']]);
  });

  test('read at most once a minute', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await ask();
    rows.kinds_off = 'question';
    now.mockReturnValue(1_059_999);
    mockWord.mockResolvedValueOnce(ANSWER).mockResolvedValueOnce('PASS');
    expect((await ask()).status).toBe(200);
    now.mockReturnValue(1_060_000);
    expect(await ask()).toEqual(SWITCHED);
    expect(mockSetting).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['answers with an error', () => mockSetting.mockResolvedValue({ data: null, error: { code: '42P01' } })],
    ['rejects', () => mockSetting.mockRejectedValue(new Error('x'))],
    ['throws', () => mockSetting.mockImplementation(() => { throw new Error('x'); })],
  ])('a read that %s switches nothing off and logs nothing', async (_name, broken) => {
    broken();
    expect((await ask()).status).toBe(200);
    expect(warn).not.toHaveBeenCalled();
  });

  test('a read that never returns is given up after half a second', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    mockSetting.mockImplementation(() => new Promise(() => {}));
    let status = null;
    const asking = handler(new Request('http://x/', {
      method: 'POST', headers: { Authorization: 'Bearer t' },
      body: JSON.stringify({ v: 1, surface: 'summary', units: 'kg', questionId: 'next_weight', facts: FACTS }),
    })).then((r) => { status = r.status; });
    while (!mockSetting.mock.calls.length) await new Promise((r) => setImmediate(r)); // eslint-disable-line no-await-in-loop
    await jest.advanceTimersByTimeAsync(500);
    await asking;
    expect(status).toBe(200);
    jest.useRealTimers();
  });
});

describe('where the warning goes', () => {
  const day = { day: 90, month: null, day_requests: 900, day_neurons: 9001, month_used: 100, month_ceiling: 22000 };
  const to = () => global.fetch.mock.calls.map(([, init]) => JSON.parse(init.body).to);

  beforeEach(() => { env.RESEND_API_KEY = 're_k'; mockTally.mockResolvedValue({ data: day, error: null }); });

  test('the stored address comes before the secret', async () => {
    rows.alert_email = ' stored@example.test ';
    env.COACH_WORDS_ALERT_EMAIL = 'secret@example.test';
    await ask();
    expect(to()).toEqual([['stored@example.test']]);
  });

  test('the secret when the row cannot be read', async () => {
    env.COACH_WORDS_ALERT_EMAIL = 'secret@example.test';
    mockSetting.mockRejectedValue(new Error('x'));
    await ask();
    expect(to()).toEqual([['secret@example.test']]);
  });

  test('neither: the line only', async () => {
    await ask();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(warn.mock.calls).toEqual([['coach-words usage: day 90%']]);
  });

  test('the address is not read when nothing was crossed', async () => {
    mockTally.mockResolvedValue({ data: quiet, error: null });
    await ask();
    expect(mockSetting.mock.calls.map(([, key]) => key)).toEqual(['kinds_off']);
  });
});
