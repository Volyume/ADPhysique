/**
 * F-021 (LOC-870), layout only. The Article 9 gate keeps every locked word, its
 * order and its fail-closed behaviour; what moved is where things sit:
 *   - the act of agreeing is in a fixed footer under the scroll area;
 *   - the policy link and "What if I do not agree?" are hairline rows; the decline
 *     help keeps its paragraph, Sign out and Delete my account.
 *
 * F-021 (LOC-877, owner decision 11 Dec 2026, "consent page gets a summary and a back
 * arrow (wording unchanged)"): added a one-line summary above the locked text and a back
 * arrow. The arrow is NOT a way back into the app: there is no screen beneath the gate, so
 * it runs the existing sign-out (with its confirmation), the same exit as "What if I do not
 * agree?". Still not added: collapsible headings (hiding locked text needs its own ruling),
 * BackHandler or any navigation call (campaign5.firstUse pins the stack).
 *
 * D257 (founder ruling 2026-12-23, seen on the emulator pass): "I don't think I want a tick
 * box and forcing users to scroll down and find it [...] can't we have it so they can click
 * Continue if they agree, without forcing them to scroll down and find the box to allow the
 * button?" The tick box and the disabled "Continue" (with its "Tick the box above to
 * continue" hint) are gone. The agreement sentence, word for word, sits in the fixed footer
 * above one button, "Agree and continue": always on screen, enabled from the start. The tap
 * on that button is the explicit act of consent, which is why it says "Agree" and not just
 * "Continue". Nothing is recorded before the tap, once per tap, and there is still no other
 * way into the app. The tests below that used to pin the tick box now pin exactly that.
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
const mockRpc = jest.fn();
const mockUpsert = jest.fn();
jest.mock('../../lib/supabase', () => ({
  getSupabaseClient: jest.fn(() => ({ from: jest.fn(() => ({ upsert: mockUpsert })), rpc: mockRpc })),
}));
jest.mock('../../lib/database', () => ({ isLocalDbEncrypted: () => true }));
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));
// What the screen kicks off after consent is recorded; neither is what these tests are about.
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/sync', () => ({ syncAll: jest.fn(() => Promise.resolve()) }));
const mockSignOut = jest.fn();
jest.mock('../../hooks/useAccountActions', () => ({
  __esModule: true,
  default: () => ({ signingOut: false, deletingAccount: false, handleSignOut: mockSignOut, handleDeleteAccount: jest.fn() }),
}));
const mockGranted = jest.fn();
jest.mock('../../store/useAppStore', () => {
  const state = { user: { id: 'u1' }, healthConsentGranted: (...a) => mockGranted(...a), accessibility: { reduceMotion: true } };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  return { __esModule: true, default: useAppStore };
});

const Article9ConsentScreen = require('../Article9ConsentScreen').default;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');

const SENTENCE = 'I agree to Volyume using my health and nutrition data to coach me.';
const AGREE = `Agree and continue. ${SENTENCE}`;
function mount() {
  let tree;
  act(() => { tree = create(<Article9ConsentScreen navigation={{ navigate: jest.fn() }} />); });
  return tree;
}
const json = (tree) => JSON.stringify(tree.toJSON());
// every piece of visible text under a node (host elements only, so nothing is counted twice)
const strings = (inst) => inst.findAll((n) => typeof n.type === 'string').flatMap((n) => n.children.filter((c) => typeof c === 'string'));
const find = (tree, label) => tree.root.find((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');

beforeEach(() => {
  mockRpc.mockReset().mockResolvedValue({ error: null });
  mockUpsert.mockReset().mockResolvedValue({ error: null });
  mockGranted.mockClear();
  mockSignOut.mockClear();
});

test('the agreement and its button sit outside the scroll area, ready from the start, with nothing to find first (D257)', () => {
  const tree = mount();
  const scroll = tree.root.findByType(ScrollView);
  // neither the button nor the sentence is inside the scrolling consent text
  expect(scroll.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Agree and continue'))).toHaveLength(0);
  expect(strings(scroll)).not.toContain(SENTENCE);
  // the button is enabled without any earlier step, and no "do this first" hint is drawn
  const agree = find(tree, AGREE);
  expect(agree.props.disabled).toBeFalsy();
  expect(tree.root.findAll((n) => n.props?.testID === 'button-disabled-reason')).toHaveLength(0);
  expect(json(tree)).not.toContain('Tick the box');
  // no tick box anywhere, and no bare "Continue"
  expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'checkbox')).toHaveLength(0);
  expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Continue')).toHaveLength(0);
  // the sentence is on screen once, and the button's visible words say "Agree"
  expect(strings(tree.root).filter((t) => t === SENTENCE)).toHaveLength(1);
  expect(strings(tree.root)).toContain('Agree and continue');
});

test('a screen-reader user who lands on the button hears what they are agreeing to', () => {
  const agree = find(mount(), AGREE);
  expect(agree.props.accessibilityLabel).toContain(SENTENCE);
});

test('the locked words and their order are untouched; the agreement sentence now closes the screen, above its button', () => {
  const tree = mount();
  const out = json(tree);
  const words = [
    'Health and nutrition data consent',
    'What Volyume looks at:',
    'What leaves your phone:',
    'What we never do with it:',
    'A safety check that runs in the background:',
    'Where it lives:',
    'You can withdraw this consent at any time in Settings',
    'Read the full privacy policy',
    'What if I do not agree?',
    SENTENCE,
    'Agree and continue',
  ];
  let at = -1;
  for (const w of words) {
    const i = out.indexOf(w, at + 1);
    expect(i).toBeGreaterThan(at);
    at = i;
  }
});

test('nothing is recorded until the tap: not on mount, not by reading on, not by opening the decline help', async () => {
  const navigate = jest.fn();
  let tree;
  act(() => { tree = create(<Article9ConsentScreen navigation={{ navigate }} />); });
  await act(async () => { await Promise.resolve(); });
  act(() => { find(tree, 'Read the full privacy policy').props.onPress(); });
  act(() => { find(tree, 'What if I do not agree?').props.onPress(); });
  await act(async () => { await Promise.resolve(); });
  expect(navigate).toHaveBeenCalledWith('PrivacyPolicy');
  expect(mockRpc).not.toHaveBeenCalled();
  expect(mockUpsert).not.toHaveBeenCalled();
  expect(mockGranted).not.toHaveBeenCalled();
});

test('one tap on "Agree and continue" records consent once and opens the app', async () => {
  const tree = mount();
  await act(async () => { find(tree, AGREE).props.onPress(); });
  await act(async () => { await Promise.resolve(); });
  expect(mockRpc).toHaveBeenCalledTimes(1);
  expect(mockRpc).toHaveBeenCalledWith('record_health_consent', expect.objectContaining({ _granted: true }));
  expect(mockGranted).toHaveBeenCalledTimes(1);
});

test('a second tap while the first is saving does not record twice', async () => {
  let release;
  mockRpc.mockReset().mockImplementation(() => new Promise((resolve) => { release = () => resolve({ error: null }); }));
  const tree = mount();
  await act(async () => { find(tree, AGREE).props.onPress(); });
  // saving: the button says so and is not pressable a second time
  const saving = tree.root.find((n) => n.props?.accessibilityLabel === 'Saving' && 'disabled' in n.props);
  expect(saving.props.disabled).toBe(true);
  await act(async () => { saving.props.onPress?.(); });
  expect(mockRpc).toHaveBeenCalledTimes(1);
  await act(async () => { release(); });
  await act(async () => { await Promise.resolve(); });
  expect(mockRpc).toHaveBeenCalledTimes(1);
  expect(mockGranted).toHaveBeenCalledTimes(1);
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

test('layout rules: the withdraw note is in the consent text, the agreement is under it in the footer, no back affordance, title on one line', () => {
  const scrollEnd = SRC.indexOf('</ScrollView>');
  const note = SRC.indexOf('styles.withdrawNote, live.withdrawNote]}>\n          You can withdraw');
  const sentence = SRC.indexOf('styles.agreement, live.agreement]}>');
  expect(note).toBeGreaterThan(-1);
  expect(note).toBeLessThan(scrollEnd);
  expect(sentence).toBeGreaterThan(scrollEnd);
  expect(SRC.indexOf('title="Agree and continue"')).toBeGreaterThan(sentence);
  expect(SRC).not.toMatch(/ConsentCheckboxRow|setAgreed/);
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

test('the back arrow is the sign-out exit: it never records consent and never enters the app', async () => {
  const tree = mount();
  const back = tree.root.find((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith('Back to sign in') && typeof n.props.onPress === 'function');
  act(() => { back.props.onPress(); });
  await act(async () => { await Promise.resolve(); });
  expect(mockSignOut).toHaveBeenCalledTimes(1);
  // Nothing was granted or recorded by tapping back.
  expect(mockRpc).not.toHaveBeenCalled();
  expect(mockGranted).not.toHaveBeenCalled();
  expect(SRC).not.toMatch(/BackHandler|goBack|navigation\??\.(goBack|pop|reset)/);
});
