/**
 * Three smaller Community changes of LOC-742 Step 9, each behind the one
 * redesign flag (read through the theme):
 *
 *   1. Find people (2b finding, plan section 5): the gym door's requirement
 *      ("Add your gym") opens Edit profile with the gym picker already up, as
 *      the Hub's "Set gym" does. The other doors, and the old screen, are
 *      unchanged ("the fix doors all open Edit profile" is the defect).
 *   2. The group page (review item 34): the redesigned line never reads "0
 *      members"; the old line is kept while the flag is off.
 *   3. The Community rules contact address (LOC-800 sweep): the address has
 *      break points beside its dots, and its spoken label stays whole.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../hooks/useCommunityMe', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/community', () => ({
  doorsFor: jest.fn(),
  doorLine: jest.fn((door, count) => `${door.mode}-line-${count}`),
  doorZeroState: jest.fn((door) => `${door.mode}-zero`),
  findPeople: jest.fn(() => Promise.resolve({ people: [], cursor: null, count: 3 })),
  hasProfile: (me) => !!me?.profile?.handle,
  COMMUNITY_DISCIPLINE_LABELS: {},
}));

import { doorsFor } from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityFindPeopleScreen from '../CommunityFindPeopleScreen';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

async function flush() {
  await act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
}

const door = (mode, over = {}) => ({
  mode, label: mode, subtitle: '', available: false, requirement: `Add your ${mode}`, key: null, ...over,
});

async function openDoor(d) {
  doorsFor.mockReturnValue([d]);
  const navigation = { navigate: jest.fn() };
  let tree;
  await act(async () => { tree = create(<CommunityFindPeopleScreen navigation={navigation} route={{ params: {} }} />); });
  await flush();
  const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
  let row;
  await act(async () => { row = create(list.props.renderItem({ item: list.props.data[0] })); });
  const card = row.root.findAll((n) => typeof n.type === 'function' && typeof n.props?.onPress === 'function')[0];
  await act(async () => { card.props.onPress(); });
  return navigation;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRedesign = true;
  useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1', handle: 'rowan' } }, loading: false, error: null, refresh: jest.fn() });
});

describe('Find people: the gym door opens the gym picker', () => {
  test('redesign on: Edit profile with the gym picker up', async () => {
    const navigation = await openDoor(door('gym'));
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityEditProfile', { openGymPicker: true });
  });

  test('redesign on: the area door still opens Edit profile as it did', async () => {
    const navigation = await openDoor(door('area'));
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityEditProfile');
  });

  // LOC-871 (piece 14): the flag is on for good and the screen's legacy branch is gone, so the
  // gym door opens the picker whatever the theme says.
  test('the gym door opens the picker with no redesign conditional left in the screen', async () => {
    mockRedesign = false;
    const navigation = await openDoor(door('gym'));
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityEditProfile', { openGymPicker: true });
    expect(read('CommunityFindPeopleScreen.js')).not.toMatch(/t\.redesign/);
  });
});

describe('source guards', () => {
  test('the group page reads the redesigned line through the theme and keeps the old one for the flag off', () => {
    const src = read('CommunityGroupScreen.js');
    expect(src).toMatch(/groupLine\(group, !!t\.redesign\)/);
    expect(src).toMatch(/if \(redesign\) return groupAccessLine\(group\)/);
    // RE-POINTED (LOC-872, F-424): the plural comes from the shared helper.
    expect(src).toMatch(/\$\{n\} \$\{plural\(n, 'member'\)\} · \$\{access\}/);
    expect(src).not.toMatch(/REDESIGN_ENABLED/);
  });

  test('the rules contact address gets break points (the redesign branch, the legacy one is gone), and its label stays whole', () => {
    const src = read('CommunityRulesScreen.js');
    // Re-pinned 2026-12-20 (round 3): the address is a NavRow in the contact panel now, so the prop is `label`.
    expect(src).toMatch(/label=\{breakAtDots\(text\.contact\.address\)\}/);
    expect(src).toMatch(/accessibilityLabel=\{`Email \$\{text\.contact\.address\}`\}/);
    expect(src).not.toMatch(/REDESIGN_ENABLED/);
  });

  test('the breakAtDots shape the screen uses leaves the address text readable once the break points are removed', () => {
    const { breakAtDots } = require('../../lib/displayFormat');
    const shaped = breakAtDots('support@volyume.app');
    expect(shaped).not.toBe('support@volyume.app');
    expect(shaped.replace(/​/g, '')).toBe('support@volyume.app');
  });

  test('no Step 9 file reads the flag itself or imports the preview kit', () => {
    for (const rel of [
      'screens/CommunityHubScreen.js', 'screens/CommunityProfileScreen.js', 'screens/CommunityGroupScreen.js',
      'screens/CommunityFindPeopleScreen.js', 'screens/CommunityRulesScreen.js',
      'components/community/HubInboxRows.js', 'components/community/HubSegments.js',
      'components/community/CohortRow.js', 'components/community/GroupRow.js', 'components/community/PersonRow.js',
      'lib/community/hubDisplay.js',
    ]) {
      const src = fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
      expect(src).not.toMatch(/lib\/redesign/);
      expect(src).not.toMatch(/from\s+['"][^'"]*\/preview\//);
    }
  });

  test('the new components take colour and size from the tokens, never a literal', () => {
    for (const rel of ['components/community/HubInboxRows.js', 'components/community/HubSegments.js']) {
      const code = fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(code).not.toMatch(/\brgba?\(/);
      expect(code).not.toMatch(/\bfontSize\s*[:=]\s*\{?\s*\d/);
    }
  });
});
