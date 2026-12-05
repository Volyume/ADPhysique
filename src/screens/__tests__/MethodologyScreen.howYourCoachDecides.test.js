/**
 * LOC-866 (LOC-855 piece 9), register rows F-138 and F-122 (the Methodology half).
 *
 * Pins, against the REAL screen and the real shared CollapsibleSection:
 *  - F-138: the page is "How your coach decides" (the title wraps whole through the
 *    shared header, it is never cut to "How Precision Coaching.."), and the brand
 *    term "Precision Coaching" is gone from everything the reader sees;
 *  - F-138: the intro is one short sentence that does not repeat the first section;
 *  - the safety facts are unchanged: the 30 calories per kilogram of lean mass floor
 *    and the "fixed minimum" sentence are still there, and no absolute floor figure;
 *  - the first section opens by default, and `source` still picks the section
 *    (held_decisions opens "Why some things stay the same", the source F-122 wires);
 *  - each section row is a named button that carries its expanded state;
 *  - the methodology_opened event still fires with its source.
 * Each test is written to fail against the screen it replaces.
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('../../components/BackHeader', () => ({ title }) => {
  const React = require('react');
  const { Text } = require('react-native');
  return React.createElement(Text, { accessibilityRole: 'header' }, `HEADER:${title}`);
});
jest.mock('../../store/useAppStore', () => {
  const useAppStore = jest.fn();
  useAppStore.getState = () => ({ user: { id: 'u1' } });
  return { __esModule: true, default: useAppStore };
});
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

import useAppStore from '../../store/useAppStore';
import { track } from '../../lib/engineTelemetry';
import MethodologyScreen from '../MethodologyScreen';

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

// Text keeps a figure and its unit together with a no-break space: compare as plain spaces.
const plain = (s) => s.replace(/\u00a0/g, ' ');

function mount(source) {
  useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, accessibility: {} }));
  let tree;
  act(() => { tree = create(<MethodologyScreen route={source ? { params: { source } } : undefined} />); });
  return tree;
}

function sectionHeaders(tree) {
  return tree.root.findAll((n) => typeof n.type !== 'string'
    && typeof n.props.accessibilityLabel === 'string'
    && n.props.accessibilityState && 'expanded' in n.props.accessibilityState
    && typeof n.props.onPress === 'function');
}

describe('Methodology (F-138)', () => {
  test('the page is "How your coach decides" and never names the brand term', () => {
    const text = plain(flattenText(mount().toJSON()));
    expect(text).toContain('HEADER:How your coach decides');
    expect(text).not.toMatch(/Precision Coaching/);
  });

  test('the intro is one sentence and does not repeat the first section', () => {
    const text = plain(flattenText(mount().toJSON()));
    expect(text).toContain('How your coach reads your week and decides what changes, what stays the same, and why.');
    // The old intro listed the inputs (the first section's job).
    expect(text).not.toMatch(/morning-weight trend, your food data/);
  });

  test('every safety fact is kept as it was', () => {
    // Every section open, so the whole copy is on screen.
    const tree = mount();
    sectionHeaders(tree).forEach((h) => { if (!h.props.accessibilityState.expanded) act(() => { h.props.onPress(); }); });
    const text = plain(flattenText(tree.toJSON())).replace(/\s+/g, ' ');
    expect(text).toContain('30 calories per kilogram of lean mass a day');
    expect(text).toContain('There is also a fixed minimum below which your coach never suggests cutting, whatever the maths says.');
    expect(text).toContain('removing up to 2 sets or adding up to 3 sets per muscle each week');
    expect(text).not.toMatch(/\b1[,.]?[25]00\b/);
  });

  test('the first section is open by default and the rest are closed', () => {
    const headers = sectionHeaders(mount());
    const states = [...new Set(headers.map((h) => h.props.accessibilityLabel))].map((label) => (
      headers.find((h) => h.props.accessibilityLabel === label).props.accessibilityState.expanded
    ));
    expect(states).toHaveLength(7);
    expect(states[0]).toBe(true);
    expect(states.slice(1).every((e) => e === false)).toBe(true);
  });

  test('each section row is a named button that carries its expanded state', () => {
    const headers = sectionHeaders(mount());
    expect(headers.length).toBeGreaterThanOrEqual(7);
    expect(headers.every((h) => typeof h.props.accessibilityLabel === 'string' && h.props.accessibilityLabel.length > 0)).toBe(true);
    expect(headers.some((h) => h.props.accessibilityLabel === 'What your coach reads')).toBe(true);
  });
});

describe('Methodology entry points (F-122)', () => {
  test('source held_decisions opens "Why some things stay the same"', () => {
    const headers = sectionHeaders(mount('held_decisions'));
    const open = headers.filter((h) => h.props.accessibilityState.expanded).map((h) => h.props.accessibilityLabel);
    expect([...new Set(open)]).toEqual(['Why some things stay the same']);
  });

  test('the opened event still carries its source', () => {
    track.mockClear();
    mount('held_decisions');
    expect(track).toHaveBeenCalledWith('u1', 'methodology_opened', { source: 'held_decisions' });
  });
});
