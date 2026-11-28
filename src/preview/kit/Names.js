/**
 * Long and look-alike names (S10 and owner requirement 2).
 *
 * ClampedName stops a name at two lines so a long programme or workout name
 * cannot push the primary button off the screen. Two safeguards keep similar
 * names distinguishable and the full name reachable:
 *  - `distinguisher(name, siblings)` returns the words that tell a long name
 *    from its closest look-alike ("A" for "Upper Body Strength A, long
 *    variant" beside "... B, long variant"). ClampedName shows it on its own
 *    line under the clamped title only for real look-alikes (rule below), with
 *    no dependence on measuring the text, so it also shows in pictures;
 *  - the full name is the accessibility label (read out in full by screen
 *    readers), and `expandable` lets a tap show every line in place. List
 *    rows reach the full name on their detail screen, which takes the same
 *    name unclamped.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import T from './Type';

// A name is only treated as a look-alike when two lines could hide what tells
// it from its sibling: it is long, and it shares a long start with the sibling
// (at least three words and 15 characters). Short names, and names that only
// share a first word ("Upper Chest & Arms" beside "Upper Back & Shoulders"),
// are never given a line: they differ in plain sight.
const LOOK_ALIKE_MIN_NAME = 30;
const LOOK_ALIKE_MIN_HEAD_WORDS = 3;
const LOOK_ALIKE_MIN_HEAD_CHARS = 15;

/**
 * The words of `name` that differ from the sibling it is most alike, or null
 * when it has no look-alike. After the words they share at the start and the
 * end, what is left tells them apart: "Upper Body Strength A, long variant"
 * beside "... B, long variant" gives "A"; "Upper Body Strength B, long variant"
 * beside "Upper Body Strength A" gives "B, long variant". Look-alike rule: see
 * the constants above. Pure; exported for tests and for screens that group
 * names themselves.
 * @param {string} name
 * @param {string[]} siblings the other names in the same list
 * @returns {string | null}
 */
export function distinguisher(name, siblings) {
  const full = String(name);
  if (full.length < LOOK_ALIKE_MIN_NAME) return null;
  const words = full.split(/\s+/);
  let best = null;
  for (const other of siblings || []) {
    if (other === name) continue;
    const ow = String(other).split(/\s+/);
    let head = 0;
    while (head < words.length && head < ow.length && words[head] === ow[head]) head += 1;
    if (head >= LOOK_ALIKE_MIN_HEAD_WORDS && words.slice(0, head).join(' ').length >= LOOK_ALIKE_MIN_HEAD_CHARS && (!best || head > best.head)) best = { head, ow };
  }
  if (!best) return null;
  let tail = 0;
  while (
    tail < words.length - best.head && tail < best.ow.length - best.head
    && words[words.length - 1 - tail] === best.ow[best.ow.length - 1 - tail]
  ) tail += 1;
  const middle = words.slice(best.head, words.length - tail).join(' ').replace(/[,;:]$/, '');
  return middle || null;
}

/**
 * @param {{ name: string, siblings?: string[], role?: string, lines?: number, expandable?: boolean, testID?: string }} props
 */
export default function ClampedName({ name, siblings, role = 'subject', lines = 2, expandable, testID }) {
  const [open, setOpen] = useState(false);
  const tail = distinguisher(name, siblings);
  const title = (
    <T role={role} accessibilityRole="header" accessibilityLabel={name} numberOfLines={open ? undefined : lines} ellipsizeMode="tail" testID={testID}>
      {name}
    </T>
  );
  return (
    <View>
      {expandable ? (
        <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityHint={open ? 'Shows fewer lines' : 'Shows the full name'} accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)}>
          {title}
        </Pressable>
      ) : title}
      {tail ? <T role="detail" tone="muted" style={styles.tail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{`Variant: ${tail}`}</T> : null}
    </View>
  );
}

const styles = StyleSheet.create({ tail: { marginTop: 2 } });
