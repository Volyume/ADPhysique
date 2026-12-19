/**
 * GettingStronger - the Lifts screen's "Getting stronger" block (LOC-742 Step 6,
 * review items 48 and 55, F-238). Drawn only while the redesign flag is on.
 *
 * It reads the same pass the Progress tab's Strength headline reads
 * (`computeStrengthLifts`, pillars.js), so the figure above the list is the
 * length of the list under it: one producer, one window (the last 30 days),
 * one counting rule. Only exercises whose best set improved are listed; an
 * exercise that held steady is not "getting stronger" and never appears here.
 * With nothing compared yet it draws nothing (the screen's own empty states
 * speak).
 *
 * Props: pass (a `computeStrengthLifts` result), units ('kg'|'lbs'), navigation.
 */
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { NavRow, NavGroup } from '../NavRow';
import DisplayFigure from '../DisplayFigure';
import SectionLabel from '../SectionLabel';
import useTheme from '../../hooks/useTheme';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';
import { strengthHeadline, liftRow, STRENGTH_EXPLAINER } from '../../lib/progress/progressHome';

const pv = redesignTokens;

export default function GettingStronger({ pass, units, navigation }) {
  const t = useTheme();
  const headline = strengthHeadline(pass);
  if (!headline) return null;
  const rows = (pass.improvedLifts || []).map((l) => liftRow(l, units));
  const eyebrow = designRole('eyebrow', t.colors.textMuted);
  return (
    <View style={styles.block} testID="getting-stronger">
      <Text maxFontSizeMultiplier={eyebrow.maxFontSizeMultiplier} style={eyebrow.style}>{STRENGTH_EXPLAINER}</Text>
      <View accessible accessibilityLabel={headline.spoken}>
        <DisplayFigure role="big">{headline.text}</DisplayFigure>
      </View>
      <SectionLabel variant="title" heading>Getting stronger</SectionLabel>
      {rows.length > 0 ? (
        <NavGroup>
          {rows.map((r, i) => (
            <NavRow
              key={r.key}
              // The heading above the list is the list's top rule: the first row draws no hairline of its own (LOC-977).
              first={i === 0}
              icon="trending-up-outline"
              label={r.name}
              sub={r.detail}
              onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: r.exerciseId, tab: 'history' })}
            />
          ))}
        </NavGroup>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: pv.space.sm, marginBottom: pv.space.lg },
});
