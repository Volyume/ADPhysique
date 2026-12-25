/**
 * CoachWords: one of the coach's own texts, as the coach's words (founder 25 Dec 2026). Plain body text in the screen's
 * primary style: no card, border, heading, icon or mark.
 *
 * Its place is exactly `lines` lines of that style at the person's text size, worked out from the line height, never from
 * a hidden paragraph. The checking lines, the words and the engine's own sentence are drawn inside it from the top, so none
 * of them moves anything on the screen. Words that need more lines than the place has are not shown at all: the engine's
 * sentence stands in, itself held to the same lines (where there is none, the place stays empty).
 */
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import CheckingLines from './CheckingLines';
import Type from './Type';
import { designRoleSize } from '../styles/designRole';
import { timesSign } from '../lib/displayFormat';

/** The height of a place of `lines` lines at this text size, scaled no further than the text itself is. */
export function coachWordsHeight(lines, fontScale) {
  const { lineHeight, cap } = designRoleSize('body');
  return Math.ceil(lineHeight * Math.min(fontScale || 1, cap)) * lines;
}

/**
 * @param {{ words?: string|null, checking?: { lines: string[] }|null, engine?: string|null, exists?: boolean,
 *   lines: number, testID?: string }} props exists: there is a place even before there is anything to put in it;
 *   engine: the engine's own sentence, shown when the words did not come in time or do not fit
 */
export default function CoachWords({ words, checking = null, engine = null, exists = false, lines, testID }) {
  const { fontScale } = useWindowDimensions();
  // How many lines the words last measured took, and at what text size.
  const [measured, setMeasured] = useState(null);
  if (!exists && !words) return null;
  const mark = `${fontScale}|${words}`;
  const known = words && measured?.mark === mark ? measured.count : null;
  const tooLong = known != null && known > lines;

  let content = null;
  if (words && !tooLong) {
    content = (
      <Type
        role="body"
        paragraph
        // Unseen until it is known to fit, so words that do not are never glimpsed cut off.
        style={known == null ? styles.unseen : null}
        onTextLayout={(e) => setMeasured({ mark, count: e.nativeEvent.lines.length })}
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
      <View style={[styles.place, { height: coachWordsHeight(lines, fontScale) }]} testID="coach-words-place">
        {content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ place: { overflow: 'hidden' }, unseen: { opacity: 0 } });
