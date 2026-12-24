// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * ShareCardScreen controls on the shared parts (LOC-871, LOC-855 piece 14).
 *
 * One block per register row, each written to FAIL on the code before this
 * piece and pass on the new. This is the controls' presentation only: the
 * export, render, video, photo, wallpaper, telemetry and ED/calm gates are
 * pinned by the screen's other suites and are not touched.
 *
 *   F-347  (1) the section labels draw in sentence case (a guard: with the
 *              redesign on they already drew the eyebrow, so this pins it);
 *          (2) Format is one horizontally scrolling row of the shared Chip, every format
 *              and the default kept, "Full screen" never wraps inside a
 *              five-way box;
 *          (3) the "Quote or caption" row never shows the raw word "None": it
 *              says "Add a line under the title" with "Add" as the action;
 *          (4) the card-type tiles are labelled tiles, with no grey icon
 *              placeholder box when there is no thumbnail;
 *          (5) the foot: Share image is the one filled button, without the
 *              two brand glyphs, its spoken name unchanged; the others are one
 *              outlined column;
 *          (6) the controls' sweep violations are gone (a source sweep run).
 *   F-353  A disabled Share image says why on a line under it.
 */
const React = require('react');
const TestRenderer = require('react-test-renderer');
const SectionLabel = require('../../components/SectionLabel').default;
const Button = require('../../components/Button').default;

const mockSharing = {
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
};
jest.mock('expo-sharing', () => mockSharing);
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  saveToLibraryAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
  NotificationFeedbackType: { Success: 'Success', Warning: 'Warning', Error: 'Error' },
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn().mockResolvedValue(undefined),
  readAsStringAsync: jest.fn().mockResolvedValue(''),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchCameraAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///camera.jpg' }] }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///photo.jpg' }] }),
}));
jest.mock('../../lib/shareCard/wordmarkImage', () => ({
  loadWordmarkImage: jest.fn().mockResolvedValue(null),
}));
// The phone's status bar and home indicator.
jest.mock('react-native-safe-area-context', () => {
  const mockReact = require('react');
  const pass = (name) => mockReact.forwardRef((props, ref) => mockReact.createElement(name, { ...props, ref }, props.children));
  return {
    SafeAreaView: pass('SafeAreaView'),
    SafeAreaProvider: pass('SafeAreaProvider'),
    SafeAreaInsetsContext: mockReact.createContext({ top: 48, bottom: 24, left: 0, right: 0 }),
    useSafeAreaInsets: () => ({ top: 48, bottom: 24, left: 0, right: 0 }),
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 375, height: 812 }),
  };
});
const FAKE_IMG = { width: () => 800, height: () => 600, encodeToBase64: () => 'AAAA', dispose: () => {} };
jest.mock('@shopify/react-native-skia', () => ({
  Skia: {
    Surface: {
      MakeOffscreen: () => ({
        getCanvas: () => ({ drawImageRect: () => {} }),
        flush: () => {},
        makeImageSnapshot: () => ({ encodeToBase64: () => 'AAAA' }),
      }),
    },
    Data: { fromBase64: () => ({}) },
    Image: { MakeImageFromEncoded: () => FAKE_IMG },
    Paint: () => ({ setAntiAlias: () => {}, setColorFilter: () => {} }),
    ColorFilter: { MakeMatrix: (m) => ({ m }) },
    XYWHRect: (x, y, w, h) => ({ x, y, w, h }),
  },
  matchFont: () => { if (!global.__shareFontsOk) throw new Error('no fonts'); return { getTypeface: () => ({}) }; },
}));
jest.mock('../../lib/shareCard/drawShareCard', () => {
  const actual = jest.requireActual('../../lib/shareCard/drawShareCard');
  return {
    ...actual,
    drawShareCard: jest.fn(),
    cardHeight: () => 1080,
    drawSticker: jest.fn(),
    stickerHeight: () => 1080,
    sessionLiftsThatFit: jest.fn(({ lifts }) => lifts.length),
  };
});
jest.mock('../../lib/shareCard/greatWeek', () => ({
  buildWeeklyRecapParams: () => ({}),
}));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({
  useToast: () => ({ show: mockToastShow, hide: jest.fn() }),
  ToastProvider: ({ children }) => children,
}));
const mockEngine = {
  isAvailable: jest.fn(() => true),
  setLockScreenWallpaper: jest.fn(() => Promise.resolve()),
};
jest.mock(
  '../../lib/shareVideo/engine',
  () => mockEngine,
  { virtual: !require('fs').existsSync(require('path').join(__dirname, '..', '..', 'lib', 'shareVideo', 'engine.js')) },
);

const ShareCardScreen = require('../ShareCardScreen').default;
const { drawShareCard: mockDraw } = require('../../lib/shareCard/drawShareCard');

async function flush() {
  await TestRenderer.act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
  });
}
async function mount(params) {
  let tree = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(React.createElement(ShareCardScreen, { route: { params, name: 'ShareCard' } }));
  });
  await flush();
  return tree;
}
async function waitFor(predicate, rounds = 40) {
  for (let i = 0; i < rounds; i++) {
    if (predicate()) return;
    // eslint-disable-next-line no-await-in-loop
    await flush();
  }
  expect(predicate()).toBe(true);
}
async function press(node) {
  await TestRenderer.act(async () => { node.props.onPress(); });
}
// Host nodes only (the passthrough mocks render each pressable twice).
const hostsByLabel = (tree, label) => tree.root.findAll(
  (n) => typeof n.type === 'string' && n.props && n.props.accessibilityLabel === label,
);
const texts = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text')
  .map((n) => [].concat(n.props.children).join(''));
const lastParams = () => {
  const calls = mockDraw.mock.calls;
  return calls.length ? calls[calls.length - 1][1].params : null;
};

const read = (rel) => require('fs').readFileSync(require('path').join(__dirname, rel), 'utf8');
const SCREEN = read('../ShareCardScreen.js');
const Chip = require('../../components/Chip').default;
const flatten = (n) => (n == null ? '' : typeof n === 'string' ? n : [].concat(n.children || []).map(flatten).join(''));

const SESSION = {
  sessionData: {
    sessionName: 'Push Day', duration: 60, workingSets: 12, exerciseCount: 5, tonnage: 5400, prCount: 0, units: 'kg',
  },
  workoutId: 'w1',
};
const TWO_TYPES = {
  sessionData: { sessionName: 'Push Day', duration: 60, workingSets: 12, exerciseCount: 5, tonnage: 5400, exercises: [], prCount: 0 },
  prData: { exerciseName: 'Bench Press', weight: '100', reps: '1', units: 'kg' },
};

beforeEach(async () => {
  jest.clearAllMocks();
  // 2026-12-24 (sharing review): the screen remembers choices between opens, so each test starts with none stored.
  await require('@react-native-async-storage/async-storage').default.clear();
  global.__shareFontsOk = true;
  mockEngine.isAvailable.mockImplementation(() => true);
  mockSharing.isAvailableAsync.mockResolvedValue(true);
});
afterAll(() => { delete global.__shareFontsOk; });

describe('F-347 (1): section labels are sentence case', () => {
  test('no label is drawn in capitals', async () => {
    const tree = await mount(SESSION);
    const labels = tree.root.findAll((n) => n.type === SectionLabel);
    expect(labels.length).toBeGreaterThan(3);
    labels.forEach((l) => {
      const text = flatten(l);
      expect({ text, caps: text.length > 3 && text === text.toUpperCase() }).toEqual({ text, caps: false });
    });
    expect(SCREEN).not.toMatch(/toUpperCase|textTransform|uppercase/);
  });
});

// Re-pinned in the 2026-12-19 design pass (item 6): F-347 (2) asked for one sideways-scrolling row; that row made the
// page 415 wide at 412. Format is now the kit ChipRow (three then two), exactly as wide as the phone.
describe('F-347 (2): Format is one wrapping ChipRow of chips', () => {
  test('five Chips in a ChipRow, in order, Full screen the default, no horizontal scroller', async () => {
    const tree = await mount(SESSION);
    const group = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Format')[0];
    expect(group.props.horizontal).toBeUndefined();
    expect(SCREEN).not.toMatch(/<ScrollView horizontal[^>]*accessibilityLabel="Format">/);
    expect(SCREEN).toMatch(/<ChipRow\s+accessibilityLabel="Format"\s+columns=\{3\}/);
    const chips = group.findAll((n) => n.type === Chip);
    expect(chips.map((c) => c.props.label)).toEqual(['Story', 'Full screen', 'Feed', 'Square', 'Sticker']);
    expect(chips.map((c) => c.props.selected)).toEqual([false, true, false, false, false]);
    expect(chips.every((c) => c.props.accessibilityRole === 'radio')).toBe(true);
    // The old five-way stacked segment box is gone for Format.
    expect(SCREEN).not.toMatch(/label="Full screen"[\s\S]{0,40}stacked/);
    expect(SCREEN).not.toMatch(/label="Story"\s+stacked/);
  });

  test('choosing a format moves the selection and still hands the renderer its aspect', async () => {
    const tree = await mount(SESSION);
    const group = () => tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Format')[0];
    await press(group().findAll((n) => n.type === Chip && n.props.label === 'Square')[0]);
    expect(group().findAll((n) => n.type === Chip).map((c) => c.props.selected)).toEqual([false, false, false, true, false]);
    await waitFor(() => !!lastParams());
    expect(lastParams().aspect).toBe('square');
  });
});

describe('F-347 (3): the Quote or caption row never shows "None"', () => {
  test('empty, it says what the row is for, with Add as the action', async () => {
    const tree = await mount(SESSION);
    const row = hostsByLabel(tree, 'Quote or caption: none. Choose one')[0];
    expect(row).toBeTruthy();
    const text = flatten(row);
    expect(text).not.toContain('None');
    expect(text).toContain('Add a line under the title');
    expect(text).toContain('Add');
    expect(texts(tree)).not.toContain('Add a line under the title if you like.');
  });
});

describe('F-347 (4): the card-type tiles are labelled tiles', () => {
  test('a tile with no thumbnail is its label alone: no grey icon box', async () => {
    // No fonts: the card cannot be drawn, so there is no live thumbnail.
    global.__shareFontsOk = false;
    const tree = await mount(TWO_TYPES);
    for (const label of ['Workout', 'New PR']) {
      const tile = hostsByLabel(tree, label)[0];
      expect(tile).toBeTruthy();
      expect(flatten(tile)).toBe(label);
      expect(tile.findAll((n) => typeof n.type === 'string' && n.type === 'Image')).toHaveLength(0);
    }
    // With the card drawn, the same tile carries the live thumbnail above its label.
    global.__shareFontsOk = true;
    const drawn = await mount(TWO_TYPES);
    await waitFor(() => hostsByLabel(drawn, 'Workout')[0].findAll((n) => n.type === 'Image').length > 0);
    expect(flatten(hostsByLabel(drawn, 'Workout')[0])).toBe('Workout');
    expect(SCREEN).not.toContain('image-outline');
    expect(SCREEN).not.toMatch(/templateThumbEmpty\]\}>\s*<Icon name="image/);
  });
});

describe('F-347 (5) and F-353: the foot of the page', () => {
  test('Share image is the one filled button: no brand glyphs on its face, the spoken name unchanged', async () => {
    const tree = await mount({ ...TWO_TYPES, workoutId: 'w1' });
    await waitFor(() => tree.root.findAll((n) => n.type === Button && n.props.title === 'Save to gallery').length > 0);
    const filled = tree.root.findAll((n) => n.type === Button && ['primary', 'emphatic'].includes(n.props.variant));
    expect(filled.map((b) => b.props.title)).toEqual(['Share image']);
    expect(filled[0].props.icon).toBeUndefined();
    expect(filled[0].props.trailingIcon).toBeUndefined();
    expect(filled[0].props.accessibilityLabel).toBe('Share to Instagram or Facebook Story');
    const rest = tree.root.findAll((n) => n.type === Button && ['Save to gallery', 'Post to Community'].includes(n.props.title));
    expect(rest.map((b) => b.props.variant)).toEqual(['secondary', 'secondary']);
    expect(rest.every((b) => b.props.style === undefined)).toBe(true);
    // 2026-12-24 (sharing review): Save sits with Share in the dock, always in reach; Post to Community keeps the page's column.
    const dock = tree.root.findAll((n) => n.type === 'View' && n.props.testID === 'share-dock')[0];
    expect(dock.findAll((n) => n.type === Button).map((b) => b.props.title)).toEqual(['Share image', 'Save to gallery']);
    const community = rest.find((b) => b.props.title === 'Post to Community');
    expect(community.parent.props.style).toMatchObject({ gap: 12 });
  });

  test('a disabled Share image says why on a line under it', async () => {
    global.__shareFontsOk = false;
    const tree = await mount(SESSION);
    const share = tree.root.findAll((n) => n.type === Button && n.props.title === 'Share image')[0];
    expect(share.props.disabled).toBe(true);
    expect(share.props.disabledReason).toBe('Getting your card ready');
    const line = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === 'button-disabled-reason');
    expect(line.map(flatten)).toEqual(['Getting your card ready']);
  });

  test('ready, there is no reason line', async () => {
    const tree = await mount(SESSION);
    await waitFor(() => !tree.root.findAll((n) => n.type === Button && n.props.title === 'Share image')[0].props.disabled);
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === 'button-disabled-reason')).toHaveLength(0);
  });

  test('while a video is made the reason says so (source: the first reason names the video)', () => {
    expect(SCREEN).toMatch(/const shareReason = makingVideo \? 'Making your video'/);
    expect(SCREEN).toContain("'Getting your card ready'");
    expect(SCREEN).toMatch(/disabledReason=\{shareReason\}/);
  });
});

describe('F-347 (6): the controls pass the design-system sweep', () => {
  test('no touchable-opacity, literal icon size, caption role, container border, competing primary or unexplained disabled button is left in the file', () => {
    const { execFileSync } = require('child_process');
    const out = JSON.parse(execFileSync('node', [
      require('path').join(__dirname, '..', '..', '..', 'scripts', 'redesign-sweep', 'design-system-sweep.js'),
      '--json', require('path').join(__dirname, '..', 'ShareCardScreen.js'),
    ], { encoding: 'utf8' }));
    const { hits, allowed } = out.results[0];
    // No violation is left, and nothing is exempted from the button rule: the Play control is the kit Button
    // (its `waiting` state keeps it pressable while it reads busy). What the sweep allows, each with its own
    // reason in the source, is the Skia typeface match in the exported canvas. RE-PINNED (design pass round 3,
    // 2026-12-19): the segmented switch track and its allowed outline are gone; the rows are the kit chip face.
    expect(hits).toEqual([]);
    expect([...new Set(allowed.map((h) => h.rule))].sort()).toEqual(['non-role-type']);
    expect(allowed.filter((h) => h.rule === 'non-role-type').every((h) => h.text === 'fontWeight:')).toBe(true);
    expect(read('../ShareCardScreen.js')).not.toMatch(/sweep-allow local-button-style/);
  });
});
