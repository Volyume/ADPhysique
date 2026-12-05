/**
 * LOC-866 guard: every call to the weekly coach engine names its own clock.
 *
 * runWeeklyCoach reads `nowMs` (default Date.now()) for its 7-day weigh-in
 * window, the trend comparator, the cooldowns and the observation windows. A
 * call that leaves it out judges a PAST week on today's clock: from Friday to
 * Sunday last week's weigh-ins had left the window, the decision screen drew
 * "Not enough to go on yet" and saved that hold over the week's real decision
 * (the fault CoachReviewToDecision.chain.test.js now catches on every weekday).
 *
 * This pins the class, not the instance: any production call site that does
 * not pass `nowMs:` fails here, so the next screen to run the engine has to
 * decide which moment it is judging. The behavioural proof is the chain test.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.js$/.test(name)) out.push(full);
  }
  return out;
}

// The text of the argument list that opens at `open` (the index of the "(").
function argsFrom(source, open) {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')' && --depth === 0) return source.slice(open, i + 1);
  }
  return source.slice(open);
}

describe('LOC-866: every runWeeklyCoach call passes its own clock', () => {
  const calls = [];
  for (const file of walk(SRC)) {
    const source = fs.readFileSync(file, 'utf8');
    const re = /\brunWeeklyCoach\s*\(/g;
    let m;
    while ((m = re.exec(source))) {
      const lineStart = source.lastIndexOf('\n', m.index) + 1;
      const prefix = source.slice(lineStart, m.index);
      if (/^\s*(\/\/|\*)/.test(prefix) || /function\s*$/.test(prefix) || /^\s*export\s+function\s*$/.test(prefix)) continue;
      calls.push({ file: path.relative(SRC, file), args: argsFrom(source, m.index + m[0].length - 1) });
    }
  }

  test('there is at least one production call site (the guard is not vacuous)', () => {
    expect(calls.some((c) => c.file === path.join('screens', 'CoachOutputScreen.js'))).toBe(true);
  });

  test.each(calls.map((c) => [c.file, c]))('%s passes nowMs', (_file, call) => {
    expect(call.args).toMatch(/\bnowMs\s*:/);
  });

  test('the decision screen derives that clock from the week it shows, not from today', () => {
    const screen = fs.readFileSync(path.join(SRC, 'screens', 'CoachOutputScreen.js'), 'utf8');
    expect(screen).toMatch(/const analysisNowMs = viewingCurrentWeek \? Date\.now\(\) : localWeekEndMs\(weekStart\) - 1;/);
  });
  test('the ED-flag state machine and the engine telemetry read the LIVE run (safetyResult), never the week\'s own pass', () => {
    const screen = fs.readFileSync(path.join(SRC, 'screens', 'CoachOutputScreen.js'), 'utf8');
    const code = screen.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    // option A (CEO, LOC-866): raise and clear are driven by the live pass; a bare result.edPattern... would be the week's own pass
    expect(code).toMatch(/safetyResult\.edPatternFired && !edPatternOpen/);
    expect(code).toMatch(/safetyResult\.edPatternClearedThisWeek && edPatternOpen/);
    expect(code).not.toMatch(/(?<![A-Za-z])result\.edPattern(Fired|ClearedThisWeek|Signals)/);
    // the past week is also run on the live clock, and that run is never saved
    expect(code).toMatch(/const livePass = viewingCurrentWeek \? null : runEngine\(\{\s*clockMs: Date\.now\(\)/);
    expect(code).toMatch(/const persistedResult = withCarriedCounters\(pass1\);/);
    expect(code).not.toMatch(/saveCoachOutput\(user\.id, \{ weekStart, \.\.\.withCarriedCounters\(livePass/);
  });
});
