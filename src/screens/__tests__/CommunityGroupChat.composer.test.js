/**
 * The message field sits at the bottom of a chat (LOC-742 Step 9; review item
 * 35: "The group chat's message field is drawn at the top, under 'No messages
 * yet'. Put it at the bottom."). Pinned for the group chat and the person to
 * person conversation, with the redesign palette on and off:
 *
 *  - an EMPTY thread: the "No messages yet" line is the list's empty state and
 *    the composer is a sibling AFTER the list, never inside it, so an empty
 *    list cannot carry the field up to the top;
 *  - a thread with messages: the same order;
 *  - the list is inverted (newest at the bottom, next to the field) and the
 *    composer is the last thing the keyboard-avoiding view holds;
 *  - source guard: neither screen puts the composer in a list header or empty
 *    component.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/community/ReportSheet', () => () => null);
jest.mock('../../lib/community', () => ({
  getGroup: jest.fn(),
  loadGroupMessages: jest.fn(),
  sendGroupMessage: jest.fn(),
  deleteGroupMessage: jest.fn(),
  markGroupRead: jest.fn(() => Promise.resolve({})),
  GROUP_MESSAGE_MAX: 1000,
  GROUP_CHAT_PAGE_SIZE: 30,
}));

import { getGroup, loadGroupMessages } from '../../lib/community';
import CommunityGroupChatScreen from '../CommunityGroupChatScreen';
import KeyboardAvoid from '../../components/KeyboardAvoid';

const SRC = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

async function flush() {
  await act(async () => {
    for (let i = 0; i < 15; i += 1) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
  });
}

async function mount(messages) {
  loadGroupMessages.mockResolvedValue({ messages, cursor: null });
  getGroup.mockResolvedValue({ name: 'Iron', myRole: 'member' });
  let tree = null;
  await act(async () => {
    tree = create(<CommunityGroupChatScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} route={{ params: { id: 'grp1', name: 'Iron' } }} />);
  });
  await flush();
  return tree;
}

const msg = (n) => ({
  id: `g${n}`, sender_id: 'u2', mine: false, body: `msg ${n}`, author: { display_name: 'Priya K' },
  created_at: new Date(Date.UTC(2026, 9, 1, 10, n)).toISOString(),
});

/** Document order of every node, so "after" can be asked of the tree. */
const order = (tree) => {
  const all = [];
  const walk = (inst) => { all.push(inst); (inst.children || []).forEach((c) => typeof c !== 'string' && walk(c)); };
  walk(tree.root);
  return all;
};

describe.each([['redesign on', true], ['redesign off', false]])('the group chat message field (%s)', (_name, on) => {
  beforeEach(() => { mockRedesign = on; jest.clearAllMocks(); });

  test('an empty thread: the quiet empty state sits above the field, outside any list (B-audit: left-aligned title and one muted line)', async () => {
    const tree = await mount([]);
    const all = order(tree);
    // The empty state is drawn beside, not inside, the inverted list (which would flip it).
    expect(all.find((n) => n.type === 'FlatList')).toBeUndefined();
    const field = all.find((n) => n.props?.placeholder === 'Write to the group');
    expect(field).toBeTruthy();
    const json = JSON.stringify(tree.toJSON());
    expect(json).toContain('No messages yet');
    expect(json).toContain('Say hello to the group.');
    const title = all.find((n) => n.type === 'Text' && JSON.stringify(n.children) === JSON.stringify(['No messages yet']));
    expect(title).toBeTruthy();
    expect(all.indexOf(field)).toBeGreaterThan(all.indexOf(title));
    // The empty state holds no field.
    const emptyHost = all.find((n) => n.type === 'Text' && JSON.stringify(n.children) === JSON.stringify(['Say hello to the group.']));
    expect(emptyHost.findAll((n) => n.props?.placeholder)).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  test('with messages: the same order, and the thread is inverted so the newest sits next to the field', async () => {
    const tree = await mount([msg(2), msg(1)]);
    const all = order(tree);
    const list = all.find((n) => n.type === 'FlatList');
    const field = all.find((n) => n.props?.placeholder === 'Write to the group');
    expect(list.props.inverted).toBe(true);
    expect(all.indexOf(field)).toBeGreaterThan(all.indexOf(list));
    act(() => { tree.unmount(); });
  });

  test('the field is the last thing the keyboard-avoiding view holds', async () => {
    const tree = await mount([]);
    const kav = order(tree).find((n) => n.type === KeyboardAvoid);
    expect(kav).toBeTruthy();
    const kids = kav.children.filter((c) => typeof c !== 'string');
    const last = kids[kids.length - 1];
    expect(last.findAll((n) => n.props?.placeholder === 'Write to the group').length).toBeGreaterThan(0);
    act(() => { tree.unmount(); });
  });
});

describe('source guard: no chat screen puts its composer in a list slot', () => {
  test.each(['screens/CommunityGroupChatScreen.js', 'screens/CommunityConversationScreen.js'])('%s', (rel) => {
    const src = read(path.join('..', rel));
    const list = src.indexOf('inverted');
    const composer = src.indexOf('<MessageComposer');
    expect(list).toBeGreaterThan(-1);
    expect(composer).toBeGreaterThan(list);
    // The slots a list draws above, below or instead of its rows.
    for (const slot of ['ListHeaderComponent', 'ListEmptyComponent', 'ListFooterComponent']) {
      const at = src.indexOf(`${slot}={`);
      if (at === -1) continue;
      const block = src.slice(at, src.indexOf('renderItem', at) > at ? src.indexOf('renderItem', at) : at + 400);
      expect(block).not.toContain('MessageComposer');
    }
  });
});
