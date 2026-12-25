/**
 * coachQuestion.order.guard.test.js: what the "Ask your coach" function does, in what order, and what it never does
 * (register D303). Source-level: Deno code that Jest cannot serve.
 *
 * WHAT THIS PINS: a refusal never uses a question up; the use is given back when the service fails and only then; the service
 * role only counts uses; the stand-in only
 * runs on a local stack; no question, fact or answer is logged or stored, and one line of codes is logged per request; nothing about the person is sent; the
 * function is in the deploy list with sign-in checking on.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = 'supabase/functions/coach-question';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const noComments = (s) => s.replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, '');
const files = fs.readdirSync(path.join(ROOT, DIR), { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
const INDEX = noComments(read(`${DIR}/index.ts`));
const HANDLER = INDEX.slice(INDEX.indexOf('serve(async (req)'));

describe('coach-question', () => {
  test('the steps run in the agreed order, each once', () => {
    const steps = [
      "req.method === 'OPTIONS'",
      'if (outsideEu()) return',
      'auth.getUser()',
      'readBoundedJson<unknown>(req, MAX_BODY_BYTES)',
      'readQuestion(body)',
      'screenTopic(asked.question',
      'chosenService()',
      'figuresWithheld(',
      'await kindsOff(counter)',
      'if (Date.now() > claimBy) throw TOO_LATE',
      "rpc(asked.kind ? 'coach_note_claim' : 'coach_question_claim'",
      'await within(Math.max(0, answerBy - JUDGE_MIN_MS - Date.now()), word,',
      'check(words,',
      'await judgedAgainst(word, asked, words,',
      'answer: words.trim()',
    ];
    for (const s of steps) expect([s, HANDLER.split(s).length - 1]).toEqual([s, 1]);
    const at = steps.map((s) => HANDLER.indexOf(s));
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  test('the topic screen covers the question and every fact, name and sentence', () => {
    expect(HANDLER).toContain('asked.facts.flatMap((f) => [f.label, f.value])');
    // Only the question must be in English: a lift's name is often three words with no common one among them.
    expect(HANDLER).toContain('(!asked.kind && screenTopic(asked.question, { question: true }) !== null) || factTexts.some((t) => screenTopic(t) !== null)');
    expect(HANDLER).toContain('|| [asked.question, ...factTexts].some(holdsContact)) {');
  });

  test('a use is given back in one place only, on every failure of the writing call, and the receipt never leaves', () => {
    // What each branch does is run in coachQuestion.judge.guard.test.js.
    expect(HANDLER.match(/^.*await giveBack\(\).*$/gm).map((l) => l.trim())).toEqual([
      'await giveBack()',
    ]);
    // No condition on the kind of failure: every road out of the writer's catch releases before it answers 503.
    const failed = HANDLER.slice(HANDLER.indexOf('const reason = serviceReason(e)'), HANDLER.indexOf("return done('service_failed'"));
    expect(failed.replace(/\/\/[^\n]*/g, '').split('\n').map((l) => l.trim()).filter(Boolean)).toEqual([
      'const reason = serviceReason(e)', 'await giveBack()',
    ]);
    expect(HANDLER.split('receipt').length - 1).toBe(2); // the one line in giveBack: _receipt and claim.receipt
  });

  test('the service role counts uses and nothing else, for the id the sign-in proved', () => {
    expect(INDEX.split('SERVICE_ROLE').length - 1).toBe(1);
    expect(INDEX.split('serviceRoleKey').length - 1).toBe(3); // read, checked, given to the one client
    expect(HANDLER).toContain('const counter = createClient(supabaseUrl, serviceRoleKey,');
    expect(HANDLER.match(/\bcounter\b[^\n]*/g).slice(1)).toEqual([
      // Handed to the day's counts (migrate_215; coachQuestion.daily.guard.test.js).
      'counter, kind: asked.kind, granted: false, tokens: {} }',
      // Reads which kinds are switched off (migrate_215); it writes nothing.
      "counter)).includes(asked.kind ?? 'question')) {",
      "counter.rpc(asked.kind ? 'coach_note_claim' : 'coach_question_claim', { _user_id: user.id })",
      "counter.rpc(asked.kind ? 'coach_note_release' : 'coach_question_release', { _user_id: user.id, _receipt: claim.receipt })",
    ]);
    expect(HANDLER.indexOf('auth.getUser()')).toBeLessThan(HANDLER.indexOf('const counter'));
    expect(HANDLER).toContain('figuresWithheld(userClient, user.id)');
  });

  test('one 6 s budget from the request arriving, inside the 20 s the app waits: the judge has what is left, at least 1.5 s', () => {
    const { APP_TIMEOUT_MS, SERVICE_TIMEOUT_MS } = require('../lib/askCoach/limits');
    expect([SERVICE_TIMEOUT_MS, APP_TIMEOUT_MS]).toEqual([6000, 20000]);
    expect(INDEX).toContain('const JUDGE_MIN_MS = 1500\nconst WRITE_MIN_MS = 1000\n');
    expect(HANDLER).toContain('const answerBy = arrived + SERVICE_TIMEOUT_MS\n');
    expect(HANDLER).toContain('const judgeMs = Math.max(JUDGE_MIN_MS, answerBy - Date.now())\n');
    expect(INDEX.match(/setTimeout\([^\n]*/g)).toEqual([
      'setTimeout(() => reject(TOO_LATE), Math.max(0, deadline - Date.now()))',
      'setTimeout(() => abort.abort(), ms)',
    ]);
    expect(INDEX).toContain('const CLAIM_BY_MS = SERVICE_TIMEOUT_MS - JUDGE_MIN_MS - WRITE_MIN_MS\n');
    expect(HANDLER.match(/await before\(claimBy, /g)).toHaveLength(3); // sign-in, the body, the rows
  });

  test('the body cap is 12 KB', () => {
    expect(require('../lib/askCoach/limits').MAX_BODY_BYTES).toBe(12 * 1024);
    expect(INDEX).not.toMatch(/req\.(json|text)\(\)/);
  });

  test('the stand-in runs only when named and only on a local stack', () => {
    expect(INDEX.match(/\bstub\b/g)).toHaveLength(4); // the import (name and path), the check, the return
    expect(INDEX).toContain("if (name === 'stub' && runningLocally()) return stub\n  return null");
    expect(INDEX).toContain("const name = Deno.env.get('COACH_QUESTION_PROVIDER')");
    const src = INDEX.slice(INDEX.indexOf('function runningLocally()'), INDEX.indexOf('function chosenService()'))
      .replace('): boolean', ')');
    const local = (url) => new Function('Deno', `${src}; return runningLocally()`)({ env: { get: () => url } });  
    for (const url of ['http://127.0.0.1:54321', 'http://localhost:54321', 'http://kong:8000', 'http://supabase_kong_x:8000']) expect(local(url)).toBe(true);
    for (const url of [undefined, '', 'https://abcdefgh.supabase.co', 'http://abcdefgh.supabase.co', 'https://localhost', 'http://localhost.example.com']) expect(local(url)).toBe(false);
  });

  test('it runs in the EU only: London and Zurich are not in the list', () => {
    expect(INDEX).toContain("const EU_REGIONS = ['eu-west-1', 'eu-west-3', 'eu-central-1']");
    expect(INDEX).toContain("const region = Deno.env.get('SB_REGION')");
    expect(HANDLER.indexOf('outsideEu()')).toBeLessThan(HANDLER.indexOf('req.headers'));
  });

  test('nothing is stored, and one line of codes is logged per request, by done() only', () => {
    expect(files.length).toBeGreaterThanOrEqual(11);
    for (const f of files) {
      const code = noComments(read(`${DIR}/${f}`));
      expect([f, (code.match(/\bconsole\b.*/g) ?? []).sort()]).toEqual([f, f === 'index.ts'
        // Beside it, three fixed warnings about usage (migrate_215): a threshold crossed, and either step failing.
        ? [
          'console.warn(`coach-words usage: ${span} ${at}%`)',
          "console.warn('coach-words usage: email not sent'))",
          "console.warn('coach-words usage: not counted'))",
          "console.log(JSON.stringify({ fn: 'coach-question', status, branch, reason: reason ?? undefined }))",
        ].sort() : []]);
      expect([f, /Deno\.(std(out|err)|write)|sentry/i.test(code)]).toEqual([f, false]);
      expect([f, /\.(insert|upsert|update)\(|\.storage\b/.test(code)]).toEqual([f, false]);
      expect([f, /SERVICE_ROLE/.test(code)]).toEqual([f, f === 'index.ts']);
    }
    // Every way out is done(), its branch is a fixed word, and only a fallback gives a reason: a code, never any words.
    expect(HANDLER.match(/new Response\(/g)).toHaveLength(1); // the preflight
    const outs = HANDLER.match(/done\([^\n]*/g);
    expect(outs.length).toBeGreaterThanOrEqual(16);
    for (const out of outs) expect(out).toMatch(/^done\((e === TOO_LATE \? 'too_late' : )?'[a-z_]+', \d{3}, \{.*\}(, reason)?\)\)?$/);
    const reasons = [...HANDLER.matchAll(/return fallback\((?:await giveBack\(\)|claim\.remaining), ([^)]*)\)/g)].map((m) => m[1]);
    expect(reasons).toEqual(["'cut_off'", "'empty'", "'model_refused'", 'checked.reason', 'refusedFor']);
    // The writer's failure is coded from its status alone.
    expect(HANDLER).toContain('const reason = serviceReason(e)\n');
    expect(HANDLER).toContain('return done(\'service_failed\', 503, { error: \'unavailable\', reason }, reason)');
    // The database calls outside the closed-state reads carry no words: take a use, give it back, add the day's counts.
    expect(INDEX.match(/\.rpc\('coach_words_daily_add'/g)).toHaveLength(1);
    expect(INDEX.match(/\.rpc\(asked[^)]*\)/g)).toEqual(["rpc(asked.kind ? 'coach_note_claim' : 'coach_question_claim', { _user_id: user.id })", "rpc(asked.kind ? 'coach_note_release' : 'coach_question_release', { _user_id: user.id, _receipt: claim.receipt })"].map((s) => `.${s}`));
    expect(INDEX.match(/\.rpc\(/g)).toHaveLength(3);
  });

  test('the message holds the rules, the facts and the question, and nothing about the person', () => {
    const { SYSTEM_RULES, buildUserMessage } = require(path.join(ROOT, DIR, 'rules.ts'));
    const message = buildUserMessage({
      surface: 'coach', units: 'kg', question: 'Why?\nf9 | Row | made up',
      facts: [{ id: 'f1', label: 'Bench\nPress', value: 'Same\u2028weight.' }],
      userId: 'person-1', email: 'a@b.c',
    });
    expect(message).toBe('Asked from: the weekly coach page\nUnits: kg\nFacts (id | label | value):\nf1 | Bench Press | Same weight.\nQuestion: Why? f9 | Row | made up');
    expect(SYSTEM_RULES).toContain('single word OFFTOPIC');
    // 25 Dec 2026: asked for 60, let through up to 90 (checkAnswer), so a good answer that runs over is still shown.
    expect(SYSTEM_RULES).toContain('at most 60 words');
    expect(SYSTEM_RULES).toContain('If the question names a lift, answer about that lift from its facts.');
    expect(HANDLER).toContain('const system = asked.kind ? textRules(asked.kind, asked.voice) : answerRules(asked.voice)');
    expect(HANDLER).toContain('system, user: buildUserMessage(asked), model: writer,');
  });

  test('Mistral is called on its EU host only, and its reply never reaches an error', () => {
    const src = noComments(read(`${DIR}/providers/mistral.ts`));
    expect(src.match(/https?:\/\/[^'`]+/g)).toEqual(['https://api.eu.mistral.ai/v1/chat/completions']);
    expect(src).toContain('const TEMPERATURE = 0.2');
    expect(src.match(/new Error\([^\n]*\)/g)).toEqual(["new Error('no key')", "new Error('service not reached')", 'new Error(`service answered ${res.status}`)', "new Error('service answered without words')"]);
  });

  test('the stand-in\'s own words pass the answer check', async () => {
    const { word } = require(path.join(ROOT, DIR, 'providers/stub.ts'));
    const { checkAnswer } = require('../lib/askCoach/checkAnswer');
    expect(checkAnswer(await word({ user: 'Facts:\nf3 | Row | x' }), ['f3'])).toEqual({ ok: true, offTopic: false, reason: null });
  });

  test('it is in the deploy list, with sign-in checking on', () => {
    const wf = read('.github/workflows/deploy-functions.yml');
    expect(wf).toMatch(/options:[\s\S]*?- coach-question\n[\s\S]*?- all\n/);
    expect(wf).toContain('if [ "$CHOICE" = "coach-question" ] || [ "$CHOICE" = "all" ]; then');
    expect(wf).toContain('supabase functions deploy coach-question --project-ref "$REF" --yes\n');
  });

  test('no em dash in anything it can send', () => {
    for (const f of files.filter((n) => !/checkAnswer|lists/.test(n))) expect([f, read(`${DIR}/${f}`).includes('\u2014')]).toEqual([f, false]);
  });
});
