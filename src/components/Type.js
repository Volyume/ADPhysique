/**
 * Type: the one text-by-role primitive (LOC-861 piece 4, F-327, F-320).
 *
 * A call names a ROLE from `redesignTokens.text` (never a size), a tone (ink,
 * muted, or white on ink: amber is never a text colour), and nothing else.
 * The role carries its face (the three Inter weights), its size, its line
 * height, tabular figures where it is numeric and its own cap on the phone's
 * text size. Figures keep their unit (Text does that once). Long copy wraps.
 *
 * Tiers (`redesignTokens.typeTiers`): `headline` roles are for titles and hero
 * figures; `body` roles carry reading copy; `small` roles (detail, detailSmall,
 * link, tab) are captions, links and chrome. Reading copy in a small role is a
 * register finding (F-320, 13 px grey, tiring), so a `Type` with `paragraph`
 * is built from the body tier only and says so in a dev warning otherwise.
 */
import Text from './Text';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';

// `onCamera`: words on the scanner's black camera surround, white in both themes.
const TONES = { ink: 'textPrimary', muted: 'textMuted', onInk: 'onPrimary', onCamera: 'onCamera' };

/** The tier a role belongs to, or null for an unknown role. */
export function tierOf(role) {
  const tiers = redesignTokens.typeTiers;
  return ['headline', 'body', 'small'].find((k) => tiers[k].includes(role)) || null;
}

/**
 * @param {{ role?: keyof typeof redesignTokens.text, tone?: 'ink'|'muted'|'onInk'|'onCamera', paragraph?: boolean, style?: any, children?: any } & Record<string, any>} props
 */
export default function Type({ role = 'body', tone = 'ink', paragraph = false, style, children, ...rest }) {
  const t = useTheme();
  if (__DEV__ && paragraph && tierOf(role) === 'small') {
    // eslint-disable-next-line no-console
    console.warn(`Type: "${role}" is a small-tier role; reading copy uses "body" or "sub" (F-320).`);
  }
  const r = designRole(role, t.colors[TONES[tone]] || t.colors.textPrimary);
  return (
    <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>
      {children}
    </Text>
  );
}
