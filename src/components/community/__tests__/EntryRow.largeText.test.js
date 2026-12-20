/**
 * Lane V (2026-12-20): a button at the end of an EntryRow ("Change gym") sits beside the words at normal text and
 * drops under them at large text, so it never squeezes or overlaps them. Behaviour test: where the trailing control
 * sits relative to the text, read from the row's own layout styles.
 */
import { create, act } from 'react-test-renderer';
import { Dimensions, Text as RNText } from 'react-native';
import EntryRow from '../EntryRow';

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

function mountAt(fontScale) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  let tree;
  try {
    act(() => {
      tree = create(<EntryRow first title="PureGym Motherwell" trailing={<RNText testID="trail">Change gym</RNText>} trailingActions />);
    });
  } finally { Dimensions.get = orig; }
  return tree;
}
const flat = (s) => (Array.isArray(s) ? Object.assign({}, ...s.map(flat)) : (s && typeof s === 'object' ? s : {}));
const inner = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'trail')[0]
  .parent.parent;

describe('EntryRow trailing button at large text', () => {
  test('normal text: the words and the button share a row', () => {
    const row = flat(inner(mountAt(1)).props.style);
    expect(row.flexDirection).toBe('row');
  });
  test('2.0x text: the button is stacked under the words', () => {
    const tree = mountAt(2);
    const col = tree.root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).flexDirection === 'column' && flat(n.props.style).alignItems === 'stretch');
    expect(col.length).toBeGreaterThan(0);
  });
});
