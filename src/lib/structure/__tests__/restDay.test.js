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
 *   - beginners (lead review E1B-2, R25): at 2 days the Upper and Lower
 *     split, at 3 days short full-body sessions (at most 6 exercises, 5 with
 *     a full gym), chest, back, quads and the back of the legs in two
 *     sessions, no more sets than the split's week plus 1;
 *   - measured exposure floors (an exposure is a session with 2 or more
 *     direct sets of the muscle): the 2 and 3 day general weeks give more
 *     muscles two weekly exposures than the split did (0 of 12);
 *   - a plan saved on the old Upper/Lower week is still read against it, so
 *     every swap on it gets the verdict it had before;
 *   - the plan copy says "Leave at least one rest day between sessions."
 *     once at 2 and 3 days and never at 4 or more, from both copy sources.
 */
const { buildStructurePlan } = require('../engine');
const {
  REST_DAY_ASSUMED, restDayAssumed, templateFor, templateOf, TEMPLATES, TIERS, PATTERNS, LIGHT_DOSE,
} = require('../rulebook');
const { checkPlan } = require('../checker');
const { senseCheck } = require('../sense');
const { faultsOf, swapAllowed } = require('../stored');
const { structureExerciseFromRow } = require('../patterns');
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

  test('a hand-built or library plan of 3 sessions keeps C2: it carries no rest-day advice', () => {
    const r = build({ days: 3 });
    expect(checkPlan(r.plan, { restDay: false }).failures.some((f) => f.code === 'C2')).toBe(true);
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
  test('Full body A/B and A/B/C (for a beginner, 2 days keep the split), passing every check and the sense layer in every kit, experience and length', () => {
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
        const twice = (days) => { const p = build({ days, experience, lengthMinutes }).plan; return PS.filter((m) => exposures(p, m) >= 2).length; };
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

  test('a split week of 3 days keeps its next-day light dose inside the cap now that C2 does not enforce it', () => {
    let seen = 0;
    for (const goal of ['mens_physique', 'bikini', 'wellness', 'figure', 'womens_physique']) {
      for (const equipment of KITS) {
        const r = build({ goal, days: 3, equipment });
        if (!r.ok) continue;
        for (const s of r.plan.sessions) {
          const byMuscle = {};
          for (const ex of s.exercises.filter((x) => x.nextDayException)) {
            byMuscle[ex.muscle] = (byMuscle[ex.muscle] || 0) + ex.peak;
            expect([goal, equipment, ex.name, PATTERNS[ex.pattern].kind]).toEqual([goal, equipment, ex.name, 'isolation']);
          }
          for (const [m, sets] of Object.entries(byMuscle)) {
            seen += 1;
            expect([goal, equipment, s.key, m, sets <= LIGHT_DOSE.maxDirectSets]).toEqual([goal, equipment, s.key, m, true]);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('beginners at 2 and 3 days (lead review E1B-2, R25)', () => {
  const sm = (s) => s.exercises.reduce((o, ex) => ({ ...o, [ex.muscle]: (o[ex.muscle] || 0) + ex.peak }), {});
  const GROUPS = {
    chest: (o) => o.chest || 0,
    back: (o) => (o.lats || 0) + (o.upper_back || 0),
    quads: (o) => o.quads || 0,
    posterior: (o) => (o.hamstrings || 0) + (o.glute_max || 0),
  };
  const total = (plan) => plan.sessions.reduce((t, s) => t + s.exercises.reduce((u, ex) => u + ex.peak, 0), 0);

  test('2 days keep the Upper and Lower split; 3 days are short full-body sessions', () => {
    expect(build({ days: 2, experience: 'beginner' }).plan.sessions.map((s) => s.key)).toEqual(['upper', 'lower']);
    expect(templateOf('general', 2, 'beginner').map((s) => s.key)).toEqual(['upper', 'lower']);
    expect(templateOf('general', 3, 'beginner').map((s) => s.name)).toEqual(['Full body A', 'Full body B', 'Full body C']);
    expect(templateOf('general', 3, 'intermediate')).toBe(TEMPLATES.general[3]);
  });

  test('3 days, every kit and length: at most 6 exercises a session (5 with a full gym), at most 52 sets, chest, back, quads and the back of the legs in two sessions, every check clean', () => {
    const bad = [];
    for (const equipment of KITS) {
      for (const lengthMinutes of [45, 60, 75]) {
        const r = build({ days: 3, experience: 'beginner', equipment, lengthMinutes });
        const at = `${equipment} ${lengthMinutes}`;
        if (!r.ok) { bad.push(`${at}: refused`); continue; }
        const cap = equipment === 'full_gym' ? 5 : 6;
        if (r.plan.sessions.some((s) => s.exercises.length > cap)) bad.push(`${at}: ${r.plan.sessions.map((s) => s.exercises.length).join('/')} exercises`);
        if (total(r.plan) > 52) bad.push(`${at}: ${total(r.plan)} sets`);
        for (const [g, f] of Object.entries(GROUPS)) if (r.plan.sessions.filter((s) => f(sm(s)) >= 2).length < 2) bad.push(`${at}: ${g} once`);
        const below = Object.entries(r.report.weekly).filter(([m, v]) => v.sets < v.min && !r.report.untrainable.includes(m)).map(([m]) => m);
        if (below.length) bad.push(`${at}: below minimum ${below}`);
        if (!checkPlan(r.plan).ok || !senseCheck(r.plan).ok) bad.push(`${at}: checks`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('3 days at 60 and 75 minutes with a full gym fit without asking for a longer session, the longest about 56 minutes', () => {
    for (const lengthMinutes of [60, 75]) {
      const r = build({ days: 3, experience: 'beginner', lengthMinutes });
      expect([lengthMinutes, r.report.needsLengthChoice, Math.round(Math.max(...r.report.minutes)) <= 56]).toEqual([lengthMinutes, false, true]);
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

  test('every swap gets the same verdict as on the week it was built on (C1 is a fault before and after, so it adds none)', () => {
    const plan = saved();
    const asBuilt = { ...plan, archetype: 'minimalist' };
    const before = faultsOf(plan);
    const beforeBuilt = faultsOf(asBuilt);
    const used = new Set(plan.sessions.flatMap((s) => s.exercises.map((ex) => ex.id)));
    let ok = 0;
    plan.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
      for (const row of LIBRARY.filter((x) => !used.has(x.id) && structureExerciseFromRow(x)?.pattern === ex.pattern).slice(0, 3)) {
        const ref = { sessionIndex: si, exerciseIndex: ei };
        const verdict = swapAllowed(plan, ref, row, before);
        expect([ex.name, row.name, verdict]).toEqual([ex.name, row.name, swapAllowed(asBuilt, ref, row, beforeBuilt)]);
        if (verdict) ok += 1;
      }
    }));
    expect(ok).toBeGreaterThan(20);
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
