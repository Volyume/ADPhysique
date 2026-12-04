/**
 * F-027: the Privacy policy link in the sign-up sheet is a second page of the
 * SAME sheet. It used to close the sheet and navigate to a full screen, so the
 * form behind it re-collapsed and the Login route unmounted with everything
 * typed. This suite pins that opening the policy never closes the sheet, never
 * navigates, shows the policy words, and that going back returns to the form
 * with the email, password, mode and the open email form intact.
 */
import { create, act } from 'react-test-renderer';
import { TextInput } from 'react-native';

jest.mock('../../BottomSheet', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
// A TextField that keeps its value in the tree, so what was typed can be read back.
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
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));

import AuthSheet from '../AuthSheet';

const field = (tree, label) => tree.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === label);
const control = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]
  || tree.root.findAll((n) => n.props?.label === label && typeof n.props.onPress === 'function')[0];
const allText = (tree) => JSON.stringify(tree.toJSON());

function mount(props) {
  const onClose = jest.fn();
  const navigate = jest.fn();
  let tree;
  act(() => { tree = create(<AuthSheet visible onClose={onClose} navigation={{ navigate }} {...props} />); });
  return { tree, onClose, navigate };
}

test('sign-in: typed email and password survive reading the policy, and the sheet never closes', () => {
  const { tree, onClose, navigate } = mount({ initialMode: 'signin' });
  act(() => { field(tree, 'Email').props.onChangeText('me@example.com'); });
  act(() => { field(tree, 'Password').props.onChangeText('a long password'); });

  act(() => { control(tree, 'Privacy policy').props.onPress(); });
  // The policy is on screen inside the sheet; the form is not.
  expect(allText(tree)).toContain('What Volyume collects');
  expect(field(tree, 'Email')).toBeUndefined();
  expect(onClose).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();

  act(() => { control(tree, 'Back to signing in').props.onPress(); });
  expect(field(tree, 'Email').props.value).toBe('me@example.com');
  expect(field(tree, 'Password').props.value).toBe('a long password');
  expect(allText(tree)).toContain('Welcome back');
  expect(onClose).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
});

test('create account: the open email form and its values come back after the policy', () => {
  const { tree, onClose } = mount({ initialMode: 'signup' });
  // Create-account starts collapsed behind "Continue with email".
  expect(field(tree, 'Email')).toBeUndefined();
  act(() => { control(tree, 'Continue with email').props.onPress(); });
  act(() => { field(tree, 'Email').props.onChangeText('new@example.com'); });
  act(() => { field(tree, 'Password').props.onChangeText('another password'); });

  act(() => { control(tree, 'Privacy policy').props.onPress(); });
  act(() => { control(tree, 'Back to creating your account').props.onPress(); });

  expect(allText(tree)).toContain('Create your account');
  expect(field(tree, 'Email').props.value).toBe('new@example.com');
  expect(field(tree, 'Password').props.value).toBe('another password');
  expect(onClose).not.toHaveBeenCalled();
});

test('opening the sheet again starts on the form, not on the policy', () => {
  const { tree } = mount({ initialMode: 'signin' });
  act(() => { control(tree, 'Privacy policy').props.onPress(); });
  act(() => { tree.update(<AuthSheet visible={false} onClose={() => {}} initialMode="signin" />); });
  act(() => { tree.update(<AuthSheet visible onClose={() => {}} initialMode="signin" />); });
  expect(field(tree, 'Email')).toBeDefined();
});
