/**
 * headerSide.test.js: a stack or sheet header's side padding has one source, the page token (LOC-975, D12).
 *
 * The first LOC-975 candidate made `t.screenPadding` and `usePageSide()` give the token (24, or 16 at 360 wide
 * and under) but left the header's own fallback at a fixed 16, so a bare BackHeader over `t.screenPadding`
 * content drew its back chevron 8 px left of the body, and about 20 screens were wrapped in `PageHeader` one at a
 * time to hide it. The fallback now follows the token, so no wrapper is needed.
 *
 * Fails before the fix: a bare BackHeader at 412 wide with the redesign on padded 16.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Dimensions, StyleSheet, View } from 'react-native';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));

let mockWidth = 412;
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => {
  const actual = jest.requireActual('../../hooks/useTheme');
  const { resolveTheme } = jest.requireActual('../../styles/theme');
  return { __esModule: true, ...actual, default: () => resolveTheme({ theme: 'light', redesign: mockRedesign, width: mockWidth }) };
});

import BackHeader from '../BackHeader';
import ModalHeader from '../ModalHeader';
import { PageHeader } from '../Page';
import { redesignTokens, spacing } from '../../styles/theme';

beforeEach(() => {
  const real = Dimensions.get.bind(Dimensions);
  jest.spyOn(Dimensions, 'get').mockImplementation((k) => (k === 'window' ? { width: mockWidth, height: 800, fontScale: 1, scale: 2 } : real(k)));
});
afterEach(() => { jest.restoreAllMocks(); });

const sideOf = (tree) => {
  const flat = tree.root.findAllByType(View).map((n) => StyleSheet.flatten(n.props.style)).find((s) => s && s.paddingHorizontal != null);
  return flat && flat.paddingHorizontal;
};
const mount = (el) => { let tree; act(() => { tree = create(el); }); return tree; };

describe('a bare stack or sheet header pads by the page token (redesign on)', () => {
  beforeEach(() => { mockRedesign = true; });
  test.each([[412, 24], [390, 24], [361, 24], [360, 16], [320, 16]])('BackHeader at %i wide pads %i, the token', (width, side) => {
    mockWidth = width;
    expect(sideOf(mount(<BackHeader title="Credits" />))).toBe(side);
    expect(side).toBe(redesignTokens.space.pageSide(width));
  });
  test('ModalHeader pads the token too', () => {
    mockWidth = 412;
    expect(sideOf(mount(<ModalHeader title="Filter" onClose={() => {}} />))).toBe(24);
  });
  test('inside a PageHeader it is the same number, so the wrapper is harmless', () => {
    mockWidth = 412;
    expect(sideOf(mount(<PageHeader><BackHeader title="Credits" /></PageHeader>))).toBe(24);
  });
});

describe('with the redesign off the old look keeps its fixed 16', () => {
  test('BackHeader pads spacing.lg at any width', () => {
    mockRedesign = false;
    mockWidth = 412;
    expect(sideOf(mount(<BackHeader title="Credits" />))).toBe(spacing.lg);
  });
});

describe('the header side is not given a number of its own', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../ScreenHeader.js'), 'utf8');
  test('StackHeader and SheetHeader read useStackHeaderSide, never a literal fallback', () => {
    expect(src).not.toMatch(/useHeaderSide\(\s*spacing\./);
    expect((src.match(/useStackHeaderSide\(\)/g) || []).length).toBe(2);
  });
});
