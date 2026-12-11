/**
 * F-021 (LOC-870), layout only. The Article 9 gate keeps every locked word, its
 * order and its fail-closed behaviour; what moved is where things sit:
 *   - Continue is in a fixed footer under the scroll area, disabled until the box
 *     is ticked, and says why while it is disabled ("Tick the box above to continue",
 *     a UI hint, not consent text);
 *   - the box is drawn beside its label inside a borderless panel;
 *   - the policy link and "What if I do not agree?" are hairline rows; the decline
 *     help keeps its paragraph, Sign out and Delete my account.
 *
 * F-021 (LOC-877, owner decision 11 Dec 2026, "consent page gets a summary and a back
 * arrow (wording unchanged)"): added a one-line summary above the locked text and a back
 * arrow. The arrow is NOT a way back into the app: there is no screen beneath the gate, so
 * it runs the existing sign-out (with its confirmation), the same exit as "What if I do not
 * agree?". Still not added: collapsible headings (hiding locked text needs its own ruling),
 * BackHandler or any navigation call (campaign5.firstUse pins the stack).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { ScrollView } from 'react-native';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0', nativeBuildVersion: '1' }));
jest.mock('../../lib/supabase', () => ({ getSupabaseClient: jest.fn(() => ({ from: jest.fn(), rpc: jest.fn() })) }));
jest.mock('../../lib/database', () => ({ isLocalDbEncrypted: () => true }));
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));
const mockSignOut = jest.fn();
jest.mock('../../hooks/useAccountActions', () => ({
  __esModule: true,
  default: () => ({ signingOut: false, deletingAccount: false, handleSignOut: mockSignOut, handleDeleteAccount: jest.fn() }),
}));
jest.mock('../../store/useAppStore', () => {
  const state = { user: { id: 'u1' }, healthConsentGranted: jest.fn(), accessibility: { reduceMotion: true } };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  return { __esModule: true, default: useAppStore };
});

const Article9ConsentScreen = require('../Article9ConsentScreen').default;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');

const REASON = 'Tick the box above to continue';
function mount() {
  let tree;
  act(() => { tree = create(<Article9ConsentScreen navigation={{ navigate: jest.fn() }} />); });
  return tree;
}
const json = (tree) => JSON.stringify(tree.toJSON());
const find = (tree, label) => tree.root.find((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');

test('Continue sits outside the scroll area, disabled with a visible reason until the box is ticked', () => {
  const tree = mount();
  const scroll = tree.root.findByType(ScrollView);
  expect(scroll.findAll((n) => n.props?.accessibilityLabel === 'Continue')).toHaveLength(0);
  const cont = find(tree, 'Continue');
  expect(cont.props.disabled).toBe(true);
  expect(json(tree)).toContain(REASON);
  // the reason is not inside the scrolling consent text
  expect(tree.root.findAll((n) => n.props?.testID === 'button-disabled-reason' && typeof n.type === 'string')).toHaveLength(1);

  act(() => { find(tree, 'I agree to Volyume using my health and nutrition data to coach me').props.onPress(); });
  expect(find(tree, 'Continue').props.disabled).toBe(false);
  expect(json(tree)).not.toContain(REASON);
});

test('the locked words and their order are untouched', () => {
  const tree = mount();
  const out = json(tree);
  const words = [
    'Health and nutrition data consent',
    'What Volyume looks at:',
    'What leaves your phone:',
    'What we never do with it:',
    'A safety check that runs in the background:',
    'Where it lives:',
    'I agree to Volyume using my health and nutrition data to coach me.',
    'You can withdraw this consent at any time in Settings',
    'Read the full privacy policy',
    'What if I do not agree?',
  ];
  let at = -1;
  for (const w of words) {
    const i = out.indexOf(w, at + 1);
    expect(i).toBeGreaterThan(at);
    at = i;
  }
});

test('the decline help keeps its paragraph, Sign out and Delete my account on shared buttons', () => {
  const tree = mount();
  expect(json(tree)).not.toContain('Delete my account');
  act(() => { find(tree, 'What if I do not agree?').props.onPress(); });
  const out = json(tree);
  expect(out).toContain('Without this consent, Volyume cannot process your health data');
  expect(find(tree, 'Sign out')).toBeTruthy();
  expect(find(tree, 'Delete my account')).toBeTruthy();
});

test('layout rules: the withdraw note follows the box, no back affordance, title on one line', () => {
  expect(SRC.indexOf('<ConsentCheckboxRow')).toBeLessThan(SRC.indexOf('styles.withdrawNote, live.withdrawNote]}>\n          You can withdraw'));
  expect(SRC).not.toMatch(/BackHandler|goBack|TouchableOpacity/);
  const line = SRC.split('\n').find((l) => l.includes('Health and nutrition data consent</Text>'));
  expect(line).toBeTruthy();
});

// F-021 (LOC-877): the summary and the back arrow.
test('a plain summary sits under the title and above the locked wording, and says nothing the text does not', () => {
  const out = json(mount());
  const summaryAt = out.indexOf('In short: this lets Volyume use your health and food logs to coach you');
  expect(summaryAt).toBeGreaterThan(out.indexOf('Health and nutrition data consent'));
  expect(summaryAt).toBeLessThan(out.indexOf('What Volyume looks at:'));
  expect(out).toContain('Your photo files stay on this phone unless you share or export them, nothing is sold, and you can withdraw at any time.');
});

test('the back arrow is the sign-out exit: it never records consent and never enters the app', () => {
  mockSignOut.mockClear();
  const tree = mount();
  const back = tree.root.find((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith('Back to sign in') && typeof n.props.onPress === 'function');
  act(() => { back.props.onPress(); });
  expect(mockSignOut).toHaveBeenCalledTimes(1);
  // Continue is still disabled and nothing was granted by tapping back.
  expect(find(tree, 'Continue').props.disabled).toBe(true);
  expect(SRC).not.toMatch(/BackHandler|goBack|navigation\??\.(goBack|pop|reset)/);
});
