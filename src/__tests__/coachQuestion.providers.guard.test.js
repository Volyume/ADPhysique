/**
 * coachQuestion.providers.guard.test.js: the services that can word an answer for "Ask your coach" (register D303), and
 * what happens when none is set up.
 *
 * WHAT THIS PINS: with no service set up the function answers 503 before it reads a row or takes a use, so it is safe to
 * deploy first and choose later; run outside the EU it answers the same before it reads anything sent; the app takes that 503 as "not available" after one call; the adapters share one
 * output cap and mark a cut-off answer as cut off; the Bedrock request is the documented one and never leaves the EU; the Cloudflare request is the
 * documented one, turns thinking off, and no error from it carries the token, the account id or any words.
 *
 * The handler and the adapters run here for real, with a stand-in for Deno, the database client and fetch. No service is
 * called, so this does not prove that any of them accepts the request.
 */
const path = require('path');

const FN = path.resolve(__dirname, '..', '..', 'supabase/functions/coach-question');
const provider = (name) => require(path.join(FN, 'providers', `${name}.ts`));
const HOSTED = 'https://abcdefgh.supabase.co';
const LOCAL = 'http://127.0.0.1:54321';
const realFetch = global.fetch;

let env;
beforeEach(() => {
  env = {};
  jest.spyOn(console, 'log').mockImplementation(() => {});
  global.Deno = { env: { get: (k) => env[k] } };
  global.fetch = jest.fn(() => { throw new Error('no call expected'); });
});
afterEach(() => { delete global.Deno; global.fetch = realFetch; jest.restoreAllMocks(); });

const ok = (body) => global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => body });
const signal = new AbortController().signal;
const say = (name) => provider(name).word({ system: 'RULES', user: 'FACTS', signal });

describe('the handler, by what is set up', () => {
  let handler;
  let touched;
  let signIns;
  let req;
  // Every read of a row and every database function goes through one of these two, and is written down.
  const client = {
    auth: { getUser: async () => { signIns += 1; return { data: { user: { id: 'u1' } }, error: null }; } },
    from: (table) => { touched.push(`from ${table}`); throw new Error('stop here'); },
    rpc: (name) => { touched.push(`rpc ${name}`); throw new Error('stop here'); },
  };
  jest.doMock('https://esm.sh/@supabase/supabase-js@2.43.4', () => ({ createClient: () => client }), { virtual: true });
  jest.doMock('https://deno.land/std@0.168.0/http/server.ts', () => ({ serve: (h) => { handler = h; } }), { virtual: true });

  const ask = async (settings) => {
    Object.assign(env, { SUPABASE_URL: HOSTED, SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' }, settings);
    touched = [];
    signIns = 0;
    if (!handler) require(path.join(FN, 'index.ts'));
    req = new Request('http://x/', {
      method: 'POST',
      headers: { Authorization: 'Bearer t' },
      body: JSON.stringify({ v: 1, surface: 'coach', units: 'kg', questionId: 'next_weight', facts: [{ id: 'f1', label: 'Row', value: 'Row: held.' }] }),
    });
    const res = await handler(req);
    return { status: res.status, body: await res.json() };
  };

  test.each([
    ['nothing', {}],
    ['a blank name', { COACH_QUESTION_PROVIDER: '' }],
    ['a name nobody knows', { COACH_QUESTION_PROVIDER: 'other', MISTRAL_API_KEY: 'k', BEDROCK_API_KEY: 'k' }],
    ['keys and no name', { MISTRAL_API_KEY: 'k', BEDROCK_API_KEY: 'k' }],
    ['the stand-in on a hosted project', { COACH_QUESTION_PROVIDER: 'stub' }],
    ['mistral with no key', { COACH_QUESTION_PROVIDER: 'mistral' }],
    ['bedrock with no key', { COACH_QUESTION_PROVIDER: 'bedrock' }],
    ['cloudflare with no account id', { COACH_QUESTION_PROVIDER: 'cloudflare', CLOUDFLARE_API_TOKEN: 't' }],
    ['cloudflare with no token', { COACH_QUESTION_PROVIDER: 'cloudflare', CLOUDFLARE_ACCOUNT_ID: 'a' }],
    ['bedrock in London', { COACH_QUESTION_PROVIDER: 'bedrock', BEDROCK_API_KEY: 'k', BEDROCK_REGION: 'eu-west-2' }],
  ])('%s: 503, no row read, no use taken, no service called', async (_name, settings) => {
    expect(await ask(settings)).toEqual({ status: 503, body: { error: 'unavailable' } });
    expect(touched).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  // The same question does go on to the rows once a service is set up, so the empty lists above mean something.
  test.each([
    ['mistral', { COACH_QUESTION_PROVIDER: 'mistral', MISTRAL_API_KEY: 'k' }],
    ['bedrock', { COACH_QUESTION_PROVIDER: 'bedrock', BEDROCK_API_KEY: 'k' }],
    ['cloudflare', { COACH_QUESTION_PROVIDER: 'cloudflare', CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: 't' }],
    ['the stand-in on a local stack', { COACH_QUESTION_PROVIDER: 'stub', SUPABASE_URL: LOCAL }],
  ])('%s set up: the rows are read', async (_name, settings) => {
    await ask(settings);
    expect(touched.length).toBeGreaterThan(0);
    expect(touched.every((t) => t.startsWith('from '))).toBe(true);
  });

  const SET_UP = { COACH_QUESTION_PROVIDER: 'bedrock', BEDROCK_API_KEY: 'k' };
  test.each(['eu-west-2', 'eu-central-2', 'us-east-1', 'ap-south-1', 'nonsense'])('run in %s: 503 before sign-in, the body or a row', async (region) => {
    expect(await ask({ ...SET_UP, SB_REGION: region })).toEqual({ status: 503, body: { error: 'unavailable' } });
    expect({ touched, signIns, bodyRead: req.bodyUsed }).toEqual({ touched: [], signIns: 0, bodyRead: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test.each(['eu-west-1', 'eu-west-3', 'eu-central-1', undefined])('run in %s: goes on', async (region) => {
    await ask({ ...SET_UP, ...(region && { SB_REGION: region }) });
    expect(touched.length).toBeGreaterThan(0);
  });
});

test('the app asks once: a 503 is "not available", and nothing under it sends the question again', async () => {
  const send = jest.fn(async () => new Response('{"error":"unavailable"}', { status: 503 }));
  const { makeExpiredTokenRetryFetch } = jest.requireActual('../lib/supabase');
  const res = await makeExpiredTokenRetryFetch(() => null, send)(`${HOSTED}/functions/v1/coach-question`, { method: 'POST' });
  expect(res.status).toBe(503);
  expect(send).toHaveBeenCalledTimes(1);

  const src = require('fs').readFileSync(path.resolve(__dirname, '../lib/askCoach/client.js'), 'utf8');
  expect(src.split('functions.invoke(').length - 1).toBe(1);
  expect(src.split('await call(').length - 1).toBe(1);
  expect(src).not.toMatch(/\b(for|while)\s*\(/);
  expect(src).toContain('if (status !== 200 || body?.v !== WIRE_VERSION) return unavailable();');
});

describe('every adapter', () => {
  const finished = {
    mistral: (text, why = 'stop') => ({ choices: [{ finish_reason: why, message: { content: text } }] }),
    cloudflare: (text, why = 'stop') => ({ choices: [{ finish_reason: why, message: { content: text, refusal: null } }] }),
    bedrock: (text, why = 'end_turn') => ({ stop_reason: why, content: [{ type: 'text', text }] }),
  };
  const cut = { mistral: 'length', bedrock: 'max_tokens', cloudflare: 'length' };
  const key = { mistral: 'MISTRAL_API_KEY', bedrock: 'BEDROCK_API_KEY', cloudflare: 'CLOUDFLARE_API_TOKEN' };
  const capField = { mistral: 'max_tokens', bedrock: 'max_tokens', cloudflare: 'max_completion_tokens' };

  describe.each(['mistral', 'bedrock', 'cloudflare'])('%s', (name) => {
    beforeEach(() => { env[key[name]] = 'k'; env.CLOUDFLARE_ACCOUNT_ID = 'acct'; });

    test('one output cap, from types.ts', async () => {
      ok(finished[name]('Held [[f1]].'));
      expect(await say(name)).toBe('Held [[f1]].');
      expect(provider('types').MAX_OUTPUT_TOKENS).toBe(280);
      expect(JSON.parse(global.fetch.mock.calls[0][1].body)[capField[name]]).toBe(280);
    });

    test('cut off at the cap is marked as such, with none of the half sentence', async () => {
      ok(finished[name]('Your coach held the', cut[name]));
      expect(await say(name)).toBe('[cut_off]');
    });

    test('a failure carries the status and nothing the service said', async () => {
      global.fetch.mockResolvedValue({ ok: false, status: 429, body: { cancel: async () => {} }, json: async () => ({ message: 'secret' }) });
      await expect(say(name)).rejects.toThrow(/^service answered 429$/);
      ok({});
      await expect(say(name)).rejects.toThrow(/^service answered without words$/);
      delete env[key[name]];
      await expect(say(name)).rejects.toThrow(/^no key$/);
    });
  });
});

describe('bedrock', () => {
  beforeEach(() => { env.BEDROCK_API_KEY = 'k'; });

  test('the whole request', async () => {
    ok({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'x' }] });
    await say('bedrock');
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe('https://bedrock-runtime.eu-west-1.amazonaws.com/model/eu.anthropic.claude-haiku-5-5/invoke');
    expect(init).toMatchObject({ method: 'POST', signal, headers: { Authorization: 'Bearer k', 'Content-Type': 'application/json' } });
    // Nothing more: no temperature, top_p or top_k, which this model refuses.
    expect(JSON.parse(init.body)).toEqual({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 280,
      thinking: { type: 'disabled' },
      system: 'RULES',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'FACTS' }] }],
    });
  });

  test.each(['eu-central-1', 'eu-north-1', 'eu-south-1', 'eu-south-2', 'eu-west-1', 'eu-west-3'])('%s is called there', async (region) => {
    env.BEDROCK_REGION = region;
    ok({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'x' }] });
    await say('bedrock');
    expect(new URL(global.fetch.mock.calls[0][0]).host).toBe(`bedrock-runtime.${region}.amazonaws.com`);
  });

  // London and Zurich take the same profile, but a request sent to either may run there, outside the EU.
  test.each(['eu-west-2', 'eu-central-2', 'us-east-1', 'EU-WEST-1', 'eu-west-1.example.com/'])('%s is refused, and nothing is sent', async (region) => {
    env.BEDROCK_REGION = region;
    expect(provider('bedrock').bedrockRegion()).toBeNull();
    await expect(say('bedrock')).rejects.toThrow(/^region not allowed$/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('only text is read, and a refusal is marked as one, whatever part of an answer it holds', async () => {
    ok({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: 'hm' }, { type: 'text', text: 'Held ' }, { type: 'text', text: '[[f1]].' }] });
    expect(await say('bedrock')).toBe('Held [[f1]].');
    const { REFUSED } = provider('types');
    ok({ stop_reason: 'refusal', content: [{ type: 'text', text: 'Your coach' }] });
    expect(await say('bedrock')).toBe(REFUSED);
    ok({ stop_reason: 'refusal', content: [] });
    expect(await say('bedrock')).toBe(REFUSED);
    expect(require('../lib/askCoach/checkAnswer').checkAnswer(REFUSED, ['f1']).ok).toBe(false);
  });
});

describe('cloudflare', () => {
  const TOKEN = 'tok-secret';
  const ACCOUNT = 'acct-secret';
  const reply = (message, why = 'stop') => ({ choices: [{ finish_reason: why, message }] });
  beforeEach(() => { Object.assign(env, { CLOUDFLARE_ACCOUNT_ID: ACCOUNT, CLOUDFLARE_API_TOKEN: TOKEN }); });

  test('the whole request', async () => {
    ok(reply({ content: 'x' }));
    await say('cloudflare');
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/v1/chat/completions`);
    expect(init).toMatchObject({ method: 'POST', signal, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } });
    expect(JSON.parse(init.body)).toEqual({
      model: '@cf/google/gemma-4-26b-a4b-it',
      temperature: 0.2,
      max_completion_tokens: 280,
      chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: 'system', content: 'RULES' }, { role: 'user', content: 'FACTS' }],
    });
  });

  const body = async (model, maxTokens) => {
    ok(reply({ content: 'x' }));
    await provider('cloudflare').word({ system: 'RULES', user: 'FACTS', signal, model, maxTokens });
    const { temperature, messages, ...rest } = JSON.parse(global.fetch.mock.calls[0][1].body);
    return rest;
  };

  // Each switch as that model's own page documents it; gpt-oss has none, so it gets room to think inside the cap.
  test.each([
    ['@cf/google/gemma-4-26b-a4b-it', { max_completion_tokens: 8, chat_template_kwargs: { enable_thinking: false } }],
    ['@cf/qwen/qwen3.8-27b', { max_completion_tokens: 8, chat_template_kwargs: { enable_thinking: false } }],
    ['@cf/thinkingmachines/inkling-2-small', { max_completion_tokens: 8, reasoning_effort: 'none' }],
    ['@cf/openai/gpt-oss-20b', { max_tokens: 1032 }],
  ])('%s is asked for by name, with its own fields only', async (model, fields) => {
    expect(await body(model, 8)).toEqual({ model, ...fields });
  });

  test.each([undefined, '', '@cf/meta/llama', 'toString'])('%j is not on the list: the default model', async (model) => {
    expect((await body(model)).model).toBe('@cf/google/gemma-4-26b-a4b-it');
  });

  test('the service\'s token counts are handed on, and nothing when it gives none', async () => {
    const onUsage = jest.fn();
    ok({ ...reply({ content: 'x' }), usage: { prompt_tokens: 900, completion_tokens: 60, total_tokens: 960 } });
    await provider('cloudflare').word({ system: 'RULES', user: 'FACTS', signal, onUsage });
    expect(onUsage.mock.calls).toEqual([[{ model: '@cf/google/gemma-4-26b-a4b-it', input: 900, output: 60 }]]);
    ok(reply({ content: 'x' }));
    await provider('cloudflare').word({ system: 'RULES', user: 'FACTS', signal, onUsage });
    expect(onUsage).toHaveBeenCalledTimes(1);
  });

  test('the judging call keeps its own cap', async () => {
    ok(reply({ content: 'PASS' }));
    await provider('cloudflare').word({ system: 'RULES', user: 'FACTS', signal, maxTokens: 8 });
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).max_completion_tokens).toBe(8);
  });

  test.each(['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'])('without %s nothing is sent', async (name) => {
    delete env[name];
    await expect(say('cloudflare')).rejects.toThrow(/^no key$/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('reasoning is never part of the answer', async () => {
    ok(reply({ content: 'Held [[f1]].', reasoning: 'hm', reasoning_content: 'hmm' }));
    expect(await say('cloudflare')).toBe('Held [[f1]].');
    ok(reply({ content: null, reasoning_content: 'hmm' }));
    await expect(say('cloudflare')).rejects.toThrow(/^service answered without words$/);
    ok(reply({ content: null, reasoning_content: 'hmm' }, 'length'));
    expect(await say('cloudflare')).toBe('[cut_off]');
  });

  test('a refusal or a filtered answer is marked as one', async () => {
    const { REFUSED } = provider('types');
    ok(reply({ content: 'Your coach' }, 'content_filter'));
    expect(await say('cloudflare')).toBe(REFUSED);
    ok(reply({ content: null, refusal: 'no' }));
    expect(await say('cloudflare')).toBe(REFUSED);
  });

  // 403: the model moved to the paid plan. 408: timed out there. 429: the free day is used up, or no capacity.
  test.each([403, 408, 429, 500])('a %s is a service failure', async (status) => {
    global.fetch.mockResolvedValue({ ok: false, status, body: { cancel: async () => {} } });
    await expect(say('cloudflare')).rejects.toThrow(new RegExp(`^service answered ${status}$`));
  });

  test('the caller timing out is a service failure, and empty words stay empty', async () => {
    global.fetch.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    await expect(say('cloudflare')).rejects.toThrow(/^service not reached$/);
    ok(reply({ content: '' }));
    expect(await say('cloudflare')).toBe('');
  });

  test('no error or log line holds the token, the account id or any words', async () => {
    const logs = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    // A failed connection or an aborted call names the address; a body that is not JSON quotes itself.
    global.fetch.mockRejectedValue(new TypeError(`error sending request for url (https://x/${ACCOUNT}) ${TOKEN} FACTS`));
    await expect(say('cloudflare')).rejects.toThrow(/^service not reached$/);
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token in "Held"'); } });
    await expect(say('cloudflare')).rejects.toThrow(/^service answered without words$/);
    logs.forEach((log) => expect(log).not.toHaveBeenCalled());
  });
});
