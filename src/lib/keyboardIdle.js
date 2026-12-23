/**
 * The keyboard goes down by itself after 5 seconds with nothing typed (founder, 2026-10-15 for the workout logger;
 * 2026-12-23: "all other places in the app like that"). What was typed stays in the box and nothing is saved or
 * sent by the clock. One clock for the whole app: the field that has the keyboard owns it.
 *
 * Not for boxes of several lines (a message, a note): people stop to think there, and the keyboard dropping in the
 * middle of a sentence would be worse than it staying up.
 */
import { Keyboard } from 'react-native';

export const KEYBOARD_IDLE_MS = 5000;

let owner = null;
let timer = null;

function clear() {
  if (timer != null) clearTimeout(timer);
  timer = null;
}

/** A field took the keyboard, or something was typed in it: start the 5 seconds again. */
export function keyboardTouched(field) {
  clear();
  owner = field;
  timer = setTimeout(() => {
    timer = null;
    if (owner !== field) return;
    owner = null;
    Keyboard.dismiss();
  }, KEYBOARD_IDLE_MS);
}

/** The field gave the keyboard up (blur or unmount): its clock stops. Another field's clock is left alone. */
export function keyboardReleased(field) {
  if (owner !== field) return;
  owner = null;
  clear();
}
