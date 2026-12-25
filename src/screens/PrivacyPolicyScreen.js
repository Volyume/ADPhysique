import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import PrivacyPolicyBody from '../components/PrivacyPolicyBody';
import { themedStyles } from '../hooks/useThemedStyles';

// The words live in components/PrivacyPolicyBody.js (F-027: the sign-up sheet
// shows the same text as a second page). This screen is the route: header,
// scroll area, body.
export default function PrivacyPolicyScreen() {
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  return (
    <SafeAreaView style={styles.safe}>
      <PageHeader><BackHeader title="Privacy policy" /></PageHeader>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PrivacyPolicyBody />
      </ScrollView>
    </SafeAreaView>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: spacing.xl * 2, paddingHorizontal: t.screenPadding },
  });
}


