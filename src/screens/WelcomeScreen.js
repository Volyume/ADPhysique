import { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, Image } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../styles/theme';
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

// The new screens (F-024, owner card p3, 11 Dec 2026): three small captures of
// Today, Train and Progress, rendered from the app by scripts/paper-render
// (PAPER_RENDER_SET=welcome). The old dark captures stay retired. Nutrition and
// the logger are not shown: they were still changing when these were made.
const SCREENS = [
  { source: require('../../assets/welcome/today.jpg'), name: 'Today' },
  { source: require('../../assets/welcome/train.jpg'), name: 'Train' },
  { source: require('../../assets/welcome/progress.jpg'), name: 'Progress' },
];

// First launch (the approved Welcome frame, LOC-742 step 10): the wordmark
// once, the headline, the support line, the new screens, the three facts and
// "Get started". The design is light only (D1).
// The sign-in is a quiet text action: it is how someone with an account gets
// in, and it must not compete with the one main action (F-024). The legacy
// three-capture layout was unreachable with REDESIGN_ENABLED on and is gone.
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
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Three screens from the app: Today, Train and Progress"
          style={styles.designScreens}
        >
          {SCREENS.map((shot) => (
            <Image
              key={shot.name}
              source={shot.source}
              accessibilityIgnoresInvertColors
              style={[styles.designShot, { borderColor: t.colors.borderSubtle }]}
            />
          ))}
        </View>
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
  designScreens: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  designShot: { flex: 1, aspectRatio: 480 / 940, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, resizeMode: 'cover' },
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
