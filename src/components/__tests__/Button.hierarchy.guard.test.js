/**
 * P1-03 (LOC-398, roadmap item P1-03, lead ruling L9): one solid main action
 * per screen. RE-POINTED from D148 (founder, 2026-09-04: "colour is hierarchy,
 * amber is an accent"), which kept `primary` a raised grey surface and let only
 * `emphatic` be amber, so the main action on most screens was a grey pill
 * beside an outlined grey pill. The hierarchy itself still stands (one primary,
 * quieter siblings, amber is the accent); what changed is WHICH variant carries
 * the amber: the default `primary` now draws it, `emphatic` and `outline` are
 * gone, and the screens that used to show two main actions were resolved so a
 * screen shows at most one solid control at a time.
 *
 * This pins the variant table, the haptic gate, the retired names, and the
 * routine daily actions that are now the one solid button on their screens.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const BUTTON = read('components/Button.js');

describe('the button variant table', () => {
  test('primary is the only solid amber fill; secondary is the raised bordered surface; tertiary is text only', () => {
    expect(BUTTON).toMatch(/primary: \{ bg: c\.primaryFill, fg: c\.onPrimary, border: 'transparent', iconFg: c\.onPrimary \}/);
    expect(BUTTON).toMatch(/secondary: \{ bg: c\.surface2, fg: c\.textPrimary, border: c\.border, iconFg: c\.textPrimary \}/);
    expect(BUTTON).toMatch(/tertiary: \{ bg: 'transparent', fg: c\.textPrimary, border: 'transparent', iconFg: c\.textPrimary \}/);
    expect((BUTTON.match(/bg: c\.primaryFill/g) || []).length).toBe(1);
  });
  test('emphatic and outline are removed from the table', () => {
    const start = BUTTON.indexOf('function buildVariants(c) {');
    const table = BUTTON.slice(start, BUTTON.indexOf('\n}\n', start));
    expect(table).not.toMatch(/^\s{4}emphatic:/m);
    expect(table).not.toMatch(/^\s{4}outline:/m);
  });
  test('the default variant is primary, an unknown name draws quiet, and icons take the variant ink', () => {
    expect(BUTTON).toMatch(/variant = 'primary',/);
    expect(BUTTON).toMatch(/VARIANTS\[variant\] \|\| VARIANTS\.secondary/);
    expect(BUTTON).toMatch(/const iconFg = v\.iconFg \?\? v\.fg;/);
    expect(BUTTON).toMatch(/<Ionicons name=\{icon\} size=\{s\.icon\} color=\{iconFg\} \/>/);
  });
  test('the haptic tick follows the primary by default and the `tick` prop overrides it', () => {
    // RE-POINTED (P1-03, LOC-398, review round 1): the tick used to be pinned on
    // the variant, so demoting a button silently removed its haptic (AC-0.8).
    // The default is unchanged (primary ticks, every other variant is silent); a
    // site whose tier changed passes `tick` to keep what it had
    // (Button.tick.test.js pins each site and the behaviour).
    expect(BUTTON).toMatch(/const ticks = tick === undefined \? v === VARIANTS\.primary : !!tick;/);
    expect(BUTTON).toMatch(/onPress && ticks/);
  });
});

describe('no screen or component names a retired variant', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) { if (f !== '__tests__') walk(p); continue; }
      if (!f.endsWith('.js')) continue;
      const src = fs.readFileSync(p, 'utf8');
      if (/variant=(?:"|\{[^}]*')(?:emphatic|outline)\b/.test(src)) offenders.push(path.relative(path.join(__dirname, '..', '..'), p));
    }
  };
  walk(path.join(__dirname, '..', '..', 'screens'));
  walk(path.join(__dirname, '..', '..', 'components'));

  test('variant="emphatic" and variant="outline" appear nowhere', () => {
    expect(offenders).toEqual([]);
  });
});

describe('the routine daily actions are the one solid button on their screens', () => {
  test('Today: Start workout is a default (primary) Button and Options is secondary', () => {
    const home = read('screens/HomeScreen.js');
    expect(home).toMatch(/title=\{isStartingWorkout \? 'Starting\.\.\.' : 'Start workout'\}\s+icon="play"/);
    expect(home).not.toMatch(/title=\{isStartingWorkout \? 'Starting\.\.\.' : 'Start workout'\}[\s\S]{0,120}variant="(?:secondary|tertiary)"/);
    expect(home).toMatch(/variant="secondary"\s+title="Options"/);
    // The Options label no longer overrides the secondary ink (textSecondary).
    expect(home).not.toMatch(/workoutOptionsText/);
  });
  test('Train: Start next workout is primary unless a block decision holds the solid button', () => {
    const plans = read('screens/PlansScreen.js');
    expect(plans).toMatch(/variant=\{blockDecisionPrimary \? 'secondary' : 'primary'\}/);
  });
  test('Nutrition: the meal card and the diary have no solid button of their own', () => {
    expect(read('components/food/MealSection.js')).not.toMatch(/variant="primary"/);
    expect(read('screens/DiaryScreen.js')).not.toMatch(/variant="primary"/);
  });
});

describe('the hand-rolled fills on the reviewed screens follow the same rule', () => {
  test('the Nutrition scanner is a raised disc with an amber glyph', () => {
    const diary = read('screens/DiaryScreen.js');
    expect(diary).toMatch(/scanFab: \{[\s\S]{0,300}backgroundColor: colors\.surface2, borderWidth: 1, borderColor: colors\.border,/);
    expect(diary).toMatch(/<Ionicons name="barcode-outline" size=\{26\} color=\{t\.colors\.primary\} \/>/);
  });
  test('the logger footer button keeps its raised surface (the footer is a later item, P1-11)', () => {
    const awScreen = read('screens/ActiveWorkoutScreen.js');
    expect(awScreen).toMatch(/  completeBtn: \{[^\n]*backgroundColor: colors\.surface2, borderWidth: 1, borderColor: colors\.border/);
    expect(awScreen).not.toMatch(/completeBtnText: \{[^}]*onPrimary/);
  });
  test('the logger sheets\' primaries no longer pin a grey fill over the shared Button', () => {
    // RE-POINTED (P1-03): supPrimaryBtn and staleResume used to set
    // backgroundColor: surface2 on a `primary` Button, which would now hide the
    // solid amber the shared variant draws. They keep only their layout.
    const sheets = read('components/workout/session/SessionSheets.js');
    for (const k of ['supPrimaryBtn', 'staleResume']) {
      const line = sheets.split('\n').find((l) => new RegExp(`^  ${k}: \\{`).test(l));
      expect(line).toBeDefined();
      expect(line).not.toMatch(/backgroundColor|borderColor|borderWidth/);
    }
  });
  test('the in-app splash is gone: the boot hold is a bare background', () => {
    expect(read('navigation/RootNavigator.js')).toMatch(/function SplashScreen\(\) \{\s*return <View style=\{splashStyles\.container\} \/>;\s*\}/);
  });
});
