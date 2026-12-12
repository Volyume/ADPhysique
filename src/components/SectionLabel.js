import { StyleSheet } from 'react-native';
import Text from './Text';
import { colors, type, fontScaleCaps } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';

// AX-07 (launch accessibility audit, 2026-07-12): SectionLabel covers both
// real section titles and overline/metadata labels across 133 call sites, so
// it cannot default to accessibilityRole="header" without flooding the
// VoiceOver/TalkBack rotor. `heading` is an explicit opt-in a call site sets
// only when it renders a genuine section title; the default stays non-heading.
export default function SectionLabel({
  children,
  style,
  tone = 'default',
  variant = 'overline',
  heading = false,
  // LOC-861 (F-208): the placement rule. A label OUTSIDE a panel is an overline
  // (an eyebrow); a label INSIDE a panel is a title. `inPanel` makes the title form
  // the only one, so a caller cannot draw an uppercase overline inside a card.
  inPanel = false,
  ...textProps
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  if (t.redesign) {
    // LOC-742 Step 2: no capitals-and-tracking overline in the approved
    // design. A `title` is the section heading (18 semibold); an overline is
    // the muted eyebrow line (14 medium). Tone `muted`/`primary` both resolve
    // to ink or muted: amber is never a text colour.
    const isTitle = variant === 'title' || inPanel;
    const r = designRole(isTitle ? 'section' : 'eyebrow', isTitle && tone !== 'muted' ? t.colors.textPrimary : t.colors.textMuted);
    return (
      <Text
        {...textProps}
        accessibilityRole={heading ? 'header' : textProps.accessibilityRole}
        style={[r.style, style]}
        maxFontSizeMultiplier={r.maxFontSizeMultiplier}
      >
        {children}
      </Text>
    );
  }
  return (
    <Text
      {...textProps}
      accessibilityRole={heading ? 'header' : textProps.accessibilityRole}
      style={[
        variant === 'title' ? [styles.title, live.title] : [styles.label, live.label],
        tone === 'muted' && [styles.muted, live.muted],
        tone === 'primary' && [styles.primary, live.primary],
        style,
      ]}
      maxFontSizeMultiplier={fontScaleCaps.reading}
      >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: { ...type.overline, color: colors.textSecondary },
  title: { ...type.title, color: colors.textPrimary },
  muted: { color: colors.textMuted },
  primary: { color: colors.primary },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    label: { ...t.type.overline, color: t.colors.textSecondary },
    title: { ...t.type.title, color: t.colors.textPrimary },
    muted: { color: t.colors.textMuted },
    primary: { color: t.colors.primary },
  };
}
