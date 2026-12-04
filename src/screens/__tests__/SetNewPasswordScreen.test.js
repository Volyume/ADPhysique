/**
 * F-444: "Save password" used to be pressable with both fields empty and only
 * said what was wrong after the tap. It now waits until both fields have
 * something in them and says why on a line under it. The checks that remain
 * (length, match) still answer on the tap with their own words, and a valid
 * pair still saves.
 */
import { create, act } from 'react-test-renderer';
import { TextInput } from 'react-native';

jest.mock('../../components/SettingsPrimitives', () => ({ SettingsPage: ({ children }) => children }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/TextField', () => {
  const React = require('react');
  const { TextInput: RNTextInput } = require('react-native');
  return {
    __esModule: true,
    default: React.forwardRef(({ label, value, onChangeText, testID }, ref) => (
      <RNTextInput ref={ref} testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} />
    )),
  };
});
jest.mock('../../lib/supabase', () => ({ updatePassword: jest.fn(() => Promise.resolve({ error: null })) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));

const { updatePassword } = require('../../lib/supabase');
const SetNewPasswordScreen = require('../SetNewPasswordScreen').default;

const REASON = 'Enter and confirm your new password';
const save = (tree) => tree.root.find((n) => n.props?.accessibilityLabel === 'Save password' && typeof n.props.onPress === 'function');
const type = (tree, id, value) => act(() => { tree.root.findByProps({ testID: id }).props.onChangeText(value); });
const reasons = (tree) => tree.root.findAll((n) => n.props?.testID === 'button-disabled-reason' && typeof n.type === 'string');
const texts = (tree) => JSON.stringify(tree.toJSON());

function mount() {
  const navigation = { goBack: jest.fn() };
  let tree;
  act(() => { tree = create(<SetNewPasswordScreen navigation={navigation} />); });
  return { tree, navigation };
}

beforeEach(() => { updatePassword.mockClear(); });

test('Save is disabled with a stated reason while either field is empty', () => {
  const { tree } = mount();
  expect(tree.root.findAllByType(TextInput)).toHaveLength(2);
  expect(save(tree).props.disabled).toBe(true);
  expect(reasons(tree)).toHaveLength(1);
  expect(texts(tree)).toContain(REASON);
  // a screen reader hears the reason with the button
  expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Save password' && n.props.accessibilityHint === REASON).length).toBeGreaterThan(0);

  type(tree, 'newPassword', 'longenough');
  expect(save(tree).props.disabled).toBe(true);
  expect(texts(tree)).toContain(REASON);

  type(tree, 'confirmPassword', 'longenough');
  expect(save(tree).props.disabled).toBe(false);
  expect(reasons(tree)).toHaveLength(0);
});

test('the other failures keep their own messages on the tap', async () => {
  const { tree } = mount();
  type(tree, 'newPassword', 'short');
  type(tree, 'confirmPassword', 'short');
  await act(async () => { save(tree).props.onPress(); });
  expect(texts(tree)).toContain('Use a password of at least 8 characters.');

  type(tree, 'newPassword', 'longenough');
  type(tree, 'confirmPassword', 'different1');
  await act(async () => { save(tree).props.onPress(); });
  expect(texts(tree)).toContain('The two passwords do not match.');
  expect(updatePassword).not.toHaveBeenCalled();
});

test('a valid pair still saves and goes back', async () => {
  const { tree, navigation } = mount();
  type(tree, 'newPassword', 'longenough');
  type(tree, 'confirmPassword', 'longenough');
  await act(async () => { save(tree).props.onPress(); });
  expect(updatePassword).toHaveBeenCalledWith('longenough');
  expect(navigation.goBack).toHaveBeenCalled();
});

test('the error line uses a type role, not the retired caption', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'SetNewPasswordScreen.js'), 'utf8');
  expect(src).not.toMatch(/type\.caption/);
});
