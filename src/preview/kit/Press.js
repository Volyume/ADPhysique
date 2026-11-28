/**
 * Press: a Pressable with a static style array and its own pressed state
 * (onPressIn / onPressOut), instead of Pressable's style-as-function. Same
 * behaviour on a device; it also draws in the paper-render harness, whose
 * Pressable mock does not call a style function.
 */
import { useState } from 'react';
import { Pressable } from 'react-native';

/** @param {{ style?: any, pressedStyle?: any, children?: any } & Record<string, any>} props */
export default function Press({ style, pressedStyle, onPressIn, onPressOut, children, ...rest }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => { setPressed(true); if (onPressIn) onPressIn(e); }}
      onPressOut={(e) => { setPressed(false); if (onPressOut) onPressOut(e); }}
      style={[style, pressed ? pressedStyle : null]}
    >
      {children}
    </Pressable>
  );
}
