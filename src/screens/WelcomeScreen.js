import { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { VolyumeMark } from '../components/BrandMark';
import Button from '../components/Button';
import { designRole } from '../styles/designRole';
import AuthSheet from '../components/auth/AuthSheet';

// The first screen's words, written once. The three facts are owner-approved
// copy (D145; item 30 for the coach line).
const FIRST_SCREEN = {
  headline: 'Everything you need to build your physique.',
  support: 'Training, nutrition, progress and coaching, connected in one app.',
  facts: [
    'Completely free · No ads',
    'Your progress photo and workout video files stay on this phone unless you choose to share or export them.',
    "Your coach isn't an AI chatbot. It follows fixed rules.",
  ],
};

// First launch (the approved Welcome frame, LOC-742 step 10): no hero. The
// store captures were of the retired dark design (amber, coloured macro bars)
// and the design is light only (D1), so the first screen shows the wordmark
// once, the headline, the support line, the three facts and "Get started".
// The sign-in is a quiet text action: it is how someone with an account gets
// in, and it must not compete with the one main action (F-024). The legacy
// three-capture layout was unreachable with REDESIGN_ENABLED on and is gone
// (F-024); the capture image files stay on disk.
//
// Per IDENTITY_AND_OWNERSHIP_LOCKED.md decision 1: no anonymous mode. The
// primary action routes to sign-up; the text action to sign-in.

export default function WelcomeScreen({ navigation, route }) {
  // D145 (third pass): the account step is a sheet over this screen. Get
  // started opens it in create-account mode, Sign in in sign-in mode; the
  // Login route arrives with `sheet` set so it opens at once.
  const [sheet, setSheet] = useState(route?.params?.sheet ?? null);
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  function getStarted() {
    // E-1 (D96): the sheet opens in create-account mode; "Sign in" below
    // opens it in sign-in mode.
    setSheet('signup');
  }

  function closeSheet() {
    setSheet(null);
    // Arrived on the Login route from elsewhere in the app: closing the
    // sheet is the way back there, not a Welcome screen with nothing open.
    if (route?.params?.sheet && navigation?.canGoBack?.()) navigation.goBack();
  }

  const headline_ = designRole('subject', t.colors.textPrimary);
  const body_ = designRole('body', t.colors.textMuted);
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={[styles.designPage, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <VolyumeMark size={24} style={styles.designMark} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={headline_.maxFontSizeMultiplier} style={[headline_.style, styles.designHeadline]}>
          {FIRST_SCREEN.headline}
        </Text>
        <Text maxFontSizeMultiplier={body_.maxFontSizeMultiplier} style={body_.style}>
          {FIRST_SCREEN.support}
        </Text>
        <View style={styles.designFacts}>
          {FIRST_SCREEN.facts.map((fact) => (
            <Text key={fact} maxFontSizeMultiplier={body_.maxFontSizeMultiplier} style={body_.style}>{fact}</Text>
          ))}
        </View>
        <Button variant="emphatic" size="lg" title="Get started" onPress={getStarted} accessibilityLabel="Get started" />
        <Button
          variant="tertiary"
          title="Already have an account? Sign in"
          accessibilityLabel="Already have an account? Sign in"
          onPress={() => setSheet('signin')}
        />
      </ScrollView>
      <AuthSheet
        visible={sheet != null}
        initialMode={sheet ?? 'signup'}
        onClose={closeSheet}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  designPage: { flexGrow: 1, paddingTop: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  designMark: { alignSelf: 'flex-start' },
  designHeadline: { marginTop: spacing.lg },
  designFacts: { gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.lg },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays the
// base. This mirrors ONLY the colour-bearing sub-property of the matching
// frozen style, so the screen carries no static island under a live theme
// toggle. Pure layout keys are correctly omitted.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
