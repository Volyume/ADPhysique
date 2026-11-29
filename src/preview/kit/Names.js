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
 *    readers), and a tap on the name, or on the visible "Show full name"
 *    control under it, shows every line in place. Any name long enough to be
 *    cut has the control (`expandable` overrides); list rows reach the full
 *    name on their detail screen, which takes the same name unclamped.
 * At large text (1.3x and over, where two lines hold only a few words) the
 * clamp allows two more lines, so the part of the name that tells it apart is
 * not the part that is cut (LOC-768 item 11).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import pv from './tokens';
import T from './Type';

// A name is only treated as a look-alike when two lines could hide what tells
// it from its sibling: it is long, and it shares a long start with the sibling
// (at least three words and 15 characters). Short names, and names that only
// share a first word ("Upper Chest & Arms" beside "Upper Back & Shoulders"),
// are never given a line: they differ in plain sight.
const LOOK_ALIKE_MIN_NAME = 30;
const LOOK_ALIKE_MIN_HEAD_WORDS = 3;
const LOOK_ALIKE_MIN_HEAD_CHARS = 15;
/** A name this long, or longer, can be cut by the clamp at some text size: it carries the full-name control. */
export const FULL_NAME_MIN_CHARS = 24;
/** From this text scale up the clamp allows two more lines. */
const LARGE_TEXT = 1.3;
/** Average glyph width as a share of the font size: the harness's line estimate uses the same figure (treeToHtml.js estimateTextLines). */
const AVG_CHAR_EM = 0.56;

/**
 * How many lines `name` takes at `fontSize` in a box `width` wide: words fill a
 * line until the next one would not fit. Pure; the same method as the render
 * harness's height estimate, so a picture and a test agree on it.
 * @param {string} name
 * @param {number} fontSize the size actually drawn (role size times the text scale, capped)
 * @param {number} width
 */
export function estimateNameLines(name, fontSize, width) {
  const glyph = fontSize * AVG_CHAR_EM;
  const room = Math.max(20, width);
  let lines = 1;
  let used = 0;
  for (const word of String(name).split(/\s+/).filter(Boolean)) {
    const w = word.length * glyph;
    if (used === 0) used = w;
    else if (used + glyph + w > room) { lines += 1; used = w; } else used += glyph + w;
  }
  return lines;
}

/**
 * True when the name needs more than `allowed` lines in a box `width` wide, so
 * the clamp really cuts it. Pure; exported for tests.
 * @param {string} name
 * @param {{ fontSize: number, width: number, allowed: number }} at
 */
export function nameIsCut(name, { fontSize, width, allowed }) {
  return estimateNameLines(name, fontSize, width) > allowed;
}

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
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  // The box's own width once the phone has laid it out; until then the window less the page's side margins.
  const [boxWidth, setBoxWidth] = useState(null);
  const tail = distinguisher(name, siblings);
  const canExpand = expandable ?? String(name).length >= FULL_NAME_MIN_CHARS;
  const allowed = fontScale >= LARGE_TEXT ? lines + 2 : lines;
  const face = pv.text[role];
  const drawnSize = face.fontSize * Math.min(fontScale, face.cap ?? fontScale);
  const cut = nameIsCut(String(name), { fontSize: drawnSize, width: boxWidth ?? windowWidth - 2 * pv.space.pageSide(windowWidth), allowed });
  const showControl = canExpand && (expandable === true || open || cut);
  const title = (
    <T role={role} accessibilityRole="header" accessibilityLabel={name} numberOfLines={open ? undefined : allowed} ellipsizeMode="tail" testID={testID}>
      {name}
    </T>
  );
  return (
    <View onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}>
      {canExpand ? (
        <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityHint={open ? 'Shows fewer lines' : 'Shows the full name'} accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)}>
          {title}
        </Pressable>
      ) : title}
      {tail ? <T role="detail" tone="muted" style={styles.tail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{`Variant: ${tail}`}</T> : null}
      {showControl ? (
        // The same toggle as the name itself, drawn so a sighted person can see the name is reachable in full.
        <Pressable testID="full-name-control" accessibilityRole="button" accessibilityElementsHidden importantForAccessibility="no" hitSlop={pv.hit.slop(44)} onPress={() => setOpen((v) => !v)} style={styles.control}>
          <T role="link" tone="muted">{open ? 'Show fewer lines' : 'Show full name'}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ tail: { marginTop: 2 }, control: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' } });
