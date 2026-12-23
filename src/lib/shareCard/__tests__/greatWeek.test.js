// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
import { isGreatWeek, buildWeeklyRecapParams, GREAT_WEEK_HEADLINE } from '../greatWeek';

// A baseline "great" coach output: on target, lost 0.7kg, hit sessions, a PR,
// clean recovery, no deload, no safety flags.
function out(over = {}) {
  return {
    hasEnoughData: true,
    goalPhase: 'mild_cut',
    trend: { onTarget: true, delta: -0.7, deltaLabel: '-0.7kg this week', rateLabel: 'losing 0.7kg/wk' },
    sessionsPlanned: 4,
    sessionsCompleted: 4,
    prsThisWeek: 2,
    recoveryFlag: 'normal',
    deloadSuggested: false,
    edPatternFired: false,
    ffmFloorHeld: false,
    rapidWeightLossFlag: false,
    ...over,
  };
}

describe('isGreatWeek', () => {
  test('fires on a genuinely strong, safe week', () => {
    expect(isGreatWeek(out()).great).toBe(true);
  });

  test('needs enough data', () => {
    expect(isGreatWeek(out({ hasEnoughData: false })).great).toBe(false);
  });

  test('off-target weight is not a great week', () => {
    expect(isGreatWeek(out({ trend: { onTarget: false } })).great).toBe(false);
  });

  test('missed most sessions is not a great week', () => {
    expect(isGreatWeek(out({ sessionsPlanned: 4, sessionsCompleted: 1 })).great).toBe(false);
  });

  test('a deload week is never framed as a great week', () => {
    expect(isGreatWeek(out({ deloadSuggested: true })).great).toBe(false);
  });

  test('on-target + sessions + clean recovery counts even with zero PRs', () => {
    expect(isGreatWeek(out({ prsThisWeek: 0, recoveryFlag: 'normal' })).great).toBe(true);
  });

  test('on-target + sessions but no PR and poor recovery does not fire', () => {
    expect(isGreatWeek(out({ prsThisWeek: 0, recoveryFlag: 'concerned' })).great).toBe(false);
  });

  // HARD SAFETY GATES: never celebratable while any safety signal is open.
  test('ED-pattern flag blocks a great week even if everything else is perfect', () => {
    expect(isGreatWeek(out({ edPatternFired: true })).great).toBe(false);
  });
  test('FFM floor hold blocks a great week', () => {
    expect(isGreatWeek(out({ ffmFloorHeld: true })).great).toBe(false);
  });
  test('rapid-loss flag blocks a great week', () => {
    expect(isGreatWeek(out({ rapidWeightLossFlag: true })).great).toBe(false);
  });
});

describe('buildWeeklyRecapParams — ED-safe by construction', () => {
  test('headline is the Textbook Week tier; card type is weekly', () => {
    const p = buildWeeklyRecapParams(out(), { weekLabel: 'Week 4' });
    expect(p.cardType).toBe('weekly');
    expect(p.tierLabel).toBe(GREAT_WEEK_HEADLINE);
    expect(p.tierLabel).toBe('Textbook Week');
    expect(p.weekLabel).toBe('Week 4');
  });

  test('a cut that lost weight on target shows the labelled hero (heading + magnitude + status)', () => {
    const p = buildWeeklyRecapParams(out({ goalPhase: 'mild_cut', trend: { onTarget: true, delta: -0.8 } }), { includeProgress: true });
    // Magnitude only (no bare sign), with an explicit heading so it is never ambiguous.
    expect(p.hero).toEqual({ heading: 'weight lost this week', value: '0.8 kg', context: 'right on target' });
    expect(p.coachLine).toMatch(/lost 0\.8 kg/);
  });

  test('the unit follows the user: the body-weight unit, converted from the kg delta (D228 item 3)', () => {
    const p = buildWeeklyRecapParams(out({ goalPhase: 'mild_cut', trend: { onTarget: true, delta: -0.7 } }), { bodyWeightUnits: 'lbs', includeProgress: true });
    expect(p.hero.value).toBe('1.5 lb');
    expect(p.coachLine).toMatch(/lost 1\.5 lb/);
  });

  test('weight is shown ONLY for a cut goal — a bulk never puts a scale number on the card', () => {
    const bulk = buildWeeklyRecapParams(out({ goalPhase: 'mod_bulk', trend: { onTarget: true, delta: 0.4 } }));
    expect(bulk.hero.heading).not.toBe('weight lost this week');
    expect(JSON.stringify(bulk.hero)).not.toMatch(/\bkg\b|\blbs?\b|weight/i);
    expect(bulk.coachLine).not.toMatch(/lost|gained|kg/);
  });

  test('off-target never puts a weight number on the card', () => {
    const p = buildWeeklyRecapParams(out({ trend: { onTarget: false, delta: -0.8 } }));
    expect(p.hero && p.hero.heading).not.toBe('weight lost this week');
    expect(p.coachLine).not.toMatch(/lost|gained/);
  });

  test('under suppress (calm mode / ED flag) NO weight number or progress language appears', () => {
    const p = buildWeeklyRecapParams(out(), { suppress: true });
    expect(p.hero && p.hero.heading).not.toBe('weight lost this week');
    expect(p.bestLift).toBeNull(); // a lift weight is a number — stripped too
    expect(p.coachLine).not.toMatch(/kg|\/wk|lost|gained|target/i);
    // Still celebrates the controllable, self-referential wins.
    expect(p.coachLine).toMatch(/you hit/i);
    expect(p.stats.some((s) => s.label === 'Workouts')).toBe(true);
  });

  test('non-cut week leads with the best lift as the hero', () => {
    const lift = { exerciseName: 'Squat', weight: 140, reps: 3, isNewBest: true, units: 'kg' };
    const p = buildWeeklyRecapParams(out({ goalPhase: 'mod_bulk', trend: { onTarget: true, delta: 0.3 } }), { bestLift: lift });
    expect(p.hero).toEqual({ heading: 'Squat', value: '140\u00a0kg\u2009×\u20093', context: 'new personal record' });
    expect(p.bestLift).toBeNull(); // promoted to hero, not duplicated below
  });

  test('non-cut week with no best lift falls back to PRs as the hero', () => {
    const p = buildWeeklyRecapParams(out({ goalPhase: 'maint', prsThisWeek: 3, trend: { onTarget: true, delta: 0 } }));
    expect(p.hero).toEqual({ heading: 'personal records', value: '3', context: 'set this week' });
  });

  test('stays self-referential (no comparison language)', () => {
    const p = buildWeeklyRecapParams(out());
    expect(p.stats.length).toBeLessThanOrEqual(4);
    expect(p.coachLine).not.toMatch(/than|others|rank|fastest/i);
  });

  test('coach line names the real numbers (sessions, PRs, weight) — numbers before narrative', () => {
    const p = buildWeeklyRecapParams(out({ sessionsPlanned: 6, sessionsCompleted: 5, prsThisWeek: 1, trend: { onTarget: true, delta: -0.5 } }), { includeProgress: true });
    expect(p.coachLine).toMatch(/5 of your 6 workouts/);
    expect(p.coachLine).toMatch(/1 new PR\b/);
    expect(p.coachLine).toMatch(/lost 0\.5 kg/);
  });
});

describe('buildWeeklyRecapParams — best-lift feature', () => {
  const lift = { exerciseName: 'Bench Press', weight: 100, reps: 5, isNewBest: true, units: 'kg' };

  test('passes the best lift through when present and not suppressed', () => {
    const p = buildWeeklyRecapParams(out(), { bestLift: lift, includeProgress: true });
    expect(p.bestLift).toEqual(lift);
  });

  test('drops the best lift entirely under suppress (a lift weight is a number)', () => {
    const p = buildWeeklyRecapParams(out(), { bestLift: lift, suppress: true });
    expect(p.bestLift).toBeNull();
  });

  test('includeProgress=false drops the weight hero; the lift becomes the hero instead', () => {
    const p = buildWeeklyRecapParams(out(), { bestLift: lift, includeProgress: false });
    expect(p.hero.value).toBe('100\u00a0kg\u2009×\u20095'); // lift promoted to hero
    expect(p.bestLift).toBeNull();
    expect(p.coachLine).not.toMatch(/lost|gained/);
  });

  test('null/missing lift yields null, never undefined', () => {
    expect(buildWeeklyRecapParams(out()).bestLift).toBeNull();
    expect(buildWeeklyRecapParams(out(), { bestLift: null }).bestLift).toBeNull();
  });
});

// D228 item 3 (founder, 2026-10-15): the scale figure prints in the person's
// own body-weight unit. kg stays kg; stones and lbs both print as lbs to one
// decimal (a week's change is too small to read in stones). The best lift
// keeps the gym unit. Written to FAIL without the bodyWeightUnits option.
describe('the weight figure follows the body-weight unit (D228 item 3)', () => {
  const cutWeek = () => ({ ...out(), goalPhase: 'mild cut', trend: { ...out().trend, delta: -0.7, onTarget: true, inBand: true } });
  test('kg prints kg', () => {
    const p = buildWeeklyRecapParams(cutWeek(), { bodyWeightUnits: 'kg', includeProgress: true });
    expect(p.hero).toMatchObject({ heading: 'weight lost this week', value: '0.7 kg' });
    expect(p.coachLine).toMatch(/lost 0\.7 kg/);
  });
  test('stones print as lbs to one decimal', () => {
    const p = buildWeeklyRecapParams(cutWeek(), { bodyWeightUnits: 'st', includeProgress: true });
    expect(p.hero.value).toBe('1.5 lb');
    expect(p.coachLine).toMatch(/lost 1\.5 lb/);
  });
  test('lbs print as lbs', () => {
    const p = buildWeeklyRecapParams(cutWeek(), { bodyWeightUnits: 'lbs', includeProgress: true });
    expect(p.hero.value).toBe('1.5 lb');
  });
  test('the default is kg, and the best lift keeps the gym unit', () => {
    const p = buildWeeklyRecapParams({ ...out(), goalPhase: 'lean bulk' }, { bestLift: { exerciseName: 'Squat', weight: 100, reps: 5 } });
    expect(p.hero.value).toBe('100\u00a0kg\u2009×\u20095');
  });
});
