import { create, act } from 'react-test-renderer';
import { Platform } from 'react-native';
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle } from 'expo-apple-authentication';
import useTheme from '../../../hooks/useTheme';

jest.mock('../../../hooks/useTheme', () => jest.fn());
jest.mock('../../../lib/supabase', () => ({ isGoogleIosConfigured: () => false }));

test('the native Apple button contrasts with the sheet after a theme switch', () => {
  const previous = Platform.OS;
  let tree;
  try {
    // The native component is selected when OAuthButtons first loads.
    Platform.OS = 'ios';
    const OAuthButtons = require('../OAuthButtons').default;
    const onApple = jest.fn();
    useTheme.mockReturnValue({ resolvedTheme: 'light', colors: {} });
    act(() => { tree = create(<OAuthButtons onApple={onApple} />); });
    const button = () => tree.root.findByType(AppleAuthenticationButton);
    expect(button().props.buttonStyle).toBe(AppleAuthenticationButtonStyle.BLACK);
    useTheme.mockReturnValue({ resolvedTheme: 'dark', colors: {} });
    act(() => tree.update(<OAuthButtons onApple={onApple} />));
    expect(button().props.buttonStyle).toBe(AppleAuthenticationButtonStyle.WHITE);
    act(() => button().props.onPress());
    expect(onApple).toHaveBeenCalledTimes(1);
  } finally {
    if (tree) act(() => tree.unmount());
    Platform.OS = previous;
  }
});
