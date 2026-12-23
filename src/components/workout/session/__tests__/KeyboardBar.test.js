// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * KeyboardBar (register D220, addenda 18 and 21; rebuilt to the approved keyboard
 * frame under LOC-863, piece 6 of LOC-855). Pins: the keys and their test ids (step
 * down, step up, "Same as last" only when onSameAsLast is given, Next only when
 * onNext is given, and the last action), the signed step labels ("\u22122.5", "+2.5")
 * and their spoken forms (number mode and the fixed 5 s of time mode), the signed
 * values handed to onStep, each key calling its callback once, the Log / Done label
 * and its spoken form, the order of the keys, the look (outlined keys 48 dp high that
 * wrap, the last action the one filled ink key, the page side padding from the
 * token) and the token-only source guard.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { redesignTokens as pv } from '../../../../styles/theme';
import KeyboardBar from '../KeyboardBar';

function render(props) {
  let tree;
  act(() => { tree = create(<KeyboardBar {...props} />); });
  return tree;
}
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byId = (tree, id) => hosts(tree, (p) => p.testID === id);
const one = (list) => { expect(list).toHaveLength(1); return list[0]; };
const press = (node, ...args) => act(() => { node.props.onPress(...args); });
const flat = (style) => Object.assign({}, ...[].concat(style).filter(Boolean).map((s) => (Array.isArray(s) ? flat(s) : s)));
function words(node) {
  if (node == null) return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(words);
  return words(node.children);
}
const labelOf = (node) => node.findAll((n) => n.type === 'Text').map((n) => words(n).join('')).join('');
// The bar is the host that carries the hairline.
const barOf = (tree) => one(hosts(tree, (p) => flat(p.style).borderTopWidth === 1));

describe('KeyboardBar actions', () => {
  test('without onStep no step key is drawn: the reps well has nothing to step (D220 addendum 24)', () => {
    const tree = render({ onDone: jest.fn() });
    expect(byId(tree, 'volyume-bar-step-down')).toHaveLength(0);
    expect(byId(tree, 'volyume-bar-step-up')).toHaveLength(0);
    one(byId(tree, 'volyume-bar-done'));
  });

  test('step down, step up and the last action are drawn with onStep; Next only when onNext is given', () => {
    const without = render({ onStep: jest.fn(), onDone: jest.fn() });
    one(byId(without, 'volyume-bar-step-down'));
    one(byId(without, 'volyume-bar-step-up'));
    one(byId(without, 'volyume-bar-done'));
    expect(byId(without, 'volyume-bar-next')).toHaveLength(0);

    const withNext = render({ onStep: jest.fn(), onNext: jest.fn(), onDone: jest.fn() });
    one(byId(withNext, 'volyume-bar-next'));
    one(byId(withNext, 'volyume-bar-done'));
  });

  test('number mode: the step reads "2.5" on both keys and is spoken with its unit', () => {
    const tree = render({ step: 2.5, unit: 'kg', onStep: jest.fn(), onDone: jest.fn() });
    const down = one(byId(tree, 'volyume-bar-step-down'));
    const up = one(byId(tree, 'volyume-bar-step-up'));
    expect(labelOf(down)).toBe('\u22122.5');
    expect(labelOf(up)).toBe('+2.5');
    expect(down.props.accessibilityLabel).toBe('Remove 2.5 kilograms');
    expect(up.props.accessibilityLabel).toBe('Add 2.5 kilograms');
  });

  test('number mode: stepDown is its own key: label, spoken and the signed delta (D220 addendum 37)', () => {
    const onStep = jest.fn();
    const tree = render({ step: 4, stepDown: 2, unit: 'kg', onStep, onDone: jest.fn() });
    const down = one(byId(tree, 'volyume-bar-step-down'));
    const up = one(byId(tree, 'volyume-bar-step-up'));
    expect(labelOf(down)).toBe('\u22122');
    expect(labelOf(up)).toBe('+4');
    expect(down.props.accessibilityLabel).toBe('Remove 2 kilograms');
    press(down);
    press(up);
    expect(onStep).toHaveBeenNthCalledWith(1, -2);
    expect(onStep).toHaveBeenNthCalledWith(2, 4);
  });

  test('number mode: onStep gets -step and +step', () => {
    const onStep = jest.fn();
    const tree = render({ step: 2.5, unit: 'kg', onStep, onDone: jest.fn() });
    press(one(byId(tree, 'volyume-bar-step-down')));
    press(one(byId(tree, 'volyume-bar-step-up')));
    expect(onStep).toHaveBeenCalledTimes(2);
    expect(onStep).toHaveBeenNthCalledWith(1, -2.5);
    expect(onStep).toHaveBeenNthCalledWith(2, 2.5);
  });

  test('time mode: the keys read "5 s" and step by -5 and 5 whatever step says', () => {
    const onStep = jest.fn();
    const tree = render({ mode: 'time', step: 2.5, unit: 'kg', onStep, onDone: jest.fn() });
    const down = one(byId(tree, 'volyume-bar-step-down'));
    const up = one(byId(tree, 'volyume-bar-step-up'));
    expect(labelOf(down)).toBe('\u22125 s');
    expect(labelOf(up)).toBe('+5 s');
    expect(down.props.accessibilityLabel).toBe('Remove 5 seconds');
    expect(up.props.accessibilityLabel).toBe('Add 5 seconds');
    press(down);
    press(up);
    expect(onStep).toHaveBeenNthCalledWith(1, -5);
    expect(onStep).toHaveBeenNthCalledWith(2, 5);
  });

  test('Next and the last action each call their callback once', () => {
    const onNext = jest.fn();
    const onDone = jest.fn();
    const tree = render({ onStep: jest.fn(), onNext, onDone });
    press(one(byId(tree, 'volyume-bar-next')));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    press(one(byId(tree, 'volyume-bar-done')));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test('Next reads "Next" and is spoken "Next"', () => {
    const tree = render({ onStep: jest.fn(), onNext: jest.fn(), onDone: jest.fn() });
    const next = one(byId(tree, 'volyume-bar-next'));
    expect(labelOf(next)).toBe('Next');
    expect(next.props.accessibilityLabel).toBe('Next');
  });

  // Founder, 2026-10-11: "Change Log to Log Set" (house sentence case, as
  // "Save note" and "Next set").
  test('doneLabel "Log set" reads and is spoken "Log set"', () => {
    const tree = render({ doneLabel: 'Log set', onStep: jest.fn(), onDone: jest.fn() });
    const done = one(byId(tree, 'volyume-bar-done'));
    expect(labelOf(done)).toBe('Log set');
    expect(done.props.accessibilityLabel).toBe('Log set');
  });

  // Founder, 2026-10-11: "Maybe we need an Ok button alongside Log."
  test('with onDismiss an OK action sits just before the last one and calls it; without, there is none', () => {
    const onDismiss = jest.fn();
    const onDone = jest.fn();
    const tree = render({ doneLabel: 'Log set', onStep: jest.fn(), onNext: jest.fn(), onDone, onDismiss });
    const ok = one(byId(tree, 'volyume-bar-ok'));
    expect(labelOf(ok)).toBe('OK');
    expect(ok.props.accessibilityLabel).toBe('OK');
    expect(ok.props.accessibilityHint).toBe('Puts the keyboard away and keeps what you typed');
    const order = hosts(tree, (p) => typeof p.testID === 'string' && p.testID.startsWith('volyume-bar-')).map((n) => n.props.testID);
    expect(order.slice(-2)).toEqual(['volyume-bar-ok', 'volyume-bar-done']);
    act(() => { ok.props.onPress(); });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(byId(render({ onDone: jest.fn() }), 'volyume-bar-ok')).toHaveLength(0);
  });

  // Founder, 2026-10-11: notes open from "the notes button alongside Log"
  // and nothing else.
  test('with onNote a Note action sits before OK and Log set and calls it; without, there is none', () => {
    const onNote = jest.fn();
    const onDone = jest.fn();
    const tree = render({ doneLabel: 'Log set', onDone, onDismiss: jest.fn(), onNote });
    const note = one(byId(tree, 'volyume-bar-note'));
    expect(labelOf(note)).toBe('Note');
    expect(note.props.accessibilityLabel).toBe('Note');
    expect(note.props.accessibilityHint).toBe('Adds a note to this set');
    const order = hosts(tree, (p) => typeof p.testID === 'string' && p.testID.startsWith('volyume-bar-')).map((n) => n.props.testID);
    expect(order.slice(-3)).toEqual(['volyume-bar-note', 'volyume-bar-ok', 'volyume-bar-done']);
    act(() => { note.props.onPress(); });
    expect(onNote).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(byId(render({ onDone: jest.fn() }), 'volyume-bar-note')).toHaveLength(0);
  });

  test('by default the last action reads "Done" and is spoken "Done"', () => {
    const tree = render({ onStep: jest.fn(), onDone: jest.fn() });
    const done = one(byId(tree, 'volyume-bar-done'));
    expect(labelOf(done)).toBe('Done');
    expect(done.props.accessibilityLabel).toBe('Done');
  });
});

describe('KeyboardBar: Same as last', () => {
  test('with onSameAsLast a "Same as last" key sits between the steps and Next and calls it once; without, there is none', () => {
    const onSameAsLast = jest.fn();
    const onDone = jest.fn();
    const tree = render({ onStep: jest.fn(), onSameAsLast, onNext: jest.fn(), onDone });
    const key = one(byId(tree, 'volyume-bar-same-as-last'));
    expect(labelOf(key)).toBe('Same as last');
    expect(key.props.accessibilityLabel).toBe("Same as last workout's set");
    expect(key.props.accessibilityHint).toBe("Puts last workout's weight and reps in this set");
    const order = hosts(tree, (p) => typeof p.testID === 'string' && p.testID.startsWith('volyume-bar-')).map((n) => n.props.testID);
    expect(order).toEqual(['volyume-bar-step-down', 'volyume-bar-step-up', 'volyume-bar-same-as-last', 'volyume-bar-next', 'volyume-bar-done']);
    press(key);
    expect(onSameAsLast).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(byId(render({ onStep: jest.fn(), onDone: jest.fn() }), 'volyume-bar-same-as-last')).toHaveLength(0);
  });
});

describe('KeyboardBar look', () => {
  const ALL = ['volyume-bar-step-down', 'volyume-bar-step-up', 'volyume-bar-same-as-last', 'volyume-bar-next', 'volyume-bar-note', 'volyume-bar-ok', 'volyume-bar-done'];
  const full = () => render({ onStep: jest.fn(), onSameAsLast: jest.fn(), onNext: jest.fn(), onNote: jest.fn(), onDismiss: jest.fn(), onDone: jest.fn() });

  test('every key is a 48 dp button that sizes to its words: no glyphs, no fit-scaling', () => {
    const tree = full();
    ALL.forEach((id) => {
      const key = one(byId(tree, id));
      const s = flat(key.props.style);
      expect(s.minHeight).toBe(48);
      expect(s.flexShrink).toBe(0);
      expect(s.flexGrow).toBe(1);
      expect(key.props.accessibilityRole).toBe('button');
      expect(key.findAll((n) => n.type === 'Ionicons')).toHaveLength(0);
      key.findAll((n) => n.type === 'Text').forEach((t) => expect(t.props.adjustsFontSizeToFit).toBeUndefined());
    });
  });

  test('the keys are outlined (the control outline, 3:1) and the last action is the one filled ink key', () => {
    const tree = full();
    ALL.filter((id) => id !== 'volyume-bar-done').forEach((id) => {
      const s = flat(one(byId(tree, id)).props.style);
      expect(s.borderWidth).toBe(1);
      expect(s.borderColor).toBe(pv.color.outline);
      expect(s.backgroundColor).toBe(pv.color.paper);
      expect(s.borderRadius).toBe(pv.round.secondary);
    });
    const done = flat(one(byId(tree, 'volyume-bar-done')).props.style);
    expect(done.backgroundColor).toBe(pv.color.ink);
    expect(done.borderWidth).toBeUndefined();
  });

  test('the bar wraps rather than clipping, sits on the paper with a hairline above and the page side padding', () => {
    const s = flat(barOf(render({ onStep: jest.fn(), onDone: jest.fn() })).props.style);
    expect(s.flexDirection).toBe('row');
    expect(s.flexWrap).toBe('wrap');
    expect(s.borderTopWidth).toBe(1);
    expect(s.borderTopColor).toBe(pv.color.line);
    expect(s.backgroundColor).toBe(pv.color.paper);
    expect([16, 24]).toContain(s.paddingHorizontal);
  });

  test('paddingBottom is the scale step plus safeBottom: nothing extra by default, the given inset when passed', () => {
    expect(flat(barOf(render({ onStep: jest.fn(), onDone: jest.fn() })).props.style).paddingBottom).toBe(pv.space.sm);
    expect(flat(barOf(render({ safeBottom: 34, onStep: jest.fn(), onDone: jest.fn() })).props.style).paddingBottom).toBe(pv.space.sm + 34);
  });
});

describe('KeyboardBar source guard (tokens only)', () => {
  const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'KeyboardBar.js'), 'utf8');
  test('no hex or rgb literal', () => {
    expect(SRC).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(SRC).not.toMatch(/rgba?\(/);
  });
  test('no fontSize or fontWeight literal', () => {
    expect(SRC).not.toMatch(/fontSize\s*:/);
    expect(SRC).not.toMatch(/fontWeight\s*:/);
  });
  test('no em dash', () => {
    expect(SRC).not.toContain(String.fromCharCode(0x2014));
  });
});
