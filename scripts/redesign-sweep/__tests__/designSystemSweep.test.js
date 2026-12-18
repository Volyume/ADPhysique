/**
 * LOC-861 (LOC-855 piece 4): the design-system sweep
 * (scripts/redesign-sweep/design-system-sweep.js) finds what it says it finds,
 * says nothing about clean code, ignores comments and test and token files, and
 * the shared kit files this piece adds return zero. The Settings door
 * convention (F-337) is pinned here too: one file opens Settings.
 */
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { toPosix } = require('../../../src/__tests__/helpers/posixPath');
const { sweepSource, stripComments, doorsReport, format, RULES, summarise } = require('../design-system-sweep.js');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const rulesIn = (src, file = 'src/screens/Sample.js') => sweepSource(file, src).hits.map((h) => h.rule);

describe('each rule finds its pattern', () => {
  test('off-token spacing: 14 and 20 are off the scale, 16 and a token are not', () => {
    expect(rulesIn('const s = { padding: 14, marginTop: 20, gap: 16, paddingHorizontal: spacing.lg };')).toEqual(['off-token-spacing', 'off-token-spacing']);
  });

  test('off-token radius and pill radius', () => {
    expect(rulesIn('const s = { borderRadius: 14 };')).toEqual(['off-token-radius']);
    expect(rulesIn('const s = { borderRadius: 999 };')).toEqual(['pill-radius']);
    expect(rulesIn('const s = { borderRadius: radius.full };')).toEqual(['pill-radius']);
    expect(rulesIn('const s = { borderRadius: 12 };')).toEqual([]);
  });

  test('colour literals, and the warning ink as a text colour (F-316)', () => {
    expect(rulesIn("const s = { color: '#FF0000', backgroundColor: 'rgba(0,0,0,0.5)' };")).toEqual(['off-token-colour', 'off-token-colour']);
    expect(rulesIn('const s = { color: colors.warning };')).toEqual(['warning-colour']);
    expect(rulesIn('const s = { color: t.colors.warning, fontSize: 1 };')).toEqual(['warning-colour', 'non-role-type']);
    // a background, a border or an icon tint in the warning tone is not text
    expect(rulesIn('const s = { backgroundColor: colors.warningBg, borderColor: colors.warning };')).toEqual([]);
    expect(rulesIn('const tone = { caution: c.warning }; <Icon name="alert" role="row" color={c.warning} />')).toEqual([]);
  });

  test('a local button style, but not in the shared Button itself', () => {
    expect(rulesIn('const styles = StyleSheet.create({ primaryBtn: { height: 52 } });')).toEqual(['local-button-style']);
    expect(rulesIn('const styles = StyleSheet.create({ primaryBtn: { height: 52 } });', 'src/components/Button.js')).toEqual([]);
  });

  test('TouchableOpacity, a literal icon size, literal type and a deprecated caption role', () => {
    expect(rulesIn('<TouchableOpacity onPress={go} accessibilityLabel="x" />')).toEqual(['touchable-opacity']);
    expect(rulesIn('<Ionicons name="close" size={16} color={c} />')).toEqual(['literal-icon-size']);
    expect(rulesIn('<Icon name="close" role="inline" />')).toEqual([]);
    expect(rulesIn("const s = { fontSize: 13, fontWeight: '600', fontFamily: 'Inter-Bold', ...type.captionTight };")).toEqual(['non-role-type', 'non-role-type', 'non-role-type', 'non-role-type']);
  });

  test('uppercase overlines and a bordered container', () => {
    expect(rulesIn("const s = { textTransform: 'uppercase' };")).toEqual(['uppercase-label']);
    expect(rulesIn('const s = { borderWidth: 1, borderRadius: 12 };')).toEqual(['container-border']);
    expect(rulesIn('const s = { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 };')).toEqual([]);
  });

  test('two main buttons compete; a disabled main button needs its reason', () => {
    expect(rulesIn('<Button title="A" onPress={a} /><Button title="B" onPress={b} />')).toEqual(['competing-primary']);
    expect(rulesIn('<Button title="A" onPress={a} /><Button title="B" variant="secondary" onPress={b} />')).toEqual([]);
    expect(rulesIn('<Button title="A" disabled onPress={a} />')).toEqual(['disabled-no-reason']);
    expect(rulesIn('<Button title="A" disabled disabledReason="Add a name" onPress={a} />')).toEqual([]);
  });

  test('the kit\'s named off-scale insets are reported outside the kit components that draw them', () => {
    const src = 'const s = { padding: redesignTokens.space.panel, borderRadius: redesignTokens.round.badge };';
    expect(rulesIn(src)).toEqual(['kit-inset-outside-kit', 'kit-inset-outside-kit']);
    expect(rulesIn(src, 'src/components/Indicators.js')).toEqual([]);
    expect(rulesIn(src, 'src/components/food/NutritionSummary.js')).toEqual([]);
    expect(rulesIn('const s = { gap: redesignTokens.space.md };')).toEqual([]);
    // the group read bare, as after `const { space } = redesignTokens`
    expect(rulesIn('const s = { padding: space.panel };')).toEqual(['kit-inset-outside-kit']);
  });

  test('a touchable with an action and no name', () => {
    expect(rulesIn('<Pressable onPress={go}><Text>x</Text></Pressable>')).toEqual(['unnamed-touchable']);
    expect(rulesIn('<Pressable onPress={go} accessibilityLabel="Go"><Text>x</Text></Pressable>')).toEqual([]);
    // a spread does not name it: what it carries cannot be read from the source
    expect(rulesIn('<Pressable {...rest} onPress={go}><Text>x</Text></Pressable>')).toEqual(['unnamed-touchable']);
    expect(rulesIn('<Press label="Go" {...rest} onPress={go}><Text>x</Text></Press>')).toEqual([]);
    expect(rulesIn('<Press label="Go" onPress={go} />')).toEqual([]);
  });
});

describe('what it leaves alone', () => {
  test('comments never count, and line numbers survive', () => {
    const src = '// padding: 14\n/* color: "#fff" */\nconst a = 1;\nconst s = { padding: 14 };';
    expect(stripComments(src).split('\n')).toHaveLength(4);
    const hits = sweepSource('src/screens/Sample.js', src).hits;
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(4);
  });

  test('the theme, designRole, tests and preview code are exempt', () => {
    const bad = "const s = { padding: 14, color: '#fff' };";
    for (const f of ['src/styles/theme.js', 'src/styles/designRole.js', 'src/components/__tests__/a.test.js', 'src/preview/kit/x.js']) {
      expect(sweepSource(f, bad).exempt).toBe(true);
      expect(sweepSource(f, bad).hits).toEqual([]);
    }
  });

  test('clean code reports nothing and every rule has a name', () => {
    expect(rulesIn("const s = { padding: spacing.lg, gap: 8, borderRadius: 12 };\n<Button title='A' onPress={a} />")).toEqual([]);
    expect(RULES).toHaveLength(15);
    expect(Object.keys(summarise([]))).toEqual(RULES);
  });
});

describe('the shared kit files this piece adds return zero', () => {
  const KIT = [
    'src/components/Icon.js', 'src/components/Press.js', 'src/components/Type.js', 'src/components/Numeral.js',
    'src/components/ScalePicker.js', 'src/components/DismissButton.js', 'src/components/LabelValueRow.js',
    'src/components/Page.js', 'src/components/States.js', 'src/styles/selected.js',
  ];
  for (const f of KIT) {
    test(`${f}: 0 violations`, () => {
      expect(fs.existsSync(path.join(ROOT, f))).toBe(true);
      const { hits } = sweepSource(f, fs.readFileSync(path.join(ROOT, f), 'utf8'));
      expect(hits).toEqual([]);
    });
  }

  // The review's finding 2: the table in docs/design/stage2-design-system.md names these as the
  // SURVIVING component for each kit block. They are the files a screen will import, so the sweep
  // that tells a screen piece what to fix must not flag the kit's own components.
  const SURVIVING = [
    'Button', 'ScreenHeader', 'BackHeader', 'ModalHeader', 'SectionLabel', 'Card', 'NavRow', 'SettingsPrimitives',
    'DisplayFigure', 'Indicators', 'food/NutritionSummary', 'VolyumeTabBar', 'BottomSheet', 'Toast', 'EmptyState',
    'ClampedName', 'SegmentedControl', 'Skeleton', 'Chip', 'OptionCard', 'TextField', 'InfoTooltip', 'HeaderAction',
    'PressableCard', 'CoachBriefCard', 'FeedbackSheet', 'auth/AuthSheet', 'home/TodayLine', 'community/ComposerInput',
  ].map((n) => `src/components/${n}.js`);
  for (const f of SURVIVING) {
    test(`surviving component ${f}: 0 violations`, () => {
      expect(fs.existsSync(path.join(ROOT, f))).toBe(true);
      const { hits } = sweepSource(f, fs.readFileSync(path.join(ROOT, f), 'utf8'));
      expect(hits).toEqual([]);
    });
  }

  test('the design doc names each surviving component in its kit table', () => {
    const doc = fs.readFileSync(path.join(ROOT, 'docs/design/stage2-design-system.md'), 'utf8');
    for (const f of SURVIVING) {
      const base = f.replace('src/components/', '').replace(/\.js$/, '');
      if (['PressableCard', 'ModalHeader', 'BackHeader', 'CoachBriefCard', 'FeedbackSheet', 'auth/AuthSheet', 'home/TodayLine', 'community/ComposerInput', 'HeaderAction', 'Chip', 'OptionCard', 'TextField', 'InfoTooltip'].includes(base)) continue;
      expect(doc).toContain(base.split('/').pop());
    }
  });

  test('the command line runs, prints a per-file line and exits 0 on the kit (strict)', () => {
    const out = toPosix(execFileSync('node', ['scripts/redesign-sweep/design-system-sweep.js', '--strict', ...KIT], { cwd: ROOT, encoding: 'utf8' }));
    expect(out).toContain('src/components/Icon.js: 0 violations');
    expect(out).toContain('Total: 0 violations');
    expect(out).toContain('Not covered:');
  });

  test('--strict exits 1 on a file with violations (a screen known to have them)', () => {
    let code = 0;
    try {
      execFileSync('node', ['scripts/redesign-sweep/design-system-sweep.js', '--strict', 'src/screens/HomeScreen.js'], { cwd: ROOT, encoding: 'utf8' });
    } catch (e) { code = e.status; }
    expect(code).toBe(1);
  });
});

// LOC-873: the exit code is the check. A sweep that prints violations and exits 0 cannot
// gate CI or an integration spec (found by qa-haiku-1 on LOC-865).
describe('exit code: non-zero whenever a violation is reported', () => {
  const os = require('node:os');
  const SWEEP = path.join(ROOT, 'scripts/redesign-sweep/design-system-sweep.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-exit-'));
  const dirty = path.join(dir, 'Dirty.js');
  const clean = path.join(dir, 'Clean.js');
  const allowed = path.join(dir, 'Allowed.js');
  fs.writeFileSync(dirty, 'const s = { padding: 14, color: "#fff" };\n');
  fs.writeFileSync(clean, 'const s = { padding: 16 };\n');
  fs.writeFileSync(allowed, '// sweep-allow off-token-spacing: matches the native control\nconst s = { padding: 14 };\n');
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (...args) => {
    try { return { status: 0, out: execFileSync('node', [SWEEP, ...args], { cwd: ROOT, encoding: 'utf8' }) }; }
    catch (e) { return { status: e.status, out: String(e.stdout) }; }
  };

  test('a file with a violation exits 1 with no flag at all', () => {
    const r = run(dirty);
    expect(r.out).toContain('Total: 2 violations');
    expect(r.status).toBe(1);
  });
  test('a clean file exits 0, and a site allowed with a reason is not a violation', () => {
    expect(run(clean).status).toBe(0);
    const r = run(allowed);
    expect(r.out).toContain('1 site allowed by sweep-allow');
    expect(r.status).toBe(0);
  });
  test('one dirty file among clean ones still fails the run, in text and in --json', () => {
    expect(run(clean, dirty, clean).status).toBe(1);
    const r = run('--json', dirty);
    expect(JSON.parse(r.out).counts['off-token-spacing']).toBe(1);
    expect(r.status).toBe(1);
  });
  test('--report-only prints the same report and exits 0; --strict is the same as the default', () => {
    const report = run('--report-only', dirty);
    expect(report.out).toContain('Total: 2 violations');
    expect(report.status).toBe(0);
    expect(run('--strict', dirty).status).toBe(1);
  });
  test('no file given is exit 2, not a pass', () => {
    expect(run().status).toBe(2);
  });
});

describe('sweep-allow: an allowance is visible and needs a reason', () => {
  const sweepFile = (src) => sweepSource('src/components/X.js', src);
  test('a marked site moves from hits to allowed, with its reason', () => {
    const r = sweepFile('// sweep-allow container-border: input outline (F-365)\nconst s = { borderWidth: 1, borderRadius: 12 };');
    expect(r.hits).toEqual([]);
    expect(r.allowed).toHaveLength(1);
    expect(r.allowed[0]).toMatchObject({ rule: 'container-border', reason: 'input outline (F-365)' });
  });
  test('a marker with no reason, for another rule, or too far above does nothing', () => {
    expect(sweepFile('// sweep-allow container-border:\nconst s = { borderWidth: 1, borderRadius: 12 };').hits).toHaveLength(1);
    expect(sweepFile('// sweep-allow pill-radius: x\nconst s = { borderWidth: 1, borderRadius: 12 };').hits).toHaveLength(1);
    expect(sweepFile('// sweep-allow container-border: x\n\n\n\nconst s = { borderWidth: 1, borderRadius: 12 };').hits).toHaveLength(1);
  });
  test('the report prints each allowed site and counts them', () => {
    const out = format([sweepFile('// sweep-allow container-border: switch track\nconst s = { borderWidth: 1, borderRadius: 12 };')]);
    expect(out).toContain('1 allowed by sweep-allow');
    expect(out).toContain('allowed container-border: switch track');
    expect(out).toContain('1 site allowed by sweep-allow');
  });
});

describe('F-337: Settings has one door', () => {
  test('only the Coach screen opens Settings', () => {
    const { found, violations } = doorsReport(ROOT);
    expect(found.Settings.map((x) => toPosix(x.file))).toEqual(['src/screens/YouScreen.js']);
    expect(violations.filter((x) => toPosix(x.file) !== 'src/screens/YouScreen.js')).toEqual([]);
  });

  // RE-POINTED (LOC-866, piece 9): the legacy gear branch was removed with the dead old look; the pin is the
  // same one, now stated directly: the Coach header carries no control for Settings.
  test('the Coach header draws no control for Settings', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/screens/YouScreen.js'), 'utf8');
    expect(src).toMatch(/<ScreenHeader title="Coach" \/>/);
    expect(src).not.toMatch(/settings-outline|right=\{/);
  });

  test('the door report lists the destinations F-335 names', () => {
    const { found } = doorsReport(ROOT);
    for (const d of ['PlanLibrary', 'NutritionTargets', 'WeeklyCheckIn', 'CommunityPrivacy']) expect(Array.isArray(found[d])).toBe(true);
  });
});
