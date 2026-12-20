/**
 * QuietEmpty: the one empty or error state of the Community screens (owner order 19 Dec 2026).
 *
 * The shared EmptyState draws its title at page-title size, so under a screen titled "Followers" an empty
 * "No followers yet" read as a second title. This is the quiet treatment every Community empty state shares: a
 * `labelStrong` title, one muted `detail` line, and, when there is a main action, the standard full-width large
 * Button (a second action is the outlined secondary under it, never a second primary; a lone secondary stays secondary). It draws no gutter of its own:
 * the list or page around it supplies the one screen gutter.
 *
 * Props match the shared EmptyState so a screen swaps the import and nothing else: title, text, actionLabel,
 * onAction, actionAccessibilityLabel, secondaryLabel, onSecondary, secondaryAccessibilityLabel, busy.
 * `icon`, `compact`, `stretch` and `ghost` are accepted and ignored: the quiet state has no glyph, and its
 * button always spans the page.
 */
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Button from './Button';
import Card from './Card';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import { spacing } from '../styles/theme';

export default function QuietEmpty({
  title, text, actionLabel, onAction, actionAccessibilityLabel, secondaryLabel, onSecondary, secondaryAccessibilityLabel, busy = false, style,
}) {
  const t = useTheme();
  const title_ = designRole('labelStrong', t.colors.textPrimary);
  const text_ = designRole('detail', t.colors.textMuted);
  const hasAction = !!(actionLabel && onAction);
  const hasSecondary = !!(secondaryLabel && onSecondary);
  return (
    // Design round 3 (2026-12-20, X-042): the empty state is a panel, not a bare bold heading floating on the page.
    <Card style={[styles.wrap, style]}>
      {title ? <Text accessibilityRole="header" maxFontSizeMultiplier={title_.maxFontSizeMultiplier} style={title_.style}>{title}</Text> : null}
      {text ? <Text maxFontSizeMultiplier={text_.maxFontSizeMultiplier} style={[text_.style, title ? styles.text : null]}>{text}</Text> : null}
      {hasAction || hasSecondary ? (
        <View style={styles.actions}>
          {hasAction ? (
            <Button title={actionLabel} onPress={onAction} size="lg" fullWidth loading={busy} accessibilityLabel={actionAccessibilityLabel} />
          ) : null}
          {hasSecondary ? (
            <Button
              title={secondaryLabel}
              onPress={onSecondary}
              variant="secondary"
              size="lg"
              fullWidth
              accessibilityLabel={secondaryAccessibilityLabel}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md, alignItems: 'stretch' },
  text: { marginTop: spacing.xxs },
  actions: { gap: spacing.sm, marginTop: spacing.lg, alignSelf: 'stretch' },
});
