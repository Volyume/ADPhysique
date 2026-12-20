/**
 * A rest day between sessions at 2 and 3 days (founder ruling 2026-12-20,
 * delegated in the words "You make the decisions in line with all others";
 * lead ruling option A; register D222 addendum 2026-12-20; amends F5 and
 * 09 B7 for 2 and 3 days only).
 *
 * This suite pins:
 *   - the one named rule (REST_DAY_ASSUMED / restDayAssumed): checker C2 does
 *     not judge neighbouring sessions at 2 and 3 days, and still does at 4,
 *     with C16 (the same exercise in neighbouring sessions) unchanged;
 *   - the general goal builds Full body A/B at 2 days and Full body A/B/C at
 *     3 days, every plan passing every check and the sense layer, in every
 *     kit and at every experience and length;
 *   - the build is deterministic;
 *   - no next-day light dose in a full-body week, and the light dose of a
 *     split week stays inside its cap now that C2 no longer enforces it;
 *   - measured exposure floors (an exposure is a session with 2 or more
 *     direct sets of the muscle): the 2 and 3 day general weeks give more
 *     muscles two weekly exposures than the split did (0 of 12);
 *   - a plan saved on the old Upper/Lower week is still read against it, so
 *     a swap on it is not blocked;
 *   - the plan copy says "Leave at least one rest day between sessions."
 *     once at 2 and 3 days and never at 4 or more, from both copy sources.
 */
const { buildStructurePlan } = require('../engine');
const {
  REST_DAY_ASSUMED, restDayAssumed, templateFor, TEMPLATES, TIERS, PATTERNS, FAST_MUSCLES, LIGHT_DOSE,
} = require('../rulebook');
const { checkPlan } = require('../checker');
const { senseCheck } = require('../sense');
const { faultsOf, swapAllowed } = require('../stored');
const { planMessages, REST_DAY_TEXT } = require('../messages');
const { STRUCTURE_REST_DAY_TEXT, STRUCTURE_REST_DAY_MAX_DAYS } = require('../../plan/explain');
const { LIBRARY } = require('../../__tests__/campaign16.helpers');

jest.setTimeout(600000);

const build = (over = {}) => buildStructurePlan({
  goal: 'general', days: 3, lengthMinutes: 60, equipment: 'full_gym', experience: 'intermediate', focus: [], library: LIBRARY, ...over,
});
const KITS = ['full_gym', 'machines_cables', 'dumbbells_only', 'barbell_plates', 'home_gym', 'bodyweight'];
const PS = Object.keys(TIERS).filter((m) => ['P', 'S'].includes(TIERS[m].general));
const exposures = (plan, m) => plan.sessions.filter((s) => s.exercises.filter((ex) => ex.muscle === m).reduce((t, ex) => t + ex.peak, 0) >= 2).length;

describe('the named rule', () => {
  test('a rest day is assumed at 3 days or fewer, never at 4 or more', () => {
    expect(REST_DAY_ASSUMED.maxDays).toBe(3);
    expect([1, 2, 3].every(restDayAssumed)).toBe(true);
    expect([4, 5, 6, undefined, null, 2.5].some(restDayAssumed)).toBe(false);
  });

  test('C2 does not judge neighbours at 2 and 3 days, and still does at 4', () => {
    const r = build({ days: 3 });
    expect(r.ok).toBe(true);
    expect(checkPlan(r.plan).failures.filter((f) => f.code === 'C2')).toEqual([]);
    // The same three full-body sessions read as a four-day week break C2.
    const four = { ...r.plan, days: 4, sessions: [...r.plan.sessions, r.plan.sessions[0]] };
    expect(checkPlan(four).failures.some((f) => f.code === 'C2')).toBe(true);
  });

  test('C16 still applies at 2 and 3 days: the same exercise in neighbouring sessions is a fault', () => {
    const r = build({ days: 2 });
    const copy = JSON.parse(JSON.stringify(r.plan));
    const ex = copy.sessions[0].exercises.find((x) => !copy.sessions[1].exercises.some((y) => y.id === x.id));
    copy.sessions[1].exercises[copy.sessions[1].exercises.findIndex((y) => y.muscle === ex.muscle)] = { ...ex };
    expect(checkPlan(copy).failures.some((f) => f.code === 'C16')).toBe(true);
  });
});

describe('general 2 and 3 days: full body', () => {
  test('Full body A/B and A/B/C, passing every check and the sense layer in every kit, experience and length', () => {
    const bad = [];
    for (const days of [2, 3]) {
      expect(TEMPLATES.general[days].map((s) => s.name)).toEqual(['Full body A', 'Full body B', 'Full body C'].slice(0, days));
      for (const equipment of KITS) {
        for (const experience of ['beginner', 'intermediate', 'advanced']) {
          for (const lengthMinutes of [45, 60, 75]) {
            const r = build({ days, equipment, experience, lengthMinutes });
            const at = `${days}d ${equipment} ${experience} ${lengthMinutes}`;
            if (!r.ok) { bad.push(`${at}: refused ${r.refusal.reason}`); continue; }
            if (!checkPlan(r.plan).ok) bad.push(`${at}: ${checkPlan(r.plan).failures.map((f) => f.code).join(',')}`);
            if (!senseCheck(r.plan).ok) bad.push(`${at}: ${senseCheck(r.plan).failures.map((f) => f.code).join(',')}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  test('the build is deterministic: the same answers give the same plan', () => {
    for (const days of [2, 3]) {
      for (const experience of ['beginner', 'advanced']) {
        expect(build({ days, experience })).toEqual(build({ days, experience }));
      }
    }
  });

  test('measured exposure floors (intermediate and advanced, full gym): 3 of 12 muscles twice at 2 days, 10 of 12 at 3 days', () => {
    // 2 days: 16 exercise slots for 13 muscles leave room for 3 second
    // exposures at most; the split gave 0. 3 days: the split gave 0.
    for (const experience of ['intermediate', 'advanced']) {
      for (const lengthMinutes of [45, 60, 75]) {
        const twice = (days) => PS.filter((m) => exposures(build({ days, experience, lengthMinutes }).plan, m) >= 2).length;
        expect([experience, lengthMinutes, twice(2), twice(3)]).toEqual([experience, lengthMinutes, 3, 10]);
      }
    }
  });

  test('no next-day light dose in a full-body week, so no exercise is held at the next-day effort (nextDayExceptionMinRir)', () => {
    for (const days of [2, 3]) {
      for (const experience of ['beginner', 'intermediate', 'advanced']) {
        const r = build({ days, experience });
        const light = r.plan.sessions.flatMap((s) => s.exercises.filter((ex) => ex.nextDayException).map((ex) => `${s.key} ${ex.name}`));
        expect([days, experience, light]).toEqual([days, experience, []]);
      }
    }
  });

  test('a split week of 3 days still keeps its next-day light dose inside the cap', () => {
    for (const goal of ['mens_physique', 'bikini', 'wellness']) {
      const r = build({ goal, days: 3 });
      if (!r.ok) continue;
      const lists = r.plan.sessions.map((s) => s.exercises.map((ex) => ex.muscle));
      r.plan.sessions.forEach((s, i) => {
        const next = lists[(i + 1) % lists.length];
        for (const m of FAST_MUSCLES) {
          const here = s.exercises.filter((ex) => ex.muscle === m);
          if (!here.length || !next.includes(m) || lists.every((l) => l.includes(m))) continue;
          const sets = here.reduce((t, ex) => t + ex.peak, 0);
          const other = r.plan.sessions[(i + 1) % lists.length].exercises.filter((ex) => ex.muscle === m).reduce((t, ex) => t + ex.peak, 0);
          // One of the two neighbouring sessions holds the light dose.
          expect([goal, s.key, m, Math.min(sets, other) <= LIGHT_DOSE.maxDirectSets]).toEqual([goal, s.key, m, true]);
        }
      });
    }
  });
});

describe('plans saved on the old split week', () => {
  // A minimalist general plan still builds the Upper/Lower week; read without
  // its archetype it is a general plan saved before 2026-12-20.
  const saved = () => {
    const r = build({ days: 2, archetype: 'minimalist' });
    expect(r.ok).toBe(true);
    return { ...r.plan, archetype: null };
  };

  test('is read against the week it was built on', () => {
    const plan = saved();
    expect(plan.sessions.map((s) => s.key)).toEqual(['upper', 'lower']);
    expect(templateFor(plan).map((s) => s.key)).toEqual(['upper', 'lower']);
    expect(senseCheck(plan).failures.filter((f) => ['S5', 'S6', 'S7'].includes(f.code))).toEqual([]);
  });

  test('a swap for an exercise of the same movement is not blocked', () => {
    const plan = saved();
    const before = faultsOf(plan);
    const used = new Set(plan.sessions.flatMap((s) => s.exercises.map((ex) => ex.id)));
    let tried = 0;
    plan.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
      const row = LIBRARY.find((x) => !used.has(x.id) && x.pattern === ex.pattern && PATTERNS[x.pattern]);
      if (!row || tried >= 3) return;
      tried += 1;
      expect([ex.name, row.name, swapAllowed(plan, { sessionIndex: si, exerciseIndex: ei }, row, before)]).toEqual([ex.name, row.name, true]);
    }));
    expect(tried).toBeGreaterThan(0);
  });
});

describe('the plan copy', () => {
  test('one sentence, held in two places and pinned equal', () => {
    expect(REST_DAY_TEXT).toBe('Leave at least one rest day between sessions.');
    expect(STRUCTURE_REST_DAY_TEXT).toBe(REST_DAY_TEXT);
    expect(STRUCTURE_REST_DAY_MAX_DAYS).toBe(REST_DAY_ASSUMED.maxDays);
    expect(REST_DAY_TEXT).not.toMatch(/—/);
  });

  test('the plan preview says it once at 2 and 3 days and never at 4', () => {
    for (const days of [2, 3, 4]) {
      const args = { goal: 'general', days, lengthMinutes: 60, equipment: 'full_gym', experience: 'intermediate', focus: [] };
      const lines = planMessages(build(args), args);
      expect([days, lines.filter((l) => l === REST_DAY_TEXT).length]).toEqual([days, days <= 3 ? 1 : 0]);
    }
  });
});
