import { View, TouchableOpacity, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import Text from '../Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, radius, fontSize, fontWeight, fontFamily, redesignTokens, fontScaleCaps } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { isGoogleIosConfigured } from '../../lib/supabase';
import { designRole } from '../../styles/designRole';

// expo-apple-authentication is iOS-only; require it lazily and only on iOS so
// Android never loads the native module. Falls back to null where absent so the
// component degrades to the styled custom button instead of crashing.
let AppleAuthentication = null;
if (Platform.OS === 'ios') {
  try {
    // eslint-disable-next-line global-require, import/no-unresolved
    AppleAuthentication = require('expo-apple-authentication');
  } catch (_) {
    AppleAuthentication = null;
  }
}

// The "Continue with Apple / Google" block plus the "or with email" divider.
// Shared by the Welcome sign-in sheet (AuthSheet), the Pro onboarding account
// step and the dormant ProUpgradeScreen so the auth surfaces stay byte-identical. Presentational only: the screens pass the
// handlers and the disabled state; no auth logic lives here. Both providers show
// on both platforms (App Store rule: any social sign-in needs Sign in with Apple).
//
// On iOS the official AppleAuthenticationButton is rendered (Guideline 4.8
// requires Apple's own button). If the native component is unavailable (e.g.
// an older build before the module landed), it degrades to a HIG-styled custom
// button so the screen still works.
// dividerLabel defaults to null: the email/password sign-in was removed (email
// verification proved too flaky), so no screen shows an "or with email" section
// any more and the divider would dangle under the OAuth buttons. Pass a label
// only if a future screen reintroduces an alternative below the buttons.
// `raised` (kept by callers, no longer read): the Google button is the one outlined surface on every sheet (W-038).
// It was one surface up (surface2) for a button that sits on a surface-
// coloured sheet (the sign-in sheet, D145), where the default surface fill would
// vanish into its parent.
export default function OAuthButtons({ onApple, onGoogle, disabled, dividerLabel = null, style }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  // Google on iPhone needs the iOS client id; hide the button until it is set.
  const showGoogle = Platform.OS !== 'ios' || isGoogleIosConfigured();
  const AppleButton = AppleAuthentication?.AppleAuthenticationButton;
  // Design audit r13 W-038: the three account buttons are one anatomy (52 high, the kit button's radius, a leading
  // glyph, the kit button label). Apple is black on a light page and white on a dark one (Apple's HIG, the same
  // choice the native button below makes); Google is the mark on the plain outlined surface, the email button's twin.
  const dark = t.resolvedTheme !== 'light';
  const appleFill = dark ? t.colors.appleBtnText : t.colors.appleBtnBg;
  const appleInk = dark ? t.colors.appleBtnBg : t.colors.appleBtnText;
  const btnRole = designRole('button', t.colors.textPrimary);
  // Round 2 (M-007): the labels scale like the kit Button's (the email button below), so at 200% text all three grow
  // together and wrap alike rather than one growing alone.
  // Round 3 (N-001): the three account buttons are one height at every text size, so the label cap is the value at which
  // "Continue with Google" still sits on one line at 360 dp (ACCOUNT_LABEL_CAP, shared with the email button in AuthSheet).
  const labelCap = Math.min(ACCOUNT_LABEL_CAP, btnRole.maxFontSizeMultiplier || fontScaleCaps.chrome);
  const { fontScale } = useWindowDimensions();
  const markSize = Math.round(18 * Math.min(Math.max(Number(fontScale) || 1, 1), labelCap));
  return (
    <View style={[styles.block, style]}>
      {(
        AppleButton ? (
          <View
            style={[styles.appleNativeWrap, disabled && styles.btnDisabled]}
            pointerEvents={disabled ? 'none' : 'auto'}
          >
            <AppleButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              // WHITE, not BLACK: the app background is near-black (#0D0D0D), so a
              // BLACK Apple button had no contrast and no visible frame, which
              // App Review flagged under Guideline 4 (unclear it is a button).
              // Apple's HIG prescribes the white button on dark backgrounds.
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radius.md}
              style={styles.appleNativeBtn}
              onPress={onApple}
            />
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.btnApple, live.btnApple, { backgroundColor: appleFill }, disabled && styles.btnDisabled]}
            onPress={onApple}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Continue with Apple"
          >
            <Ionicons name="logo-apple" size={markSize} color={appleInk} />
            <Text maxFontSizeMultiplier={labelCap} style={[btnRole.style, styles.btnLabel, { color: appleInk }]}>Continue with Apple</Text>
          </TouchableOpacity>
        )
      )}
      {/* Founder ruling (Batch 4, item 2): Apple and Google are offered on
          iPhone and Android alike. Apple on Android uses the existing web
          OAuth flow (the custom button above, since the native component is
          iOS-only); Google on iPhone uses the iOS client id from
          docs/release/SIGN-IN-SETUP.md. */}
      {showGoogle ? (
      <TouchableOpacity
        style={[styles.btn, live.btn, disabled && styles.btnDisabled]}
        onPress={onGoogle}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
      >
        <Ionicons name="logo-google" size={markSize} color={t.colors.textPrimary} />
        <Text maxFontSizeMultiplier={labelCap} style={[btnRole.style, styles.btnLabel]}>Continue with Google</Text>
      </TouchableOpacity>
      ) : null}
      {dividerLabel ? (
        <View style={styles.divider}>
          <View style={[styles.dividerLine, live.dividerLine]} />
          <Text style={[styles.dividerText, live.dividerText]}>{dividerLabel}</Text>
          <View style={[styles.dividerLine, live.dividerLine]} />
        </View>
      ) : null}
    </View>
  );
}

// Audit #102: Apple, Google and the kit's email Button were 48, 50 and 52 tall.
// Every provider button is now the main button's one height.
const BUTTON_HEIGHT = 52;

/** Label text-scale cap of the three Welcome account buttons (Apple, Google, email): the largest scale at which the
 *  longest label, "Continue with Google", plus its mark fits one line in the 360 dp sheet. */
export const ACCOUNT_LABEL_CAP = 1.4;

const styles = StyleSheet.create({
  block: { gap: spacing.sm, marginBottom: spacing.lg },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    minHeight: BUTTON_HEIGHT, borderRadius: radius.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  btnLabel: { flexShrink: 1, textAlign: 'center' },
  btnApple: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    minHeight: BUTTON_HEIGHT, borderRadius: radius.md, backgroundColor: colors.appleBtnBg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
  },
  // The native AppleAuthenticationButton needs an explicit height; match the
  // custom buttons' tap target so the Apple/Google buttons line up.
  appleNativeWrap: { height: BUTTON_HEIGHT },
  appleNativeBtn: { width: '100%', height: BUTTON_HEIGHT },
  btnDisabled: { opacity: 0.55 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: fontSize.xs, fontFamily: fontFamily.medium, fontWeight: fontWeight.medium },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BottomSheet.js's buildLiveStyles. block/appleNativeWrap/appleNativeBtn/
// btnDisabled/divider have no colour tokens. appleBtnBg/appleBtnText are
// Apple-brand-locked in every palette (styling.md), still routed through
// t.colors so the read stays live like every other token.
function buildLiveStyles(t) {
  return {
    // The redesign draws them with the kit Button's corner too, so the three read as one stack.
    btn: { borderColor: t.colors.border, backgroundColor: t.redesign ? t.colors.background : t.colors.surface, ...(t.redesign ? { borderRadius: redesignTokens.round.button } : null) },
    // Light (audit T-006): Google is the same white outline as the email button; the grey raised fill read as a third style.
    btnApple: { backgroundColor: t.colors.appleBtnBg, ...(t.redesign ? { borderRadius: redesignTokens.round.button } : null) },
    dividerLine: { backgroundColor: t.colors.border },
    dividerText: { color: t.colors.textMuted },
  };
}
