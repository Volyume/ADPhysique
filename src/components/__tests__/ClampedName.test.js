/**
 * ClampedName (LOC-742 Step 2; review items 11 and 43, notes 1 and 4): a long
 * name stops at two lines (four at 1.3x text and over), the full name is the
 * accessibility label, and the "Show full name" control appears ONLY when the
 * name is actually cut. A name of 24 or more characters that fits offers no
 * control and never "Show fewer lines". Look-alike names are told apart by the
 * words that differ. Rendered against the REAL component with react-test-renderer.
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true }),
}));

const ClampedName = require('../ClampedName').default;
const { distinguisher, estimateNameLines, nameIsCut } = require('../ClampedName');
const { redesignTokens: dt } = require('../../styles/theme');

function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
const control = (r) => r.root.findAll((n) => n.props.testID === 'full-name-control');
const text = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
const heading = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')[0];

const LONG = 'Upper Body Strength and Hypertrophy Block, long variant for the winter';
const FITS = 'Push Pull Legs Routine A'; // 24 characters

describe('ClampedName: the full-name control only when the name is cut (items 11 and 43)', () => {
  test('a 24-character name that fits shows no control and no "Show fewer lines"', () => {
    expect(FITS.length).toBeGreaterThanOrEqual(24);
    const r = withWindow(414, 1, () => render(<ClampedName name={FITS} />));
    expect(control(r)).toHaveLength(0);
    expect(text(r).join(' ')).not.toMatch(/Show (full name|fewer lines)/);
    // Not a button either: nothing to toggle.
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button')).toHaveLength(0);
  });

  test('a name that is cut shows the control and the whole name as its accessibility label', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={LONG} />));
    expect(control(r).length).toBeGreaterThan(0);
    expect(text(r).join(' ')).toMatch(/Show full name/);
    expect(heading(r).props.accessibilityLabel).toBe(LONG);
    expect(heading(r).props.numberOfLines).toBe(2);
  });

  test('tapping the control shows every line, then offers "Show fewer lines"', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={LONG} />));
    act(() => control(r).find((n) => typeof n.props.onPress === 'function').props.onPress());
    expect(heading(r).props.numberOfLines).toBeUndefined();
    expect(text(r).join(' ')).toMatch(/Show fewer lines/);
  });

  test('a short name has no control at any size', () => {
    for (const [w, fs] of [[414, 1], [360, 2]]) {
      const r = withWindow(w, fs, () => render(<ClampedName name="Upper A" />));
      expect(control(r)).toHaveLength(0);
    }
  });

  test('at 1.3x text and over the clamp allows two more lines', () => {
    const r = withWindow(360, 1.3, () => render(<ClampedName name={LONG} />));
    expect(heading(r).props.numberOfLines).toBe(4);
  });

  test('the name always keeps the screen reader label, cut or not', () => {
    const r = withWindow(414, 1, () => render(<ClampedName name={FITS} />));
    expect(heading(r).props.accessibilityLabel).toBe(FITS);
  });

  test('the explicit override forces the control, and false removes it', () => {
    expect(control(withWindow(414, 1, () => render(<ClampedName name="Short" expandable />))).length).toBeGreaterThan(0);
    expect(control(withWindow(360, 1, () => render(<ClampedName name={LONG} expandable={false} />)))).toHaveLength(0);
  });
});

// The phone's own line count for the whole name, delivered the way React Native delivers it.
function layOut(r, lineCount) {
  const measure = r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'name-measure')[0];
  act(() => measure.props.onTextLayout({ nativeEvent: { lines: Array.from({ length: lineCount }, () => ({})) } }));
}
const pressableName = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button' && n.props.accessibilityHint);

// Review of 4b3b86ccb: the average-glyph guess got both of these wrong at 360 wide, 1.0x text (the `subject`
// role, 26 px, a 328 px box, two lines allowed). Measured with the face's real advance widths and the role's
// letter spacing, the first takes 2 lines (it fits) and the second 3 (it is cut).
const FITS_LONG = 'Push Pull Body Kit Women Block Hypertrophy';
const CUT_LONG = 'Wednesday Women Volume Arms Wednesday Back';

describe('ClampedName: "cut" comes from the real layout, not a guess (review of 4b3b86ccb, items 11 and 43)', () => {
  test('the estimate uses the measured widths and the role letter spacing: the two review names', () => {
    const f = dt.text.subject;
    expect(estimateNameLines(FITS_LONG, f.fontSize, 328, f.letterSpacing)).toBe(2);
    expect(estimateNameLines(CUT_LONG, f.fontSize, 328, f.letterSpacing)).toBe(3);
    expect(nameIsCut(FITS_LONG, { fontSize: f.fontSize, width: 328, allowed: 2, letterSpacing: f.letterSpacing })).toBe(false);
    expect(nameIsCut(CUT_LONG, { fontSize: f.fontSize, width: 328, allowed: 2, letterSpacing: f.letterSpacing })).toBe(true);
  });

  test('before any layout, a long name that fits offers no control and a cut name offers it with a pressable name', () => {
    const fits = withWindow(360, 1, () => render(<ClampedName name={FITS_LONG} />));
    expect(control(fits)).toHaveLength(0);
    expect(pressableName(fits)).toHaveLength(0);
    const cut = withWindow(360, 1, () => render(<ClampedName name={CUT_LONG} />));
    expect(control(cut).length).toBeGreaterThan(0);
    expect(pressableName(cut).length).toBeGreaterThan(0);
  });

  test('the phone laying the name out in 3 lines shows the control and makes the name pressable, whatever the estimate said', () => {
    const r = withWindow(414, 1, () => render(<ClampedName name={FITS_LONG} />));
    expect(control(r)).toHaveLength(0);
    layOut(r, 3);
    expect(control(r).length).toBeGreaterThan(0);
    expect(pressableName(r).length).toBeGreaterThan(0);
    expect(text(r).join(' ')).toMatch(/Show full name/);
  });

  test('the phone laying the name out in 2 lines removes the control, whatever the estimate said', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={CUT_LONG} />));
    expect(control(r).length).toBeGreaterThan(0);
    layOut(r, 2);
    expect(control(r)).toHaveLength(0);
    expect(pressableName(r)).toHaveLength(0);
    expect(text(r).join(' ')).not.toMatch(/Show (full name|fewer lines)/);
  });

  test('opening a cut name does not change the answer: the control stays and says "Show fewer lines"', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={CUT_LONG} />));
    layOut(r, 3);
    act(() => control(r).find((n) => typeof n.props.onPress === 'function').props.onPress());
    expect(text(r).join(' ')).toMatch(/Show fewer lines/);
    expect(heading(r).props.numberOfLines).toBeUndefined();
  });

  test('the measuring copy is invisible, out of the reading order and unclamped', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={CUT_LONG} />));
    const measure = r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'name-measure')[0];
    expect(measure.props.numberOfLines).toBeUndefined();
    expect(measure.props.accessibilityElementsHidden).toBe(true);
    expect(measure.props.importantForAccessibility).toBe('no-hide-descendants');
    expect([].concat(measure.props.style).flat(3).some((x) => x && x.opacity === 0)).toBe(true);
    // The one real heading is still the only header in the reading order.
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')).toHaveLength(1);
  });
});

describe('ClampedName: the estimate and the look-alike rule (item 11, S10)', () => {
  test('more words need more lines in a narrower box', () => {
    expect(estimateNameLines('Upper Body', 25, 300)).toBe(1);
    expect(estimateNameLines(LONG, 25, 300)).toBeGreaterThan(2);
    expect(nameIsCut(LONG, { fontSize: 25, width: 300, allowed: 2 })).toBe(true);
    expect(nameIsCut('Upper Body', { fontSize: 25, width: 300, allowed: 2 })).toBe(false);
  });

  test('look-alikes are told apart by the words that differ', () => {
    const a = 'Upper Body Strength A, long variant';
    const b = 'Upper Body Strength B, long variant';
    expect(distinguisher(a, [a, b])).toBe('A');
    expect(distinguisher(b, [a, b])).toBe('B');
    expect(distinguisher('Upper Body Strength B, long variant', ['Upper Body Strength A'])).toBe('B, long variant');
  });

  test('short names and names that only share a first word are never given a line', () => {
    expect(distinguisher('Upper Chest & Arms', ['Upper Back & Shoulders'])).toBeNull();
    expect(distinguisher('Upper Body Strength Long Name Beyond Thirty Letters', ['Lower Body Strength Long Name Beyond Thirty Letters'])).toBeNull();
    expect(distinguisher(LONG, [])).toBeNull();
  });

  test('the distinguishing line shows under a look-alike and is hidden from screen readers', () => {
    const a = 'Upper Body Strength A, long variant';
    const b = 'Upper Body Strength B, long variant';
    const r = withWindow(414, 1, () => render(<ClampedName name={a} siblings={[a, b]} />));
    expect(text(r).join(' ')).toMatch(/Variant: A/);
    const hidden = r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityElementsHidden && /Variant/.test([].concat(n.props.children).join('')));
    expect(hidden.length).toBeGreaterThan(0);
  });
});
