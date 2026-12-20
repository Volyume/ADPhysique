/**
 * LOC-1024 (LOC-855 piece 20b, p12; register F-359): the in-app appeal route.
 *
 * Pins: the screen is registered in the Community stack; the Hub notice for a restricted or
 * suspended account and the rules screen's contact section both open it; the screen shows the
 * decision and reason the account already holds; the appeal opens a message to the published
 * contact address with that decision and a template filled in; no new table, column or
 * function is touched, and the word the Community privacy guard forbids stays out of the code.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/community', () => ({
  COMMUNITY_RULES_VERSION: 3,
  acceptRules: jest.fn(),
  loadMe: jest.fn(() => Promise.resolve(null)),
  rulesTextBehindServer: jest.fn(() => false),
  myStatus: jest.fn(),
  isModeratedStatus: (s) => s === 'restricted' || s === 'suspended',
  REPORT_REASONS: { harassment: 'Harassment or bullying' },
}));
jest.mock('../../lib/community/trainingConsistency', () => ({ publishConsistency: jest.fn() }));

import { Linking } from 'react-native';
import { myStatus } from '../../lib/community';
import CommunityAppealScreen, { appealBody, appealUrl, COMMUNITY_APPEAL_TEXT } from '../CommunityAppealScreen';

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const textOf = (n) => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(textOf).join('') : n?.children ? textOf(n.children) : '');

async function mount() {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  let tree;
  await act(async () => { tree = create(<CommunityAppealScreen navigation={navigation} />); });
  await flush();
  return { tree, navigation, text: textOf(tree.toJSON()) };
}

describe('the appeal screen', () => {
  beforeEach(() => { jest.spyOn(Linking, 'openURL').mockResolvedValue(true); });
  afterEach(() => jest.restoreAllMocks());

  test('a restricted account sees the decision and the reason it already holds', async () => {
    myStatus.mockResolvedValue({ status: 'restricted', reason_class: 'harassment', since: null });
    const { text } = await mount();
    expect(text).toContain('Some of your Community access is restricted.');
    expect(text).toContain('Reason given: Harassment or bullying.');
    expect(text).toContain(COMMUNITY_APPEAL_TEXT.title);
  });

  test('an account with nothing on it says so and still offers the route for a removed post', async () => {
    myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
    const { text } = await mount();
    expect(text).toContain('Nothing on your Community account is restricted right now.');
    expect(text).toContain(COMMUNITY_APPEAL_TEXT.action);
  });

  test('"Write your appeal" opens a message to the published address with the decision and a template', async () => {
    myStatus.mockResolvedValue({ status: 'suspended', reason_class: 'harassment', since: null });
    const { tree } = await mount();
    const btn = tree.root.findAll((n) => n.props?.accessibilityLabel === COMMUNITY_APPEAL_TEXT.action && typeof n.props.onPress === 'function')[0];
    await act(async () => { btn.props.onPress(); });
    const url = Linking.openURL.mock.calls[0][0];
    expect(url.startsWith('mailto:support@volyume.app?subject=')).toBe(true);
    const body = decodeURIComponent(url.split('body=')[1]);
    expect(body).toContain('Decision on my account: suspended.');
    expect(body).toContain('Harassment or bullying');
    expect(body).toContain('What happened:');
    expect(body).toContain('Why I think the decision should change:');
  });

  // Review (LOC-1024): with no mail app the button used to do nothing and say nothing. Fails on 63a2c1a3b.
  test('with no mail app the person is told, and pointed to the address under the button', async () => {
    myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
    Linking.openURL.mockRejectedValue(new Error('no handler'));
    const { tree } = await mount();
    const btn = tree.root.findAll((n) => n.props?.accessibilityLabel === COMMUNITY_APPEAL_TEXT.action && typeof n.props.onPress === 'function')[0];
    await act(async () => { await btn.props.onPress(); });
    expect(mockToastShow).toHaveBeenCalledWith(
      'Could not open your mail app. You can write to support@volyume.app instead.',
      { variant: 'error' },
    );
  });

  test('the body and url builders hold without a status read (offline)', () => {
    expect(appealBody(null)).toContain('What happened:');
    expect(appealBody(null)).not.toContain('Decision on my account');
    expect(appealUrl('support@volyume.app', null)).toMatch(/^mailto:support@volyume\.app\?subject=Community%20decision%20appeal/);
  });

  test('the rules link goes to the rules screen', async () => {
    myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
    const { tree, navigation } = await mount();
    const btn = tree.root.findAll((n) => n.props?.accessibilityLabel === COMMUNITY_APPEAL_TEXT.rules && typeof n.props.onPress === 'function')[0];
    await act(async () => { btn.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityRules');
  });
});

describe('the route is reachable and adds no backend', () => {
  test('registered in the Community stack', () => {
    const nav = read('navigation', 'RootNavigator.js');
    expect(nav).toMatch(/CommunityAppealScreen = lazyScreen\(\(\) => require\('\.\.\/screens\/CommunityAppealScreen'\)\.default\)/);
    expect(nav).toMatch(/<Stack\.Screen name="CommunityAppeal" component=\{CommunityAppealScreen\}/);
  });

  test('the Hub restriction notice and the rules contact section both open it', () => {
    expect(read('screens', 'CommunityHubScreen.js')).toMatch(/navigation\.navigate\('CommunityAppeal'\)/);
    expect(read('screens', 'CommunityRulesScreen.js')).toMatch(/navigate\?\.\('CommunityAppeal'\)/);
  });

  test('no function call or table is added: only the status read the Hub already makes', () => {
    const src = read('screens', 'CommunityAppealScreen.js');
    expect(src).not.toMatch(/callCommunity|supabase|\.rpc\(|insertInto|from\('/);
    expect(src).toMatch(/myStatus/);
  });

  test('the Community privacy guard\'s forbidden words stay out of the code', () => {
    const code = read('screens', 'CommunityAppealScreen.js').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toMatch(/\bemail\b/i);
    expect(code).not.toMatch(/\bcalories\b|\bkcal\b/i);
  });
});

// Usability round one, R2-7 (2026-12-20): the address is the row's own second line (never broken inside by a title's wrap),
// the spoken name keeps the whole sentence, and "Write your appeal" sits one section gap under its paragraph.
describe('R2-7: the appeal screen layout', () => {
  beforeEach(() => { jest.spyOn(Linking, 'openURL').mockResolvedValue(true); });
  afterEach(() => jest.restoreAllMocks());

  test('the address is the subtitle of a "Write to us" row, and the spoken label names the address', async () => {
    myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
    const { tree } = await mount();
    const row = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Write to support@volyume.app' && typeof n.props.onPress === 'function')[0];
    expect(row).toBeDefined();
    const text = textOf(tree.toJSON());
    expect(text).toContain('Write to us');
    // A word joiner after each dot stops Text from giving the address a break point (displayFormat.breakAtDots).
    expect(text.replace(/\u2060/g, '')).toContain('support@volyume.app');
    expect(text).not.toContain('\u200b');
    expect(text).toContain('support@volyume.\u2060app');
    expect(text).not.toContain('Write to support@volyume.app');
    await act(async () => { row.props.onPress(); });
    expect(Linking.openURL).toHaveBeenCalledWith('mailto:support@volyume.app');
  });

  test('"Write your appeal" has a 8 dp lead of its own on top of the body gap, so it sits a section gap under the paragraph', async () => {
    myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
    const { tree } = await mount();
    const btn = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === COMMUNITY_APPEAL_TEXT.action)[0];
    let n = btn.parent;
    let lead = null;
    while (n && lead == null) {
      const st = Object.assign({}, ...[].concat(n.props?.style).flat(Infinity).filter(Boolean));
      if (st.marginTop != null) lead = st.marginTop;
      n = n.parent;
    }
    expect(lead).toBe(8);
  });
});
