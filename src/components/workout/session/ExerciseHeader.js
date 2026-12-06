/**
 * ExerciseHeader
 *
 * The focused exercise's heading as the approved frames draw it (LOC-863,
 * piece 6 of LOC-855): the exercise name as a page title that wraps (never
 * fit-scaled, F-198), the prescription under it ("3 sets · 8-10 reps"), and
 * the record row: "Best set 34 kg × 8" with a History text action.
 *
 * It replaces the grey accordion card header (an order badge, a one-line
 * shrinking name, an information glyph). The exercise's secondary actions
 * (swap, film, add or remove a set, exercise info, rest timer, session note,
 * the list of exercises) sit behind the menu control at the end of the name
 * line, so the main table is not crowded by four verbs of unequal use.
 *
 * Presentation only: every action is a callback the screen owns.
 *
 * Props
 *   name         the exercise name
 *   groupLabel   "Superset", "Giant set" or "Circuit", a caption under the name
 *   prescription the eyebrow text, already joined ("3 sets · 8-10 reps"), or null
 *   bestText     "34 kg × 8", the best set on record, or null for none
 *   onPressName  a tap on the name opens the exercise guide (also a row of the menu); when the
 *                name is cut, the tap shows the whole name instead (ClampedName's own control)
 *   onHistory    opens history and records (volyume-tool-history)
 *   onMenu       opens the exercise menu (volyume-section-more)
 *   menuHint     a one-word cue beside the menu glyph while the first-use
 *                logging help has never been opened
 *   skipped      a time-crunch skip: "Left out for time" under the name
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import ClampedName from '../../ClampedName';
import { TextAction } from '../../Button';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

export default function ExerciseHeader({
  name, groupLabel = null, prescription = null, bestText = null, onHistory, onPressName, onMenu, menuHint = null, skipped = false,
}) {
  return (
    <View testID="volyume-exercise-header">
      <View style={styles.nameLine}>
        <View style={styles.name} testID="volyume-section-name">
          {onPressName ? (
            <Press
              label={`${name}. Exercise info`}
              accessibilityHint="Opens the exercise guide"
              onPress={onPressName}
              style={styles.namePress}
            >
              <ClampedName name={name} role="pageTitle" lines={2} />
            </Press>
          ) : <ClampedName name={name} role="pageTitle" lines={2} />}
        </View>
        {onMenu ? (
          <Press
            testID="volyume-section-more"
            label={menuHint ? 'Exercise menu, including how logging works' : 'Exercise menu'}
            accessibilityHint="Swap, film, add or remove a set, exercise info, rest timer and more"
            onPress={onMenu}
            visual={24}
            style={styles.menu}
          >
            {menuHint ? <Type role="link" tone="muted">{menuHint}</Type> : null}
            <Icon name="more" role="control" />
          </Press>
        ) : null}
      </View>
      {groupLabel ? <Type role="detail" tone="muted" style={styles.sub}>{groupLabel}</Type> : null}
      {skipped ? <Type role="detail" tone="muted" style={styles.sub}>Left out for time</Type> : null}
      {prescription ? <Type role="eyebrow" tone="muted" style={styles.sub} testID="volyume-prescription">{prescription}</Type> : null}
      <View style={styles.record}>
        {bestText ? (
          <View style={styles.best} accessible accessibilityLabel={`Best set, ${bestText}`} testID="volyume-best-set">
            <Type role="detail" tone="muted">Best set</Type>
            <Type role="label">{bestText}</Type>
          </View>
        ) : null}
        {onHistory ? (
          <TextAction
            label="History"
            onPress={onHistory}
            testID="volyume-tool-history"
            accessibilityLabel="History and records"
            accessibilityHint="Previous sessions and records for this exercise"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nameLine: { flexDirection: 'row', alignItems: 'flex-start', gap: pv.space.sm },
  name: { flex: 1, minWidth: 0 },
  namePress: { minHeight: 48, justifyContent: 'center' },
  // The trailing control ends ON the page margin, whatever it holds: no negative margin and no minimum width, which
  // were right only for a lone 24 dp glyph centred in a 48 dp box. With the "More" cue beside the glyph the box grew
  // past 48, the -12 margin pushed its far edge 12 dp over the margin, and the dots ended about 10 dp past it (and past
  // the 16 dp margin at 360 and 2.0x; LOC-976 D5). The 48 dp target comes from the Press hitSlop (`visual`), which
  // grows the touch area and never the layout, so this row's trailing control is the width of what it draws.
  menu: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  sub: { marginTop: pv.space.xs },
  record: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: pv.space.md, marginTop: pv.space.xs },
  best: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: pv.space.sm },
});
