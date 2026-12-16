/**
 * BlockReflectionScreen.units.guard.test.js
 *
 * Campaign 24 Wave A, WAVE-A-FINDINGS.md UNIT_DEFECT (:66, :262, :341): three
 * tonnage/volume figures (the block narrative line, the "Total lifted" stat
 * tile, and the "Best session" volume) hard-coded the string ` kg` even
 * though `units` is read from the store and used correctly for PR values on
 * the same screen (:309). Confirms the fix against a real render with an lbs
 * fixture, following the render-harness convention already established for
 * this screen in BlockReflectionScreen.loadState.test.js.
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' }, units: 'lbs' })),
}));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/Button', () => {
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress }) => (
    <TouchableOpacity accessibilityLabel={title} onPress={onPress}>
      <Text>{title}</Text>
    </TouchableOpacity>
  );
});
jest.mock('../../lib/database', () => ({ getBlockReflectionData: jest.fn() }));

import { getBlockReflectionData } from '../../lib/database';
import BlockReflectionScreen from '../BlockReflectionScreen';

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function render() {
  let tree;
  const parent = { navigate: jest.fn() };
  const navigation = { navigate: jest.fn(), getParent: () => parent };
  await act(async () => {
    tree = create(
      <BlockReflectionScreen
        navigation={navigation}
        route={{ params: { mesocycleId: 'm1' } }}
      />,
    );
  });
  await flush();
  return tree;
}

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('BlockReflectionScreen tonnage/volume figures respect the store unit (lbs fixture)', () => {
  // LOC-1115: the first mount of the screen pays its one-off cold cost (module graph, first render). Pay it here, in
  // the hook's own 30 s budget, so no test's 5 s budget carries it on a loaded machine.
  beforeAll(async () => {
    getBlockReflectionData.mockResolvedValue({ meso: { name: 'Warm-up', plannedWeeks: 1 }, narrative: [], prs: [] });
    await render();
  }, 30000);

  beforeEach(() => {
    jest.clearAllMocks();
    getBlockReflectionData.mockResolvedValue({
      meso: { name: 'Hypertrophy block', plannedWeeks: 6 },
      startDate: Date.UTC(2026, 5, 1),
      endDate: Date.UTC(2026, 6, 12),
      totalSessions: 18,
      totalSets: 240,
      tonnage: 42000,
      tonnageDelta: 8,
      avgDuration: 55,
      prs: [
        { exerciseName: 'Barbell bench press', recordType: '1rm_estimate', value: 100 },
      ],
      bestSession: { volume: 5000, startedAt: Date.UTC(2026, 5, 15) },
      narrative: [],
    });
  });

  test('the "Total weight lifted" stat tile shows lbs, never kg, for an lbs user', async () => {
    const tree = await render();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('92,594\u00a0lb');
    expect(text).not.toContain('42,000\u00a0kg');
  });

  // RE-POINTED (LOC-868, F-245): the narrative used to carry its own tonnage
  // sentence ("42,000 lbs lifted in total"), which restated the "Total weight
  // lifted" stat. The sentence is gone, so the unit rule is pinned where the
  // figure now lives (above) and by the narrative no longer printing a second,
  // separately formatted copy of it.
  test('the narrative no longer carries a second tonnage figure (only the stat does)', async () => {
    const tree = await render();
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('lifted in total');
    expect(text.match(/92,594/g) || []).toHaveLength(1);
  });

  test('the "Best session" volume shows lbs, never kg, for an lbs user', async () => {
    const tree = await render();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('11,023\u00a0lb');
    expect(text).not.toContain('5,000\u00a0kg');
  });
});
