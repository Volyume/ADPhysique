/**
 * F-456 (LOC-872): which mode the sign-in sheet is in after each way of signing
 * up, and what it says. The register's words were "email sign-up returns to a
 * sheet in the wrong mode". The sheet switches an email sign-up that needs
 * confirming to sign-in mode on purpose (the next thing the person does is sign
 * in), but it then greeted someone who had just made an account with "Welcome
 * back / Sign in to pick up where you left off". This suite pins, for every
 * path that can end a sign-up attempt (Apple, Google, email with a session,
 * email needing confirmation, email duplicate, and closing and reopening),
 * the mode the form is in and the heading the person reads.
 */
import { create, act } from 'react-test-renderer';
import { TextInput } from 'react-native';

jest.mock('../../BottomSheet', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../TextField', () => {
  const React = require('react');
  const { TextInput: RNTextInput } = require('react-native');
  return {
    __esModule: true,
    default: React.forwardRef(({ label, value, onChangeText }, ref) => (
      <RNTextInput ref={ref} accessibilityLabel={label} value={value} onChangeText={onChangeText} />
    )),
  };
});
jest.mock('../../../lib/supabase', () => ({
  signInWithGoogle: jest.fn(), signInWithApple: jest.fn(), signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(), resetPassword: jest.fn(),
}));
jest.mock('../../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../../lib/errorLog', () => ({ logInfo: jest.fn(), logError: jest.fn() }));
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));

const mockToast = jest.fn();
jest.mock('../../Toast', () => ({ useToast: () => ({ show: (...a) => mockToast(...a) }) }));

import AuthSheet from '../AuthSheet';
import BottomSheet from '../../BottomSheet';
import { logInfo, logError } from '../../../lib/errorLog';
import { signInWithApple, signInWithGoogle, signUpWithEmail } from '../../../lib/supabase';

const field = (tree, label) => tree.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === label);
const control = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]
  || tree.root.findAll((n) => n.props?.label === label && typeof n.props.onPress === 'function')[0];
const allText = (tree) => JSON.stringify(tree.toJSON());
const flush = () => act(async () => { await Promise.resolve(); });

function mount(props) {
  let tree;
  act(() => { tree = create(<AuthSheet visible onClose={() => {}} navigation={{}} {...props} />); });
  return tree;
}

async function signUpByEmail(tree) {
  act(() => { control(tree, 'Continue with email').props.onPress(); });
  act(() => { field(tree, 'Email').props.onChangeText('new@example.com'); });
  act(() => { field(tree, 'Password').props.onChangeText('a long password'); });
  await act(async () => { await control(tree, 'Create account with email').props.onPress(); });
  await flush();
}

beforeEach(() => { jest.clearAllMocks(); });

test('a sign-up that needs confirming keeps the sign-in form but does not say "Welcome back"', async () => {
  signUpWithEmail.mockResolvedValue({
    data: { user: { id: 'u1', identities: [{ provider: 'email' }] }, session: null },
    error: null,
  });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);

  // The form is ready to sign in with (the person confirms, then comes back to it)...
  expect(control(tree, 'Sign in with email')).toBeDefined();
  expect(field(tree, 'Password')).toBeDefined();
  // ...but the sheet says what has just happened, not "Welcome back".
  expect(allText(tree)).toContain('Check your email');
  expect(allText(tree)).toMatch(/Open the link we sent to new@\u200b?example\.com, then sign in here\./);
  expect(allText(tree)).not.toContain('Welcome back');
  expect(allText(tree)).not.toContain('Sign in to pick up where you left off.');
  // The confirm instruction stays on screen (E-8).
  expect(allText(tree)).toContain('Check your email to confirm your account');
});

test('explicit duplicate signup offers sign-in without creating a Sentry error', async () => {
  const error = { message: 'User already registered', status: 422 };
  signUpWithEmail.mockResolvedValue({ data: null, error });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);
  expect(control(tree, 'Sign in with email')).toBeDefined();
  expect(logInfo).toHaveBeenCalledWith('LoginScreen.email.providerError', 'duplicate signup', { mode: 'signup' });
  expect(logError).not.toHaveBeenCalledWith('LoginScreen.email.providerError', error, { mode: 'signup' });
});

test('a duplicate address still lands on sign-in, as "Welcome back": the person does have an account', async () => {
  signUpWithEmail.mockResolvedValue({
    data: { user: { id: 'u2', identities: [] }, session: null },
    error: null,
  });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);
  expect(control(tree, 'Sign in with email')).toBeDefined();
  expect(allText(tree)).toContain('Welcome back');
  expect(allText(tree)).not.toContain('Open the link we sent');
});

test('a sign-up that returns a session: still the create-account sheet, and the address is said back once', async () => {
  signUpWithEmail.mockResolvedValue({
    data: { user: { id: 'u3' }, session: { access_token: 'x' } },
    error: null,
  });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);
  expect(control(tree, 'Create account with email')).toBeDefined();
  expect(allText(tree)).toContain('Create your account');
  expect(allText(tree)).not.toContain('Welcome back');
  expect(mockToast.mock.calls.filter(([text]) => /new@example\.com/.test(text))).toHaveLength(1);
});

test('Apple and Google, cancelled or refused, leave the create-account sheet as it was', async () => {
  signInWithApple.mockResolvedValue({ cancelled: true });
  signInWithGoogle.mockResolvedValue({ error: { message: 'x', code: 'other' } });
  const tree = mount({ initialMode: 'signup' });
  const pressed = [];
  for (const label of ['Continue with Apple', 'Continue with Google']) {
    const c = control(tree, label);
    if (c) { pressed.push(label); await act(async () => { await c.props.onPress(); }); }
  }
  await flush();
  // The Google button is a plain control in this harness, so it must have been found and used.
  expect(pressed).toContain('Continue with Google');
  expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  expect(allText(tree)).toContain('Create your account');
  expect(allText(tree)).not.toContain('Welcome back');
  expect(allText(tree)).not.toContain('Check your email');
});

test('switching mode after a pending sign-up clears the pending heading', async () => {
  signUpWithEmail.mockResolvedValue({
    data: { user: { id: 'u4', identities: [{ provider: 'email' }] }, session: null },
    error: null,
  });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);
  expect(allText(tree)).toContain('Check your email');
  act(() => { control(tree, 'Switch to creating an account').props.onPress(); });
  expect(allText(tree)).toContain('Create your account');
  expect(allText(tree)).not.toContain('Open the link we sent');
  act(() => { control(tree, 'Switch to signing in').props.onPress(); });
  expect(allText(tree)).toContain('Welcome back');
});

test('closing and reopening starts clean in the mode the caller asked for', async () => {
  signUpWithEmail.mockResolvedValue({
    data: { user: { id: 'u5', identities: [{ provider: 'email' }] }, session: null },
    error: null,
  });
  const tree = mount({ initialMode: 'signup' });
  await signUpByEmail(tree);
  act(() => { tree.update(<AuthSheet visible={false} onClose={() => {}} initialMode="signup" />); });
  act(() => { tree.update(<AuthSheet visible onClose={() => {}} initialMode="signup" />); });
  expect(allText(tree)).toContain('Create your account');
  expect(allText(tree)).not.toContain('Check your email to confirm');
  expect(allText(tree)).not.toContain('Open the link we sent');
  // And a caller that asks for sign-in gets "Welcome back".
  act(() => { tree.update(<AuthSheet visible={false} onClose={() => {}} initialMode="signin" />); });
  act(() => { tree.update(<AuthSheet visible onClose={() => {}} initialMode="signin" />); });
  expect(allText(tree)).toContain('Welcome back');
});

// Usability round one, R2-8 (2026-12-20): the sign-up sheet scrolls, so at the largest text every control, down to "Already have an
// account? Sign in" and the privacy link, is reachable. Its BottomSheet opens with `scroll` (an internal scroll area capped at 92% of
// the window, components/BottomSheet.js).
test('every BottomSheet the sign-up sheet opens is a scrolling one, and the "Sign in" switch is inside it', () => {
  const tree = mount({ initialMode: 'signup' });
  const sheets = tree.root.findAllByType(BottomSheet);
  expect(sheets.length).toBeGreaterThan(0);
  for (const sh of sheets) expect(sh.props.scroll).toBe(true);
  expect(allText(tree)).toContain('Already have an account? Sign in');
});

// Emulator pass, 2026-12-23: a sign-up with "name@examplecom" was sent, accepted, and the person was told to check an
// inbox no email could reach. A new account's address is checked on the Email field before anything is sent.
describe('a sign-up address no email could reach is caught before it is sent', () => {
  const { AUTH_COPY } = require('../../../lib/authErrorCopy');
  const emailBox = (tree) => tree.root.findAll((n) => n.props?.label === 'Email' && typeof n.props.onChangeText === 'function')[0];

  async function tryToSignUp(tree, address) {
    act(() => { control(tree, 'Continue with email').props.onPress(); });
    act(() => { field(tree, 'Email').props.onChangeText(address); });
    act(() => { field(tree, 'Password').props.onChangeText('a long password'); });
    await act(async () => { await control(tree, 'Create account with email').props.onPress(); });
    await flush();
  }

  test('no dot in the domain: nothing is sent and the Email field says why', async () => {
    const tree = mount({ initialMode: 'signup' });
    await tryToSignUp(tree, 'new@examplecom');
    expect(signUpWithEmail).not.toHaveBeenCalled();
    expect(emailBox(tree).props.error).toBe(AUTH_COPY.invalidEmail);
    expect(allText(tree)).not.toContain('Check your email');
  });

  test('a good address is sent as before', async () => {
    signUpWithEmail.mockResolvedValue({ data: { user: { id: 'u1', identities: [{}] }, session: null }, error: null });
    const tree = mount({ initialMode: 'signup' });
    await tryToSignUp(tree, 'new@example.com');
    expect(signUpWithEmail).toHaveBeenCalledWith('new@example.com', 'a long password');
  });
});
