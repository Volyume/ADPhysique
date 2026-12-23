/**
 * KeyboardAvoid: the one view that keeps a screen's fields and its button above the keyboard.
 *
 * Why it exists (emulator pass on the founder's PC, 2026-12-23). Every typed-in screen wrapped itself in React
 * Native's KeyboardAvoidingView with `behavior` left undefined on Android. That was right while Android shrank the
 * window for the keyboard. The app draws edge to edge now (Android 15 enforces it and KeyboardProvider at the app
 * root opts in), so the window no longer shrinks and nothing moved: on coaching setup the age, height and weight
 * boxes and Continue sat behind the keyboard, and scrolling could not bring them out.
 *
 *   Android: the keyboard library's avoiding view (react-native-keyboard-controller, D25), which pads the screen
 *            by the keyboard's real height and gives it back when the keyboard closes.
 *   iPhone:  React Native's own view with `padding`, exactly as every screen had it. Nothing changes on iPhone:
 *            this pass could only see Android, so the working iPhone behaviour is left as it was.
 *
 * Use it as the screens used KeyboardAvoidingView: around the scroll view (and any pinned footer), with a flex
 * style. Sheets do not use it: BottomSheet rises above the keyboard itself.
 */
import { KeyboardAvoidingView as NativeKeyboardAvoidingView, Platform } from 'react-native';
import { KeyboardAvoidingView as ControllerKeyboardAvoidingView } from 'react-native-keyboard-controller';

/**
 * @param {{ children?: any, style?: any, keyboardVerticalOffset?: number, testID?: string }} props
 */
export default function KeyboardAvoid({ children, style, keyboardVerticalOffset, testID }) {
  const Avoiding = Platform.OS === 'ios' ? NativeKeyboardAvoidingView : ControllerKeyboardAvoidingView;
  return (
    <Avoiding behavior="padding" style={style} keyboardVerticalOffset={keyboardVerticalOffset} testID={testID}>
      {children}
    </Avoiding>
  );
}
