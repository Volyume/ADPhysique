/**
 * CoachWords: one of the coach's own texts, as the coach's words (founder 25 Dec 2026). Plain body text in the screen's
 * primary style: no card, border, heading, icon or mark.
 *
 * While it is `waiting` its place is exactly `lines` lines of that style at the person's text size, worked out from the
 * line height, never from a hidden paragraph, so the checking lines and arriving words move nothing on the screen. Once the
 * outcome is known the place slides once to the height of what is shown (at once under reduced motion); one that never
 * waited is that height from its first frame (the owner, 25 Dec 2026: a short sentence left a large gap). Words that need
 * more than `lines` lines are not shown at all: the engine's sentence stands in, itself held to the same lines. Words that
 * arrive after the place has closed to that sentence are counted out of sight while it stays, then swapped in: one move.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import CheckingLines from './CheckingLines';
import Type from './Type';
import { designRoleSize } from '../styles/designRole';
import { motion } from '../styles/theme';
import useAppStore from '../store/useAppStore';
import { timesSign } from '../lib/displayFormat';

/** The height of a place of `lines` lines at this text size, scaled no further than the text itself is. */
export function coachWordsHeight(lines, fontScale) {
  const { lineHeight, cap } = designRoleSize('body');
  return Math.ceil(lineHeight * Math.min(fontScale || 1, cap)) * lines;
}

/**
 * @param {{ words?: string|null, checking?: { lines: string[] }|null, engine?: string|null, exists?: boolean,
 *   waiting?: boolean, lines: number, testID?: string }} props exists: there is a place even before there is anything to
 *   put in it; waiting: what it will show is not yet known; engine: the engine's own sentence, shown when the words did not
 *   come in time or do not fit
 */
export default function CoachWords({
  words, checking = null, engine = null, exists = false, waiting = false, lines, testID,
}) {
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion) === true;
  const reserved = coachWordsHeight(lines, fontScale);
  // How many lines the words last measured took, and at what text size.
  const [measured, setMeasured] = useState(null);
  const mark = `${fontScale}|${words}`;
  const known = words && measured?.mark === mark ? measured.count : null;
  const tooLong = known != null && known > lines;

  // Whether this visit ever held the place open: only then is there anything to slide from.
  const waited = useRef(false);
  if (waiting && (exists || words)) waited.current = true;
  // It has already closed to something else: words arriving now must not open it again.
  const closed = useRef(false);
  if (waited.current && !waiting && !words) closed.current = true;
  const swapping = closed.current && !!words && known == null;
  // Arrived words are held for too, until their lines are counted, so the place moves once.
  const holding = waiting || (waited.current && !!words && known == null && !swapping);
  const sliding = waited.current && !holding && !reduceMotion;

  const height = useSharedValue(reserved);
  const measuredHeight = useRef(null);
  const target = useRef(null);
  const slideTo = useCallback((next) => {
    if (next == null || target.current === next) return;
    target.current = next;
    height.value = withTiming(next, { duration: motion.state, easing: Easing.bezier(...motion.easeStandard) });
  }, [height]);
  useEffect(() => { if (sliding) slideTo(measuredHeight.current); }, [sliding, slideTo]);
  const slide = useAnimatedStyle(() => ({ height: height.value }));
  const onContentLayout = (e) => {
    measuredHeight.current = e.nativeEvent.layout.height;
    if (sliding) slideTo(measuredHeight.current);
  };

  if (!exists && !words) return null;

  let content = null;
  const count = (e) => setMeasured({ mark, count: e.nativeEvent.lines.length });
  if (words && !tooLong && !swapping) {
    content = (
      <Type
        role="body"
        paragraph
        // Unseen until it is known to fit, so words that do not are never glimpsed cut off.
        style={known == null ? styles.unseen : null}
        onTextLayout={count}
      >
        {timesSign(words)}
      </Type>
    );
  } else if (engine) {
    content = <Type role="body" paragraph clamp numberOfLines={lines}>{timesSign(engine)}</Type>;
  } else if (checking) {
    content = <CheckingLines lines={checking.lines} testID="coach-checking" />;
  }
  return (
    <View testID={testID}>
      <Animated.View
        style={[styles.place, holding ? { height: reserved } : { maxHeight: reserved }, sliding ? slide : null]}
        testID="coach-words-place"
      >
        <View onLayout={onContentLayout}>{content}</View>
        {swapping ? (
          <View style={styles.counting} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Type role="body" paragraph style={styles.unseen} onTextLayout={count}>{timesSign(words)}</Type>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ place: { overflow: 'hidden' }, unseen: { opacity: 0 }, counting: { position: 'absolute', top: 0, left: 0, right: 0 } });
