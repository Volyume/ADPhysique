/**
 * SummaryRow (LOC-868): a trailing status sits beside the copy at normal text
 * and restacks under it from 1.3x, so a long word in the label ("Hamstrings"
 * beside "Holds your size") is never squeezed past its box (clip check at 360
 * wide and 2.0x text found it 13 px past before the restack).
 */
import { create, act } from 'react-test-renderer';
import { Dimensions, View, Text } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

const SummaryRow = require('../SummaryRow').default;

function renderAt(fontScale) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  try {
    let r;
    act(() => { r = create(<SummaryRow label="Hamstrings" detail="5 sets so far this week" trailing={<View testID="status"><Text>Holds your size</Text></View>} />); });
    return r;
  } finally { Dimensions.get = orig; }
}
describe('SummaryRow trailing status', () => {
  test('beside the copy at normal text', () => {
    const tree = renderAt(1);
    const status = tree.root.findByProps({ testID: 'status' });
    const label = tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children).includes('Hamstrings'))[0];
    // not inside the same column as the label
    expect(label.parent.parent === status.parent.parent || label.parent === status.parent).toBe(false);
  });

  test('under the copy from 1.3x text', () => {
    const tree = renderAt(2);
    const status = tree.root.findByProps({ testID: 'status' });
    const label = tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children).includes('Hamstrings'))[0];
    // the label's block and the status share one column
    let up = label; let shared = false;
    for (let i = 0; i < 6 && up; i += 1) { if (up === status.parent) { shared = true; break; } up = up.parent; }
    expect(shared).toBe(true);
  });
});
