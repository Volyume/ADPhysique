/**
 * Press: the one press feedback for a plain tappable (LOC-861 piece 4, F-331).
 *
 * The register counted three feels: a spring scale on Button and
 * PressableCard, a plain opacity dip on 389 TouchableOpacity uses and 66 raw
 * Pressables. This is the replacement for the second and third: it IS
 * PressableCard (the spring and the dim read the same `redesignTokens.press`
 * numbers, reduce motion flattens it) plus the two things a bare touchable
 * keeps getting wrong:
 *
 *   - a hit area of at least 48 dp: pass `visual` (the drawn height of the
 *     control, say an icon's 16) and the hitSlop is worked out from it, the
 *     layout does not change;
 *   - an accessible name: `label` is required, so a tappable never ships
 *     unnamed (F-311).
 *
 * A screen replaces `<TouchableOpacity onPress style>` with `<Press label
 * onPress style>`. `TouchableOpacity` itself is not wrapped or patched: the
 * sweep (scripts/redesign-sweep) reports each remaining use per file.
 */
import PressableCard from './PressableCard';
import { touchTarget } from '../styles/layout';

/** The hitSlop that grows a control of drawn size `visual` to the 48 dp minimum. */
export function hitSlopFor(visual) {
  const extra = Math.max(0, Math.ceil((touchTarget.minimum - (visual || 0)) / 2));
  return { top: extra, bottom: extra, left: extra, right: extra };
}

/**
 * @param {{ label: string, onPress?: Function, visual?: number, role?: string, style?: any, children?: any } & Record<string, any>} props
 */
export default function Press({ label, visual, hitSlop, accessibilityRole = 'button', children, ...rest }) {
  if (__DEV__ && !label) {
    // F-311: an unnamed tappable is announced as nothing. The prop is required; this says so
    // in development the way `Type` does for a paragraph in a small role.
    // eslint-disable-next-line no-console
    console.warn('Press: a tappable needs a `label` (its spoken name, F-311).');
  }
  return (
    <PressableCard
      {...rest}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      hitSlop={hitSlop ?? (visual != null ? hitSlopFor(visual) : undefined)}
    >
      {children}
    </PressableCard>
  );
}
