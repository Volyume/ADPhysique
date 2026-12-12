/**
 * The shared provider buttons used by the sign-in sheet, the Pro onboarding account
 * step and the dormant upgrade screen (H7, shared UI only). Presentational smoke
 * tests: the controls fire the callbacks the screens depend on. No auth logic
 * lives in this component. (The email and password fields component that used to
 * share this file was unused and was deleted in LOC-874; nothing imported it.)
 */
import { create, act } from 'react-test-renderer';
import { Platform } from 'react-native';
import OAuthButtons from '../OAuthButtons';
jest.mock('../../../lib/supabase', () => ({
  isGoogleIosConfigured: jest.fn(() => false),
}));
import { isGoogleIosConfigured } from '../../../lib/supabase';

describe('OAuthButtons', () => {
  beforeEach(() => isGoogleIosConfigured.mockReturnValue(false));

  test('Google press fires onGoogle (Android)', () => {
    const onGoogle = jest.fn();
    const tree = create(<OAuthButtons onGoogle={onGoogle} onApple={() => {}} disabled={false} />);
    const google = tree.root.findAllByProps({ accessibilityLabel: 'Continue with Google' })[0];
    act(() => google.props.onPress());
    expect(onGoogle).toHaveBeenCalledTimes(1);
  });

  test('disabled flag disables the Google button (Android)', () => {
    const tree = create(<OAuthButtons onGoogle={() => {}} onApple={() => {}} disabled />);
    const google = tree.root.findAllByProps({ accessibilityLabel: 'Continue with Google' })[0];
    expect(google.props.disabled).toBe(true);
  });

  // Google on iPhone shows only once the iOS client id is configured; Apple
  // shows everywhere and Android is unchanged.
  test.each([
    ['ios', true, true],
    ['ios', false, false],
    ['android', false, true],
    ['android', true, true],
  ])('%s with iOS client configured=%s: Google shown=%s', (os, configured, googleShown) => {
    const prev = Platform.OS;
    Platform.OS = os;
    isGoogleIosConfigured.mockReturnValue(configured);
    try {
      const tree = create(<OAuthButtons onGoogle={() => {}} onApple={() => {}} disabled={false} />);
      const google = tree.root.findAllByProps({ accessibilityLabel: 'Continue with Google' }).length > 0;
      expect(google).toBe(googleShown);
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Continue with Apple' }).length).toBeGreaterThan(0);
    } finally {
      Platform.OS = prev;
    }
  });
});
