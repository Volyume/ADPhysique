/**
 * ux-review item 20 (founder 24 Dec 2026): the Goal lock page ("You picked a goal that involves an aggressive cut") is
 * offered only for that goal. Written to FAIL if an aggressive cut loses it, if any other goal gets it, if a failed
 * read hides it, or if anything waits for the page: it is reached from one row, and no check reads its answer.
 */
const fs = require('fs');
const path = require('path');
const { goalLockApplies } = require('../goalLockApplies');
const { TRAINING_PHASES } = require('../coachingGoals');
const { detectEdPatternFlag } = require('../edPatternDetector');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('shown for every aggressive cut', () => {
  test.each([
    ['the goal key', { targets: { goal: 'aggressive_cut', phase: 'Lose weight (fast)' } }],
    ['a row with only the goal\'s name', { targets: { goal: null, phase: 'Lose weight (fast)' } }],
    ['the profile\'s goal', { targets: null, profileGoal: 'aggressive_cut' }],
    ['a failed targets read (cannot be ruled out)', { readFailed: true, profileGoal: 'lean_gain' }],
  ])('%s', (_n, args) => { expect(goalLockApplies(args)).toBe(true); });
});

describe('not shown for any other goal', () => {
  test.each(['lean_gain', 'build', 'maintain', 'recomp', 'mild_cut'])('%s', (goal) => {
    expect(goalLockApplies({ targets: { goal }, profileGoal: goal })).toBe(false);
  });
  test('any phase the goal picker offers', () => {
    for (const p of TRAINING_PHASES) expect({ p: p.value, shown: goalLockApplies({ targets: { goal: p.nutritionKey } }) }).toEqual({ p: p.value, shown: false });
  });
  test('no targets yet, or the person\'s own typed ones', () => {
    expect(goalLockApplies({ targets: null })).toBe(false);
    expect(goalLockApplies({ targets: { goal: null, phase: null, bmrMethod: 'own' } })).toBe(false);
  });
});

describe('nothing is skipped for a person who no longer sees it', () => {
  test('the page has one way in, the Coach row, and no flow passes it a next step', () => {
    const callers = [];
    (function walk(dir) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === '__tests__') continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.js$/.test(e.name) && /['"]GoalLockConsent['"]/.test(fs.readFileSync(p, 'utf8'))) callers.push(path.relative(SRC, p).replace(/\\/g, '/'));
      }
    })(SRC);
    expect(callers.sort()).toEqual(['navigation/RootNavigator.js', 'screens/YouScreen.js']);
    expect(read('screens/YouScreen.js')).toMatch(/\{goalLockShown \? \(\s*<NavRow\s+first\s+label="Goal lock"/);
    expect(read('screens/YouScreen.js')).toMatch(/navigate\('GoalLockConsent', \{ editMode: true \}\)/);
  });
  test('the detector answers the same with and without its answer', () => {
    const week = { energy: 1, adherence: 'under', hasCheckin: true, hasFoodData: true };
    for (const pct of [-2, -0.5]) {
      const run = (lock) => detectEdPatternFlag({ weightTrendPctPerWeek: pct }, [week, week], lock);
      expect(run(true)).toEqual(run(false));
    }
  });
});
