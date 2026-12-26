import { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, redesignTokens, spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import WelcomeOpening, { FromLine, Rise } from '../components/welcome/WelcomeOpening';
import PillarSquares from '../components/welcome/PillarSquares';
import { CLOCK } from '../lib/welcomeOpening';
import Button from '../components/Button';
import AppearanceSwitch from '../components/AppearanceSwitch';
import { designRole } from '../styles/designRole';
import AuthSheet from '../components/auth/AuthSheet';

// The first screen's words, written once.
const FIRST_SCREEN = {
  headline: 'Build your physique.',
  support: 'Training, nutrition, progress and coaching, connected in one app.',
  free: 'Completely free · No ads',
};

// First launch (owner order, 23 Dec 2026), one moving piece from top to bottom: the V turning, the headline,
// the four things the app does as squares, then the free line, "Get started" and the sign-in.
// WelcomeOpening runs it and says how. Still no captures of the app, no invented numbers and no list of facts
// (18 Dec). `support` is what the squares say to a screen reader. The V takes the height the rest leaves, stops
// while the account sheet is open and is still under Reduce Motion. The page scrolls at large text.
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

  const headline_ = designRole('big', t.colors.textPrimary);
  const free_ = designRole('detail', t.colors.textMuted);
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {/* Founder ruling 26 Dec 2026: Light on a new install, and Dark one tap away, quiet in the top corner. */}
      <View style={[styles.appearance, { paddingHorizontal: t.screenPadding }]}>
        <AppearanceSwitch />
      </View>
      <ScrollView contentContainerStyle={[styles.designPage, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <WelcomeOpening paused={sheet != null}>
          <View style={styles.designWords}>
            <Rise at={CLOCK.headline}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={headline_.maxFontSizeMultiplier} style={[headline_.style, styles.designCentred]}>
                {FIRST_SCREEN.headline}
              </Text>
            </Rise>
            <PillarSquares label={FIRST_SCREEN.support} />
          </View>
          <View style={styles.designActions}>
            <Rise at={CLOCK.notes}>
              <Text maxFontSizeMultiplier={free_.maxFontSizeMultiplier} style={[free_.style, styles.designCentred]}>
                {FIRST_SCREEN.free}
              </Text>
            </Rise>
            <FromLine at={CLOCK.action} fill={t.colors.primaryFill} line={t.colors.primaryFill} radius={redesignTokens.round.button}>
              <Button variant="emphatic" size="lg" title="Get started" onPress={getStarted} accessibilityLabel="Get started" />
            </FromLine>
            {/* Design audit r8 V-160: one Sign in on screen; the sheet carries its own while it is open. Seen on the
                emulator, 23 Dec 2026: taking it out of the tree re-measured the stage, which resized the V, blanked the
                screen for a moment as the sheet opened and restarted the turn when it closed. It keeps its place and
                is hidden instead: not drawn, not touchable, not read out. */}
            <View
              style={sheet != null ? styles.designHidden : null}
              pointerEvents={sheet != null ? 'none' : 'auto'}
              accessibilityElementsHidden={sheet != null}
              importantForAccessibility={sheet != null ? 'no-hide-descendants' : 'auto'}
            >
              <Rise at={CLOCK.notes}>
                <Button
                  variant="tertiary"
                  title="Already have an account? Sign in"
                  accessibilityLabel="Already have an account? Sign in"
                  onPress={() => setSheet('signin')}
                />
              </Rise>
            </View>
          </View>
        </WelcomeOpening>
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
  appearance: { alignItems: 'flex-end', paddingTop: spacing.sm },
  designPage: { flexGrow: 1, paddingTop: spacing.md, paddingBottom: spacing.md },
  designWords: { gap: spacing.lg, paddingBottom: spacing.lg },
  designHidden: { opacity: 0 },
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
