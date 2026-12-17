// ProgressScanMeaningMoment — the photo feature's own disclosure (p9 / F-100,
// owner answer 11 Dec 2026). It used to be a one-time explainer shown after
// the first score; it is now shown BEFORE the first capture, with its own
// agreement, and can be opened again at any time to re-read. 'agree' mode
// offers "Agree and continue" and "Not now"; 'read' mode offers "Close".
// It adds to the Article 9 consent and never stands in for it. The caller
// owns the stored answer (progressScanPreferences.js).
import { ScrollView, StyleSheet } from 'react-native';
import Text from './Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from './Button';
import { colors, spacing, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import {
  MEANING_MOMENT_BODY,
  MEANING_MOMENT_BUTTON,
  MEANING_MOMENT_CLOSE,
  MEANING_MOMENT_DECLINE,
  MEANING_MOMENT_TITLE,
} from '../lib/progressScanResultsContract';

export default function ProgressScanMeaningMoment({ mode = 'read', onAgree, onClose }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const asking = mode === 'agree';
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, live.title]} accessibilityRole="header">{MEANING_MOMENT_TITLE}</Text>
        <Text style={[styles.body, live.body]}>{MEANING_MOMENT_BODY}</Text>
        {asking ? (
          <>
            <Button
              title={MEANING_MOMENT_BUTTON}
              onPress={onAgree}
              accessibilityLabel={MEANING_MOMENT_BUTTON}
              style={styles.button}
              testID="photo-disclosure-agree"
            />
            <Button
              title={MEANING_MOMENT_DECLINE}
              variant="tertiary"
              onPress={onClose}
              accessibilityLabel={MEANING_MOMENT_DECLINE}
              testID="photo-disclosure-decline"
            />
          </>
        ) : (
          <Button
            title={MEANING_MOMENT_CLOSE}
            variant="secondary"
            onPress={onClose}
            accessibilityLabel={MEANING_MOMENT_CLOSE}
            style={styles.button}
            testID="photo-disclosure-close"
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  // flexGrow, not flex: at the largest text size the body outgrows the screen and must scroll.
  content: { flexGrow: 1, padding: spacing.xl, justifyContent: 'center', gap: spacing.lg },
  title: { ...type.h2, color: colors.textPrimary, textAlign: 'center' },
  body: { ...type.body, color: colors.textSecondary, textAlign: 'center', lineHeight: 24 },
  button: { marginTop: spacing.md },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. content/button have no colour
// tokens.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    title: { color: t.colors.textPrimary },
    body: { color: t.colors.textSecondary },
  };
}
