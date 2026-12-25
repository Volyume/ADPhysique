/**
 * VolyumeChart under the redesign (LOC-742 Step 2; review items 45, 57 and 58):
 *  - value labels sit in a gutter beside the plot, sized from the labels
 *    themselves, so the line (which is drawn only inside the plot box) can
 *    never cross a label, even a wide one such as "82.7 kg";
 *  - day labels have a row of their own below the plot and a label that would
 *    touch its neighbour is not drawn;
 *  - the line is the one ink, and nothing changes while the redesign is off.
 * The dots rule is a screen matter and is not changed here (the live rule
 * stays: FoodInsightsScreen draws a dot per logged day when six or fewer, and
 * the seven-point Body metrics and exercise charts draw the line alone).
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));
jest.mock('react-native-svg', () => {
  const RN = require('react');
  const mk = (name) => (props) => RN.createElement(name, props, props.children);
  return {
    __esModule: true,
    Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'),
    Rect: mk('Rect'), Line: mk('Line'), Text: mk('SvgText'), Defs: mk('Defs'),
    LinearGradient: mk('LinearGradient'), Stop: mk('Stop'), ClipPath: mk('ClipPath'),
    default: mk('Svg'),
  };
});
jest.mock('react-native-gesture-handler', () => {
  const RN = require('react');
  const passthrough = (name) => (props) => RN.createElement(name, props, props.children);
  const gestureStub = new Proxy({}, { get: () => () => gestureStub });
  return { GestureDetector: passthrough('GestureDetector'), Gesture: { Pan: () => gestureStub }, State: {}, Directions: {} };
});
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign }),
}));

const VolyumeChart = require('../VolyumeChart').default;
const { redesignTokens: dt } = require('../../styles/theme');
const { textWidth } = require('../../lib/textWidth');

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
const svgTexts = (r) => r.root.findAllByType('SvgText').map((n) => ({ text: [].concat(n.props.children).join(''), ...n.props }));
const main = (r) => r.root.findAllByType('Path').find((p) => p.props.fill === 'none' && p.props.strokeWidth === 2);

const WEIGHTS = [82.7, 82.9, 82.4, 82.1, 82.3, 81.9, 81.6].map((value, i) => ({ value, label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i] }));

beforeEach(() => { mockRedesign = true; });

describe('chart value labels in their own gutter (items 45 and 57)', () => {
  test('the gutter is at least as wide as the widest label plus a margin, so a wide label never reaches the line', () => {
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} yAxisSuffix=" kg" showViewData={false} />);
    const yLabels = svgTexts(r).filter((t) => /kg$/.test(t.text));
    expect(yLabels.length).toBeGreaterThan(0);
    const widest = Math.max(...yLabels.map((t) => textWidth(t.text, t.fontSize)));
    const mainPath = main(r);
    // The line starts at the plot's left edge; its first x is right of every label's right edge.
    const firstX = Number(/^M\s*([\d.]+)/.exec(mainPath.props.d)[1]);
    for (const t of yLabels) {
      const right = t.x; // textAnchor "end": x is the label's right edge
      const left = right - textWidth(t.text, t.fontSize);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThan(firstX);
    }
    expect(firstX).toBeGreaterThanOrEqual(widest + 6);
  });

  test('the gutter grows when the labels are wide (a long unit), and the plot gives way', () => {
    const narrow = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} showViewData={false} />);
    const wide = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} yAxisSuffix=" kg of body weight" showViewData={false} />);
    const firstX = (r) => Number(/^M\s*([\d.]+)/.exec(main(r).props.d)[1]);
    expect(firstX(wide)).toBeGreaterThan(firstX(narrow));
  });

  test('labels are drawn at the design size and in the muted ink, never amber', () => {
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} showViewData={false} />);
    for (const t of svgTexts(r)) {
      expect(t.fontSize).toBe(dt.text.axisLabel.fontSize);
      expect(t.fill).toBe(dt.color.muted);
    }
  });

  test('the line is the one ink', () => {
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} showViewData={false} />);
    expect(main(r).props.stroke).toBe(dt.color.ink);
  });
});

describe('one precision for the whole value scale (LOC-867, F-098)', () => {
  test.each([true, false])('rules at 82 and 82.2 both carry a decimal ("82.0 kg", "82.2 kg"), never "82 kg" beside "82.2 kg" (redesign %s)', (flag) => {
    mockRedesign = flag;
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} min={81.8} max={82.4} yTicks={[82, 82.2, 82.4]} yAxisSuffix=" kg" showViewData={false} />);
    const labels = svgTexts(r).filter((t) => /kg$/.test(t.text)).map((t) => t.text);
    expect(labels).toEqual(expect.arrayContaining(['82.0 kg', '82.2 kg', '82.4 kg']));
    expect(labels).not.toContain('82 kg');
  });

  test('a scale of whole numbers stays whole', () => {
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} min={80} max={84} yTicks={[80, 82, 84]} yAxisSuffix=" kg" showViewData={false} />);
    const labels = svgTexts(r).filter((t) => /kg$/.test(t.text)).map((t) => t.text);
    expect(labels).toEqual(expect.arrayContaining(['80 kg', '82 kg', '84 kg']));
  });
});

describe('chart day labels have a row of their own (item 58)', () => {
  test('the label row sits below the plot baseline', () => {
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} showViewData={false} />);
    const baseline = r.root.findAllByType('Line').find((l) => l.props.y1 === l.props.y2 && l.props.x2 > l.props.x1 && l.props.strokeDasharray === undefined);
    const days = svgTexts(r).filter((t) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(t.text));
    expect(days.length).toBeGreaterThan(1);
    for (const d of days) expect(d.y - d.fontSize).toBeGreaterThan(baseline.props.y1);
  });

  test('no two day labels touch, even on a narrow chart with many labels', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ value: 80 + (i % 3), label: `${i + 1} Nov` }));
    const r = render(<VolyumeChart data={many} width={300} height={140} sections={3} showViewData={false} />);
    const labels = svgTexts(r).filter((t) => /Nov$/.test(t.text));
    const spans = labels.map((t) => {
      const w = textWidth(t.text, t.fontSize);
      if (t.textAnchor === 'start') return [t.x, t.x + w];
      if (t.textAnchor === 'end') return [t.x - w, t.x];
      return [t.x - w / 2, t.x + w / 2];
    }).sort((a, b) => a[0] - b[0]);
    expect(spans.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < spans.length; i += 1) expect(spans[i][0]).toBeGreaterThanOrEqual(spans[i - 1][1]);
    // The first and last labels always draw.
    expect(labels.map((t) => t.text)).toEqual(expect.arrayContaining(['1 Nov', '14 Nov']));
  });
});

describe('the dots rule is not changed by the redesign (plan Step 2: "dots rule")', () => {
  // The rule belongs to the screens (FoodInsightsScreen draws a dot per logged day when six or fewer; the seven-point
  // Body metrics and exercise charts draw the line alone). The shared chart must do exactly what the host asks, with
  // the flag on or off: a dot on every point when `showDots` is set, none when it is not.
  const series = (n) => Array.from({ length: n }, (_, i) => ({ value: 80 + (i % 3), label: `${i + 1}` }));
  const dotCount = (r) => r.root.findAllByType('Circle').filter((c) => c.props.r === 3).length;
  const chart = (n, showDots) => <VolyumeChart data={series(n)} width={320} height={140} sections={3} showDots={showDots} showViewData={false} />;

  test.each([true, false])('with the redesign %s: six points with dots on draw six dots, the seven-point line draws none', (flag) => {
    mockRedesign = flag;
    expect(dotCount(render(chart(6, true)))).toBe(6);
    expect(dotCount(render(chart(3, true)))).toBe(3);
    expect(dotCount(render(chart(7, false)))).toBe(0);
    expect(dotCount(render(chart(6, false)))).toBe(0);
  });

  test('the same series draws the same number of dots with the flag on and off', () => {
    mockRedesign = true;
    const on = [dotCount(render(chart(6, true))), dotCount(render(chart(7, false)))];
    mockRedesign = false;
    const off = [dotCount(render(chart(6, true))), dotCount(render(chart(7, false)))];
    expect(on).toEqual(off);
  });
});

describe('redesign off: the chart is exactly as it was', () => {
  test('9 pt labels, the fixed gutter and the old label row', () => {
    mockRedesign = false;
    const r = render(<VolyumeChart data={WEIGHTS} width={320} height={140} sections={3} showViewData={false} />);
    for (const t of svgTexts(r)) expect(t.fontSize).toBe(9);
    const firstX = Number(/^M\s*([\d.]+)/.exec(main(r).props.d)[1]);
    expect(firstX).toBe(34);
  });
});

describe('a host may write the value labels itself (stones and pounds)', () => {
  test('each rule carries the written label and the suffix, and the gutter fits it', () => {
    const data = [{ value: 174 }, { value: 176 }];
    const r = render(<VolyumeChart data={data} width={320} height={140} min={173} max={177} yTicks={[174, 176]} sections={3} yAxisSuffix=" lb" formatAxisLabel={(v) => `12 st ${v - 168}`} showViewData={false} />);
    const labels = svgTexts(r).map((n) => n.text);
    expect(labels).toEqual(['12 st 6 lb', '12 st 8 lb']);
    expect(svgTexts(r)[0].x).toBeGreaterThan(textWidth('12 st 6 lb', dt.text.axisLabel.fontSize));
  });
});
