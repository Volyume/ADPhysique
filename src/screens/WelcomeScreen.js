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

// The first screen's words, written once.
const FIRST_SCREEN = {
  headline: 'Everything you need to build your physique.',
  support: 'Training, nutrition, progress and coaching, connected in one app.',
  free: 'Completely free · No ads',
};

// First launch (owner order, 18 Dec 2026): the wordmark, the headline and the
// support line as one centred group, then the free line, "Get started" and
// the sign-in at the foot. No captures of the app and no list of facts: the
// owner ruled both out as filler. The group sits in the middle of whatever
// height the phone has, so nothing is spaced out to fill the page, and the
// page scrolls at large text.
// The sign-in is a quiet text action: it is how someone with an account gets
// in, and it must not compete with the one main action (F-024).
//
// Per IDENTITY_AND_OWNERSHIP_LOCKED.md decision 1: no anonymous mode. The
// primary action routes to sign-up; the text action to sign-in.

export default function WelcomeScreen({ navigation, route }) {
  // D145 (third pass): the account step is a sheet over this screen. Get
  // started opens it in create-account mode, Sign in in sign-in mode. A
  // `sheet` route param opens it at once (the paper-render tool and the
  // sign-in tests use it); no route in the app passes one.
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
    // Opened at once by a `sheet` param: closing the sheet is the way back,
    // not a Welcome screen with nothing open.
    if (route?.params?.sheet && navigation?.canGoBack?.()) navigation.goBack();
  }

  const headline_ = designRole('subject', t.colors.textPrimary);
  const muted = t.colors.textMuted;
  const body_ = designRole('body', muted);
  const free_ = designRole('detail', muted);
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={[styles.designPage, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.designWords}>
          <VolyumeMark size={40} />
          <Text accessibilityRole="header" maxFontSizeMultiplier={headline_.maxFontSizeMultiplier} style={[headline_.style, styles.designHeadline]}>
            {FIRST_SCREEN.headline}
          </Text>
          <Text maxFontSizeMultiplier={body_.maxFontSizeMultiplier} style={[body_.style, styles.designCentred]}>
            {FIRST_SCREEN.support}
          </Text>
        </View>
        <View style={styles.designActions}>
          <Text maxFontSizeMultiplier={free_.maxFontSizeMultiplier} style={[free_.style, styles.designCentred]}>
            {FIRST_SCREEN.free}
          </Text>
          <Button variant="emphatic" size="lg" title="Get started" onPress={getStarted} accessibilityLabel="Get started" />
          {/* Design audit r8 V-160: one Sign in on screen; the sheet carries its own while it is open. */}
          {sheet == null ? (
            <Button
              variant="tertiary"
              title="Already have an account? Sign in"
              accessibilityLabel="Already have an account? Sign in"
              onPress={() => setSheet('signin')}
            />
          ) : null}
        </View>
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
  designPage: { flexGrow: 1, paddingTop: spacing.lg, paddingBottom: spacing.md },
  designWords: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  designHeadline: { textAlign: 'center', marginTop: spacing.md },
  designCentred: { textAlign: 'center' },
  designActions: { gap: spacing.sm },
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
