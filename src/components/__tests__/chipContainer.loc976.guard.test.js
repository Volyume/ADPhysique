/**
 * LOC-976 D8: no screen draws its own chip container.
 *
 * The History filter chips were passed a local style of `flexGrow: 1, flexBasis: '30%'`, which turned five chips into
 * outlined boxes in a 3 + 2 grid: a container the kit does not draw (a chip is the shared Chip at its own width and
 * wraps to a new line when a line is full). The render check of LOC-881 (pass 2) counted it as D8. This guard reads every
 * source file: a style handed to a `<Chip` element must not set the grow, basis or percentage width that makes a grid of
 * boxes. (`flex: 1` equal thirds on a three-chip row and a fixed `minWidth` are not grids and stay allowed.)
 * It also pins the label scaling AT THE PRODUCER: under the redesign the shared Chip caps its label at the reading value
 * (2.0), as the approved kit's `label` role does, so every Chip caller scales with the page and no call site passes its
 * own cap. (The first fix passed the cap on the History chips only; every other caller stayed at the 1.3 chrome cap.)
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'light' }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const Chip = require('../Chip').default;
const { fontScaleCaps } = require('../../styles/theme');

const SRC = path.join(__dirname, '..', '..');

function sourceFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.js$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Every `style={...}` expression inside a `<Chip ...>` opening tag of a file. */
function chipStyleRefs(source) {
  const refs = [];
  for (const m of source.matchAll(/<Chip\b([\s\S]*?)(?:\/>|>)/g)) {
    const style = /\bstyle=\{([^}]*)\}/.exec(m[1]);
    if (style) refs.push(style[1].trim());
  }
  return refs;
}

/** The body of `styles.<key>` (or a StyleSheet key) in the file. */
function styleBody(source, key) {
  const m = new RegExp(`\\b${key}:\\s*\\{([^}]*)\\}`).exec(source);
  return m ? m[1] : '';
}

const GRID = /flexGrow|flexBasis|width:\s*'\d+%'/;

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('no chip container style makes a grid of boxes', () => {
  const files = sourceFiles(SRC);
  const withChips = files.filter((f) => /<Chip\b/.test(fs.readFileSync(f, 'utf8')));

  test('the scan found the Chip callers', () => {
    expect(withChips.length).toBeGreaterThan(10);
  });

  test.each(withChips.map((f) => [path.relative(SRC, f), f]))('%s', (_rel, file) => {
    const source = fs.readFileSync(file, 'utf8');
    for (const ref of chipStyleRefs(source)) {
      for (const [, key] of ref.matchAll(/styles\.(\w+)/g)) {
        expect(styleBody(source, key)).not.toMatch(GRID);
      }
      expect(ref).not.toMatch(GRID);
    }
  });

  test('History has no local chip style at all and passes no cap of its own: the producer carries it', () => {
    const history = fs.readFileSync(path.join(SRC, 'screens', 'WorkoutHistoryScreen.js'), 'utf8');
    expect(chipStyleRefs(history)).toEqual([]);
    expect(history).not.toMatch(/filterChip/);
    expect(history).not.toMatch(/<Chip[^>]*maxFontSizeMultiplier/);
  });

  test('no Chip caller passes a numeric text-scale cap (the cap is the producer\'s)', () => {
    for (const file of withChips) {
      const source = fs.readFileSync(file, 'utf8');
      for (const m of source.matchAll(/<Chip\b([\s\S]*?)(?:\/>|>)/g)) {
        expect(m[1]).not.toMatch(/maxFontSizeMultiplier=\{[\d.]+\}/);
      }
    }
  });

  test('the producer: a redesign Chip label scales to the reading cap (2.0), the legacy one now does too (LOC-1024, F-310), and a caller may still pass its own', () => {
    const labelOf = (el) => {
      let t;
      act(() => { t = create(el); });
      return t.root.findAllByType(Text).find((n) => n.props.children === 'Cut');
    };
    mockRedesign = true;
    expect(labelOf(<Chip label="Cut" onPress={() => {}} />).props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
    expect(fontScaleCaps.reading).toBe(2);
    expect(labelOf(<Chip label="Cut" onPress={() => {}} maxFontSizeMultiplier={1.15} />).props.maxFontSizeMultiplier).toBe(1.15);
    mockRedesign = false;
    expect(labelOf(<Chip label="Cut" onPress={() => {}} />).props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
    mockRedesign = true;
  });

  test('the guard itself catches the defect it was written for', () => {
    const bad = "<Chip label=\"All\" style={styles.filterChip} />\nfilterChip: { flexGrow: 1, flexBasis: '30%' },";
    const refs = chipStyleRefs(bad);
    expect(refs).toEqual(['styles.filterChip']);
    expect(styleBody(bad, 'filterChip')).toMatch(GRID);
  });
});
