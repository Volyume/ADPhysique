/**
 * ProgressPhotoCompare (B2) invariants. Pins, against the real component:
 *   - the calm DEFAULT is the two-up side-by-side view, rendering the pair
 *     OLDER-LEFT / NEWER-RIGHT with their date labels;
 *   - the ED-safety copy contract holds across ALL THREE modes and the
 *     selection bar: the only body-adjacent words are the neutral labels
 *     "Earlier" / "Later" plus dates, and NONE of the banned vocabulary
 *     (before, after, change, gained, lost, weight, kg, lbs, cm, delta,
 *     leaner, bigger, smaller, a percent sign, or an em dash) appears
 *     anywhere. This is the SAME regex the legacy inline compare modal is
 *     held to (ProgressPhotosScreen.compare.test.js), extended to this
 *     component so the contract cannot be lost in the migration;
 *   - the slider mode exposes an adjustable a11y control;
 *   - when usePhotoSuppression() is true the surface is a calm placeholder,
 *     never a comparison (the fail-closed double-guard, E1 PART 2).
 */
import { create, act } from 'react-test-renderer';

// Skia is a native canvas; stub it so the overlay mode mounts in node.
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Image: 'SkiaImage',
  useImage: () => null,
}));

// gesture-handler's native recogniser cannot be driven from react-test-
// renderer; a light stub lets the GestureDetector children render and the
// Gesture builders chain without a native bridge.
jest.mock('react-native-gesture-handler', () => {
  const makeGesture = () => {
    const g = {};
    ['onStart', 'onUpdate', 'onEnd', 'onChange', 'enabled'].forEach((k) => { g[k] = () => g; });
    return g;
  };
  return {
    GestureDetector: ({ children }) => children,
    Gesture: { Pan: makeGesture, Pinch: makeGesture, Fling: makeGesture, Simultaneous: () => makeGesture() },
  };
});

jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../hooks/usePhotoSuppression', () => ({ __esModule: true, default: jest.fn(() => false) }));
jest.mock('../../lib/progressPhotoMeta', () => ({
  getPhotoMetaMap: jest.fn(async (names) => {
    const map = {};
    for (const n of names) map[n] = { name: n, takenAt: parseInt(n, 10), pose: null, weightKg: null, note: null };
    return map;
  }),
}));

import useAppStore from '../../store/useAppStore';
import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import { getPhotoMetaMap } from '../../lib/progressPhotoMeta';
import ProgressPhotoCompare from '../ProgressPhotoCompare';

// The exact ban the legacy compare modal is held to (A1 section 3).
const BANNED = /\b(before|after|change[ds]?|progress made|gained?|lost|weight|kg|lbs?|cm|delta|leaner|bigger|smaller)\b|%|—/i;

const fmt = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const mk = (y, m, d) => {
  const ts = new Date(y, m - 1, d).getTime();
  return { name: `${ts}.jpg`, uri: `file:///photos/${ts}.jpg`, ts };
};
// getPhotoMetaMap parses takenAt from the filename via parseInt, so takenAt
// equals ts here; the component orders by takenAt.
const OLD = mk(2026, 1, 5);
const MID = mk(2026, 3, 10);
const NEW = mk(2026, 6, 20);

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
}

async function render(photos = [NEW, MID, OLD], { reduceMotion = false, suppressed = false, initialName = null } = {}) {
  useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion } }));
  usePhotoSuppression.mockReturnValue(suppressed);
  let tree;
  await act(async () => { tree = create(<ProgressPhotoCompare photos={photos} onClose={jest.fn()} initialName={initialName} />); });
  await flush();
  return tree;
}

function findByLabel(tree, label) {
  return tree.root.findAll((n) => typeof n.type === 'string'
    && n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
}

async function press(tree, label) {
  const node = findByLabel(tree, label);
  if (!node) throw new Error(`No pressable labelled "${label}"`);
  await act(async () => { node.props.onPress(); });
}

function allTexts(tree) {
  return tree.root
    .findAll((n) => typeof n.type === 'string' && n.type === 'Text')
    .map((t) => flattenText(t.props.children));
}

function allLabels(tree) {
  return tree.root
    .findAll((n) => typeof n.props?.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel);
}

function paneImages(tree) {
  return tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Image'
    && typeof n.props?.accessibilityLabel === 'string'
    && /photo, /.test(n.props.accessibilityLabel));
}

beforeEach(() => {
  getPhotoMetaMap.mockImplementation(async (names) => {
    const map = {};
    for (const n of names) map[n] = { name: n, takenAt: parseInt(n, 10), pose: null, weightKg: null, note: null };
    return map;
  });
});

afterEach(() => jest.clearAllMocks());

describe('ProgressPhotoCompare, calm default', () => {
  test('defaults to the two-up view, older-left / newer-right with dates', async () => {
    const tree = await render();
    const imgs = paneImages(tree);
    expect(imgs).toHaveLength(2);
    // Older on the left, newer on the right, regardless of input order.
    expect(imgs.map((i) => i.props.source.uri)).toEqual([OLD.uri, NEW.uri]);
    expect(imgs.map((i) => i.props.accessibilityLabel)).toEqual([
      `Earlier photo, ${fmt(OLD.ts)}`,
      `Later photo, ${fmt(NEW.ts)}`,
    ]);
    // The dates and neutral role labels are on screen.
    const texts = allTexts(tree);
    expect(texts).toContain('Earlier');
    expect(texts).toContain('Later');
    expect(texts).toContain(fmt(OLD.ts));
    expect(texts).toContain(fmt(NEW.ts));
  });

  test('viewer-seeded compare includes the chosen photo and its nearest earlier pair', async () => {
    const tree = await render([NEW, MID, OLD], { initialName: MID.name });
    const imgs = paneImages(tree);
    expect(imgs).toHaveLength(2);
    expect(imgs.map((i) => i.props.source.uri)).toEqual([OLD.uri, MID.uri]);
    expect(imgs.map((i) => i.props.accessibilityLabel)).toEqual([
      `Earlier photo, ${fmt(OLD.ts)}`,
      `Later photo, ${fmt(MID.ts)}`,
    ]);
  });

  test('panes decode at explicit bounded dimensions via expo-image contentFit', async () => {
    const tree = await render();
    for (const img of paneImages(tree)) {
      const s = Array.isArray(img.props.style)
        ? Object.assign({}, ...img.props.style.filter(Boolean))
        : img.props.style;
      expect(Number.isFinite(s.width)).toBe(true);
      expect(Number.isFinite(s.height)).toBe(true);
      expect(s.width).toBeGreaterThan(0);
      expect(s.width).toBeLessThanOrEqual(375 / 2);
      expect(s.height).toBeLessThanOrEqual(812 * 0.6);
      // expo-image polish (D24 item 3): contentFit replaces the RN resizeMode
      // prop, and recyclingKey (the photo's own filename) plus a transition
      // are set so this pane never flashes a stale photo.
      expect(img.props.contentFit).toBe('contain');
      expect(typeof img.props.recyclingKey).toBe('string');
      expect(img.props.recyclingKey.length).toBeGreaterThan(0);
      expect(img.props.transition).toBe(200);
    }
  });

  test('reduce motion zeroes the pane transition to an instant swap', async () => {
    const tree = await render([NEW, MID, OLD], { reduceMotion: true });
    for (const img of paneImages(tree)) {
      expect(img.props.transition).toBe(0);
    }
  });

  test('comparison controls sit inside a vertical scroll surface for constrained heights', async () => {
    const tree = await render();
    const scroll = tree.root.findByProps({ testID: 'progress-photo-compare-scroll' });
    expect(scroll.props.showsVerticalScrollIndicator).toBe(true);
    const inside = scroll
      .findAll((n) => typeof n.type === 'string' && n.type === 'Text')
      .map((t) => flattenText(t.props.children))
      .join(' ');
    expect(inside).toContain('Earliest and latest');
    expect(inside).toContain('Side by side');
    expect(inside).toContain('Earlier');
    expect(inside).toContain('Later');
  });

  test('surfaces a neutral setup status for same-pose pairs', async () => {
    getPhotoMetaMap.mockImplementation(async (names) => {
      const map = {};
      for (const n of names) {
        const ts = parseInt(n, 10);
        map[n] = { name: n, takenAt: ts, pose: n === MID.name ? 'side' : 'front', weightKg: null, note: null };
      }
      return map;
    });
    const tree = await render();
    const texts = allTexts(tree);
    expect(texts).toContain('Pose match');
    expect(texts).toContain('Front photos on both dates. Alignment is easier to read.');
  });
});

describe('ProgressPhotoCompare, ED-safety copy ban', () => {
  test('no banned vocabulary in the two-up default (with the selection bar)', async () => {
    const tree = await render();
    const copy = [...allTexts(tree), ...allLabels(tree)].join(' ');
    expect(copy).not.toMatch(BANNED);
  });

  test('no banned vocabulary in slider mode', async () => {
    const tree = await render();
    await press(tree, 'Slider');
    const copy = [...allTexts(tree), ...allLabels(tree)].join(' ');
    expect(copy).not.toMatch(BANNED);
  });

  test('no banned vocabulary in overlay mode', async () => {
    const tree = await render();
    await press(tree, 'Overlay');
    const copy = [...allTexts(tree), ...allLabels(tree)].join(' ');
    expect(copy).not.toMatch(BANNED);
  });

  test('the quick actions and pose filter carry no banned vocabulary', async () => {
    const tree = await render();
    const labels = allLabels(tree).join(' ');
    // Sanity: the neutral time-relative action exists and is still clean.
    expect(labels).toMatch(/Latest and \d+ weeks? back/);
    expect(labels).toContain('Earliest and latest');
    expect(labels).not.toMatch(BANNED);
  });
});

describe('ProgressPhotoCompare, slider accessibility', () => {
  test('slider mode exposes an adjustable control', async () => {
    const tree = await render();
    await press(tree, 'Slider');
    const adjustable = tree.root.findAll((n) => n.props?.accessibilityRole === 'adjustable');
    expect(adjustable.length).toBeGreaterThanOrEqual(1);
    const handle = tree.root.findAll((n) => n.props?.accessibilityRole === 'adjustable'
      && n.props?.accessibilityLabel === 'Reveal slider')[0];
    expect(handle).toBeDefined();
    expect(handle.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
  });
});

describe('ProgressPhotoCompare, suppression self-guard', () => {
  test('suppressed renders a calm placeholder, never a comparison', async () => {
    const tree = await render([NEW, MID, OLD], { suppressed: true });
    expect(flattenText(tree.toJSON())).toContain('Comparison is hidden for now.');
    // No comparison surface: no pane images, no mode switch, no adjustable.
    expect(paneImages(tree)).toHaveLength(0);
    expect(findByLabel(tree, 'Slider')).toBeUndefined();
    expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'adjustable')).toHaveLength(0);
    // The copy ban holds on the placeholder too.
    expect([...allTexts(tree), ...allLabels(tree)].join(' ')).not.toMatch(BANNED);
  });

  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the same, a lower one nothing.
  test.each([[2, true], [1, false]])('a Wellbeing check score of %i: hidden is %s', async (scoffScore, hidden) => {
    usePhotoSuppression.mockReturnValue(false);
    useAppStore.mockImplementation((sel) => sel({ user: { id: 'u1' }, userProfile: { scoffScore }, accessibility: {} }));
    let tree;
    await act(async () => { tree = create(<ProgressPhotoCompare photos={[NEW, MID, OLD]} onClose={jest.fn()} />); });
    await flush();
    expect(flattenText(tree.toJSON()).includes('Comparison is hidden for now.')).toBe(hidden);
    expect(paneImages(tree).length === 0).toBe(hidden);
  });

  test('the close affordance is present in both states', async () => {
    const open = await render();
    expect(findByLabel(open, 'Close compare')).toBeDefined();
    const guarded = await render([NEW, OLD], { suppressed: true });
    expect(findByLabel(guarded, 'Close compare')).toBeDefined();
  });
});

// ─── Smart Invert stays off real photos (launch accessibility audit, AX-13) ─
//
// The audit found the comparison images omitted accessibilityIgnoresInvertColors,
// so on iOS Smart Invert a before/after comparison would render as colour
// negatives and become unusable. Every real photo here (side-by-side panes,
// the slider's two photos, and the dated thumbnail ribbon) now routes through
// the shared ProgressPhotoImage (AX-13 fix), which always sets the flag; this
// pins the real render, not just the source. The overlay mode blends the two
// photos on a Skia canvas rather than an <Image>, so it carries the same flag
// directly as a plain View accessibility prop.
describe('ProgressPhotoCompare, AX-13 Smart Invert', () => {
  test('the default side-by-side panes ignore Smart Invert', async () => {
    const tree = await render();
    const imgs = paneImages(tree);
    expect(imgs.length).toBe(2);
    for (const img of imgs) {
      expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
    }
  });

  test('the slider mode photos ignore Smart Invert', async () => {
    const tree = await render();
    await press(tree, 'Slider');
    const imgs = tree.root.findAll((n) => n.type === 'Image');
    expect(imgs.length).toBeGreaterThanOrEqual(2);
    for (const img of imgs) {
      expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
    }
  });

  test('the dated thumbnail ribbon photos ignore Smart Invert', async () => {
    const tree = await render();
    const ribbonThumbs = tree.root.findAll(
      (n) => n.type === 'Image' && typeof n.props?.recyclingKey === 'string' && !n.props?.accessibilityLabel,
    );
    expect(ribbonThumbs.length).toBeGreaterThan(0);
    for (const img of ribbonThumbs) {
      expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
    }
  });

  test('the overlay mode Skia canvas carries the same invert-ignore flag', async () => {
    const tree = await render();
    await press(tree, 'Overlay');
    const canvas = tree.root.findAll((n) => n.type === 'Canvas')[0];
    expect(canvas).toBeDefined();
    expect(canvas.props.accessibilityIgnoresInvertColors).toBe(true);
  });

  test('source guard: every real-photo Image in this file routes through the shared ProgressPhotoImage', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotoCompare.js'), 'utf8');
    expect(source).toContain("import ProgressPhotoImage from './ProgressPhotoImage';");
    // Every remaining <Image occurrence (there should be none left) would mean
    // a real-photo site slipped past the shared component.
    expect(source).not.toMatch(/<Image\b/);
    expect(source).not.toMatch(/import\s*\{\s*Image\s*\}\s*from\s*'expo-image';/);
  });
});
