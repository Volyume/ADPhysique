/**
 * Source guard for the founder brief of 2026-10-19 (coaching-first onboarding
 * with an optional quick start): every coach-owned surface shows the calm
 * CoachingSetupCard until coaching is set up. Pins, per screen, that the hook
 * is imported and the card rendered; that CoachOutputScreen's runWeeklyCoach
 * effect returns early when not set up; and that the card-instead-of-content
 * return sits after the last hook in DiaryScreen, MealPlanScreen,
 * NutritionTargetsScreen, WeeklyCheckInScreen and CoachOutputScreen (hook
 * order must never change).
 */
import fs from 'fs';
import path from 'path';

const read = (n) => fs.readFileSync(path.join(__dirname, '..', n), 'utf8');
// YouScreen draws its own hero panel since design audit r8 V-091 (see its own test below).
const SCREENS = ['MealPlanScreen', 'NutritionTargetsScreen', 'WeeklyCheckInScreen', 'CoachOutputScreen'];

describe('coaching setup gating', () => {
  it.each(SCREENS)('%s imports the hook and renders CoachingSetupCard (the offer, or the closed-page line)', (name) => {
    const src = read(`${name}.js`);
    expect(src).toMatch(/import useCoachingSetUp\b/);
    expect(src).toMatch(/import CoachingSetupCard from/);
    expect(src).toMatch(/<CoachingSetupCard\b/);
    expect(src).toMatch(/useCoachingSetUp\(\)/);
  });

  it.each(['MealPlanScreen', 'NutritionTargetsScreen', 'WeeklyCheckInScreen', 'CoachOutputScreen'])(
    '%s returns the card after its last hook',
    (name) => {
      const src = read(`${name}.js`);
      const gate = src.search(/if \(!coachingSetUp\) \{\n\s+return/);
      expect(gate).toBeGreaterThan(-1);
      // Last hook call (use[A-Z]...( ) inside the default export, before the gate.
      const start = src.indexOf(`export default function ${name}`);
      const hooks = [...src.slice(start, gate).matchAll(/\buse[A-Z][A-Za-z]*\(/g)];
      expect(hooks.length).toBeGreaterThan(0);
      // And no hook call after the gate inside the default export body.
      const stripComments = (x) => x.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const after = stripComments(src.slice(gate).split(/\n(?:const|function|export) /)[0]);
      expect(after).not.toMatch(/\buse[A-Z][A-Za-z]*\(/);
    },
  );

  // Founder decision 2026-10-20 ("Open the diary"): the Diary no longer
  // gates. It renders for a person without coaching, with the compact setup
  // row at the top, totals only, and no link to Targets.
  it('DiaryScreen renders for a person without coaching: no set-up row (F-262), no gate, no targets link', () => {
    const src = read('DiaryScreen.js');
    expect(src).not.toMatch(/CoachingSetupGate/);
    expect(src).not.toMatch(/if \(!coachingSetUp\) \{\n\s+return/);
    expect(src).not.toMatch(/CoachingSetupCard/);
    // Re-pinned 2026-12-20: usability round one (F4-1c): a person without coaching sees targets only when the row is their own typed one (targetsForSurface).
    expect(src).toMatch(/targets=\{surfaceTargets\}/);
    expect(src).toMatch(/targetsForSurface\(effectiveTargets, \{ coachingSetUp \}\)/);
    // LOC-1119: the legacy rings card is gone; the one summary draws totals only when targets is null.
    expect(src).not.toMatch(/<MacroRings/);
    expect(src).toMatch(/\{loaded && coachingSetUp && !effectiveTargets && !loadError \? \(/);
    // Safety reads are untouched.
    // LOC-876 F-256: calm mode now also withholds banking (a stricter withhold, never a weaker one).
    // LOC-1214 F-257: the wider chain (figuresWithheld, a positive SCOFF score too) also closes it.
    // Re-pinned 2026-12-20: usability round one (F4-1c): also closed until coaching is set up (an own-targets row never banks).
    expect(src).toMatch(/const bankingAvailable = coachingSetUp && bankingAvailableFor\(targets, \{ edFlagOpen, calmOn, figuresWithheld, deficitHeld \}\);/);
  });

  it('DiaryScreen stands its only writing effect (the calorie bank clean-up) down when not set up', () => {
    const src = read('DiaryScreen.js');
    expect(src).toMatch(/if \(!coachingSetUp\) return; \/\/ 2026-10-19 brief: no bank writes/);
  });

  it('CoachOutputScreen never starts the weekly coach run when not set up', () => {
    const src = read('CoachOutputScreen.js');
    const guard = src.indexOf('if (!coachingSetUp) {\n      setLoading(false);\n      return;');
    const run = src.indexOf('runWeeklyCoach({');
    const effectStart = src.lastIndexOf('useEffect(() => {\n    async function load()', run);
    expect(guard).toBeGreaterThan(effectStart);
    expect(effectStart).toBeGreaterThan(-1);
    // The guard sits before the load() call that reaches runWeeklyCoach.
    expect(src.indexOf('load().catch', guard)).toBeGreaterThan(guard);
    expect(src).toMatch(/redirectWeekStart, coachingSetUp\]/);
  });

  it('YouScreen shows the set-up hero non-blocking (F-262 one offer; r8 V-091 the kit primary as the hero), others use plain navigate or the cross-tab helper', () => {
    // RE-PINNED (design audit r8 V-091): the hero panel with the kit primary replaces the quiet row.
    expect(read('YouScreen.js')).toMatch(/import useCoachingSetUp\b/);
    expect(read('YouScreen.js')).toMatch(/testID="coach-setup-hero"/);
    expect(read('YouScreen.js')).toMatch(/navigation\.navigate\('CoachingSetup'\)/);
    expect(read('MealPlanScreen.js')).toMatch(/openCoachingSetup\(navigation\)/);
    // RE-ANCHORED (route; founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit, so its set-up action goes across tabs from there).
    expect(read('NutritionTargetsScreen.js')).toMatch(/navigateInStackOrCrossTab\(navigation, 'ProfileTab', 'CoachingSetup'\)/);
    for (const n of ['WeeklyCheckInScreen', 'CoachOutputScreen', 'YouScreen']) {
      expect(read(`${n}.js`)).toMatch(/navigation\.navigate\('CoachingSetup'\)/);
    }
  });

  it('the check-in page coaching has closed has a title and a way back, not a bare line (F-262 review)', () => {
    const src = read('WeeklyCheckInScreen.js');
    const gate = src.slice(src.indexOf('if (!coachingSetUp) {'), src.indexOf('// --- Gate screens'));
    expect(gate).toMatch(/<CheckInPage header=\{<ScreenHeader variant="stack" title="Weekly check-in" onBack=\{\(\) => navigation\.goBack\(\)\} \/>\}>/);
    expect(gate).toMatch(/<CoachingSetupCard surface="checkin"/);
  });
});
