import { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import { colors, spacing, circle, hitSlop } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { themedStyles } from '../hooks/useThemedStyles';

/**
 * D219 lane B5 (design section 6): the lines that explain a plan, each with its
 * one-line source on tap.
 *
 * The sentences are computed in `lib/plan/explain.js` from the plan's own facts;
 * this component only shows them. Each line's source (its grade and a one-line
 * source) stays out of the way until the person taps "Source", so a long
 * explanation reads in one pass and the research is there when they want it.
 * With no lines (a plan the new planner did not build) it renders nothing, so
 * the screens that embed it are unchanged for every other plan.
 *
 * @param {object} props
 * @param {Array<{ id: string, text: string,
 *          source: { gradeLabel: string, line: string } }>} props.lines
 */
export default function PlanExplainLines({ lines }) {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const [open, setOpen] = useState({});

  if (!Array.isArray(lines) || lines.length === 0) return null;

  const toggle = (id) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <View style={styles.list}>
      {lines.map((item) => {
        const isOpen = open[item.id] === true;
        return (
          <View key={item.id} style={styles.item}>
            <View style={styles.bullet} />
            <View style={styles.body}>
              <Text style={styles.text}>{item.text}</Text>
              <TouchableOpacity
                onPress={() => toggle(item.id)}
                hitSlop={hitSlop}
                accessibilityRole="button"
                accessibilityLabel={isOpen ? 'Hide the source for this line' : 'Show the source for this line'}
                accessibilityState={{ expanded: isOpen }}
                style={styles.sourceButton}
              >
                <Text style={styles.sourceToggle}>{isOpen ? 'Hide source' : 'Source'}</Text>
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} role="inline" color={colors.primary} />
              </TouchableOpacity>
              {isOpen ? (
                <Text style={styles.sourceText}>
                  {`${item.source?.gradeLabel ?? 'Source'}. ${item.source?.line ?? ''}`}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    list: { gap: spacing.md },
    item: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
    bullet: { width: 6, height: 6, borderRadius: circle(6), marginTop: spacing.xs2, backgroundColor: t.colors.primary },
    body: { flex: 1, gap: spacing.xs },
    text: { ...t.type.bodySm, color: t.colors.textSecondary },
    sourceButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    sourceToggle: { ...t.type.caption, color: t.colors.primary },
    sourceText: { ...t.type.caption, color: t.colors.textMuted },
  });
}


