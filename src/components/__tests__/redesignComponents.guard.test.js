/**
 * Source guard for LOC-742 Step 2 (implementation plan section 3: "A source
 * guard that fails on a hard-coded colour or font size in the changed
 * components"). Every component the step restyled, and every part it added,
 * takes its colour, size and face from the theme tokens (src/styles/theme.js)
 * and never writes its own: a literal hex or rgb colour, or a numeric
 * `fontSize`, in these files fails here. It also pins that the restyle reads
 * the ONE redesign flag through the live theme (`t.redesign`, or the flag
 * itself in Text.js) and never a second copy, that nothing in production
 * imports the preview kit, and that the flag is on.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

const RESTYLED = [
  'components/Button.js', 'components/ScreenHeader.js', 'components/Card.js', 'components/NavRow.js',
  'components/SectionLabel.js', 'components/VolyumeChart.js', 'components/Sparkline.js',
  'components/BottomSheet.js', 'components/Skeleton.js', 'components/Toast.js',
  'components/EmptyState.js', 'components/SegmentedControl.js', 'components/Text.js',
];
const NEW_PARTS = [
  'components/ClampedName.js', 'components/DisplayFigure.js', 'components/Indicators.js',
  'styles/designRole.js', 'lib/displayFormat.js', 'lib/textWidth.js',
];

const HEX = /#[0-9a-fA-F]{3,8}\b/;
const RGB = /\brgba?\(/;
const SIZE_LITERAL = /\bfontSize\s*[:=]\s*\{?\s*\d/;
// A size that reaches the screen through a variable is a size all the same (review of 4b3b86ccb: the chart's
// `labelSize = design ? 11 : 9`). Any line that assigns a `fontSize` or a `labelSize` must read a token, a
// `designRole` / `designRoleSize` value or the legacy `t.fontSize`, never carry a digit of its own. The one
// legacy size allowed is the chart's pre-redesign 9, held in the one constant `LEGACY_LABEL_SIZE`.
const SIZE_ASSIGN = /\b(fontSize|labelSize)\s*[:=][^\n]*\d/;
// A comment line may quote a colour; code may not.
const code = (src) => src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('no hard-coded colour or font size in the changed components', () => {
  test.each([...RESTYLED, ...NEW_PARTS])('%s', (rel) => {
    const src = code(read(rel));
    expect(src).not.toMatch(HEX);
    expect(src).not.toMatch(RGB);
    expect(src).not.toMatch(SIZE_LITERAL);
    const offenders = src.split('\n').filter((l) => SIZE_ASSIGN.test(l));
    expect(offenders).toEqual([]);
  });

  test('the chart reads its label size from the design role, and the only legacy size is 9', () => {
    const src = code(read('components/VolyumeChart.js'));
    // Re-pinned 2026-12-20 (round 7, LQ6-005): the role's size times the phone's text scale up to 1.3 (`axisScale`), still no digit of its own.
    expect(src).toMatch(/const labelSize = design \? Math\.round\(redesignTokens\.text\.axisLabel\.fontSize \* axisScale\) : LEGACY_LABEL_SIZE;/);
    expect(src).toMatch(/const LEGACY_LABEL_SIZE = 9;/);
    // No other constant in the chart carries a size of its own.
    expect(src.match(/\b[A-Z_]*(SIZE|LABEL)[A-Z_]*\s*=\s*\d+/g)).toEqual(['LEGACY_LABEL_SIZE = 9']);
    expect(src.match(/\blabelSize\b/g).length).toBeGreaterThan(3);
  });
});

describe('the restyle reads the one flag, through the theme', () => {
  const THROUGH_THEME = RESTYLED.filter((f) => !['components/Text.js', 'components/Sparkline.js'].includes(f));
  test.each(THROUGH_THEME)('%s uses t.redesign from useTheme', (rel) => {
    const src = read(rel);
    expect(src).toMatch(/useTheme/);
    expect(src).toMatch(/\bt\.redesign\b/);
    expect(src).not.toMatch(/REDESIGN_ENABLED/);
  });

  test('Text.js reads the flag itself, once, and nothing else does', () => {
    expect(read('components/Text.js')).toMatch(/import \{ REDESIGN_ENABLED \} from '\.\.\/lib\/redesign'/);
    for (const rel of [...THROUGH_THEME, ...NEW_PARTS]) expect(read(rel)).not.toMatch(/lib\/redesign/);
  });

  test('the flag is on (switched on for 4.0.0, LOC-852)', () => {
    expect(read('lib/redesign.js')).toMatch(/export const REDESIGN_ENABLED = true;/);
  });
});

describe('production never imports the preview kit', () => {
  test.each([...RESTYLED, ...NEW_PARTS])('%s', (rel) => {
    expect(read(rel)).not.toMatch(/from\s+['"][^'"]*\/preview\//);
    expect(read(rel)).not.toMatch(/require\(['"][^'"]*\/preview\//);
  });
});

describe('the hit area and the type caps come from the tokens', () => {
  test('the segmented control and the compact button size their touch area from the design minimum', () => {
    expect(read('components/SegmentedControl.js')).toMatch(/redesignTokens\.hit\.min/);
    expect(read('components/Button.js')).toMatch(/touchTarget\.minimum/);
  });
  test('the restyled parts take their type from designRole, so the role cap applies', () => {
    for (const rel of ['components/Button.js', 'components/ScreenHeader.js', 'components/NavRow.js', 'components/SectionLabel.js', 'components/SegmentedControl.js', 'components/EmptyState.js', 'components/Toast.js']) {
      expect(read(rel)).toMatch(/designRole\(/);
    }
  });
});
