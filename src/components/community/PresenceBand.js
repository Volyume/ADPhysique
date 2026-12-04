/**
 * PresenceBand (D221 Stage 3, 3a; visual law V1 band, V5 identity): who is
 * training right now, drawn as the one grey borderless panel (LOC-871) in the
 * Hub Feed and on the group page. `AvatarStack` at 24 dp, then "2 training now ·
 * 3 trained today" in the `sub` role and the first names in `detail`.
 *
 * It is not drawn at all (returns null) when the server withheld the marker
 * (`trainingNow` is null), when the caller's own calm mode or an open ED flag
 * gates the surface (`gated`, the screen's `consistencyGateState` answer; the
 * server also returns null, so both checks must agree to show), or when there
 * is nothing to say. No amber: presence is the ring dot's job, not this band's.
 *
 * Props:
 *   trainingNow   { count, names[] } from `normaliseTrainingNow`, or null
 *   trainedToday  optional count for the second half of the line
 *   gapAfter      draw the 10 dp page-colour strip below, only when drawn
 *   gated         true while the consistency gate withholds (default true:
 *                 fail closed until the screen has an answer)
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Card from '../Card';
import Band, { BandGap } from './Band';
import AvatarStack from './AvatarStack';
import { spacing } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import { presenceLine, firstNamesLine } from '../../lib/community/presence';

export default function PresenceBand({ trainingNow, trainedToday = null, gated = true, gapAfter = false }) {
  if (gated || !trainingNow) return null;
  const line = presenceLine(trainingNow.count, trainedToday);
  if (!line) return null;
  const names = firstNamesLine(trainingNow.names, trainingNow.count);
  // The server sends names only, so each mark is the initial of a first name.
  const people = (trainingNow.names ?? []).map((name, i) => ({
    user_id: `presence-${i}`, display_name: name, avatar_preset: null,
  }));
  return (
    <>
      <Band>
        <Card padding="md" style={styles.panel}>
          <View
            style={styles.row}
            accessible
            accessibilityLabel={names ? `${line}. ${names}` : line}
          >
            <AvatarStack people={people} size={24} />
            <View style={styles.text}>
              <Type role="sub">{line}</Type>
              {names ? <Type role="detail" tone="muted" numberOfLines={1}>{names}</Type> : null}
            </View>
          </View>
        </Card>
      </Band>
      {gapAfter ? <BandGap /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  panel: { paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget.minimum },
  text: { flex: 1, gap: spacing.xxs },
});
