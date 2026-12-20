/**
 * sense.js -- D222: the sense layer. Runs after the rulebook checks and fails
 * any plan an elite coach or the person training would look at and say
 * "this does not make sense".
 *
 * Authority: the founder's order (register D222 addendum, 2026-10-11): "Ensure
 * there's not complete dropouts of muscle, body parts ... no instance at all
 * where I or another end user or even a coach loads up a plan and says, okay,
 * this doesn't make sense. We're missing a muscle group. We're loading an area
 * too much day by day to cause injury ... There should be no instance where
 * recovery is not optimal. We also do not plan, have plans by forced days".
 * Recovery hours from 09 B5; the rest are coaching sense (grade D), each
 * named below.
 *
 * Pure, no I/O, deterministic.
 */
import {
  TIERS, OPT_IN_MUSCLES, LARGE_MUSCLES, templateFor, RECOVERY_HOURS, PER_SESSION, LIGHT_DOSE, PATTERNS, LEGS_ONCE, ruleKeyOf,
  REST_DAY_ASSUMED, restDayAssumed,
} from './rulebook';
import { sessionLoad, weeklyLoad, isTrained, isLightDose, setsIn, rirIn, patternOf, PEAK_WEEK } from './measure';
import { variantOf } from './patterns';
import { weeklyMin } from './checker';

const PUSH_MUSCLES = new Set(['chest', 'front_delts']);
const LOWER = new Set(['quads', 'hamstrings', 'glute_max']);
const PULL_MUSCLES = new Set(['lats', 'upper_back']);
const HOURS_PER_SESSION_GAP = 24; // F5: the next session may be the next day.
// Founder ruling 2026-12-20 (REST_DAY_ASSUMED): at 2 or 3 days a rest day is
// assumed between sessions, so each gap in the rotation is 48 hours.
const gapHours = (days) => (restDayAssumed(days) ? REST_DAY_ASSUMED.hoursBetweenSessions : HOURS_PER_SESSION_GAP);

const tierOf = (category, m) => (TIERS[m] ? TIERS[m][category] : 'I');
const directSetsByMuscle = (plan, week) => {
  const out = {};
  for (const s of plan.sessions) {
    for (const ex of s.exercises) {
      const p = patternOf(ex);
      if (p) out[p.muscle] = (out[p.muscle] || 0) + setsIn(ex, week);
    }
  }
  return out;
};

/** The dose class of a muscle in a session that week (09 s4). */
export function doseClass(session, muscle, week) {
  const load = sessionLoad(session, week)[muscle];
  if (!load) return null;
  if (isLightDose(session, muscle, week) && load.direct <= LIGHT_DOSE.maxDirectSets) return 'light';
  const compoundToFailure = session.exercises.some((ex) => {
    const p = patternOf(ex);
    return p && setsIn(ex, week) > 0 && p.kind === 'compound' && (p.muscle === muscle || p.credits.includes(muscle)) && rirIn(ex, week) === 0;
  });
  if (load.direct > PER_SESSION.directCap || load.fractional > PER_SESSION.fractionalCap || compoundToFailure) return 'heavy';
  return 'moderate';
}

/**
 * Sense-check a structure plan. Codes:
 *   S1 no dropout: every muscle the category trains has an exercise of its own;
 *   S2 recovery when every next session is the next day (09 B5 hours);
 *   S3 pulling at least matches pressing (shoulder health);
 *   S4 hamstrings at least half of quads;
 *   S5 every session is worth the trip: 3 exercises and 8 working sets
 *      (6 for a beginner) at the peak week;
 *   S6 every session's work is what its name covers;
 *   S7 every session trains what its name promises (its template `core`);
 *   S8 no movement twice in a session (R24: two Romanian deadlifts, or a
 *      seated calf raise beside a seated machine calf raise);
 *   S9 abs last in a session (R24);
 *   S10 a priority or standard muscle's own sets are at least half its
 *      weekly minimum (R27: never left to other exercises' credit);
 *   S11 hamstrings trained by two or more exercises get a hinge and a
 *      curl where the kit has both (09 s7; coach audit: a week of Romanian
 *      deadlifts and no curl);
 *   S12 a focus pick below its target is reported, never silent (R30);
 *   S13 a session built around the quads holds a lower-body compound
 *      where the kit has one (round 5 coach audit);
 *   S14 men's physique trains the legs in one session a week (F4; round 6
 *      coach audit C6-1: a quad focus put a leg extension on a chest day).
 * @param {object} plan  a structure plan (measure.js)
 * @returns {{ ok: boolean, failures: object[] }}
 */
export function senseCheck(plan) {
  const failures = [];
  const fail = (code, detail, extra = {}) => failures.push({ code, detail, ...extra });
  const n = plan.sessions.length;
  const week = PEAK_WEEK;
  const direct = directSetsByMuscle(plan, week);
  const untrainable = new Set(plan.untrainable || []);

  // S1: no muscle the category trains is left without an exercise of its own.
  for (const m of Object.keys(TIERS)) {
    const t = tierOf(ruleKeyOf(plan), m);
    if (t === 'I' || OPT_IN_MUSCLES.includes(m) || untrainable.has(m)) continue;
    if ((direct[m] || 0) < 2) fail('S1', `${m} has no exercise of its own this week`, { muscle: m });
  }

  // S2: recovery with every session on consecutive days, through two
  // rotations, for every muscle trained, in every week of the block (a rest
  // day between sessions at 2 or 3 days, REST_DAY_ASSUMED).
  const gap1 = gapHours(plan.days);
  const weeks = Math.max(...plan.sessions.flatMap((s) => s.exercises.map((ex) => (ex.weeks || []).length)), 1);
  for (let w = 1; w <= weeks; w += 1) {
    const loads = plan.sessions.map((s) => sessionLoad(s, w));
    for (let i = 0; i < n; i += 1) {
      for (const m of Object.keys(loads[i])) {
        if (!isTrained(loads[i], m)) continue;
        const dose = doseClass(plan.sessions[i], m, w);
        const need = RECOVERY_HOURS[LARGE_MUSCLES.includes(m) ? 'large' : 'other'][dose];
        for (let gap = 1; gap < n; gap += 1) {
          const j = (i + gap) % n;
          if (!isTrained(loads[j], m)) continue;
          if (gap * gap1 < need) {
            fail('S2', `${m}: a ${dose} dose in ${plan.sessions[i].key} needs ${need} h, the next session training it is ${gap * gap1} h later`, { week: w, muscle: m, sessions: [plan.sessions[i].key, plan.sessions[j].key] });
          }
          break;
        }
        // In a single-session week the same session comes back after a day.
        if (n === 1 && gap1 < need) fail('S2', `${m}: one session a week repeated daily`, { week: w, muscle: m });
      }
    }
  }

  // S10: own sets of priority and standard muscles, at least half the minimum.
  for (const m of Object.keys(TIERS)) {
    const t = tierOf(ruleKeyOf(plan), m);
    if ((t !== 'P' && t !== 'S') || OPT_IN_MUSCLES.includes(m) || untrainable.has(m)) continue;
    const floor = Math.ceil(weeklyMin(ruleKeyOf(plan), m, plan.days, plan.experience) / 2);
    if ((direct[m] || 0) < floor) fail('S10', `${m} has ${direct[m] || 0} sets of its own against a floor of ${floor}`, { muscle: m });
  }

  // S11: a hinge and a curl for hamstrings across the week.
  const offer = plan.kitOffer || { names: {}, patterns: {} };
  const byMuscle = {};
  for (const s of plan.sessions) {
    for (const ex of s.exercises) {
      const p = patternOf(ex);
      if (!p || setsIn(ex, week) <= 0) continue;
      (byMuscle[p.muscle] ||= []).push({ name: ex.name, pattern: ex.pattern });
    }
  }
  const hams = byMuscle.hamstrings || [];
  const kitHams = offer.patterns.hamstrings || [];
  if (hams.length >= 2 && kitHams.includes('hinge') && kitHams.includes('leg_curl')
    && !(hams.some((x) => x.pattern === 'hinge') && hams.some((x) => x.pattern === 'leg_curl'))) {
    fail('S11', 'hamstrings get no hinge or no curl all week', { muscle: 'hamstrings' });
  }

  // S12: a focus pick short of its target is reported. The engine records
  // each pick's target; a plan from elsewhere with focus and no targets
  // fails, since nothing says what the focus was meant to reach.
  if (Array.isArray(plan.focus) && plan.focus.length) {
    const fr = weeklyLoad(plan, week);
    const reported = new Set((plan.focusUnmet || []).map((f) => f.muscle));
    for (const m of plan.focus) {
      if (untrainable.has(m) || reported.has(m) || tierOf(ruleKeyOf(plan), m) === 'I') continue;
      const target = (plan.focusTargets || {})[m];
      const sets = (fr[m] || {}).fractional || 0;
      if (target == null || sets < target) fail('S12', `the ${m} focus reaches ${sets} of ${target ?? 'an unrecorded target'} and the plan does not say so`, { muscle: m });
    }
  }

  // S14: the legs in one session a week where the category says so (F4).
  const legsOnce = LEGS_ONCE[ruleKeyOf(plan)];
  if (legsOnce) {
    const legDays = plan.sessions.filter((s) => s.exercises.some((ex) => setsIn(ex, week) > 0 && legsOnce.includes((patternOf(ex) || {}).muscle)));
    if (legDays.length > 1) fail('S14', `legs trained in ${legDays.map((s) => s.key).join(' and ')}`, { muscle: 'quads' });
  }

  // S3: pulling at least matches pressing.
  const push = Object.entries(direct).filter(([m]) => PUSH_MUSCLES.has(m)).reduce((t, [, v]) => t + v, 0);
  const pull = Object.entries(direct).filter(([m]) => PULL_MUSCLES.has(m)).reduce((t, [, v]) => t + v, 0);
  if (pull < push) fail('S3', `${pull} pulling sets against ${push} pressing sets`);

  // S4: hamstrings at least half of quads when both are trained.
  const q = direct.quads || 0;
  const h = direct.hamstrings || 0;
  if (q > 0 && !untrainable.has('hamstrings') && h * 2 < q) fail('S4', `${h} hamstring sets against ${q} quad sets`);

  // S5 to S7: each session.
  // A plan saved on a 2 or 3 day split week is read against it (templateFor).
  const template = templateFor(plan);
  const overflow = plan.overflow || [];
  const minSets = plan.experience === 'beginner' ? 6 : 8;
  for (const s of plan.sessions) {
    const live = s.exercises.filter((ex) => setsIn(ex, week) > 0);
    const sets = live.reduce((t, ex) => t + setsIn(ex, week), 0);
    if (live.length < 3 || sets < minSets) fail('S5', `${s.key}: ${live.length} exercises, ${sets} sets`, { session: s.key, sessionName: s.name, exercises: live.length, sets });
    const t = template.find((x) => x.key === s.key);
    const allowed = new Set([...(t ? t.muscles : []), ...overflow.filter((o) => o.session === s.key).map((o) => o.muscle)]);
    for (const ex of live) {
      const p = patternOf(ex);
      if (p && !allowed.has(p.muscle)) fail('S6', `${ex.name} (${p.muscle}) in ${s.key}, which is not named for it`, { session: s.key, muscle: p.muscle });
    }
    const seen = new Map();
    for (const ex of live) {
      const p = patternOf(ex);
      if (!p) continue;
      const v = variantOf(ex.pattern, ex.name);
      if (seen.has(v)) fail('S8', `${seen.get(v)} and ${ex.name} in ${s.key} are the same movement twice`, { session: s.key, muscle: p.muscle });
      else seen.set(v, ex.name);
    }
    const firstAbs = live.findIndex((ex) => (patternOf(ex) || {}).muscle === 'abs');
    if (firstAbs >= 0 && live.slice(firstAbs).some((ex) => (patternOf(ex) || {}).muscle !== 'abs')) {
      fail('S9', `${s.key}: abs work comes before ${live.slice(firstAbs).find((ex) => (patternOf(ex) || {}).muscle !== 'abs').name}`, { session: s.key, muscle: 'abs' });
    }
    if (t) {
      const own = {};
      for (const ex of live) { const p = patternOf(ex); if (p) own[p.muscle] = (own[p.muscle] || 0) + setsIn(ex, week); }
      for (const group of t.core || []) {
        const trainable = group.filter((m) => tierOf(ruleKeyOf(plan), m) !== 'I' && !untrainable.has(m) && t.muscles.includes(m));
        if (!trainable.length) continue;
        if (!trainable.some((m) => (own[m] || 0) >= 2)) {
          fail('S7', `${s.name || s.key} has no ${trainable.join(' or ')} exercise`, { session: s.key, muscle: trainable[0] });
        }
      }
      // S13 (round 5 coach audit): a session built around the quads holds a
      // lower-body compound (a squat, leg press, lunge, hinge or hip thrust)
      // wherever the kit has one.
      if ((t.core || []).some((g) => g.includes('quads'))) {
        const lowerCompound = (p) => p && p.kind === 'compound' && LOWER.has(p.muscle);
        const kitHas = [...LOWER].some((m) => (offer.patterns[m] || []).some((k) => lowerCompound(PATTERNS[k])));
        if (kitHas && !live.some((ex) => lowerCompound(patternOf(ex)) && setsIn(ex, week) >= 2)) {
          fail('S13', `${s.name || s.key} has no lower-body compound`, { session: s.key, muscle: 'quads' });
        }
      }
    }
  }
  return { ok: failures.length === 0, failures };
}
