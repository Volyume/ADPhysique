import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import PrivacyPolicyBody from '../components/PrivacyPolicyBody';

// The words live in components/PrivacyPolicyBody.js (F-027: the sign-up sheet
// shows the same text as a second page). This screen is the route: header,
// scroll area, body.
export default function PrivacyPolicyScreen() {
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <SafeAreaView style={[styles.safe, live.safe]}>
      <PageHeader><BackHeader title="Privacy policy" /></PageHeader>

      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, live.content]} showsVerticalScrollIndicator={false}>
        <PrivacyPolicyBody />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
});

function buildLiveStyles(t) {
  return {
    content: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
  };
}
