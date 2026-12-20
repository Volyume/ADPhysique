/**
 * DismissButton: the one close cross (LOC-861 piece 4, F-160).
 *
 * Several dismiss crosses were under 48 dp (CoachBriefCard 14 dp, TodayLine and
 * AuthSheet 16 dp: 32 to 34 dp with their slop). One control now, two layouts,
 * both with a 48 dp target and a spoken name:
 *   inline (default)  the cross is drawn small (`inline` icon role) and its hit
 *                     area grows to 48 through hitSlop, so it drops into a row
 *                     without moving anything beside it;
 *   box               a real 48 by 48 box (`control` icon role) for a corner of
 *                     a sheet or card that has the room.
 */
import { StyleSheet } from 'react-native';
import PressableCard from './PressableCard';
import Icon from './Icon';
import { hitSlopFor } from './Press';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';
import { touchTarget } from '../styles/layout';
import { redesignTokens } from '../styles/theme';

/**
 * @param {{ onPress: () => void, label?: string, box?: boolean, testID?: string, style?: any }} props
 */
export default function DismissButton({ onPress, label = 'Dismiss', box = false, testID, style }) {
  const t = useTheme();
  const glyph = useGlyphScale();
  return (
    <PressableCard
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      hitSlop={box ? undefined : hitSlopFor(Math.round(redesignTokens.iconRole.inline * glyph))}
      style={[box ? styles.box : styles.inline, style]}
    >
      <Icon name="close" role={box ? 'control' : 'inline'} scale={glyph} tight={glyph > 1} color={t.colors.textMuted} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  box: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: { alignItems: 'center', justifyContent: 'center' },
});
