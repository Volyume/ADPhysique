/**
 * A person who loads in pounds is asked for weights they can load (25 Dec 2026).
 *
 * Everything is stored and worked out in kilograms on a quarter-kilo grid, and the screen converts. So 225 lb held
 * read 224.9 lb, a step up read 230.4 lb, and 248 lb was asked for on a bar that takes 245 or 250. The target itself
 * is now a pound weight; a person in kilograms gets what they always got.
 */
import {
  assembleEvidencePacket, resolveSetPrescription, explainRecommendation, prevKettlebellLoadKg, PROVENANCE,
} from '../livePrescription';
import { kgToLb } from '../gymLoad';
import { decisionFromPacket } from '../askForFeedback/reasons';

const DAY = 86_400_000;
const NOW = 1_750_000_000_000;
const KG_PER_LB = 0.45359237;
const lb = (n) => Math.round(n * KG_PER_LB * 1000) / 1000;
const TOP = [12, 12, 12];
const PAST = [20, 20, 20]; // the most ever asked: a step of any size is earned
const MISS = [5, 5, 5];

const session = (weight, reps = TOP, extra = {}) => ({ weight, reps, ...extra });
const packetFor = (sessions, {
  exercise = {}, senior = {}, today = [], startingWeight = null, overrideLoad = null, gap = 4,
} = {}) => assembleEvidencePacket({
  exercise: { id: 'e', category: 'compound', equipmentCategory: 'barbell', units: 'kg', loadUnits: 'lbs', ...exercise },
  prescription: { repsMin: 8, repsMax: 12, startingWeight },
  rawHistory: sessions.map((s, i) => ({
    at: NOW - (gap + i * 4) * DAY,
    difficulty: s.difficulty ?? 3,
    sets: s.reps.map((r, k) => ({
      exerciseId: 'e', setType: 'straight', weight: [].concat(s.weight)[k] ?? [].concat(s.weight)[0], actualReps: r,
      setNumber: k + 1, targetRepsMin: 8, targetRepsMax: 12, createdAt: NOW - (gap + i * 4) * DAY + k,
    })),
  })),
  rawToday: today.map(([weight, reps], k) => ({ exerciseId: 'e', setType: 'straight', weight, actualReps: reps, setNumber: k + 1 })),
  overrideLoad,
  senior: { layoffDays: gap, ...senior },
  now: NOW,
});
const ask = (sessions, opts, pos = 1) => resolveSetPrescription(packetFor(sessions, opts), pos);
const shown = (...args) => kgToLb(ask(...args).weight);

describe('the weight asked for, in pounds', () => {
  test('a hold is the weight lifted, not a quarter kilo beside it', () => {
    expect(ask([session(lb(225), [10, 9, 9])]).weight).toBe(lb(225));
    expect(shown([session(lb(62.5), [10, 9, 9])])).toBe(62.5);
  });

  test('a step up is one the bar takes', () => {
    const steps = [[45, 50], [95, 100], [135, 140], [185, 190], [225, 230], [315, 320]];
    for (const [from, to] of steps) expect([from, shown([session(lb(from), PAST)])]).toEqual([from, to]);
    expect([45, 95].map((n) => shown([session(lb(n))]))).toEqual([45, 100]); // 50 is more than a tenth above 45: reps first
  });

  test('under 25 lb the steps are 2.5 lb, up and down', () => {
    const steps = [[5, 7.5], [10, 12.5], [15, 17.5], [20, 22.5], [22.5, 25], [25, 30]];
    for (const equipmentCategory of ['barbell', 'dumbbell', 'cable']) {
      const exercise = { equipmentCategory, category: 'isolation' };
      for (const [from, to] of steps) {
        expect([from, shown([session(lb(from), PAST)], { exercise })]).toEqual([from, to]);
        expect([from, shown([session(lb(from))], { exercise })]).toEqual([from, from]); // more than a tenth: reps first
        expect([to, shown([session(lb(to), MISS), session(lb(to), MISS)], { exercise })]).toEqual([to, from]);
      }
    }
  });

  test('a step up is never more than a tenth of the load, or plus one step in an authored plan; a climb back included', () => {
    const authored = { phase: 'growth', kind: 'compound' };
    const at = (weight) => { const p = packetFor([session(weight)]); p.authored = authored; return kgToLb(resolveSetPrescription(p, 1).weight); };
    expect([at(lb(20)), at(lb(45)), at(lb(225))]).toEqual([22.5, 50, 235]); // 11 lb asked for each time
    const climb = packetFor([session(lb(220)), session(lb(315))]);
    climb.history[0].afterBreak = true;
    expect(kgToLb(resolveSetPrescription(climb, 1).weight)).toBe(240); // a tenth of 220 is 22
  });

  test('a hold never goes up by more than 2.5 lb, and a protective one never goes up at all', () => {
    for (let kg = 1; kg <= 150; kg += 0.25) {
      const last = [session(kg, [10, 9, 9])];
      for (const equipmentCategory of ['barbell', 'dumbbell', 'cable']) {
        const exercise = { equipmentCategory };
        const was = kg / KG_PER_LB;
        expect(ask(last, { exercise }).weight / KG_PER_LB - was).toBeLessThanOrEqual(2.501);
        const sore = packetFor([session(kg)], { exercise });
        sore.history[0].jointFlag = true;
        const recovery = { exercise, senior: { isDeload: true, deloadTargets: [{ weight: kg, reps: 6 }] } };
        const held = [
          resolveSetPrescription(sore, 1).weight, ask(last, { exercise, senior: { blockFinished: true } }).weight,
          ask(last, { exercise, gap: 20 }).weight, ask(last, { exercise, gap: 70 }).weight, ask(last, recovery).weight,
        ];
        for (const weight of held) expect(weight / KG_PER_LB - was).toBeLessThan(0.013); // the gram a pound weight is stored to
      }
    }
  });

  test('a drop after two misses, and a drop within the session, go down to one too', () => {
    const missed = [session(lb(225), MISS), session(lb(225), MISS)];
    expect(ask(missed)).toMatchObject({ weight: lb(220), provenance: PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS });
    expect(shown([session(lb(225), [10, 9, 9])], { today: [[lb(225), 5]] }, 2)).toBe(220);
  });

  test('a lift logged in kilograms before the change of unit reads as the nearest weight on a pound bar', () => {
    expect(shown([session(100, [10, 9, 9])])).toBe(220); // 220.5
    expect(shown([session(112.5, [10, 9, 9])])).toBe(250); // 248
    expect(shown([session(90.75, [10, 9, 9])])).toBe(200); // 200.1
    expect(shown([session(100)])).toBe(225);
  });

  test('back-off sets, a starting weight, and an easing', () => {
    const backoff = [lb(225), lb(205), lb(205)];
    expect(shown([session(backoff, [10, 9, 9]), session(backoff, [10, 9, 9])], {}, 2)).toBe(205);
    expect(shown([], { startingWeight: 20 })).toBe(45); // 44.1
    const tired = { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'below_par' } };
    expect(shown([session(lb(225), [10, 9, 9])], { senior: tired }) % 5).toBe(0);
  });

  test('a recovery week never rounds up, and the feedback text names the same weight', () => {
    const packet = packetFor([session(102.5)], { senior: { isDeload: true, deloadTargets: [{ weight: 98.75, reps: 8 }] } });
    expect(kgToLb(resolveSetPrescription(packet, 1).weight)).toBe(215); // 217.7
    expect(kgToLb(decisionFromPacket(packet).recoverySets[0].weightKg)).toBe(215);
    const assisted = { exercise: { loadSemantics: 'assisted' }, senior: { isDeload: true, deloadTargets: [{ weight: 20, reps: 8 }] } };
    expect(shown([session(20)], assisted)).toBe(45); // 44.1: less help would be harder
  });

  test('a kettlebell steps to the next bell as it is sold in pounds', () => {
    const bell = { exercise: { equipmentCategory: 'kettlebell' } };
    expect([18, 26, 35, 44, 53, 62].map((n) => shown([session(lb(n), PAST)], bell))).toEqual([22, 35, 44, 53, 62, 71]);
    expect([18, 26, 35, 44, 53, 62].map((n) => shown([session(lb(n))], bell))).toEqual([18, 26, 35, 44, 53, 62]); // reps first
    expect(shown([session(lb(44), MISS), session(lb(44), MISS)], bell)).toBe(Math.round(prevKettlebellLoadKg(20) / KG_PER_LB));
  });

  test('on the lightest bell, missed reps hold it: a drop is never turned into a step up', () => {
    const bell = { exercise: { equipmentCategory: 'kettlebell' } };
    for (const n of [4, 5, 8, 9]) {
      expect(ask([session(lb(n), MISS), session(lb(n), MISS)], bell).weight).toBeLessThanOrEqual(lb(n));
      expect(ask([session(lb(n), [10, 9, 9])], { ...bell, today: [[lb(n), 5]] }, 2).weight).toBeLessThanOrEqual(lb(n));
    }
  });

  test('a hold for joint pain, a finished block or a break is never rounded up past last time', () => {
    const last = [session(112.5)]; // 248 lb
    expect(shown(last, { senior: { blockFinished: true } })).toBe(245);
    const sore = packetFor(last);
    sore.history[0].jointFlag = true;
    expect(kgToLb(resolveSetPrescription(sore, 1).weight)).toBe(245);
    expect(shown([session(102)], { senior: { blockFinished: true } })).toBe(220); // 224.9
  });

  test('a light lift eased after a break is rounded once, not twice', () => {
    const help = { exercise: { loadSemantics: 'assisted' }, gap: 41 };
    expect(shown([session(5, [10, 10, 10])], help)).toBeLessThanOrEqual(15); // 11 lb of help, 15% more
    expect(shown([session(5.75, [10, 10, 10])], { gap: 41 })).toBe(10); // 12.7 lb: 10, the 5 lb weight under it
  });

  test('a weight the person chose today is theirs, to the tenth', () => {
    const typed = lb(137.3);
    expect(ask([session(lb(135), [10, 9, 9])], { overrideLoad: typed, today: [[typed, 10]] }, 2).weight).toBe(typed);
    expect(ask([], { today: [[typed, 10]] }, 2).weight).toBe(typed);
  });

  test('220 lb after a break matches the 100 kg lifted before it, so the climb is over', () => {
    const back = [session(lb(220), [10, 9, 9]), { ...session(100, [10, 9, 9]) }];
    const packet = packetFor(back);
    packet.history[0].afterBreak = true;
    expect(resolveSetPrescription(packet, 1)).toMatchObject({ weight: lb(220), provenance: PROVENANCE.MATCH_LOAD_ADD_REP });
  });

  test('the "Why" sheet says the same whole pounds', () => {
    const words = JSON.stringify(explainRecommendation(packetFor([session(lb(225))]), 1)).replace(/\u00a0/g, ' ');
    expect(words).toContain('Increase to 230 lb');
    expect(words).toContain('a step up of 5 lb');
  });
});

describe('over random lifts', () => {
  const random = (seed) => () => {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const scenario = (r, load) => {
    const pick = (a) => a[Math.floor(r() * a.length)];
    const weight = load(pick);
    const sessions = Array.from({ length: 1 + Math.floor(r() * 3) }, () => session(r() < 0.8 ? weight : load(pick), pick([TOP, MISS, [10, 9, 8], [14, 14, 13]]), { difficulty: pick([2, 3, 4, 5]) }));
    const exercise = {
      category: pick(['compound', 'isolation', 'accessory']), incrementKg: pick([null, 1.25, 2.5, 5]),
      equipmentCategory: pick(['barbell', 'dumbbell', 'kettlebell', 'cable']), loadSemantics: pick([null, null, null, 'assisted']),
    };
    const senior = pick([{}, {}, {}, { blockFinished: true }, { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'x' } }]);
    const today = pick([[], [], [[weight, 5]], [[weight, 15]], [[weight, 10]]]);
    return { sessions, opts: { exercise, senior, today, gap: pick([4, 4, 20, 40]) }, pos: today.length + 1 };
  };

  test('pounds: always loadable; a step up is harder and a drop is easier than the weight it left', () => {
    const r = random(41);
    for (let i = 0; i < 4000; i += 1) {
      const { sessions, opts, pos } = scenario(r, (pick) => pick([lb(5), lb(15), lb(45), lb(135), lb(185), lb(225), 20, 42.5, 61.25, 100, 112.5]));
      const rx = ask(sessions, opts, pos);
      const pounds = kgToLb(rx.weight);
      // An easing on a very light lift may have no 2.5 lb weight inside its 20% limit, so it is a whole pound instead.
      const lightEasing = pounds < 15 && (!!opts.senior.readinessTweak || opts.gap > 14);
      const step = pounds < 25 ? 2.5 : 5;
      const whole = opts.exercise.equipmentCategory === 'kettlebell' || lightEasing || pounds < 2.5;
      expect([pounds, pounds % step === 0 || (whole && pounds % 1 === 0)]).toEqual([pounds, true]);
      // An off day is looked past, so the weight it left is only plain when every session was at the same one.
      const way = opts.exercise.loadSemantics === 'assisted' ? -1 : 1;
      if (rx.provenance === PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST && !opts.senior.readinessTweak) {
        expect(way * (rx.weight - opts.today[0][0])).toBeLessThan(1.2); // held at the nearest 5 lb at most, never stepped up
      }
      if (opts.senior.readinessTweak || opts.gap > 14 || opts.today.length || sessions.some((s) => s.weight !== sessions[0].weight)) continue;
      const harder = way * (rx.weight - sessions[0].weight);
      if (rx.provenance === PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED) {
        expect(harder).toBeGreaterThan(0);
        const from = sessions[0].weight / KG_PER_LB;
        if (opts.exercise.equipmentCategory !== 'kettlebell') expect(harder / KG_PER_LB).toBeLessThanOrEqual(from * 0.1 + (from < 25 ? 2.5 : 5) + 0.01);
      }
      if (rx.provenance === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS) expect(harder).toBeLessThan(0);
    }
  });

  test('kilograms: naming the unit changes nothing, and every target sits on the quarter-kilo grid', () => {
    const r = random(97);
    for (let i = 0; i < 4000; i += 1) {
      const { sessions, opts, pos } = scenario(r, (pick) => pick([2.5, 8, 16, 20, 42.5, 61.25, 100, 112.5, 180]));
      const inKg = { ...opts, exercise: { ...opts.exercise, loadUnits: 'kg' } };
      const rx = ask(sessions, inKg, pos);
      expect(rx).toEqual(ask(sessions, { ...opts, exercise: { ...opts.exercise, loadUnits: null } }, pos));
      expect((rx.weight * 4) % 1).toBe(0);
    }
  });
});
