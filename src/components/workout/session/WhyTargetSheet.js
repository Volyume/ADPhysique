/**
 * WhyTargetSheet
 *
 * The on-demand "Why this target" explanation for the current exercise,
 * opened from a row in the exercise menu (logger enhancements brief
 * section 10, decision 4). It is a dumb, read-only sheet: it draws the
 * sections `explainRecommendation` (livePrescription.js) built from the
 * engine's own packet, and nothing else. Nothing here decides or invents
 * anything; when there is no recommendation the title says so plainly.
 *
 * Props
 *   visible      controls the sheet (the BottomSheet contract)
 *   explanation  the explainRecommendation result, or null
 *   onClose      called by Done, the backdrop, a swipe down and hardware back
 */

import { View, StyleSheet } from 'react-native';
import Type from '../../Type';
import BottomSheet from '../../BottomSheet';
import Button from '../../Button';
import { spacing } from '../../../styles/theme';

export default function WhyTargetSheet({ visible, explanation, onClose }) {
  const sections = explanation?.sections ?? [];
  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel="Why this target">
      <View style={styles.content} testID="volyume-why-target-sheet">
        <Type role="sheetTitle" accessibilityRole="header" testID="volyume-why-target-title">
          {explanation?.title ?? 'No recommendation to explain'}
        </Type>
        {sections.map((section, i) => (
          <View key={section.heading ?? `s${i}`} style={styles.section}>
            {section.heading ? <Type role="label" tone="muted">{section.heading}</Type> : null}
            {section.lines.map((line, j) => (
              <Type key={`${i}-${j}`} role="body">{line}</Type>
            ))}
          </View>
        ))}
        <Button title="Done" variant="secondary" onPress={onClose} testID="volyume-why-target-done" />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  section: { gap: spacing.xs },
});
