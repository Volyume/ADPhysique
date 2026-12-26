/**
 * facts, suggested and render: what "Ask your coach" may say (founder 25 Dec 2026). Pins that every fact is a whole
 * sentence naming its subject, that nothing about body weight, food, wellbeing, notes or the joint and readiness answers
 * is ever in one, and that the size limits drop facts whole.
 */
import { CORPUS } from '../../exerciseCorpus';
import { CASES, SAFE, lift } from '../../askForFeedback/__tests__/fixtures';
import { deriveSafetyState } from '../../safetyState';
import { R2_BLACKLIST } from '../../observability/r2Wording';
import { decisionAsDrawn, decisionNumbersLine } from '../../coachHomeCopy';
import { trainingAsDrawn } from '../../coachOutput/trainingAsDrawn';
import { COACH_FIELDS, coachFacts, liftsNamed, namedIn, holdsContact, pickFacts, sendable, summaryFacts, toYou } from '../facts';
import { MAX_FACTS, MAX_FACT_CHARS_TOTAL, MAX_VALUE_CHARS } from '../limits';
import { fallbackFacts, renderAnswer } from '../render';
import { screenTopic } from '../screenTopic';
import { QUESTIONS, suggestedQuestions } from '../suggested';

// The moment the fixture workouts ended: "today" is then their own day.
const summary = (name, over = {}) => { const input = { ...CASES[name](), ...over }; return summaryFacts(input, input.safety); };
const values = (facts) => facts.map((f) => f.value);

const WEEK = {
  weekStart: 1, hasEnoughData: true, volumeSignal: 1, sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 2,
  adjustments: { training: { signal: 'push' } },
};
const WEEKS = {
  add: WEEK,
  addOne: { ...WEEK, appliedAdjustments: { training: true } },
  less: { ...WEEK, volumeSignal: -2, declinedAdjustments: { training: true } },
  recovery: { ...WEEK, deloadSuggested: true },
  held: { ...WEEK, volumeSignal: 0 },
  memory: { ...WEEK, volumeSignal: 0, volumeMemoryHeld: 'last_volume_increase_made_things_worse' },
  recent: { ...WEEK, volumeSignal: 0, volumeMemoryHeld: 'recent_volume_change_still_being_observed' },
  // The signal can still say reduce when another rule took the sets back to none: the decision's own screen says they stay.
  noCount: { ...WEEK, volumeSignal: 0, adjustments: { training: { signal: 'reduce' } } },
  noPlan: { ...WEEK, sessionsPlanned: null, prsThisWeek: null },
  missed: { ...WEEK, volumeSignal: 0, coordination: { volumeHeld: 'sessions_missed' } },
  oneThing: { ...WEEK, volumeSignal: 0, coordination: { volumeHeld: 'one_change_at_a_time' } },
  restraint: { ...WEEK, volumeSignal: 0, coordination: { volumeHeld: 'recovery_calls_for_restraint' } },
  constraint: { ...WEEK, volumeSignal: 0, coordination: { volumeHeld: 'constraint_active' } },
};

describe('every fact there is', () => {
  const all = [
    ...Object.keys(CASES).map((k) => [k, summary(k)]),
    ...Object.keys(WEEKS).map((k) => [`week ${k}`, coachFacts(WEEKS[k])]),
  ];

  test.each(all)('%s: whole sentences that name their subject, inside the limit, that may be sent and shown', (_name, facts) => {
    expect(facts.length).toBeGreaterThan(0);
    for (const f of facts) {
      expect(f.value.startsWith(`${f.label}: `)).toBe(true);
      expect(f.value).toMatch(/[.!?]$/);
      expect(f.value.length).toBeLessThanOrEqual(MAX_VALUE_CHARS);
      expect(f.value).not.toMatch(/\b(I|my|me)\b|\u2014|undefined|null|NaN/);
      expect({ value: f.value, topic: screenTopic(f.value) }).toEqual({ value: f.value, topic: null });
      expect(R2_BLACKLIST.filter((re) => re.test(f.value))).toEqual([]);
      expect(sendable(f)).toBe(true);
    }
  });
});

// facts.js reads the "Send to AI" text by its labels. A label changed there loses its facts here, or leaves the label in one.
describe('every label of the "Send to AI" text is still read', () => {
  const kinds = (facts) => facts.reduce((n, f) => ({ ...n, [f.kind]: (n[f.kind] ?? 0) + 1 }), {});

  test.each([
    ['normal', { purpose: 1, rule: 3, detail: 2, result: 1, record: 1, why: 2, next: 2, did: 2, past: 2 }],
    ['recovery', { recovery: 1, detail: 2, result: 1, next: 1, why: 2, did: 2, past: 2 }],
    ['easedReturn', { purpose: 3, rule: 3, detail: 2, result: 1, why: 2, next: 2, did: 2, past: 2 }],
    ['plateau', { purpose: 1, rule: 3, detail: 2, result: 1, why: 1, next: 1, did: 1, past: 1 }],
    ['newLifter', { purpose: 1, rule: 3, detail: 2, result: 1, why: 2, next: 2, did: 2 }],
    ['blank', { detail: 2, did: 2, past: 1 }],
    ['poor', { purpose: 1, rule: 3, detail: 2, result: 1, why: 3, next: 3, did: 3, past: 3 }],
  ])('%s', (name, expected) => {
    const facts = summary(name);
    expect(kinds(facts)).toEqual(expected);
    for (const f of facts) {
      expect(f.value.slice(f.label.length + 2)).not.toMatch(/\||\b(purpose of today|result|length|effort|what comes next|why|did|plan|before|next normal session): /i);
    }
  });

  test('the plan, what was done, the time and the effort are each said', () => {
    const said = values(summary('normal')).join(' ');
    for (const part of ['the plan was 3 sets', 'You did 62.5 kg', 'it took 52 minutes', 'you rated the whole session', 'all planned sets done', 'normal training', '; 60 kg']) {
      expect(said).toContain(part);
    }
  });
});

describe('the finished workout', () => {
  test('a lift says what was decided, why, and what was done', () => {
    const bench = values(summary('normal')).filter((v) => v.startsWith('Bench press: '));
    expect(bench).toEqual([
      'Bench press: you set a personal best today. New best: 62.5 kg x 9.',
      'Bench press: your best set reached the top of the range last time, so your coach raised the weight (62.5 kg, was 60 kg) and reps restart from 8.',
      'Bench press: next time, your coach will keep 62.5 kg and add reps.',
      'Bench press: the plan was 3 sets of 8 to 10 at 62.5 kg. You did 62.5 kg x 9, 8, 8.',
      'Bench press: before today you did 60 kg x 10, 10, 10 (7 days ago); 60 kg x 10, 9, 9 (14 days ago).',
    ]);
  });

  test('a figure withheld or a safety read that has not settled gives no facts', () => {
    for (const safety of [null, undefined, deriveSafetyState({ mode: 'calm', edFlag: null, scoffScore: 0 }),
      deriveSafetyState({ mode: 'normal', edFlag: { id: 'x' }, scoffScore: 0 })]) {
      expect(summaryFacts(CASES.normal(), safety)).toEqual([]);
    }
  });

  test('poisoned: none of the private inputs is in any fact, and the typed name of a lift is not sent', () => {
    const poison = 'ZZPOISON';
    const private_ = {
      bodyWeightKg: 91.7, bodyWeightUnits: 'kg', ageYears: 41, heightCm: 183, bodyFat: 23.4, calories: 2345, scoffScore: 0, notes: poison,
    };
    const base = CASES.normal();
    const input = {
      ...base,
      ...private_,
      profile: { ...base.profile, ...private_ },
      session: {
        ...base.session, notes: poison, name: poison, sleep: 1, energy: 1, soreness: 5, jointDiscomfort: 5, readiness: 1, wellbeing: poison,
      },
      lifts: [
        ...base.lifts.map((l) => ({ ...l, notes: poison, sets: l.sets.map((s) => ({ ...s, notes: poison, jointPain: 5 })) })),
        lift('Knee pain squat', { past: [[7, 60, [10, 10, 10]]], sets: [62.5, [9, 8, 8]] }),
      ],
      includeBodyWeight: true,
    };
    const candidates = summaryFacts(input, SAFE);
    const sent = JSON.stringify(pickFacts(candidates, 'Why?'));
    expect(sent).not.toMatch(/ZZPOISON|91[.,]7|2345|23\.4|183|joint|how you felt|readiness|private|calorie|body ?weight|wellbeing|sleep|energy|soreness/i);
    // Changed 25 Dec 2026: a typed name never leaves at all, blocked word or not. The lift goes as "Lift A".
    const leaves = JSON.stringify(pickFacts(candidates, 'Why?').map((f) => f.sent));
    expect(leaves).not.toMatch(/knee pain/i);
    expect(leaves).toMatch(/Bench press/);
    expect(leaves).toMatch(/Lift B/);
  });

  test('a readiness answer that lowered the weight says only that it was made lighter', () => {
    const readinessTweak = { reduces: true, loadFactor: 0.95, setDelta: -1, because: 'below_par' };
    const lifts = [lift('Bench press', { past: [[7, 60, [9, 9, 8]]], sets: [55, [9, 9]], plannedSets: 2, senior: { readinessTweak } })];
    const said = JSON.stringify(summaryFacts({ ...CASES.normal(), lifts, records: [] }, SAFE));
    expect(said).toContain('a little lighter');
    expect(said).not.toMatch(/how (you|I) felt|readiness|private|answer/i);
  });
});

describe('the weekly decision', () => {
  const first = (k) => values(coachFacts(WEEKS[k]))[0];

  test('says the change, and whether it was applied or turned down', () => {
    expect(values(coachFacts(WEEKS.add)).slice(0, 3)).toEqual([
      'Your latest review: next week, 1 more set for each muscle that can take it.',
      'Your latest review: you did 3 of your 4 planned workouts.',
      'Your latest review: you set 2 personal bests.',
    ]);
    expect(values(coachFacts(WEEKS.addOne))[1]).toBe('Your latest review: that change has been applied.');
    expect(values(coachFacts(WEEKS.less)).slice(0, 2)).toEqual([
      'Your latest review: your coach suggests pulling back 2 sets per muscle group.', 'Your latest review: you chose Keep as is for that change.',
    ]);
    expect(values(coachFacts({ ...WEEK, adjustments: { training: { signal: 'push', applied: true } } }))[1]).toContain('applied');
  });

  // 25 Dec 2026: through the Coach tab's own path, so a fact and the tab's line are the same decision said the same way.
  describe('said as the Coach tab says it', () => {
    const said = (week, decision = { ...WEEK, volumeSignal: 2 }) => {
      const drawn = decisionAsDrawn(decision, { live: trainingAsDrawn(decision, { autonomy: 'collaborative', nextTrainingWeekId: 'w2', ...week }) });
      const { move, value } = coachFacts(drawn).find((f) => f.kind === 'training');
      return { move, value, tab: decisionNumbersLine(drawn, { suppressed: false }) };
    };
    const card = (heading, showApply) => ({ checkin: { heading, showApply } });

    test.each([
      ['sets added', {}, 'up', 'next week, 2 more sets for each muscle that can take them.', 'Next week: 2 more sets for each muscle that can take them'],
      ['sets added, from the check-in card', card('Next week: 3 more sets for each muscle that can take them', true), 'up', 'next week, 3 more sets for each muscle that can take them.', 'Next week: 3 more sets for each muscle that can take them'],
      // RE-POINTED (founder ruling, 26 Dec 2026): the recovery week itself is said, in the decision's own words.
      ['the next week is a recovery week', { nextWeekIsDeload: true }, 'held', 'next week is your recovery week.', 'Next week is your recovery week'],
      ['this is the recovery week', { nextTrainingWeekId: null, currentWeekIsDeload: true }, 'held', 'this is your recovery week.', 'This is your recovery week'],
      ['the plan climbs by itself', card("Your plan's planned climb goes ahead.", false), 'held', 'your coach is not adding sets or taking any out.', 'Targets unchanged'],
    ])('%s', (_name, week, move, value, tab) => {
      const got = said(week);
      expect(got).toEqual({ move, value: `Your latest review: ${value}`, tab: expect.stringContaining(tab) });
    });

    test('nothing changes, a hold with its own card, and sets taken off', () => {
      expect(said({}, WEEKS.held)).toMatchObject({ move: 'held', value: 'Your latest review: your coach is not adding sets or taking any out.' });
      expect(said(card("Next week stays at this week's level", true), WEEKS.memory).value).toBe("Your latest review: next week stays at this week's level. The last time sets were added it did not go well, so your coach is not adding more this week.");
      expect(said(card('Next week: 2 fewer sets for each muscle', true), { ...WEEK, volumeSignal: -2 })).toMatchObject({ move: 'down', value: 'Your latest review: next week, 2 fewer sets for each muscle.' });
    });

    test('a recovery week that wins is stated even where the change was offered before', () => {
      const decision = { ...WEEK, volumeSignal: 2 };
      const drawn = decisionAsDrawn(decision, { offered: ['training'], autonomy: 'collaborative', live: trainingAsDrawn(decision, { autonomy: 'collaborative', nextTrainingWeekId: 'w2', nextWeekIsDeload: true }) });
      expect(coachFacts(drawn)[0]).toMatchObject({ move: 'held', value: 'Your latest review: next week is your recovery week.' });
    });
  });

  test('every value the engine can hold an increase with has its reason; the private ones and unknown codes give none', () => {
    expect(first('memory')).toContain('did not go well');
    expect(first('recent')).toContain('taken down recently');
    expect(first('missed')).toContain('room in the plan');
    const { volumeDecisionMemory, INTERVENTION_KIND } = require('../../coachIntervention');
    const held = (direction) => volumeDecisionMemory({
      records: [{ kind: INTERVENTION_KIND.VOLUME_START, direction, observe: { unit: 'weeks', min: 2 }, appliedAt: 0 }], after: {}, nowMs: 1, proposedDirection: 1,
    });
    expect(held(-1)).toMatchObject({ holdIncrease: true, because: 'recent_volume_change_still_being_observed' });
    expect(held(1).holdIncrease).toBe(false);
    for (const k of ['held', 'oneThing', 'restraint', 'constraint', 'noCount']) {
      expect(first(k)).toBe('Your latest review: your coach is not adding sets or taking any out.');
    }
  });

  test('no decision, or one the safety system spoke on, gives nothing', () => {
    expect(coachFacts(null)).toEqual([]);
    expect(coachFacts({ ...WEEK, heldDecisions: [{ type: 'ed_pattern_lockout' }] })).toEqual([]);
  });

  test('poisoned: every other field is unread, so the facts are the same with and without them', () => {
    const p = 'ZZPOISON body weight 91.7 kg, 2345 calories, joint pain';
    const poisoned = {
      ...WEEK,
      whyThisWeek: p, whatWorking: [p], notes: p, bodyFat: 23.4, trendKg: -0.8, targetKcal: 2345, rapidLoss: true, dietBreak: p, cyclePhase: p,
      goalPhase: p, checkin: { energyScore: 1, jointPain: 5, notes: p }, primary: { reasonKey: 'x', text: p }, dietBreakSuggested: true,
      heldDecisions: [{ type: 'calories', reason: p }],
      adjustments: {
        training: { signal: 'push', note: `Your joint pain leads this week. ${p}` }, calories: { delta: -200, note: p }, steps: { note: p },
      },
      appliedAdjustments: { calories: 2345, trainingNote: p },
      declinedAdjustments: { steps: p },
      coordination: { volumeHeld: null, caloriesHeld: p, note: p },
    };
    expect(coachFacts(poisoned)).toEqual(coachFacts(WEEK));
    const odd = { ...WEEK, volumeSignal: p, volumeMemoryHeld: p, coordination: { volumeHeld: p }, sessionsCompleted: p, prsThisWeek: p };
    expect(JSON.stringify(coachFacts(odd))).not.toMatch(/ZZPOISON|91\.7|2345/);
  });

  test('only the allow-list, and the check for the safety system, is read from it', () => {
    const read = new Set();
    const watch = (target, path) => new Proxy(target, {
      get(t, key) {
        if (typeof key !== 'string') return t[key];
        const at = path ? `${path}.${key}` : key;
        read.add(at);
        return t[key] && typeof t[key] === 'object' && !Array.isArray(t[key]) ? watch(t[key], at) : t[key];
      },
    });
    coachFacts(watch({
      ...WEEK, coordination: { volumeHeld: null }, appliedAdjustments: {}, declinedAdjustments: {}, primary: {}, heldDecisions: [], volumeMemoryHeld: null,
    }, ''));
    // trainingVerdict's own reads: is this one the safety system stopped?
    const verdict = ['heldDecisions', 'adjustments', 'adjustments.training', 'adjustments.training.signal', 'adjustments.deload', 'primary', 'primary.reasonKey'];
    const parents = ['coordination', 'appliedAdjustments', 'declinedAdjustments'];
    expect([...read].filter((k) => ![...COACH_FIELDS, ...verdict, ...parents].includes(k))).toEqual([]);
  });
});

describe('the ones that are sent', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({
    label: `Lift ${i}`, value: `Lift ${i}: ${'your coach kept the weight. '.repeat(5).trim()}`, kind: 'why', rank: i < 20 ? 5 : 0, lift: `Lift ${i}`, move: 'held',
  }));

  test('dropped whole to fit, least relevant first, in their own order with ids in a row', () => {
    const picked = pickFacts(many);
    expect(picked.length).toBeLessThanOrEqual(MAX_FACTS);
    expect(picked.reduce((n, f) => n + f.label.length + f.value.length, 0)).toBeLessThanOrEqual(MAX_FACT_CHARS_TOTAL);
    expect(picked.map((f) => f.id)).toEqual(picked.map((_, i) => `f${i + 1}`));
    const from = picked.map((f) => many.findIndex((m) => m.value === f.value));
    expect(from).not.toContain(-1);
    expect(from[0]).toBe(20);
    expect([...from].sort((a, b) => a - b)).toEqual(from);
  });

  test('a lift the question names is kept over the rest', () => {
    expect(pickFacts(many, 'why did lift 3 stay').some((f) => f.lift === 'Lift 3')).toBe(true);
  });

  test('a lift is matched by the word that tells it apart, not by "press"', () => {
    expect(namedIn('why is my bench press held', 'Bench Press')).toBe(2);
    expect(namedIn('why is bench held', 'Bench Press')).toBe(1);
    expect(namedIn('why is my bench press held', 'Leg Press')).toBe(0);
    expect(namedIn('why squats', 'Back squat')).toBe(1);
    expect(namedIn('why', null)).toBe(0);
    expect(namedIn('will it be heavier tomorrow', 'Row')).toBe(0);
    expect(namedIn('why did the weight come back down', 'Back squat')).toBe(0);
    expect(namedIn('why did you raise the weight', 'Front raise')).toBe(0);
  });

  test('a longer name does not also name the shorter one inside it, and two lifts are both named', () => {
    const lifts = ['Bench Press', 'Incline Bench Press', 'Back squat', 'Dips (weighted)'].map((lift) => ({ lift }));
    expect(liftsNamed('why is my incline bench press held', lifts)).toEqual(['Incline Bench Press']);
    expect(liftsNamed('why is my bench press held', lifts)).toEqual(['Bench Press']);
    expect(liftsNamed('bench press or squats', lifts)).toEqual(['Bench Press', 'Back squat']);
    expect(liftsNamed('how are my Dips (weighted)', lifts)).toEqual(['Dips (weighted)']);
    expect(liftsNamed('what comes next', lifts)).toEqual([]);
  });

  test('a fact over a limit is left out, never shortened', () => {
    const long = { label: 'Row', value: `Row: ${'a'.repeat(MAX_VALUE_CHARS)}.`, rank: 0 };
    expect(pickFacts([long, many[0]]).map((f) => f.label)).toEqual(['Lift 0']);
  });

  test('the lifter\'s words are turned to the lifter', () => {
    expect(toYou('My best set was below the range, so it lowers the weight. It will ease me. I did it.')).toBe(
      'Your best set was below the range, so your coach lowers the weight. Your coach will ease you. You did it.',
    );
  });
});

describe('the questions offered', () => {
  test.each([...Object.keys(CASES).map((k) => [k, 'summary', summary(k)]), ...Object.keys(WEEKS).map((k) => [k, 'coach', coachFacts(WEEKS[k])])])(
    '%s: no more than four, no figure, all answerable, and the same every time',
    (_name, surface, facts) => {
      const asked = suggestedQuestions(surface, facts);
      expect(asked.every((q) => QUESTIONS[q.id] === q.text)).toBe(true);
      expect(asked.length).toBeLessThanOrEqual(4);
      for (const q of asked) {
        expect(q.text).toMatch(/\?$/);
        expect(q.text).not.toMatch(/\d/);
        expect(screenTopic(q.text)).toBeNull();
      }
      expect(new Set(asked.map((q) => q.id)).size).toBe(asked.length);
      expect(suggestedQuestions(surface, facts)).toEqual(asked);
    },
  );

  test('each is offered only where the facts that answer it exist', () => {
    const ids = (surface, facts) => suggestedQuestions(surface, facts).map((q) => q.id);
    const one = (over) => [{ label: 'Squat', value: 'Squat: a.', lift: 'Squat', names: [], ...over }];
    expect(ids('summary', one({ kind: 'why' }))).toEqual(['today_weight']);
    expect(ids('summary', one({ kind: 'next' }))).toEqual(['next_weight']);
    expect(ids('summary', one({ kind: 'did' }))).toEqual([]);
    expect(ids('summary', one({ kind: 'did', value: 'Squat: your coach added 1 set today.' }))).toEqual(['sets_changed']);
    expect(ids('coach', one({ kind: 'training', move: 'recovery', lift: null }))).toEqual(['recovery']);
    expect(ids('coach', one({ kind: 'training', move: 'held', lift: null }))).toEqual(['sets_same']);
    expect(ids('coach', coachFacts(WEEKS.add))[0]).toBe('sets_changed');
    expect(suggestedQuestions('coach', [])).toEqual([]);
  });

  test('the closed list passes the screening the server keeps', () => {
    for (const q of Object.values(QUESTIONS)) {
      expect([q, screenTopic(q, { question: true })]).toEqual([q, null]);
      expect(q).not.toMatch(/\d/);
    }
  });
});

describe('what is shown', () => {
  const facts = [
    { id: 'f1', value: 'Bench Press: a.', lift: 'Bench Press' },
    { id: 'f2', value: 'Squat: b.', lift: 'Squat' },
    { id: 'f3', value: 'Squat: c.', lift: 'Squat' },
    { id: 'f4', value: 'This workout: d.', lift: null },
  ];

  test('tokens go, and the facts they name follow in the order named, each once', () => {
    expect(renderAnswer('Your squat is held [[f3]], as before [[f1]]. It is on purpose [[f3]].', facts)).toEqual({
      words: 'Your squat is held, as before. It is on purpose.', cited: [facts[2], facts[0]],
    });
  });

  test('with no words: the facts for the lift asked about, else the first few', () => {
    expect(fallbackFacts('why is my squat held', facts)).toEqual([facts[1], facts[2]]);
    expect(fallbackFacts('why', facts)).toEqual(facts.slice(0, 3));
    expect(fallbackFacts('why', [])).toEqual([]);
  });
});

describe('a workout from another day (25 Dec 2026)', () => {
  // feedbackWorkout.whenDone decides this once, and the builder's own words carry it (its test has every sentence form).
  const on = (input, daysAgo) => ({ ...input, session: { ...input.session, when: 'earlier', daysAgo, asOf: input.session.startedAt + daysAgo * 86400000 } });

  test.each(Object.keys(CASES))('%s: nothing says today, every fact is still there, and may still be sent', (name) => {
    const input = CASES[name]();
    const [then, later] = [input, on(input, 3)].map((i) => summaryFacts(i, input.safety));
    expect(values(later).join(' ')).not.toMatch(/\btoday\b|\bago\b/i);
    expect(new Set(later.map((f) => `${f.label}|${f.kind}`))).toEqual(new Set(then.map((f) => `${f.label}|${f.kind}`)));
    expect(later.filter((f) => !sendable(f))).toEqual([]);
  });

  test('its own sentences, and a break since, read as the builder says them', () => {
    const input = CASES.normal();
    const said = values(summaryFacts(on(input, 3), input.safety)).join(' ');
    expect(said).toMatch(/before this workout you did 60 kg x 10, 10, 10 \(7 days before\)/);
    expect(said).toMatch(/you set a personal best in this workout/);
    const late = summaryFacts(on(input, 30), input.safety).find((f) => f.kind === 'next' && f.label === 'Bench press');
    expect(late.value).toMatch(/^Bench press: next time, your coach will ease to [\d.]+ kg, because of the break since you last did this lift\.$/);
    expect(late.move).toBe('down');
  });

  test('a lighter day and a block that has moved on keep their words, and may be sent', () => {
    const base = CASES.normal();
    const eased = lift('Barbell row', { past: [[7, 60, [9, 9, 9]]], sets: [57.5, [9, 9, 9]], senior: { readinessTweak: { reduces: true, loadFactor: 0.95 } } });
    const facts = summaryFacts(on({ ...base, lifts: [eased], records: [], plan: { ...base.plan, nextUnsure: true } }, 30), SAFE);
    expect(values(facts).join(' ')).toContain('was made a little lighter in this workout on purpose.');
    expect(facts.find((f) => f.label === 'Your plan').value).toBe('Your plan: it has been 30 days since this workout. Your coach will set the next weights when you next train.');
    expect(facts.filter((f) => !sendable(f))).toEqual([]);
  });

  test('no exercise in the library reads as an address, a link or a phone number', () => {
    expect(CORPUS.map((e) => `Why is my ${e.name} held?`).filter(holdsContact)).toEqual([]);
  });

  test('on the day itself it says today', () => {
    expect(values(summary('normal')).join(' ')).toMatch(/before today you did 60 kg x 10, 10, 10 \(7 days ago\)/);
    expect(values(summary('normal')).join(' ')).toMatch(/you set a personal best today/);
  });
});

test.each(['Row jane@x.com', 'Row www.example.com', 'Row http://a.b', 'Rehab row'])('never sent, as a label or in a value: %s', (text) => {
  expect(sendable({ label: text, value: 'Row: held.' })).toBe(false);
  expect(sendable({ label: 'Row', value: `${text}: held.` })).toBe(false);
});
