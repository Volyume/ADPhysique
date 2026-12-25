/**
 * weightJump: the one calm line for a weigh-in that jumps up against the trend (D317). Pins the jump rule, the one
 * reason and the log fact it rests on, the exact sentences, every state the pure part is silent in, and that silence is
 * the default. Real helpers throughout.
 */
import {
  weightJumpLine, findWeightJump, legDayFacts, goalKeepsSilent, bodyKeepsSilent,
  JUMP_MIN_RISE_KG, JUMP_TREND_LINE, JUMP_BIG_LINE,
} from '../weightJump';
import { TREND_WEIGHT_INFO } from '../bodyMetricsDisplay';
import { TRAINING_PHASES } from '../coachingGoals';
import { R2_BLACKLIST } from '../observability/r2Wording';
import { ENROLMENT_NOTE } from '../bodyMetricsHistoryMerge';

const TODAY = '2026-09-17';
const key = (ago) => { const d = new Date(2026, 8, 17 - ago, 12); return `2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const at = (ago, h = 7, min = 5) => new Date(2026, 8, 17 - ago, h, min).getTime();
const plain = (s) => String(s).replace(/[\u00a0\u202f]/g, ' ');
/** Ten steady mornings at 80 kg (or `from`), then today's. */
const series = (todayKg, { gap = 1, todayAt = at(0), from = 80 } = {}) => [
  ...Array.from({ length: 10 }, (_, i) => ({ weightKg: from, loggedAt: at(9 - i + gap) })),
  { weightKg: todayKg, loggedAt: todayAt },
];
const BODY = { ageYears: 35, heightCm: 178 };
const say = (over = {}) => {
  const out = weightJumpLine({
    withheld: false, body: BODY, goals: ['mild_cut'], weighIns: series(80.9), dayKey: TODAY, todayKey: TODAY, bwu: 'kg', ...over,
  });
  return out && { ...out, line: plain(out.line) };
};
const LEGS = [{ dayKey: key(1), legSets: 10 }];

describe('when it is a jump', () => {
  test('a rise of 0.6 kg on the previous weigh-in is one; 0.5 kg, no change and any fall are not', () => {
    expect(JUMP_MIN_RISE_KG).toBe(0.6);
    expect(say({ weighIns: series(80.6) })).not.toBeNull();
    for (const kg of [80.5, 80, 79.4, 77]) expect(say({ weighIns: series(kg) })).toBeNull();
  });
  test('a rise that is still under the trend is not one', () => {
    const rows = [...series(80).slice(0, 9), { weightKg: 77, loggedAt: at(1) }, { weightKg: 77.8, loggedAt: at(0) }];
    expect(say({ weighIns: rows })).toBeNull();
  });
  test('it needs three earlier weigh-ins of the person\'s own; the setup weight is not one', () => {
    expect(say({ weighIns: series(80.9).slice(-4) })).not.toBeNull();
    expect(say({ weighIns: series(80.9).slice(-3) })).toBeNull();
    expect(say({ weighIns: [{ weightKg: 80, loggedAt: at(4), notes: ENROLMENT_NOTE }, ...series(80.9).slice(-3)] })).toBeNull();
  });
  test('a previous weigh-in more than 14 days back is no comparison', () => {
    expect(say({ weighIns: series(80.9, { gap: 14 }) })).not.toBeNull();
    expect(say({ weighIns: series(80.9, { gap: 15 }) })).toBeNull();
  });
  test('a past day reads only what was known by that day', () => {
    const rows = [...series(80.9), { weightKg: 70, loggedAt: at(-1) }];
    expect(findWeightJump({ weighIns: rows, dayKey: TODAY }).kg).toBe(80.9);
    expect(say({ weighIns: rows, todayKey: key(-1) }).line).toBe(`Up 0.9 kg on the day before. ${JUMP_TREND_LINE}`);
  });
  test('nothing to read is no line', () => {
    for (const weighIns of [undefined, [], [null, { weightKg: 'x' }]]) expect(say({ weighIns })).toBeNull();
  });
});

describe('silent', () => {
  test('withheld: true, missing or anything but false', () => {
    for (const withheld of [true, undefined, null, 0, 'no']) expect(say({ withheld })).toBeNull();
    expect(weightJumpLine()).toBeNull();
  });

  test('under a goal to gain weight, wherever it is saved, and with no goal or an unknown one', () => {
    for (const goals of [['maintain'], ['recomp', 'cut'], ['mild_cut', null, undefined], ['aggressive_cut']]) expect(say({ goals })).not.toBeNull();
    for (const goals of [undefined, [], [null, ''], ['lean_gain'], ['mild_cut', 'bulk'], [null, 'mod_bulk'], ['something_new']]) expect(say({ goals })).toBeNull();
  });
  test('every phase a person can pick is on the right side, under each of its keys', () => {
    const gains = ['lean_gain', 'bulk', 'strength_size', 'weak_point'];
    expect(TRAINING_PHASES.map((p) => p.value).sort()).toEqual([...gains, 'cut', 'recomp', 'maintain'].sort());
    for (const p of TRAINING_PHASES) {
      for (const k of [p.value, p.nutritionKey, p.coachingPhaseKey]) expect([k, goalKeepsSilent([k])]).toEqual([k, gains.includes(p.value)]);
    }
  });

  test('a rise does not lift the low-BMI hold: 165 cm, 50.0 then 50.9 kg', () => {
    const body = { ageYears: 30, heightCm: 165 };
    expect(bodyKeepsSilent(body, [50.9])).toBe(false); // the new weigh-in alone is over the line
    expect(say({ body, weighIns: series(50.9, { from: 50 }) })).toBeNull();
    expect(say({ body, weighIns: series(60.9, { from: 60 }) })).not.toBeNull();
  });
  test('the trend weight and the latest weigh-in are judged too', () => {
    const body = { ageYears: 30, heightCm: 165 };
    // The weigh-in before is over (51), the trend under it is not.
    const rows = [...series(0, { from: 48 }).slice(0, 9), { weightKg: 51, loggedAt: at(1) }, { weightKg: 51.8, loggedAt: at(0) }];
    const jump = findWeightJump({ weighIns: rows, dayKey: TODAY });
    expect(bodyKeepsSilent(body, [jump.previousKg, jump.kg])).toBe(false);
    expect(bodyKeepsSilent(body, [jump.trendKg])).toBe(true);
    expect(say({ body, weighIns: rows })).toBeNull();
    expect(say({ body: { ...body, latestWeightsKg: [60] }, weighIns: series(60.9, { from: 60 }) })).not.toBeNull();
    expect(say({ body: { ...body, latestWeightsKg: [49] }, weighIns: series(60.9, { from: 60 }) })).toBeNull();
  });
  test('under 18, or with an age, height or weight that is not known', () => {
    expect(say({ body: { ...BODY, ageYears: 17 } })).toBeNull();
    for (const body of [undefined, {}, { ageYears: 35 }, { heightCm: 178 }, { ...BODY, ageYears: null }, { ...BODY, latestWeightsKg: [NaN] }]) {
      expect(say({ body })).toBeNull();
    }
  });
});

describe('the sentences', () => {
  test('no reason: the size of the rise and the app\'s own words on one reading', () => {
    expect(say()).toEqual({ line: 'Up 0.9 kg on yesterday. One heavy or light morning moves the trend weight only a little.', reason: null });
    expect(TREND_WEIGHT_INFO.toLowerCase()).toContain(JUMP_TREND_LINE.toLowerCase().replace(/\.$/, ''));
  });
  test('a hard leg session the day before', () => {
    expect(say({ legDays: LEGS })).toEqual({ line: 'Up 0.9 kg on yesterday. Your log for yesterday shows a hard leg session.', reason: 'legs' });
    expect(say({ legDays: LEGS, todayKey: key(-1) }).line).toBe('Up 0.9 kg on the day before. Your log for the day before shows a hard leg session.');
    for (const legDays of [
      [{ dayKey: key(1), legSets: 7 }],
      [{ dayKey: key(1), legSets: 10 }, { dayKey: key(5), legSets: 14 }],
      [{ dayKey: key(2), legSets: 20 }],
    ]) expect(say({ legDays }).reason).toBeNull();
  });
  test('a weigh-in logged three hours later than usual; a date with no time is not a time', () => {
    expect(say({ weighIns: series(80.9, { todayAt: at(0, 11) }) }))
      .toEqual({ line: 'Up 0.9 kg on yesterday. This one was logged later in the day than your usual.', reason: 'later_weigh_in' });
    expect(say({ weighIns: series(80.9, { todayAt: at(0, 12, 0) }) }).reason).toBeNull();
    // A typo put right in the afternoon: the row now holds the time of the correction.
    const corrected = series(80.9, { todayAt: at(0, 15) }).map((r, i, a) => (i === a.length - 1 ? { ...r, createdAt: at(0), updatedAt: at(0, 15) } : r));
    expect(say({ weighIns: corrected }).reason).toBeNull();
  });
  test('a gap of days names the day it is compared with', () => {
    expect(say({ weighIns: series(80.9, { gap: 5 }) }))
      .toEqual({ line: 'Up 0.9 kg on the weigh-in before, 12 Sep. The two weigh-ins are days apart.', reason: 'gap' });
  });
  test('one reason at most: the gap, then the later weigh-in, then the leg session', () => {
    expect(say({ weighIns: series(80.9, { gap: 5, todayAt: at(0, 11) }), legDays: LEGS }).reason).toBe('gap');
    expect(say({ weighIns: series(80.9, { todayAt: at(0, 11) }), legDays: LEGS }).reason).toBe('later_weigh_in');
  });
  test('a rise that did move the trend is not told that it moved only a little', () => {
    const moved = (kg) => findWeightJump({ weighIns: series(kg), dayKey: TODAY }).trendMoveKg;
    expect(moved(81)).toBeLessThanOrEqual(0.3);
    expect(say({ weighIns: series(81) }).line).toContain(JUMP_TREND_LINE);
    expect(moved(81.4)).toBeGreaterThan(0.3);
    expect(say({ weighIns: series(81.4) }).line).toBe('Up 1.4 kg on yesterday. The trend is what counts.');
    // Too big for any reason to account for it.
    expect(say({ weighIns: series(82.2), legDays: LEGS })).toEqual({ line: `Up 2.2 kg on yesterday. ${JUMP_BIG_LINE}`, reason: null });
  });
  test('the person\'s own unit', () => {
    expect(say({ bwu: 'lbs' }).line).toMatch(/^Up 2 lb on yesterday\./);
    expect(say({ bwu: 'st' }).line).toMatch(/^Up 2 lb on yesterday\./);
  });

  test('for any input: two sentences, about 25 words, no figure but the rise, and never food or the body', () => {
    const seen = new Set();
    for (const kg of [80.6, 80.9, 81.4, 82.2, 86]) {
      for (const gap of [1, 2, 3, 5, 14]) {
        for (const h of [7, 11, 22]) {
          for (const legDays of [[], LEGS]) {
            for (const todayKey of [TODAY, key(-1)]) {
              for (const bwu of ['kg', 'lbs', 'st']) {
                // Facts and a sex the line used to read are handed over too: none of them may reach a sentence.
                const facts = { foodDays: [{ dayKey: key(1), carbsG: 900, saltG: 30, lastMealMin: 1400 }], periodThisWeek: true, sex: 'female' };
                seen.add(say({ weighIns: series(kg, { gap, todayAt: at(0, h) }), legDays, todayKey, bwu, facts, sex: 'female' }).line);
              }
            }
          }
        }
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    for (const line of seen) {
      expect(line).not.toMatch(/carb|salt|sodium|\bmeals?\b|\bfood\b|\beat|\bate\b|water|fluid|\bfat\b|period|cycle|diary/i);
      for (const re of R2_BLACKLIST) expect(line).not.toMatch(re);
      expect(line).not.toMatch(/\u2014|should|try to|avoid|cut back/i);
      expect(line.split('. ')).toHaveLength(2);
      expect(line.split(/\s+/).length).toBeLessThanOrEqual(25);
      expect(line.replace(/^Up [\d.]+ (kg|lb)|^Up \d+ st( \d+ lb)?/, '').replace(/\d+ Sep/, '')).not.toMatch(/\d/);
    }
  });
  test('neither module reads the diary, a meal, salt or the cycle', () => {
    const fs = require('fs');
    const path = require('path');
    for (const file of ['weightJump.js', 'weightJumpFacts.js']) {
      const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
      expect(src).not.toMatch(/food\/|getFoodEntries|cyclePhase|cyclePrefs|cycleOverride|sodium|carbs|eaten_at/);
    }
  });
});

test('leg sets are the working sets whose main muscle is in the lower body', () => {
  const map = { squat: { primaryMuscle: 'quads' }, bench: { primaryMuscle: 'chest', secondaryMuscles: ['quads'] } };
  const sets = [
    { workoutId: 'w', exerciseId: 'squat' }, { workoutId: 'w', exerciseId: 'squat', setType: 'warmup' },
    { workoutId: 'w', exerciseId: 'bench' }, { workoutId: 'other', exerciseId: 'squat' }, { workoutId: 'w', exerciseId: 'gone' },
  ];
  expect(legDayFacts(sets, new Map([['w', key(1)]]), map)).toEqual([{ dayKey: key(1), legSets: 1 }]);
});
