/**
 * ClampedName: long and look-alike names (LOC-742 Step 2; review items 11 and
 * 43, notes 1 and 4; ported from the approved kit's Names.js, tag
 * loc742-samples, S10).
 *
 * A name stops at two lines so a long programme or workout name cannot push
 * the main button off the screen. Two safeguards keep similar names
 * distinguishable and the full name reachable:
 *  - `distinguisher(name, siblings)` returns the words that tell a long name
 *    from its closest look-alike ("A" for "Upper Body Strength A, long
 *    variant" beside "... B, long variant"). It is shown on its own line under
 *    the clamped title only for real look-alikes (rule below);
 *  - the full name is the accessibility label (a screen reader reads every
 *    word whatever is drawn), and a tap on a CUT name, or on the visible
 *    "Show full name" control under it, shows every line in place.
 *
 * The control appears ONLY when the name is actually cut at this width and
 * text size (note 1). A long name that fits shows no control and never offers
 * "Show fewer lines" (item 43). Production had no such control before this
 * part. "Actually cut" is read from the phone's own layout: an unclamped,
 * invisible copy of the name reports how many lines it really takes
 * (`onTextLayout`), so the real face, letter spacing, text size and box width
 * decide. Until that first layout the same question is answered from the
 * measured advance widths of the face (lib/textWidth.js) with the role's
 * letter spacing, never from an average-glyph guess.
 *
 * At large text (1.3x and over, where two lines hold only a few words) the
 * clamp allows two more lines, so the part of the name that tells it apart is
 * not the part that is cut (item 11).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';
import { designRole, designRoleSize } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';
import { textWidth } from '../lib/textWidth';
import { holdHyphens } from '../lib/displayFormat';

// A name is only treated as a look-alike when two lines could hide what tells
// it from its sibling: it is long, and it shares a long start with the sibling
// (at least three words and 15 characters). Short names, and names that only
// share a first word ("Upper Chest & Arms" beside "Upper Back & Shoulders"),
// are never given a line: they differ in plain sight.
const LOOK_ALIKE_MIN_NAME = 30;
const LOOK_ALIKE_MIN_HEAD_WORDS = 3;
const LOOK_ALIKE_MIN_HEAD_CHARS = 15;

/**
 * How many lines `name` takes at `fontSize` in a box `width` wide: words fill a
 * line until the next one would not fit. Each word is as wide as the measured
 * advance widths of the face make it (`textWidth`) plus the role's letter
 * spacing per character; a word wider than the box breaks across lines. Pure.
 * Used only until the phone has laid the name out (the layout then decides).
 * @param {string} name
 * @param {number} fontSize the size actually drawn (role size times the text scale, capped)
 * @param {number} width
 * @param {number} [letterSpacing] the role's tracking in px (negative tightens)
 */
export function estimateNameLines(name, fontSize, width, letterSpacing = 0) {
  const room = Math.max(20, width);
  const wide = (text) => textWidth(text, fontSize) + letterSpacing * [...text].length;
  const space = wide(' ');
  let lines = 1;
  let used = 0;
  for (const word of String(name).split(/\s+/).filter(Boolean)) {
    let w = wide(word);
    if (w > room) {
      // A word wider than the box fills whole lines of its own, then starts the next line with the rest.
      lines += used > 0 ? 1 : 0;
      const extra = Math.floor(w / room);
      lines += extra;
      w -= extra * room;
      used = w;
    } else if (used === 0) used = w;
    else if (used + space + w > room) { lines += 1; used = w; } else used += space + w;
  }
  return lines;
}

/**
 * True when the name needs more than `allowed` lines in a box `width` wide, so
 * the clamp really cuts it. Pure.
 * @param {string} name
 * @param {{ fontSize: number, width: number, allowed: number, letterSpacing?: number }} at
 */
export function nameIsCut(name, { fontSize, width, allowed, letterSpacing = 0 }) {
  return estimateNameLines(name, fontSize, width, letterSpacing) > allowed;
}

/**
 * The words of `name` that differ from the sibling it is most alike, or null
 * when it has no look-alike. After the words they share at the start and the
 * end, what is left tells them apart: "Upper Body Strength A, long variant"
 * beside "... B, long variant" gives "A"; "Upper Body Strength B, long variant"
 * beside "Upper Body Strength A" gives "B, long variant". Pure.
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
 * The ONE decision "is this name actually cut?", shared by every surface that clamps a name and offers the
 * full-name control (ClampedName, and the logger's exercise header, LOC-742 Step 5), so no screen keeps its own
 * copy of the maths. The caller draws `measure` (an unclamped, invisible copy of the name, in the box the name
 * is drawn in: its laid-out line count is the truth) and hands `onBoxLayout` to the view that holds the name.
 * Until the phone has laid the copy out, the measured-advance-width estimate answers; `reserved` is the width
 * of the row's other parts (badge, state column) that the estimate must leave out of the window.
 * @param {string} name
 * @param {{ role?: string, lines?: number, expandable?: boolean, reserved?: number, fixedLines?: boolean }} [opts]
 * @returns {{ allowed: number, cut: boolean, showControl: boolean, measure: import('react').ReactElement, onBoxLayout: (e: any) => void }}
 */
export function useNameCut(name, { role = 'subject', lines = 2, expandable, reserved = 0, fixedLines = false } = {}) {
  const t = useTheme();
  const { fontScale, width: windowWidth } = useWindowDimensions();
  // The box's own width once the phone has laid it out; until then the window less the page's side margins.
  const [boxWidth, setBoxWidth] = useState(null);
  const full = String(name);
  // `fixedLines`: a name in a fixed header keeps its two lines at every text size (LOC-1100, PDF p03 to p05);
  // the rest is one tap away ("Show full name").
  const allowed = !fixedLines && stackAtFontScale(fontScale) ? lines + 2 : lines;
  const { fontSize, cap } = designRoleSize(role);
  const drawnSize = fontSize * Math.min(Math.max(fontScale, 0.5), cap);
  // The line count the phone really gives the whole name in this box, once it has laid the measuring copy out;
  // until then the measured-width estimate answers (and a picture or a test that never lays out keeps using it).
  const [laidOutLines, setLaidOutLines] = useState(null);
  const cut = laidOutLines != null
    ? laidOutLines > allowed
    : nameIsCut(full, {
      fontSize: drawnSize,
      width: boxWidth ?? windowWidth - 2 * redesignTokens.space.pageSide(windowWidth) - reserved,
      allowed,
      letterSpacing: redesignTokens.text[role]?.letterSpacing ?? 0,
    });
  // The control, and the name itself as a button, exist exactly while the name IS cut: a name that fits offers
  // neither "Show full name" nor "Show fewer lines" (item 43), a cut name is always reachable in full (item 11).
  // `expandable` overrides.
  const showControl = expandable === true || (expandable !== false && cut);
  const title = designRole(role, t.colors.textPrimary);
  const measure = (
    <Text
      testID="name-measure"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onTextLayout={(e) => setLaidOutLines(e.nativeEvent.lines.length)}
      maxFontSizeMultiplier={title.maxFontSizeMultiplier}
      style={[title.style, styles.measure]}
    >
      {holdHyphens(full)}
    </Text>
  );
  return { allowed, cut, showControl, measure, onBoxLayout: (e) => { setBoxWidth(e.nativeEvent.layout.width); } };
}

/**
 * @param {{ name: string, siblings?: string[], role?: 'subject'|'pageTitle'|'section'|'sheetTitle', lines?: number, fixedLines?: boolean, expandable?: boolean, testID?: string }} props
 */
export default function ClampedName({ name, siblings, role = 'subject', lines = 2, fixedLines = false, expandable, testID }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const full = String(name);
  const tail = distinguisher(full, siblings);
  const { allowed, showControl, measure, onBoxLayout } = useNameCut(full, { role, lines, expandable, fixedLines });
  const title = designRole(role, t.colors.textPrimary);
  const muted = designRole('detail', t.colors.textMuted);
  const link = designRole('link', t.colors.textMuted);
  const toggle = () => setOpen((v) => !v);
  const heading = (
    <Text
      accessibilityRole="header"
      accessibilityLabel={full}
      numberOfLines={open ? undefined : allowed}
      ellipsizeMode="tail"
      testID={testID}
      maxFontSizeMultiplier={title.maxFontSizeMultiplier}
      style={title.style}
    >
      {/* Round 3 (N-005): drawn with non-breaking hyphens; the spoken label above is the plain name. */}
      {holdHyphens(full)}
    </Text>
  );
  return (
    <View onLayout={onBoxLayout}>
      {/* The measuring copy: the whole name, unclamped, invisible and out of the reading order. Its line count is the truth. */}
      {measure}
      {showControl ? (
        <Pressable accessibilityRole="button" accessibilityLabel={full} accessibilityHint={open ? 'Shows fewer lines' : 'Shows the full name'} accessibilityState={{ expanded: open }} onPress={toggle}>
          {heading}
        </Pressable>
      ) : heading}
      {tail ? (
        <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" maxFontSizeMultiplier={muted.maxFontSizeMultiplier} style={[muted.style, styles.tail]}>
          {`Variant: ${tail}`}
        </Text>
      ) : null}
      {showControl ? (
        // The same toggle as the name itself, drawn so a sighted person can see the name is reachable in full.
        <Pressable testID="full-name-control" accessibilityRole="button" accessibilityLabel={open ? 'Show fewer lines' : 'Show full name'} accessibilityElementsHidden importantForAccessibility="no" hitSlop={redesignTokens.hit.slop(44)} onPress={toggle} style={styles.control}>
          <Text maxFontSizeMultiplier={link.maxFontSizeMultiplier} style={link.style}>{open ? 'Show fewer lines' : 'Show full name'}</Text>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={redesignTokens.color.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
  tail: { marginTop: 2 },
  control: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.xs, alignSelf: 'flex-start' },
});
