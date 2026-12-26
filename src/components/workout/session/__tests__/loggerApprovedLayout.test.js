// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * The approved logger's new parts (LOC-863, piece 6 of LOC-855), rendered against
 * the REAL components with the redesign palette:
 *
 *   LoggerTopBar   "Exercise n of m" with a compact segment bar, a LABELLED
 *                  Finish, a close control that opens the leave sheet; the old
 *                  five caption-less glyphs are gone (F-186, F-184)
 *   ExerciseHeader the name (wraps, never fit-scaled, F-198, plain text), the
 *                  prescription ("3 × 8–10 reps"), the four-cell toolbar and the
 *                  Best / Today read-outs
 *   LoggerSheets   the leave sheet (Minimise, Finish now, Discard), the
 *                  Exercises sheet (how an earlier exercise is revisited) and
 *                  the exercise menu (the secondary actions off the main table)
 *
 * The behaviours behind each callback are the screen's and are pinned by the
 * screen suites; this file pins what each part draws and calls.
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
const mockState = { accessibility: { reduceMotion: true } };
let mockGuideUnopened = false;
let mockThumbUrl = null;
jest.mock('../../../../lib/exerciseThumbs', () => ({
  ...jest.requireActual('../../../../lib/exerciseThumbs'),
  useThumbUrl: () => mockThumbUrl,
}));
jest.mock('../../../../lib/exerciseLoops', () => ({
  ...jest.requireActual('../../../../lib/exerciseLoops'),
  useGuideMarker: () => mockGuideUnopened,
}));
jest.mock('../../../../store/useAppStore', () => {
  const useAppStore = (selector) => selector(mockState);
  useAppStore.getState = () => mockState;
  return { __esModule: true, default: useAppStore };
});
jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

const LoggerTopBar = require('../LoggerTopBar').default;
const ExerciseHeader = require('../ExerciseHeader').default;
const { LeaveSheet, ExercisesSheet } = require('../LoggerSheets');

const render = (el) => { let tree; act(() => { tree = create(el); }); return tree; };
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byId = (tree, id) => hosts(tree, (p) => p.testID === id)[0];
const norm = (s) => String(s).replace(/ /g, ' ');
const textOf = (n) => (n.children || []).map((c) => (typeof c === 'string' ? norm(c) : textOf(c))).join('');
const allText = (tree) => hosts(tree, () => true).filter((n) => n.type === 'Text').map(textOf);
const flat = (s) => (Array.isArray(s) ? s.reduce((a, p) => ({ ...a, ...flat(p) }), {}) : (s || {}));

function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}

describe('LoggerTopBar: position, progress, a labelled Finish', () => {
  const props = () => ({ index: 0, count: 7, onClose: jest.fn(), onExercises: jest.fn(), onFinish: jest.fn() });

  // Owner review on the phone, 19 Dec 2026: the visible "Exercise n of m" words and chevron are gone; the segment bar is the position.
  test('the position is the Press\'s spoken label "Exercise 1 of 7. Show all exercises", no such words are drawn, and one segment per exercise', () => {
    const tree = render(<LoggerTopBar {...props()} />);
    expect(allText(tree).some((t) => /Exercise \d+ of \d+/.test(t))).toBe(false);
    expect(byId(tree, 'volyume-position-text')).toBeUndefined();
    const press = byId(tree, 'volyume-exercise-position');
    expect(press.props.accessibilityLabel).toBe('Exercise 1 of 7. Show all exercises');
    // The bar is decorative to a reader (the label carries the position) and holds one segment per exercise, inside the Press.
    const bar = press.findAll((n) => typeof n.type === 'string' && n.props.accessibilityElementsHidden && n.props.importantForAccessibility === 'no-hide-descendants')
      .find((n) => (n.children || []).length === 7);
    expect(bar).toBeTruthy();
    for (let i = 0; i < 7; i++) expect(press.findAll((n) => n.props.testID === `volyume-segment-${i}`).length).toBeGreaterThan(0);
  });

  // Owner review on the phone, 19 Dec 2026: the centre is the clock alone, and the segment bar is the button.
  test('the segment bar is inside the one button, opens the list and has a 48 dp target; the clock is outside it', () => {
    const p = props();
    const tree = render(<LoggerTopBar {...p} startTime={Date.now() - 65000} />);
    const press = byId(tree, 'volyume-exercise-position');
    const inside = press.findAll((n) => typeof n.type === 'string');
    expect(inside.some((n) => n.props.testID === 'volyume-segment-bar')).toBe(true);
    expect(inside.some((n) => n.props.accessibilityRole === 'timer')).toBe(false);
    expect(hosts(tree, (q) => q.accessibilityRole === 'timer').length).toBe(1);
    expect(flat(press.props.style).minHeight).toBeGreaterThanOrEqual(48);
    act(() => press.props.onPress());
    expect(p.onExercises).toHaveBeenCalledTimes(1);
  });

  test('a part-done exercise fills its segment in proportion in the done colour; the current one stays amber', () => {
    const pv = require('../../../../styles/theme').redesignTokens;
    const tree = render(<LoggerTopBar {...props()} index={0} count={3} states={['current', 'todo', 'todo']} fills={[1, 0.5, 0]} />);
    const fill = byId(tree, 'volyume-segment-fill-1');
    expect(flat(fill.props.style).width).toBe('50%');
    expect(flat(fill.props.style).backgroundColor).toBe(pv.color.ink);
    expect(byId(tree, 'volyume-segment-fill-2')).toBeUndefined();
    expect(flat(byId(tree, 'volyume-segment-0').props.style).backgroundColor).toBe(pv.color.amber);
  });

  test('the current segment fills as its sets are ticked and keeps some amber while it is open', () => {
    const pv = require('../../../../styles/theme').redesignTokens;
    const width = (share) => {
      const el = byId(render(<LoggerTopBar {...props()} index={0} count={2} states={['current', 'todo']} fills={[share, 0]} />), 'volyume-segment-fill-0');
      return el ? flat(el.props.style) : null;
    };
    expect(width(0)).toBeNull();
    const [third, whole] = [width(1 / 3), width(1)];
    expect(third.backgroundColor).toBe(pv.color.ink);
    expect(parseInt(third.width, 10)).toBeGreaterThan(0);
    expect(parseInt(whole.width, 10)).toBeGreaterThan(parseInt(third.width, 10));
    expect(parseInt(whole.width, 10)).toBeLessThan(100);
  });

  test('offline is said once, quietly, under the clock; online says nothing', () => {
    const NetInfo = require('@react-native-community/netinfo').default;
    let tell;
    const spy = jest.spyOn(NetInfo, 'addEventListener').mockImplementation((fn) => { tell = fn; return () => {}; });
    try {
      const tree = render(<LoggerTopBar {...props()} />);
      expect(byId(tree, 'volyume-logger-offline')).toBeUndefined();
      act(() => tell({ isConnected: false }));
      expect(textOf(byId(tree, 'volyume-logger-offline'))).toBe('Offline. Saved on this phone.');
      act(() => tell({ isConnected: true }));
      expect(byId(tree, 'volyume-logger-offline')).toBeUndefined();
    } finally { spy.mockRestore(); }
  });

  // The segment bar reports what is really done (review of LOC-863): jumping ahead must not make the
  // exercises passed on the way read as finished.
  test('segments follow each exercise\'s real state: only a finished exercise is ink, the current one is amber, the rest grey', () => {
    const pv = require('../../../../styles/theme').redesignTokens;
    const segments = (tree) => hosts(tree, (p) => p.accessibilityElementsHidden && p.importantForAccessibility === 'no-hide-descendants')
      .find((n) => (n.children || []).length === 5).children.map((c) => flat(c.props.style).backgroundColor);
    const states = ['done', 'todo', 'current', 'skipped', 'todo'];
    const tree = render(<LoggerTopBar {...props()} index={2} count={5} states={states} />);
    expect(segments(tree)).toEqual([pv.color.ink, pv.color.ringTrack, pv.color.amber, pv.color.ringTrack, pv.color.ringTrack]);
    // Without states the bar is the old prefix: everything before the current one reads done.
    expect(segments(render(<LoggerTopBar {...props()} index={2} count={5} />))).toEqual([pv.color.ink, pv.color.ink, pv.color.amber, pv.color.ringTrack, pv.color.ringTrack]);
  });

  // Owner review on the phone, 19 Dec 2026 ("Add exercise only on the last one is bad"): a list control ends the bar, on every exercise.
  test('the list control ends the segment bar on every exercise: 48 dp, muted row glyph, its own spoken label, opens the same sheet as the bar', () => {
    for (const index of [0, 3, 6]) {
      const p = props();
      const tree = render(<LoggerTopBar {...p} index={index} />);
      const list = byId(tree, 'volyume-top-exercises');
      expect(list.props.accessibilityLabel).toBe('Exercises. Jump, reorder or add');
      expect(list.props.onPress).toBe(p.onExercises);
      act(() => list.props.onPress());
      expect(p.onExercises).toHaveBeenCalledTimes(1);
      expect(flat(list.props.style)).toMatchObject({ width: 48, height: 48, alignItems: 'flex-end' });
    }
    // The plus (add straight from the bar) is gone: adding lives in the sheet.
    expect(byId(render(<LoggerTopBar {...props()} />), 'volyume-top-add-exercise')).toBeUndefined();
  });

  // Owner review on the phone, 19 Dec 2026: the position lives in the spoken label only.
  test('the spoken position never runs past the count', () => {
    const tree = render(<LoggerTopBar {...props()} index={9} count={3} />);
    expect(byId(tree, 'volyume-exercise-position').props.accessibilityLabel).toBe('Exercise 3 of 3. Show all exercises');
    expect(allText(tree).some((t) => /Exercise \d+ of \d+/.test(t))).toBe(false);
  });

  test('Finish is a LABELLED text action, named "Finish workout", and it is the one finish control', () => {
    const p = props();
    const tree = render(<LoggerTopBar {...p} />);
    const finish = byId(tree, 'volyume-workout-finish');
    expect(finish.props.accessibilityLabel).toBe('Finish workout');
    expect(allText(tree)).toContain('Finish');
    act(() => finish.props.onPress());
    expect(p.onFinish).toHaveBeenCalledTimes(1);
    // The old toolbar's glyph-only controls are gone.
    for (const gone of ['volyume-tool-rest', 'volyume-tool-notes', 'volyume-tool-history']) expect(byId(tree, gone)).toBeUndefined();
  });

  test('a busy finish disables the control', () => {
    const p = props();
    const tree = render(<LoggerTopBar {...p} finishBusy />);
    const finish = byId(tree, 'volyume-workout-finish');
    expect(finish.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  test('close opens the leave sheet (it does not discard) and the position opens the exercise list', () => {
    const p = props();
    const tree = render(<LoggerTopBar {...p} />);
    expect(byId(tree, 'volyume-workout-close').props.accessibilityLabel).toBe('Leave workout');
    act(() => byId(tree, 'volyume-workout-close').props.onPress());
    act(() => byId(tree, 'volyume-exercise-position').props.onPress());
    expect(p.onClose).toHaveBeenCalledTimes(1);
    expect(p.onExercises).toHaveBeenCalledTimes(1);
  });

  test('every control has a target of at least 48 dp', () => {
    const tree = render(<LoggerTopBar {...props()} />);
    const close = flat(byId(tree, 'volyume-workout-close').props.style);
    expect(close.width).toBeGreaterThanOrEqual(48);
    expect(close.height).toBeGreaterThanOrEqual(48);
    expect(flat(byId(tree, 'volyume-workout-finish').props.style).minHeight).toBeGreaterThanOrEqual(48);
  });

  test('the clock sits beside the position when the session has started', () => {
    const tree = render(<LoggerTopBar {...props()} startTime={Date.now() - 65000} />);
    expect(hosts(tree, (p) => p.accessibilityRole === 'timer').length).toBe(1);
    expect(hosts(render(<LoggerTopBar {...props()} />), (p) => p.accessibilityRole === 'timer').length).toBe(0);
  });

  // Owner review on the phone, 19 Dec 2026 ("the time ... is not in alignment with the rest"): the clock was centred in
  // the space left between a 48 dp close and a wider Finish, about 5 dp off the screen's centre, in a small stray role.
  test('the clock is on the screen\'s centre line: close and Finish sit in equal side slots, the clock in Finish\'s role, muted, tabular', () => {
    const { designRole } = require('../../../../styles/designRole');
    const theme = require('../../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' });
    const tree = render(<LoggerTopBar {...props()} startTime={Date.now() - 65000} />);
    // The bar's first row: the host whose host children are the three slots.
    const hostKids = (n) => {
      const out = [];
      const walk = (c) => { if (typeof c === 'string') return; if (typeof c.type === 'string') out.push(c); else (c.children || []).forEach(walk); };
      (n.children || []).forEach(walk);
      return out;
    };
    const row = hostKids(byId(tree, 'volyume-logger-top-bar'))[0];
    const slots = hostKids(row);
    expect(slots.length).toBe(3);
    const [start, mid, end] = slots.map((c) => flat(c.props.style));
    // Equal side slots from a zero basis, so the middle is centred whatever Finish's width.
    for (const s of [start, end]) expect(s).toMatchObject({ flex: 1, flexBasis: 0, minWidth: 0 });
    expect(start.justifyContent).toBe('flex-start');
    expect(end.justifyContent).toBe('flex-end');
    expect(mid.flex).toBeUndefined();
    expect(slots[0].findAll((n) => n.props.testID === 'volyume-workout-close').length).toBeGreaterThan(0);
    expect(slots[1].findAll((n) => n.props.accessibilityRole === 'timer').length).toBeGreaterThan(0);
    expect(slots[2].findAll((n) => n.props.testID === 'volyume-workout-finish').length).toBeGreaterThan(0);
    // One size: the clock uses Finish's own role (action) at the muted tone, with tabular figures.
    const clock = hosts(tree, (q) => q.accessibilityRole === 'timer')[0];
    const cs = flat(clock.props.style);
    const action = flat(designRole('action', theme.colors.textMuted).style);
    expect(cs.fontSize).toBe(action.fontSize);
    expect(cs.fontFamily).toBe(action.fontFamily);
    expect(cs.color).toBe(theme.colors.textMuted);
    expect(cs.fontVariant).toEqual(['tabular-nums']);
    // The close glyph keeps the left margin and Finish the right one.
    expect(flat(byId(tree, 'volyume-workout-close').props.style)).toMatchObject({ width: 48, height: 48, alignItems: 'flex-start' });
    expect(flat(byId(tree, 'volyume-workout-finish').props.style)).toMatchObject({ minHeight: 48, alignItems: 'flex-end' });
  });
});

describe('ExerciseHeader: name, prescription, the four-cell toolbar, the two figures', () => {
  // RE-PINNED (owner review on the phone, 19 Dec 2026: "all the buttons are off screen", "you got rid of history and
  // records", "stop repeating things and duplication"): the scrolling action bar is ONE fixed toolbar of equal cells,
  // Guide, History, Records, More, always all four (owner, 19 Dec 2026: "I don't think we need notes there", "Why do we need swap there when there is more also"); the strip cells are read-outs, not doors; the name is text.
  const base = () => ({
    name: 'Incline dumbbell press',
    prescription: '3 × 8–10 reps',
    strip: {
      best: { value: '72.5 kg × 8', detail: 'Est. max 91.1 kg' },
      recent: { kind: 'last', value: '34 kg × 8', detail: null },
    },
    onGuide: jest.fn(),
    onHistory: jest.fn(),
    onRecords: jest.fn(),
    onMore: jest.fn(),
  });
  const ORDER = [
    ['volyume-tool-guide', 'Guide', 'onGuide'],
    ['volyume-tool-history', 'History', 'onHistory'],
    ['volyume-tool-records', 'Records', 'onRecords'],
    ['volyume-section-more', 'More', 'onMore'],
  ];
  const cells = (tree) => byId(tree, 'volyume-action-bar').findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button');

  test('the toolbar is exactly four cells in order, with no Notes or Swap, each an icon over its label, each opening its own handler', () => {
    const p = base();
    const tree = render(<ExerciseHeader {...p} />);
    const found = cells(tree);
    expect(found.map((n) => n.props.testID)).toEqual(ORDER.map(([id]) => id));
    expect(found).toHaveLength(4);
    expect(byId(tree, 'volyume-menu-swap')).toBeUndefined();
    expect(byId(tree, 'volyume-tool-notes')).toBeUndefined();
    expect(allText(tree)).not.toContain('Notes');
    found.forEach((cell, i) => {
      expect(textOf(cell)).toBe(ORDER[i][1]);
      expect(cell.props.accessibilityLabel).toBeTruthy();
      act(() => cell.props.onPress());
      expect(p[ORDER[i][2]]).toHaveBeenCalledTimes(1);
    });
  });

  // founder verdict 26 Dec 2026: the unseen guide is marked by a dot, not an outline
  test('an unopened Guide shows one amber dot and no outline; opened, the cell is drawn like its neighbours', () => {
    const { resolveTheme, redesignTokens } = require('../../../../styles/theme');
    const t = resolveTheme({ redesign: true, theme: 'dark' });
    const accents = [redesignTokens.color.amber, redesignTokens.color.amberGraphic, t.colors.marker, t.colors.primary];
    const guideExercise = { id: 'c1', name: 'My machine', isCustom: 1 };
    const draw = (unopened) => {
      mockGuideUnopened = unopened;
      try {
        const tree = render(<ExerciseHeader {...base()} guideExercise={guideExercise} />);
        const guide = byId(tree, 'volyume-tool-guide');
        const under = [guide, ...guide.findAll((n) => typeof n.type === 'string')];
        under.forEach((n) => expect(accents).not.toContain(flat(n.props.style).borderColor));
        return { tree, guide };
      } finally { mockGuideUnopened = false; }
    };
    const unseen = draw(true);
    const seen = draw(false);
    const mark = byId(unseen.tree, 'volyume-tool-guide-marker');
    const dots = mark.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === redesignTokens.color.amber);
    expect(dots).toHaveLength(1);
    expect(flat(dots[0].props.style)).toMatchObject({ width: 8, height: 8 });
    expect(flat(mark.props.style)).toMatchObject({ position: 'absolute', width: 12, height: 12 });
    expect(byId(seen.tree, 'volyume-tool-guide-marker')).toBeUndefined();
    expect(flat(unseen.guide.props.style)).toEqual(flat(seen.guide.props.style));
    expect(flat(seen.guide.props.style)).toEqual(flat(byId(seen.tree, 'volyume-tool-history').props.style));
    expect(unseen.guide.props.accessibilityLabel).toBe('Guide for this exercise. Not opened yet');
    expect(seen.guide.props.accessibilityLabel).toBe('Guide for this exercise');
  });

  test('the dot sits on the corner of whichever face is drawn: the still (4 dp higher) or the glyph', () => {
    const top = (url) => {
      mockGuideUnopened = true;
      mockThumbUrl = url;
      try {
        const tree = render(<ExerciseHeader {...base()} guideExercise={{ id: 'a', name: 'Barbell Bench Press' }} />);
        return flat(byId(tree, 'volyume-tool-guide-marker').props.style).top;
      } finally { mockGuideUnopened = false; mockThumbUrl = null; }
    };
    expect(top('file:///still.png')).toBe(-8);
    expect(top(null)).toBe(-4);
  });

  test('History and Records are always there, whatever the strip holds', () => {
    for (const strip of [base().strip, { best: null, recent: null }, null, { best: base().strip.best, recent: null }]) {
      const tree = render(<ExerciseHeader {...base()} strip={strip} />);
      expect(byId(tree, 'volyume-tool-history')).toBeTruthy();
      expect(byId(tree, 'volyume-tool-records')).toBeTruthy();
    }
  });

  test('the toolbar never scrolls: no ScrollView anywhere in the header, and no gesture wrapper', () => {
    const tree = render(<ExerciseHeader {...base()} />);
    expect(tree.root.findAll((n) => n.type === 'RCTScrollView' || (n.props && n.props.horizontal === true))).toHaveLength(0);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseHeader.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/ScrollView|GestureDetector|actionBarGesture/);
  });

  test('four equal cells: one flex share each on a zero basis, at least 48 dp tall', () => {
    const tree = render(<ExerciseHeader {...base()} />);
    cells(tree).forEach((cell) => {
      const st = flat(cell.props.style);
      expect(st.flex).toBe(1);
      expect(st.flexBasis).toBe(0);
      expect(st.minHeight).toBeGreaterThanOrEqual(48);
    });
  });

  test.each([1.3, 2])('at %fx text the toolbar is two rows of two, the same four in order', (scale) => {
    const tree = withWindow(360, scale, () => render(<ExerciseHeader {...base()} />));
    const bar = byId(tree, 'volyume-action-bar');
    const rows = bar.children.filter((c) => typeof c !== 'string');
    expect(rows).toHaveLength(2);
    expect(cells(tree)).toHaveLength(4);
    expect(rows.map((r) => r.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button').length)).toEqual([2, 2]);
    expect(cells(tree).map((n) => n.props.testID)).toEqual(ORDER.map(([id]) => id));
  });

  test('at 1.15x text (below the pair switch) the four cells are still one row', () => {
    const tree = withWindow(360, 1.15, () => render(<ExerciseHeader {...base()} />));
    expect(byId(tree, 'volyume-action-bar').children.filter((c) => typeof c !== 'string')).toHaveLength(1);
  });

  test('at normal text the toolbar is one row of four', () => {
    const tree = withWindow(360, 1, () => render(<ExerciseHeader {...base()} />));
    expect(byId(tree, 'volyume-action-bar').children.filter((c) => typeof c !== 'string')).toHaveLength(1);
  });

  // LOC-1100 (defect 4, PDF p02): the plan note is no longer a header line; it is a labelled panel under the actions
  // (pinned in ActiveWorkoutScreen.loc1100.guard.test.js), so the header never draws one.
  test('the header draws no plan note of its own, even when one is passed', () => {
    expect(byId(render(<ExerciseHeader {...base()} note="Pause one second on the chest" />), 'volyume-plan-note')).toBeUndefined();
  });

  test('the Best and last-session cells are read-outs: named for a screen reader, not pressable, no chevron', () => {
    const tree = render(<ExerciseHeader {...base()} />);
    const text = allText(tree);
    expect(text).toContain('Best');
    expect(text).toContain('72.5 kg × 8');
    expect(text).toContain('Est. max 91.1 kg');
    expect(text).not.toContain('Estimated 1RM');
    // RE-PINNED (owner review, 19 Dec 2026, "Alignment of best and last session is wrong"): the label is "Last session",
    // which fits half the panel at 360; the full meaning stays in the spoken label.
    expect(text).toContain('Last workout');
    expect(text).not.toContain('Last workout · best set');
    expect(text).not.toContain('Last session · best set');
    expect(text).toContain('34 kg × 8');
    const best = byId(tree, 'volyume-strip-estimate');
    const last = byId(tree, 'volyume-strip-best');
    expect(best.props.accessibilityLabel).toBe('Best set, 72.5 kg × 8. Est. max 91.1 kg');
    expect(last.props.accessibilityLabel).toBe('Last workout, best set 34 kg × 8');
    for (const cell of [best, last]) {
      expect(cell.props.accessible).toBe(true);
      expect(cell.props.onPress).toBeUndefined();
      expect(cell.props.accessibilityRole).toBeUndefined();
    }
    const strip = byId(tree, 'volyume-record-strip');
    expect(strip.findAll((n) => n.props && n.props.name === 'chevron')).toHaveLength(0);
    expect(strip.findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function')).toHaveLength(0);
  });

  // Owner review, 19 Dec 2026 ("Alignment of best and last session is wrong"): the two cells are EXACTLY equal halves
  // (flex 1 on a zero basis), so the divider is on the panel's centre line whatever each cell holds, and each cell is three
  // lines (label, value, detail): a cell with no detail keeps an empty detail line, so the two values share one baseline.
  test('the two cells are equal halves, three lines each, the divider between them', () => {
    const tree = withWindow(360, 1, () => render(<ExerciseHeader {...base()} />));
    const best = byId(tree, 'volyume-strip-estimate');
    const last = byId(tree, 'volyume-strip-best');
    for (const cell of [best, last]) {
      const st = flat(cell.props.style);
      expect(st.flex).toBe(1);
      expect(st.flexBasis).toBe(0);
      expect(st.minWidth).toBe(0);
      expect(st.flexGrow).toBeUndefined();
      expect(cell.findAll((n) => n.type === 'Text')).toHaveLength(3);
    }
    // The last-session cell here has no estimate: its detail line is there, empty, one line high.
    const empty = byId(tree, 'volyume-strip-best-detail-empty');
    expect(empty).toBeDefined();
    expect(textOf(empty).trim()).toBe('');
    const strip = byId(tree, 'volyume-record-strip');
    const kids = strip.children.filter((c) => typeof c !== 'string');
    expect(kids).toHaveLength(3);
    expect(flat(kids[1].props.style).width).toBe(1);
  });

  test('a Last session cell with an estimate shows it as its third line and says it', () => {
    const tree = render(<ExerciseHeader {...base()} strip={{ ...base().strip, recent: { kind: 'last', value: '34 kg × 8', detail: 'Est. max 42.5 kg' } }} />);
    const last = byId(tree, 'volyume-strip-best');
    expect(textOf(last)).toContain('Est. max 42.5 kg');
    expect(byId(tree, 'volyume-strip-best-detail-empty')).toBeUndefined();
    expect(last.props.accessibilityLabel).toBe('Last workout, best set 34 kg × 8. Est. max 42.5 kg');
  });

  test('a single cell takes the whole width, with no empty line under it', () => {
    const tree = render(<ExerciseHeader {...base()} strip={{ best: null, recent: { kind: 'last', value: '34 kg × 8' } }} />);
    const strip = byId(tree, 'volyume-record-strip');
    expect(strip.children.filter((c) => typeof c !== 'string')).toHaveLength(1);
    expect(flat(byId(tree, 'volyume-strip-best').props.style).flex).toBe(1);
    expect(byId(tree, 'volyume-strip-best-detail-empty')).toBeUndefined();
  });

  test('once a working set is logged the right cell is "Today": the set, its estimate and the comparison in words', () => {
    const tree = render(<ExerciseHeader {...base()} strip={{ ...base().strip, recent: { kind: 'today', value: '22.5 kg × 16', detail: 'Est. max 34.5 kg' } }} />);
    const text = allText(tree);
    expect(text).toContain('Today');
    expect(text).toContain('22.5 kg × 16');
    expect(text).toContain('Est. max 34.5 kg');
    expect(text).not.toContain('Last workout · best set');
    expect(text).not.toContain('Last session · best set');
    expect(byId(tree, 'volyume-strip-best')).toBeUndefined();
    const today = byId(tree, 'volyume-strip-today');
    expect(today.props.accessibilityLabel).toBe('Today, best set 22.5 kg × 16. Est. max 34.5 kg');
    expect(today.props.onPress).toBeUndefined();
  });

  test('a cell with nothing true to show is left out; no strip at all shows nothing; the toolbar stays', () => {
    const noBest = render(<ExerciseHeader {...base()} strip={{ best: null, recent: { kind: 'last', value: '34 kg × 8' } }} />);
    expect(byId(noBest, 'volyume-strip-estimate')).toBeUndefined();
    expect(byId(noBest, 'volyume-strip-best')).toBeTruthy();
    const noRecent = render(<ExerciseHeader {...base()} strip={{ best: base().strip.best, recent: null }} />);
    expect(byId(noRecent, 'volyume-strip-estimate')).toBeTruthy();
    expect(byId(noRecent, 'volyume-strip-best')).toBeUndefined();
    expect(byId(render(<ExerciseHeader {...base()} strip={{ best: null, recent: null }} />), 'volyume-record-strip')).toBeUndefined();
    const none = render(<ExerciseHeader {...base()} strip={null} prescription={null} />);
    expect(byId(none, 'volyume-record-strip')).toBeUndefined();
    expect(byId(none, 'volyume-prescription')).toBeUndefined();
    expect(cells(none)).toHaveLength(4);
  });

  test('the name wraps in two lines and is never fit-scaled (F-198)', () => {
    const tree = render(<ExerciseHeader {...base()} name="Single-arm cable lateral raise with a long extra name" />);
    const heading = hosts(tree, (p) => p.accessibilityRole === 'header')[0];
    expect(heading.props.adjustsFontSizeToFit).toBeUndefined();
    expect(heading.props.numberOfLines).toBeGreaterThanOrEqual(2);
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026: no duplicated doors): the name no longer opens the Guide (the
  // Guide cell is the door), and nothing on the name line is a control (LOC-976 D5: nothing there to run past the margin).
  test('the name is plain text: no "Exercise guide" press on it, even when a stale onPressName is passed', () => {
    const onPressName = jest.fn();
    const tree = render(<ExerciseHeader {...base()} onPressName={onPressName} />);
    expect(hosts(tree, (pr) => pr.accessibilityLabel === 'Incline dumbbell press. Exercise guide')).toHaveLength(0);
    const nameBox = byId(tree, 'volyume-section-name');
    expect(nameBox.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button' && n.props.accessibilityLabel !== 'Show the whole name')).toHaveLength(0);
  });

  test('nothing in the header uses a negative horizontal margin', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseHeader.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code.match(/margin(?:Right|Left|Horizontal|End|Start)?\s*:\s*-/g)).toBeNull();
  });

  test('a time-crunch skip says so', () => {
    expect(allText(render(<ExerciseHeader {...base()} skipped />))).toContain('Left out for time');
  });

  test('at 2.0x text and 360 wide the heading is not cut by a fixed column', () => {
    withWindow(360, 2, () => {
      const tree = render(<ExerciseHeader {...base()} />);
      expect(allText(tree)).toContain('3 × 8–10 reps');
    });
  });
});

describe('LoggerSheets', () => {
  jest.useFakeTimers();

  // RE-PINNED (owner review on the phone, 19 Dec 2026: no second door to the same action): "Skip this exercise" left the
  // sheet (Next exercise does that), and the sheet is "Leave workout".
  test('LeaveSheet: "Leave workout" with Minimise, Finish workout now, Discard workout, in that order, each its own handler, the sheet closes first', () => {
    const h = { onClose: jest.fn(), onMinimise: jest.fn(), onFinish: jest.fn(), onDiscard: jest.fn() };
    const tree = render(<LeaveSheet visible {...h} />);
    const text = allText(tree);
    expect(text[0]).toBe('Leave workout');
    expect(text.filter((t) => ['Minimise', 'Finish workout now', 'Discard workout'].includes(t))).toEqual(['Minimise', 'Finish workout now', 'Discard workout']);
    expect(text).not.toContain('Skip this exercise');
    expect(text).not.toContain('Skip or end early');
    expect(byId(tree, 'volyume-leave-skip')).toBeUndefined();
    for (const [id, fn] of [['volyume-leave-minimise', h.onMinimise], ['volyume-leave-finish', h.onFinish], ['volyume-leave-discard', h.onDiscard]]) {
      act(() => byId(tree, id).props.onPress());
      act(() => { jest.runAllTimers(); });
      expect(fn).toHaveBeenCalledTimes(1);
    }
    expect(h.onClose).toHaveBeenCalledTimes(3);
  });

  test('LeaveSheet has a close X in its header, as the approved frame draws it; the other sheets have none', () => {
    const onClose = jest.fn();
    const tree = render(<LeaveSheet visible onClose={onClose} onMinimise={jest.fn()} onFinish={jest.fn()} onDiscard={jest.fn()} />);
    const x = byId(tree, 'volyume-sheet-close');
    expect(x.props.accessibilityLabel).toBe('Close');
    act(() => x.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('LeaveSheet: a stale skip handler draws no Skip row', () => {
    const tree = render(<LeaveSheet visible nextName="Leg extension" onSkip={jest.fn()} onClose={jest.fn()} onMinimise={jest.fn()} onFinish={jest.fn()} onDiscard={jest.fn()} />);
    expect(byId(tree, 'volyume-leave-skip')).toBeUndefined();
    expect(byId(tree, 'volyume-leave-discard')).toBeTruthy();
  });

  const ITEMS = [
    { key: 'a', index: 0, name: 'Incline machine press', done: 3, total: 3, skipped: false, groupLabel: null, current: false, complete: true },
    { key: 'b', index: 1, name: 'Seated leg curl', done: 1, total: 3, skipped: false, groupLabel: 'Superset', current: true, complete: false },
    { key: 'c', index: 2, name: 'Hack squat', done: 0, total: 4, skipped: true, groupLabel: null, current: false, complete: false },
    { key: 'd', index: 3, name: 'Leg extension', done: 0, total: 3, skipped: false, groupLabel: null, current: false, complete: false },
  ];

  // The workout's own entries, in the same order as ITEMS (the sheet reorders these and hands them back).
  const entriesFor = (items, groups = {}) => items.map((it) => ({ exercise: { name: it.name }, supersetGroupId: groups[it.index] ?? null }));
  const sheetProps = (items, extra = {}) => {
    const entries = entriesFor(items, extra.groups);
    const keys = new Map(entries.map((e, i) => [e, `k${i}`]));
    return { visible: true, onClose: jest.fn(), sessionName: 'Legs, Delts & Lats', items, entries, keyForEntry: (e) => keys.get(e), onJump: jest.fn(), ...extra };
  };

  test('ExercisesSheet: one explainer line, every exercise with its state, a tap closes then jumps (earlier exercises are revisited), the current one does not', () => {
    const p = sheetProps(ITEMS, { groups: { 1: 'g', 2: 'g' } });
    const tree = render(<ExercisesSheet {...p} />);
    const text = allText(tree);
    expect(text).toEqual(expect.arrayContaining([
      'Exercises', 'Legs, Delts & Lats', 'Tap an exercise to open it. Hold and drag the handle to reorder.',
      '1. Incline machine press', 'Done', 'Superset · Now', 'Left out for time', 'Not started',
    ]));
    expect(byId(tree, 'volyume-exercise-row-0').props.accessibilityLabel).toMatch(/^Exercise 1, Incline machine press, done/);
    expect(byId(tree, 'volyume-exercise-row-1').props.accessibilityLabel).toMatch(/current/);
    expect(byId(tree, 'volyume-exercise-row-2').props.accessibilityLabel).toMatch(/left out/);
    // A drag handle on every row (the drag itself is a gesture, which Jest cannot drive).
    expect(hosts(tree, (pr) => String(pr.accessibilityLabel || '').startsWith('Drag to reorder')).length).toBe(4);
    act(() => byId(tree, 'volyume-exercise-row-0').props.onPress());
    expect(p.onClose).toHaveBeenCalledTimes(1);
    act(() => { jest.runAllTimers(); });
    expect(p.onJump).toHaveBeenCalledWith(0);
    act(() => byId(tree, 'volyume-exercise-row-1').props.onPress());
    act(() => { jest.runAllTimers(); });
    expect(p.onJump).toHaveBeenCalledTimes(1);
  });

  test('ExercisesSheet: part-done reads "1 of 3 sets", and Add exercise (a full-width secondary button under the list) closes the sheet first', () => {
    const items = [
      { key: 'a', index: 0, name: 'A', done: 1, total: 3, skipped: false, groupLabel: null, current: false, complete: false },
      { key: 'b', index: 1, name: 'B', done: 0, total: 3, skipped: false, groupLabel: null, current: true, complete: false },
    ];
    const onAdd = jest.fn();
    const p = sheetProps(items, { onAddExercise: onAdd });
    const tree = render(<ExercisesSheet {...p} />);
    expect(allText(tree)).toEqual(expect.arrayContaining(['1 of 3 sets', 'Add exercise']));
    // The old footer row is gone: Reorder is the list itself.
    expect(byId(tree, 'volyume-exercises-reorder')).toBeUndefined();
    act(() => byId(tree, 'volyume-exercises-add').props.onPress());
    expect(p.onClose).toHaveBeenCalledTimes(1);
    expect(onAdd).not.toHaveBeenCalled();
    act(() => { jest.runAllTimers(); });
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  // Usability round one (X10-003, Y10-002, 2026-12-20): the divider is drawn by the row so it runs under the handle too; the list
  // is the part of the sheet that shrinks and scrolls, Add exercise sits outside it; at large text the move controls take their own line.
  test('ExercisesSheet: full-width row dividers, Add exercise outside the scrolling list, move controls on their own line at large text', () => {
    const p = sheetProps(ITEMS, { onMove: jest.fn(), onAddExercise: jest.fn() });
    const tree = render(<ExercisesSheet {...p} />);
    const list = byId(tree, 'volyume-exercises-list');
    expect(flat(list.props.style).flexShrink).toBe(1);
    expect(list.findAll((n) => n.props && n.props.testID === 'volyume-exercises-add').length).toBe(0);
    expect(byId(tree, 'volyume-exercises-add')).toBeTruthy();
    const dividerRows = hosts(tree, (pr) => flat(pr.style).borderTopWidth === 1 && flat(pr.style).minHeight === 56);
    expect(dividerRows.length).toBe(ITEMS.length);
    const big = withWindow(412, 2, () => render(<ExercisesSheet {...p} />));
    const hostParent = (n) => { let q = n.parent; while (q && typeof q.type !== 'string') q = q.parent; return q; };
    expect(flat(hostParent(byId(big, 'volyume-exercise-row-0')).props.style).flexDirection).toBe('column');
    expect(flat(hostParent(byId(tree, 'volyume-exercise-row-0')).props.style).flexDirection).toBe('row');
  });

  test('ExercisesSheet: no Add exercise button without a handler', () => {
    expect(byId(render(<ExercisesSheet {...sheetProps(ITEMS)} />), 'volyume-exercises-add')).toBeUndefined();
  });

  test('ExercisesSheet: the accessible move controls call the move handler with the row and direction, and are disabled at the ends', () => {
    const onMove = jest.fn();
    const p = sheetProps(ITEMS, { onMove });
    const tree = render(<ExercisesSheet {...p} />);
    const down = hosts(tree, (pr) => pr.accessibilityLabel === 'Move Incline machine press down')[0];
    act(() => down.props.onPress());
    expect(onMove).toHaveBeenCalledWith(0, 'down');
    const up = hosts(tree, (pr) => pr.accessibilityLabel === 'Move Seated leg curl up')[0];
    act(() => up.props.onPress());
    expect(onMove).toHaveBeenCalledWith(1, 'up');
    // The first row cannot move up, the last cannot move down.
    expect(hosts(tree, (pr) => pr.accessibilityLabel === 'Move Incline machine press up')[0].props.accessibilityState).toEqual({ disabled: true });
    expect(hosts(tree, (pr) => pr.accessibilityLabel === 'Move Leg extension down')[0].props.accessibilityState).toEqual({ disabled: true });
  });

  test('ExercisesSheet: a superset moves as one block (the move control skips over the pair)', () => {
    const onMove = jest.fn();
    const tree = render(<ExercisesSheet {...sheetProps(ITEMS, { onMove, groups: { 1: 'g', 2: 'g' } })} />);
    // The pair (rows 1 and 2) is one block: row 1 cannot move down inside it, it swaps with the block below as a whole.
    act(() => hosts(tree, (pr) => pr.accessibilityLabel === 'Move Seated leg curl down')[0].props.onPress());
    expect(onMove).toHaveBeenCalledWith(1, 'down');
  });
});
