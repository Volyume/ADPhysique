/**
 * checker.js -- D222: the structure checker, 09 B10 C1 to C18, run on every
 * plan the app can produce.
 *
 * Authority: docs/audit/plan-builder-map-2026-10-11/09-RESEARCH-FINDINGS.md
 * B10 and B6, as corrected in 10-RESEARCH-VERIFICATION.md and register D222
 * (R1 light doses per week, R4 24 sets, R7 the per-session cap, Q1 = C the
 * length rule). C19 (same inputs, same plan) and C20 (every path after the
 * build re-runs these checks) are properties of the engine and the paths,
 * tested there; checkFocusAgainstBaseline is C5.
 *
 * Pure, no I/O, deterministic. A plan that fails any check here is never
 * saved (09 s10 S9). Failures carry a code, the week (1-based) where it
 * applies, the session key or keys, the muscle, and a plain detail line.
 */
import {
  TEMPLATES, TIERS, VOLUME, FOCUS, PER_SESSION, FAST_MUSCLES, LARGE_MUSCLES, EXPERIENCE_MINIMUM,
  SESSION_LIMITS, restSecondsFor, orderKindFor, JOINT_RULES, TIME_MODEL, PROGRESSION,
  OHP_PATTERNS, KNEE_COMPOUND_PATTERNS, ELBOW_ISOLATION_PATTERNS, restDayAssumed, templateOf,
  SKULL_OVERHEAD_PATTERNS, REAR_DELT_HEALTH_PATTERNS, orderRanks, regionOf, PATTERNS, ruleKeyOf,
} from './rulebook';
import {
  patternOf, setsIn, rirIn, jointsOf, sessionLoad, isTrained, isLightDose,
  weeklyLoad, sessionSets, sessionMinutes,
} from './measure';

const KIND_RANK = Object.freeze({ heavy_compound: 0, mod_compound: 1, machine: 2, isolation: 3 });
const FORBIDDEN_TAGS = Object.freeze(['high_elbow_upright_row', 'lateral_above_90']);

/** The neighbouring session pairs of a rotation, the last neighbouring the first. */
export function adjacentPairs(n) {
  if (n < 2) return [];
  const pairs = [];
  for (let i = 0; i < n; i += 1) pairs.push([i, (i + 1) % n]);
  return pairs;
}

function blockWeeks(plan) {
  let n = 0;
  for (const s of plan.sessions || []) for (const ex of s.exercises || []) n = Math.max(n, (ex.weeks || []).length);
  return Math.max(1, Math.min(n, PROGRESSION.weeks));
}

const isLoadingWeek = (w) => w !== PROGRESSION.deloadWeek;
const tierOf = (category, muscle) => (TIERS[muscle] ? TIERS[muscle][category] : 'I');
const usesPattern = (ex, keys, week) => keys.includes(ex.pattern) && setsIn(ex, week) > 0;

/** The weekly maximum for a muscle, with the focus allowance (09 s3, B4). */
export function weeklyMax(category, muscle, focus) {
  const t = tierOf(category, muscle);
  if (t === 'I') return null;
  const base = VOLUME[t].max;
  return (focus || []).includes(muscle) ? Math.min(base + FOCUS.addFractional, FOCUS.cap) : base;
}

/** The weekly minimum for a muscle, scaled for a beginner (09 s3; R23). */
export function weeklyMin(category, muscle, days, experience) {
  const t = tierOf(category, muscle);
  if (t === 'I') return 0;
  const base = VOLUME[t].min[days];
  const f = EXPERIENCE_MINIMUM[experience] ?? 1;
  return f === 1 ? base : Math.max(1, Math.round(base * f));
}

/**
 * Check a structure plan (see measure.js for the shape).
 * @returns {{ ok: boolean, failures: object[], warnings: object[], minutes: number[], weekly: object }}
 */
export function checkPlan(plan, opts = {}) {
  const failures = [];
  const warnings = [];
  const fail = (code, detail, extra = {}) => failures.push({ code, detail, ...extra });
  const sessions = plan.sessions || [];
  const n = sessions.length;
  const weeks = blockWeeks(plan);
  const pairs = adjacentPairs(n);
  const beginner = plan.experience === 'beginner';

  // C1: the session list is the template, up to a cyclic shift.
  const template = templateOf(ruleKeyOf(plan), plan.days, plan.experience).map((s) => s.key);
  const keys = sessions.map((s) => s.key);
  const shiftOk = template.length === keys.length && template.some((_, k) => template.every((t, i) => t === keys[(i + k) % keys.length]));
  if (!shiftOk) fail('C1', `sessions ${keys.join(',')} are not the ${ruleKeyOf(plan)} ${plan.days}-day template ${template.join(',')}`);

  // opts.weeks limits the per-week checks (the engine checks its peak week
  // while it builds, and every week once the plan is complete).
  const weekList = Array.isArray(opts.weeks) ? opts.weeks.filter((w) => w >= 1 && w <= weeks) : Array.from({ length: weeks }, (_, i) => i + 1);
  for (const w of weekList) {
    const loads = sessions.map((s) => sessionLoad(s, w));

    // C2: no muscle trained in two neighbouring sessions, unless it is a
    // next-day muscle whose earlier dose is light that week (R1). At 2 or 3
    // days a rest day is assumed between sessions (REST_DAY_ASSUMED, founder
    // ruling 2026-12-20), so no two sessions neighbour for this rule; at 4 or
    // more days it is unchanged. A hand-built or library plan (checkFixedPlan,
    // opts.restDay false) carries no such advice, so it keeps the test.
    const restDay = opts.restDay !== false && restDayAssumed(plan.days);
    for (const [a, b] of pairs) {
      const muscles = restDay ? new Set() : new Set([...Object.keys(loads[a]), ...Object.keys(loads[b])]);
      for (const m of muscles) {
        if (!isTrained(loads[a], m) || !isTrained(loads[b], m)) continue;
        if (FAST_MUSCLES.includes(m) && isLightDose(sessions[a], m, w)) continue;
        fail('C2', `${m} trained in ${sessions[a].key} then ${sessions[b].key}`, { week: w, sessions: [sessions[a].key, sessions[b].key], muscle: m });
      }
      // J2 (C9): front-delt load in both of a neighbouring pair.
      const fa = (loads[a].front_delts || {}).fractional || 0;
      const fb = (loads[b].front_delts || {}).fractional || 0;
      if (fa >= JOINT_RULES.frontDeltAdjacentFractional && fb >= JOINT_RULES.frontDeltAdjacentFractional) {
        fail('C9', `front delts loaded ${fa} then ${fb} in neighbouring sessions`, { week: w, sessions: [sessions[a].key, sessions[b].key] });
      }
      // J5 (C12): heavy spinal loading in both of a neighbouring pair.
      const spinal = (s) => (s.exercises || []).some((ex) => setsIn(ex, w) > 0 && jointsOf(ex).includes('spinal_axial'));
      if (spinal(sessions[a]) && spinal(sessions[b])) {
        fail('C12', 'spinal-loading exercises in neighbouring sessions', { week: w, sessions: [sessions[a].key, sessions[b].key] });
      }
      // J8 (C15): knee-dominant compound sets in both of a neighbouring pair.
      const knee = (s) => (s.exercises || []).reduce((t, ex) => t + (usesPattern(ex, KNEE_COMPOUND_PATTERNS, w) ? setsIn(ex, w) : 0), 0);
      if (knee(sessions[a]) >= JOINT_RULES.kneeCompoundAdjacentSets && knee(sessions[b]) >= JOINT_RULES.kneeCompoundAdjacentSets) {
        fail('C15', 'knee-dominant compounds in neighbouring sessions', { week: w, sessions: [sessions[a].key, sessions[b].key] });
      }
    }

    sessions.forEach((s, i) => {
      const exs = (s.exercises || []).filter((ex) => setsIn(ex, w) > 0);
      // C3: per muscle per session caps; no compound set at RIR 0.
      for (const [m, l] of Object.entries(loads[i])) {
        if (l.direct > PER_SESSION.directCap) fail('C3', `${m} ${l.direct} direct sets (cap ${PER_SESSION.directCap})`, { week: w, session: s.key, muscle: m });
        if (l.fractional > PER_SESSION.fractionalCap) fail('C3', `${m} ${l.fractional} fractional sets (cap ${PER_SESSION.fractionalCap})`, { week: w, session: s.key, muscle: m });
      }
      for (const ex of exs) {
        const p = patternOf(ex);
        const rir = rirIn(ex, w);
        if (p && p.kind === 'compound' && rir != null && rir < PROGRESSION.compoundMinRir) {
          fail('C3', `${ex.name} compound at RIR ${rir}`, { week: w, session: s.key });
        }
        if (!p) fail('C3', `${ex.name} has no rulebook pattern`, { week: w, session: s.key });
      }
      // C6: session limits.
      const maxEx = beginner ? SESSION_LIMITS.beginnerExercises : SESSION_LIMITS.exercisesHard;
      if (exs.length > maxEx) fail('C6', `${exs.length} exercises (limit ${maxEx})`, { week: w, session: s.key });
      const sets = sessionSets(s, w);
      if (sets > SESSION_LIMITS.workingSetsHard) fail('C6', `${sets} working sets (limit ${SESSION_LIMITS.workingSetsHard})`, { week: w, session: s.key });
      for (const ex of exs) {
        const k = setsIn(ex, w);
        const hi = beginner ? SESSION_LIMITS.beginnerSetsPerExercise
          : (ex.solePattern ? SESSION_LIMITS.setsPerExerciseSolePattern : SESSION_LIMITS.setsPerExerciseMax);
        const lo = isLoadingWeek(w) ? SESSION_LIMITS.setsPerExerciseMin : 1;
        if (k > hi || k < lo) fail('C6', `${ex.name} ${k} sets (allowed ${lo} to ${hi})`, { week: w, session: s.key });
      }
      const perMuscle = {};
      for (const ex of exs) {
        const p = patternOf(ex);
        if (p) perMuscle[p.muscle] = (perMuscle[p.muscle] || 0) + 1;
      }
      for (const [m, k] of Object.entries(perMuscle)) {
        const lim = m === 'front_delts' ? SESSION_LIMITS.exercisesPerMuscleFrontDelts
          : LARGE_MUSCLES.includes(m) ? SESSION_LIMITS.exercisesPerMuscleLarge : SESSION_LIMITS.exercisesPerMuscleOther;
        if (k > lim) fail('C6', `${m} ${k} exercises (limit ${lim})`, { week: w, session: s.key, muscle: m });
      }
      // J6 (C13): spinal-loading exercises per session.
      const spinalCount = exs.filter((ex) => jointsOf(ex).includes('spinal_axial')).length;
      if (spinalCount > JOINT_RULES.spinalAxialPerSession) fail('C13', `${spinalCount} spinal-loading exercises (limit ${JOINT_RULES.spinalAxialPerSession})`, { week: w, session: s.key });
      // J7 (C14): elbow isolation sets.
      const elbow = exs.reduce((t, ex) => t + (usesPattern(ex, ELBOW_ISOLATION_PATTERNS, w) ? setsIn(ex, w) : 0), 0);
      if (elbow > JOINT_RULES.elbowIsolationSetsPerSession) fail('C14', `${elbow} elbow isolation sets (limit ${JOINT_RULES.elbowIsolationSetsPerSession})`, { week: w, session: s.key });
      const skull = exs.reduce((t, ex) => t + (usesPattern(ex, SKULL_OVERHEAD_PATTERNS, w) ? setsIn(ex, w) : 0), 0);
      if (skull > JOINT_RULES.skullOverheadSetsPerSession) fail('C14', `${skull} skull-crusher or overhead extension sets (limit ${JOINT_RULES.skullOverheadSetsPerSession})`, { week: w, session: s.key });
    });

    // J1 (C8) and J6 (C13): sessions a week with overhead pressing, and heavy hinges.
    const ohpSessions = sessions.filter((s) => (s.exercises || []).some((ex) => usesPattern(ex, OHP_PATTERNS, w))).length;
    const ohpMax = JOINT_RULES.ohpSessionsMaxByCategory[ruleKeyOf(plan)] ?? JOINT_RULES.ohpSessionsMax;
    if (ohpSessions > ohpMax) fail('C8', `overhead pressing in ${ohpSessions} sessions (limit ${ohpMax})`, { week: w });
    const hingeSessions = sessions.filter((s) => (s.exercises || []).some((ex) => usesPattern(ex, ['hinge'], w) && jointsOf(ex).includes('spinal_axial'))).length;
    if (hingeSessions > JOINT_RULES.heavyHingeSessionsPerWeek) fail('C13', `heavy hinges in ${hingeSessions} sessions (limit ${JOINT_RULES.heavyHingeSessionsPerWeek})`, { week: w });
  }

  // C4: weekly totals at the peak week inside the category's range.
  const peak = Math.min(PROGRESSION.peakWeek, weeks);
  const weekly = weeklyLoad(plan, peak);
  for (const m of Object.keys(TIERS)) {
    const t = tierOf(ruleKeyOf(plan), m);
    const v = weekly[m] || { direct: 0, credited: 0, fractional: 0 };
    if (t === 'I') {
      if (v.direct > VOLUME.I.maxDirect) fail('C4', `${m} ${v.direct} direct sets on an indirect-only muscle (limit ${VOLUME.I.maxDirect})`, { week: peak, muscle: m });
      continue;
    }
    const lo = weeklyMin(ruleKeyOf(plan), m, plan.days, plan.experience);
    const hi = weeklyMax(ruleKeyOf(plan), m, plan.focus);
    // 09 s7 (R17): a muscle the kit has no pattern for is reported, not
    // failed; it is trained only through other exercises' credits.
    // R32: a muscle the kit gives one exercise of its own is held to what
    // that exercise can carry; a shortfall is reported, not failed.
    if ((plan.untrainable || []).includes(m)) {
      if (v.fractional < lo) warnings.push({ code: 'C4', muscle: m, detail: `${m} cannot be trained directly with this equipment; ${v.fractional} sets a week through other exercises` });
    } else if ((plan.kitLimited || []).includes(m) && v.direct > 0) {
      if (v.fractional < lo) warnings.push({ code: 'C4', muscle: m, detail: `${m} has one exercise of its own with this equipment; ${v.fractional} sets a week against the minimum ${lo}` });
    } else if (v.fractional < lo) fail('C4', `${m} ${v.fractional} sets a week, below the minimum ${lo}`, { week: peak, muscle: m });
    // R34: other exercises' credit counts towards the maximum only up to the
    // maximum less the minimum, so credit never crowds out a muscle's own
    // minimum (a week of rows filled the biceps' maximum with credit).
    const towardsMax = v.direct + Math.min(v.fractional - v.direct, Math.max(0, hi - lo));
    if (towardsMax > hi) fail('C4', `${m} ${v.fractional} sets a week (${v.direct} its own), above the maximum ${hi}`, { week: peak, muscle: m });
  }

  // C7: every rest at or above its floor.
  for (const s of sessions) {
    for (const ex of s.exercises || []) {
      const r = restSecondsFor(ex.kind, ex.pattern);
      if (!r) fail('C7', `${ex.name} has no rest kind`, { session: s.key });
      else if (!Number.isFinite(ex.restSec) || ex.restSec < r.floor) fail('C7', `${ex.name} rests ${ex.restSec} s (floor ${r.floor})`, { session: s.key });
    }
  }

  // J3 (C10): no lateral raise above 90 degrees, no high-elbow upright row.
  for (const s of sessions) {
    for (const ex of s.exercises || []) {
      const bad = (ex.tags || []).filter((t) => FORBIDDEN_TAGS.includes(t));
      if (bad.length) fail('C10', `${ex.name} is ${bad.join(', ')}`, { session: s.key });
    }
  }

  // J4 (C11, soft): rear-delt and external-rotator work each week.
  const rearHealth = sessions.reduce((t, s) => t + (s.exercises || []).reduce((u, ex) => u + (REAR_DELT_HEALTH_PATTERNS.includes(ex.pattern) ? setsIn(ex, peak) : 0), 0), 0);
  if (rearHealth < JOINT_RULES.rearDeltHealthWeeklySets) warnings.push({ code: 'C11', detail: `${rearHealth} rear-fly or face-pull sets a week (aim ${JOINT_RULES.rearDeltHealthWeeklySets})` });

  // C16: no exercise in two neighbouring sessions; no two identical sessions.
  for (const [a, b] of pairs) {
    const ids = new Set((sessions[a].exercises || []).filter((ex) => setsIn(ex, peak) > 0).map((ex) => ex.id));
    for (const ex of sessions[b].exercises || []) {
      if (setsIn(ex, peak) > 0 && ids.has(ex.id)) fail('C16', `${ex.name} in neighbouring sessions`, { sessions: [sessions[a].key, sessions[b].key] });
    }
  }
  const signatures = sessions.map((s) => (s.exercises || []).map((ex) => ex.id).sort().join('|'));
  signatures.forEach((sig, i) => {
    if (sig && signatures.indexOf(sig) !== i) fail('C16', `${sessions[i].key} repeats ${sessions[signatures.indexOf(sig)].key}`, { session: sessions[i].key });
  });

  // C17: compound tiers first (heavy, moderate, machine, isolation), within
  // the session's own work and within the other half's visiting work, a hip
  // thrust after a hinge ranking with the hinge (orderRanks).
  const plannedFor = (key) => new Set(templateOf(ruleKeyOf(plan), plan.days, plan.experience).find((t) => t.key === key)?.muscles || []);
  for (const s of sessions) {
    const exs = s.exercises || [];
    const named = plannedFor(s.key);
    const byRank = (a, b) => (KIND_RANK[orderKindFor(a.kind, a.pattern)] ?? 3) - (KIND_RANK[orderKindFor(b.kind, b.pattern)] ?? 3);
    const muscleOf = (ex) => (PATTERNS[ex.pattern] || {}).muscle;
    const lead = [...exs].filter((ex) => muscleOf(ex) !== 'abs' && named.has(muscleOf(ex))).sort(byRank)[0]
      || [...exs].filter((ex) => muscleOf(ex) !== 'abs').sort(byRank)[0];
    const home = lead ? regionOf(PATTERNS[lead.pattern].muscle) : null;
    const visitors = new Set(exs.map((ex, i) => {
      const m = (PATTERNS[ex.pattern] || {}).muscle;
      return m && m !== 'abs' && !named.has(m) && home && regionOf(m) !== home ? i : -1;
    }).filter((i) => i >= 0));
    for (const ranks of orderRanks(exs, visitors)) {
      const bad = ranks.findIndex((x, k) => k > 0 && x.r < ranks[k - 1].r);
      if (bad > 0) { fail('C17', `${exs[ranks[bad].i].name} after a lighter exercise`, { session: s.key }); break; }
    }
  }

  // C18: honest length (Q1 = C). Over the chosen length by more than the
  // tolerance, the plan must ask for a longer session or more days.
  const minutes = sessions.map((s) => sessionMinutes(s, peak, plan.equipment));
  if (Number.isFinite(plan.lengthMinutes)) {
    // Judged on the whole minute the person is shown: shown as 65 against
    // 60 chosen it does not ask, shown as 66 it does (user audit, D222).
    const over = minutes.some((m) => Math.round(m) > plan.lengthMinutes + TIME_MODEL.toleranceMinutes);
    if (over && !plan.needsLengthChoice) fail('C18', `a session runs ${Math.max(...minutes).toFixed(0)} minutes against ${plan.lengthMinutes} chosen, without asking`);
    if (Array.isArray(plan.reportedMinutes)) {
      plan.reportedMinutes.forEach((r, i) => {
        if (Math.abs(r - minutes[i]) > 0.5) fail('C18', `${sessions[i].key} reports ${r} minutes, measures ${minutes[i].toFixed(1)}`, { session: sessions[i].key });
      });
    }
  }

  return { ok: failures.length === 0, failures, warnings, minutes, weekly };
}

/**
 * C5 (R46, register D222): adding focus never takes another muscle below its
 * standard. Founder F2: the category's standard routine is always kept and
 * focus adds on top; the standard is the category minimum (Q1 = C), and 09
 * B8 ranks focus additions above growth beyond it. Compares the focus plan
 * with the same plan built without focus, at the peak week: a muscle that
 * loses sets keeps its minimum, and a priority or standard muscle its own
 * sets at half of it (R27); nothing is taken from a muscle of a higher tier
 * than every focus pick (R36); and the week never loses sets.
 */
export function checkFocusAgainstBaseline(plan, baseline) {
  const failures = [];
  const peak = PROGRESSION.peakWeek;
  const withFocus = weeklyLoad(plan, peak);
  const without = weeklyLoad(baseline, peak);
  const focus = plan.focus || [];
  const rank = (m) => ['P', 'S', 'M', 'I'].indexOf(tierOf(ruleKeyOf(plan), m));
  const topFocus = focus.length ? Math.min(...focus.map(rank)) : -1;
  for (const [m, v] of Object.entries(without)) {
    if (focus.includes(m)) continue;
    const now = withFocus[m] || { direct: 0, fractional: 0 };
    if (now.direct >= v.direct) continue;
    const min = weeklyMin(ruleKeyOf(plan), m, plan.days, plan.experience);
    const t = tierOf(ruleKeyOf(plan), m);
    if (now.fractional < min) failures.push({ code: 'C5', muscle: m, detail: `${m} ${v.direct} to ${now.direct} direct sets when focus was added, below its minimum of ${min}` });
    else if ((t === 'P' || t === 'S') && now.direct < Math.ceil(min / 2)) failures.push({ code: 'C5', muscle: m, detail: `${m} ${now.direct} own sets when focus was added, below half its minimum` });
    else if (rank(m) < topFocus) failures.push({ code: 'C5', muscle: m, detail: `${m} gave ${v.direct - now.direct} sets to a focus of a lower tier` });
  }
  const total = (w) => Object.values(w).reduce((s, v) => s + v.direct, 0);
  if (total(withFocus) < total(without)) failures.push({ code: 'C5', detail: `the week went from ${total(without)} to ${total(withFocus)} direct sets when focus was added` });
  return { ok: failures.length === 0, failures };
}
