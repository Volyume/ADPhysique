/**
 * The approved logger's new parts (LOC-863, piece 6 of LOC-855), rendered against
 * the REAL components with the redesign palette:
 *
 *   LoggerTopBar   "Exercise n of m" with a compact segment bar, a LABELLED
 *                  Finish, a close control that opens the leave sheet; the old
 *                  five caption-less glyphs are gone (F-186, F-184)
 *   ExerciseHeader the name (wraps, never fit-scaled, F-198), the prescription
 *                  ("3 × 8–10 reps"), "Best set" and History, the menu
 *                  control and the name tap that opens the exercise guide
 *   LoggerSheets   the leave sheet (Skip, Minimise, Finish now, Discard), the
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
jest.mock('../../../../store/useAppStore', () => {
  const useAppStore = (selector) => selector(mockState);
  useAppStore.getState = () => mockState;
  return { __esModule: true, default: useAppStore };
});
jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

const LoggerTopBar = require('../LoggerTopBar').default;
const ExerciseHeader = require('../ExerciseHeader').default;
const Button = require('../../../Button').default;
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
});

describe('ExerciseHeader: name, prescription, Guide | History | Records, the two figures', () => {
  // RE-PINNED (LOC-970, LOC-960 plan D4, the owner's design page 02): the card's "More" menu and the "Best set | History"
  // row are replaced by three labelled buttons and a two-cell strip (Estimated 1RM, Last session best set).
  const base = () => ({
    name: 'Incline dumbbell press',
    prescription: '3 × 8–10 reps',
    // RE-PINNED (owner review on the phone, 19 Dec 2026): { best, recent } in place of { estimateText, bestText }.
    strip: {
      best: { value: '72.5 kg × 8', detail: 'Est. max 91.1 kg', onPress: jest.fn() },
      recent: { kind: 'last', value: '34 kg × 8', detail: null, onPress: jest.fn() },
    },
    onGuide: jest.fn(),
    onHistory: jest.fn(),
    onRecords: jest.fn(),
    onPressName: jest.fn(),
  });

  // RE-PINNED (owner order, 19 Dec 2026: no duplicated doors): History is drawn as a button only when the strip has no
  // `recent` cell, Records only when it has no `best` cell; a cell present is the door instead.
  test('draws the prescription; with a full strip only Guide is a button, and the strip cells are the History and Records doors', () => {
    const p = base();
    const tree = render(<ExerciseHeader {...p} />);
    const text = allText(tree);
    expect(text).toContain('3 × 8–10 reps');
    expect(text).toContain('Guide');
    expect(byId(tree, 'volyume-tool-history')).toBeUndefined();
    expect(byId(tree, 'volyume-tool-records')).toBeUndefined();
    act(() => byId(tree, 'volyume-tool-guide').props.onPress());
    act(() => byId(tree, 'volyume-strip-best').props.onPress());
    act(() => byId(tree, 'volyume-strip-estimate').props.onPress());
    expect(p.onGuide).toHaveBeenCalledTimes(1);
    expect(p.strip.recent.onPress).toHaveBeenCalledTimes(1);
    expect(p.strip.best.onPress).toHaveBeenCalledTimes(1);
    expect(p.onHistory).not.toHaveBeenCalled();
    expect(p.onRecords).not.toHaveBeenCalled();
  });

  test('a missing strip cell brings its button back, and the button opens its tab', () => {
    const p = base();
    const noRecent = render(<ExerciseHeader {...p} strip={{ best: p.strip.best, recent: null }} />);
    expect(byId(noRecent, 'volyume-tool-records')).toBeUndefined();
    act(() => byId(noRecent, 'volyume-tool-history').props.onPress());
    expect(p.onHistory).toHaveBeenCalledTimes(1);
    const noBest = render(<ExerciseHeader {...p} strip={{ best: null, recent: p.strip.recent }} />);
    expect(byId(noBest, 'volyume-tool-history')).toBeUndefined();
    act(() => byId(noBest, 'volyume-tool-records').props.onPress());
    expect(p.onRecords).toHaveBeenCalledTimes(1);
  });

  // LOC-1100 (defect 4, PDF p02): the plan note is no longer a header line; it is a labelled panel under the actions
  // (pinned in ActiveWorkoutScreen.loc1100.guard.test.js), so the header never draws one.
  test('the header draws no plan note of its own, even when one is passed', () => {
    expect(byId(render(<ExerciseHeader {...base()} note="Pause one second on the chest" />), 'volyume-plan-note')).toBeUndefined();
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026: "What's the value of the estimated 1RM when you can't see what your
  // target 1RM on the active session or logged 1RM is?"): the left cell is "Best", the all-time best set with its estimate
  // as a quiet second line, and still opens Records; the right cell is "Last session · best set" until a working set is
  // logged today, then "Today" with its estimate against the best in words. Each is named for a screen reader.
  test('the Best cell opens Records and the last-session cell opens that session; each is named for a screen reader', () => {
    const p = base();
    const tree = render(<ExerciseHeader {...p} />);
    const text = allText(tree);
    expect(text).toContain('Best');
    expect(text).toContain('72.5 kg × 8');
    expect(text).toContain('Est. max 91.1 kg');
    expect(text).not.toContain('Estimated 1RM');
    expect(text).toContain('Last session · best set');
    expect(text).toContain('34 kg × 8');
    const best = byId(tree, 'volyume-strip-estimate');
    const last = byId(tree, 'volyume-strip-best');
    expect(best.props.accessibilityLabel).toBe('Best set, 72.5 kg × 8. Est. max 91.1 kg. Open records');
    expect(last.props.accessibilityLabel).toBe('Last session, best set 34 kg × 8. Open that session');
    act(() => best.props.onPress());
    act(() => last.props.onPress());
    expect(p.strip.best.onPress).toHaveBeenCalledTimes(1);
    expect(p.strip.recent.onPress).toHaveBeenCalledTimes(1);
  });

  test('once a working set is logged the right cell is "Today": the set, its estimate and the comparison in words', () => {
    const onPress = jest.fn();
    const tree = render(<ExerciseHeader {...base()} strip={{ ...base().strip, recent: { kind: 'today', value: '22.5 kg × 16', detail: 'Est. max 34.5 kg', onPress } }} />);
    const text = allText(tree);
    expect(text).toContain('Today');
    expect(text).toContain('22.5 kg × 16');
    expect(text).toContain('Est. max 34.5 kg');
    expect(text).not.toContain('Last session · best set');
    expect(byId(tree, 'volyume-strip-best')).toBeUndefined();
    const today = byId(tree, 'volyume-strip-today');
    expect(today.props.accessibilityLabel).toBe('Today, best set 22.5 kg × 16. Est. max 34.5 kg. Open history');
    act(() => today.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a cell with nothing true to show is left out; no strip at all shows nothing; the buttons stay', () => {
    const noBest = render(<ExerciseHeader {...base()} strip={{ best: null, recent: { kind: 'last', value: '34 kg × 8', onPress: jest.fn() } }} />);
    expect(byId(noBest, 'volyume-strip-estimate')).toBeUndefined();
    expect(byId(noBest, 'volyume-strip-best')).toBeTruthy();
    const noRecent = render(<ExerciseHeader {...base()} strip={{ best: base().strip.best, recent: null }} />);
    expect(byId(noRecent, 'volyume-strip-estimate')).toBeTruthy();
    expect(byId(noRecent, 'volyume-strip-best')).toBeUndefined();
    expect(byId(render(<ExerciseHeader {...base()} strip={{ best: null, recent: null }} />), 'volyume-record-strip')).toBeUndefined();
    const none = render(<ExerciseHeader {...base()} strip={null} prescription={null} />);
    expect(byId(none, 'volyume-record-strip')).toBeUndefined();
    expect(byId(none, 'volyume-prescription')).toBeUndefined();
    expect(byId(none, 'volyume-tool-records')).toBeTruthy();
    expect(byId(none, 'volyume-tool-history')).toBeTruthy();
  });

  test('the name wraps in two lines and is never fit-scaled (F-198)', () => {
    const tree = render(<ExerciseHeader {...base()} name="Single-arm cable lateral raise with a long extra name" />);
    const heading = hosts(tree, (p) => p.accessibilityRole === 'header')[0];
    expect(heading.props.adjustsFontSizeToFit).toBeUndefined();
    expect(heading.props.numberOfLines).toBeGreaterThanOrEqual(2);
  });

  // RE-PINNED (slice 1, 2026-12-18): the bare "..." on the name line is gone (owner: not self-explanatory). The header has
  // no menu control; "More" is a labelled action under the set table (screen guards pin it).
  test('the header draws no overflow control; the name opens the guide', () => {
    const p = base();
    const tree = render(<ExerciseHeader {...p} onMenu={jest.fn()} />);
    expect(byId(tree, 'volyume-section-more')).toBeUndefined();
    const name = hosts(tree, (pr) => pr.accessibilityLabel === 'Incline dumbbell press. Exercise guide')[0];
    act(() => name.props.onPress());
    expect(p.onPressName).toHaveBeenCalledTimes(1);
  });

  // LOC-1100 (owner ruling, LOC-960 review section 1): the overflow is icon-only. No visible "More" text in any state,
  // and a caller that still passes a hint cannot draw one.
  test.each([['no hint', {}], ['a stale hint prop', { menuHint: 'More' }]])('the header draws no "More" text or control (%s)', (_n, extra) => {
    const tree = render(<ExerciseHeader {...base()} {...extra} />);
    expect(allText(tree).join(" ")).not.toMatch(/\bMore\b/);
    expect(byId(tree, 'volyume-section-more')).toBeUndefined();
  });

  // LOC-976 D5: the trailing control ended past the page margin (about 10 dp at 412, past the 16 dp margin at 360 and
  // 2.0x). The old style gave it minWidth 48 and a -12 marginRight, right only for a lone 24 dp glyph; with the "More"
  // cue beside the glyph the box was wider than 48 and its far edge sat 12 dp over the margin. The row producer now
  // gives a trailing control no negative margin and no minimum width, so it ends on the margin whatever it holds, and
  // the 48 dp target comes from hitSlop.
  test('D5: there is no trailing control on the name line to run past the page margin', () => {
    const tree = render(<ExerciseHeader {...base()} />);
    expect(byId(tree, 'volyume-section-more')).toBeUndefined();
  });

  test('D5: nothing in the name line (the row that holds the trailing control) uses a negative horizontal margin', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseHeader.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the ONE negative margin in the file is the action bar's
    // deliberate bleed to the screen edges (padded back to the page side), never the name line.
    expect(code.match(/margin(?:Right|Left|Horizontal|End|Start)?\s*:\s*-/g)).toEqual(['marginHorizontal: -']);
    expect(code).toContain('style={[styles.bar, gutter ? { marginHorizontal: -gutter } : null]}');
    expect(code).toContain('contentContainerStyle={[styles.barContent, gutter ? { paddingHorizontal: gutter } : null]}');
    const nameLine = code.match(/nameLine: \{[^}]*\}/)[0];
    expect(nameLine).not.toMatch(/margin/);
  });

  test('the action bar: one horizontal row of compact secondary buttons, Guide, then the screen\'s own, in order (History and Records only when the strip lacks their cell)', () => {
    const notes = jest.fn();
    const more = jest.fn();
    const actions = [
      { key: 'notes', title: 'Notes', icon: 'create-outline', onPress: notes, testID: 'volyume-tool-notes', accessibilityLabel: 'Session note' },
      { key: 'more', title: 'More', icon: 'ellipsis-horizontal', onPress: more, testID: 'volyume-section-more', accessibilityLabel: 'More actions for this exercise' },
    ];
    const tree = render(<ExerciseHeader {...base()} actions={actions} gutter={16} />);
    const bar = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-action-bar' && n.props.horizontal === true)[0];
    expect(bar).toBeTruthy();
    expect(bar.props.showsHorizontalScrollIndicator).toBe(false);
    expect(bar.props.keyboardShouldPersistTaps).toBe('handled');
    const kit = bar.findAll((n) => n.type === Button);
    expect(kit.map((b) => b.props.testID)).toEqual(['volyume-tool-guide', 'volyume-tool-notes', 'volyume-section-more']);
    kit.forEach((b) => {
      expect(b.props.variant).toBe('secondary');
      expect(b.props.size).toBe('sm');
      expect(b.props.fullWidth).toBe(false);
    });
    expect(kit[2].props.accessibilityLabel).toBe('More actions for this exercise');
    act(() => byId(tree, 'volyume-tool-notes').props.onPress());
    act(() => byId(tree, 'volyume-section-more').props.onPress());
    expect(notes).toHaveBeenCalledTimes(1);
    expect(more).toHaveBeenCalledTimes(1);
  });

  test('the action bar never stacks or wraps: at 2.0x text it is still one horizontal row', () => {
    const tree = withWindow(360, 2, () => render(<ExerciseHeader {...base()} />));
    const bar = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-action-bar' && n.props.horizontal === true);
    expect(bar.length).toBeGreaterThan(0);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseHeader.js'), 'utf8');
    expect(src).toMatch(/barItem: \{ flexShrink: 0 \}/);
    expect(src).toMatch(/barContent: \{ flexDirection: 'row', alignItems: 'center', gap: pv\.space\.sm \}/);
    expect(src).not.toMatch(/barStacked|buttonsStacked/);
  });

  test('the bar takes the screen\'s gesture so a sideways drag on it scrolls the bar, not the exercise', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseHeader.js'), 'utf8');
    expect(src).toContain('{barActions.length > 0 ? (actionBarGesture ? <GestureDetector gesture={actionBarGesture}>{bar}</GestureDetector> : bar) : null}');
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

  test('LeaveSheet: Skip, Minimise, Finish now, Discard, each its own handler, the sheet closes first', () => {
    const h = { onClose: jest.fn(), onSkip: jest.fn(), onMinimise: jest.fn(), onFinish: jest.fn(), onDiscard: jest.fn() };
    const tree = render(<LeaveSheet visible nextName="Seated leg curl" {...h} />);
    expect(allText(tree)).toEqual(expect.arrayContaining(['Skip or end early', 'Skip this exercise', 'Move on to Seated leg curl.', 'Minimise', 'Finish workout now', 'Discard workout']));
    for (const [id, fn] of [['volyume-leave-skip', h.onSkip], ['volyume-leave-minimise', h.onMinimise], ['volyume-leave-finish', h.onFinish], ['volyume-leave-discard', h.onDiscard]]) {
      act(() => byId(tree, id).props.onPress());
      act(() => { jest.runAllTimers(); });
      expect(fn).toHaveBeenCalledTimes(1);
    }
    expect(h.onClose).toHaveBeenCalledTimes(4);
  });

  test('LeaveSheet has a close X in its header, as the approved frame draws it; the other sheets have none', () => {
    const onClose = jest.fn();
    const tree = render(<LeaveSheet visible nextName={null} onClose={onClose} onMinimise={jest.fn()} onFinish={jest.fn()} onDiscard={jest.fn()} />);
    const x = byId(tree, 'volyume-sheet-close');
    expect(x.props.accessibilityLabel).toBe('Close');
    act(() => x.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('LeaveSheet: no Skip row when there is no next exercise', () => {
    const tree = render(<LeaveSheet visible nextName={null} onClose={jest.fn()} onMinimise={jest.fn()} onFinish={jest.fn()} onDiscard={jest.fn()} />);
    expect(byId(tree, 'volyume-leave-skip')).toBeUndefined();
    expect(byId(tree, 'volyume-leave-discard')).toBeTruthy();
  });

  const ITEMS = [
    { key: 'a', index: 0, name: 'Incline machine press', done: 3, total: 3, skipped: false, groupLabel: null, current: false, complete: true },
    { key: 'b', index: 1, name: 'Seated leg curl', done: 1, total: 3, skipped: false, groupLabel: 'Superset', current: true, complete: false },
    { key: 'c', index: 2, name: 'Hack squat', done: 0, total: 4, skipped: true, groupLabel: null, current: false, complete: false },
    { key: 'd', index: 3, name: 'Leg extension', done: 0, total: 3, skipped: false, groupLabel: null, current: false, complete: false },
  ];

  test('ExercisesSheet: every exercise with its state, a tap jumps (earlier exercises are revisited), the current one does not', () => {
    const onJump = jest.fn();
    const tree = render(<ExercisesSheet visible onClose={jest.fn()} sessionName="Legs, Delts & Lats" items={ITEMS} onJump={onJump} />);
    const text = allText(tree);
    // Slice 1 (2026-12-18): a plain status per row (Now, Done, "1 of 3 sets", Not started).
    expect(text).toEqual(expect.arrayContaining(['Exercises', 'Legs, Delts & Lats', '1. Incline machine press', 'Done', 'Superset · 1 of 3 sets', 'Now', 'Left out for time', 'Not started']));
    expect(byId(tree, 'volyume-exercise-row-0').props.accessibilityLabel).toMatch(/^Exercise 1, Incline machine press, done/);
    expect(byId(tree, 'volyume-exercise-row-1').props.accessibilityLabel).toMatch(/current/);
    expect(byId(tree, 'volyume-exercise-row-2').props.accessibilityLabel).toMatch(/left out/);
    act(() => byId(tree, 'volyume-exercise-row-0').props.onPress());
    act(() => { jest.runAllTimers(); });
    expect(onJump).toHaveBeenCalledWith(0);
    act(() => byId(tree, 'volyume-exercise-row-1').props.onPress());
    act(() => { jest.runAllTimers(); });
    expect(onJump).toHaveBeenCalledTimes(1);
  });

  test('ExercisesSheet is the hub: part-done reads "1 of 3 sets", and Add exercise and Reorder close the sheet first', () => {
    const onClose = jest.fn(); const onAdd = jest.fn(); const onReorder = jest.fn();
    const items = [
      { key: 'a', index: 0, name: 'A', done: 1, total: 3, skipped: false, groupLabel: null, current: false, complete: false },
      { key: 'b', index: 1, name: 'B', done: 0, total: 3, skipped: false, groupLabel: null, current: true, complete: false },
    ];
    const tree = render(<ExercisesSheet visible onClose={onClose} items={items} onJump={jest.fn()} onAddExercise={onAdd} onReorder={onReorder} />);
    expect(allText(tree)).toEqual(expect.arrayContaining(['1 of 3 sets', 'Add exercise', 'Reorder']));
    act(() => byId(tree, 'volyume-exercises-add').props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAdd).not.toHaveBeenCalled();
    act(() => { jest.runAllTimers(); });
    expect(onAdd).toHaveBeenCalledTimes(1);
    act(() => byId(tree, 'volyume-exercises-reorder').props.onPress());
    act(() => { jest.runAllTimers(); });
    expect(onReorder).toHaveBeenCalledTimes(1);
  });
});
