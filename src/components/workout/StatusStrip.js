/**
 * StatusStrip (D43 S2, restyled LOC-863 piece 6 of LOC-855)
 *
 * A row of CONTENT-LABELLED chips -- Deload, Superset, Coach note, Starter
 * session, Target met -- so the session's WHY is glanceable by name, never
 * hidden behind a count. Each chip tap-expands to reveal the same content
 * ActiveWorkoutScreen builds for that note (same copy, same actions); tapping
 * again collapses it. An empty `items` array renders nothing.
 *
 * The chips are the approved borderless grey panel (no edge, no pill), pressed
 * through the shared Press, with an icon through the shared Icon. The expanded
 * content is a `Notice`: a borderless panel with the words, and its actions as
 * quiet text actions, the one place the logger's banners now take their look
 * from (they used to carry local bordered banners and pill buttons).
 *
 * `items`: [{ key, label, icon, content }] -- `content` is a ReactNode.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import Button, { TextAction } from '../Button';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

/**
 * A note on the logger: an icon, an optional title, the words, and quiet text
 * actions. Borderless grey panel; the actions keep the handlers the banner
 * always had.
 * Each action may say what it is (`kind`, lane T 2026-12-20): 'door' (goes somewhere: the text button with its
 * forward chevron) or 'action' (does something in place: the compact outlined button); absent keeps the quiet text
 * (a plain dismiss such as "Got it").
 * @param {{ icon?: string, title?: string, text?: string, actions?: { label: string, onPress: Function, kind?: 'door' | 'action', accessibilityLabel?: string, testID?: string }[], children?: any, testID?: string }} props
 */
export function Notice({ icon, title, text, actions = [], children, testID }) {
  return (
    <View style={styles.notice} testID={testID}>
      <View style={styles.noticeBody}>
        {icon ? <View style={styles.noticeIcon}><Icon name={icon} role="row" /></View> : null}
        <View style={styles.noticeText}>
          {title ? <Type role="labelStrong">{title}</Type> : null}
          {text ? <Type role="sub" paragraph>{text}</Type> : null}
          {children}
        </View>
      </View>
      {actions.length > 0 ? (
        <View style={styles.noticeActions}>
          {actions.map((a) => {
            if (a.kind === 'action') {
              return <Button key={a.label} title={a.label} variant="secondary" size="sm" fullWidth={false} onPress={a.onPress} accessibilityLabel={a.accessibilityLabel} testID={a.testID} />;
            }
            if (a.kind === 'door') {
              return <Button key={a.label} title={a.label} variant="tertiary" size="sm" fullWidth={false} trailingIcon="chevron-forward" onPress={a.onPress} accessibilityLabel={a.accessibilityLabel} testID={a.testID} />;
            }
            return <TextAction key={a.label} label={a.label} onPress={a.onPress} accessibilityLabel={a.accessibilityLabel} testID={a.testID} />;
          })}
        </View>
      ) : null}
    </View>
  );
}

export default function StatusStrip({ items }) {
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());

  if (!items || items.length === 0) return null;

  function toggle(key) {
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <View style={styles.container} testID="volyume-status-strip">
      <View style={styles.chipRow}>
        {items.map(item => {
          const expanded = expandedKeys.has(item.key);
          return (
            <Press
              key={item.key}
              style={styles.chip}
              onPress={() => toggle(item.key)}
              visual={40}
              accessibilityState={{ expanded }}
              label={`${item.label}, tap to ${expanded ? 'collapse' : 'expand'}`}
            >
              {item.icon ? <Icon name={item.icon} role="inline" /> : null}
              <Type role="action">{item.label}</Type>
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} role="inline" color={pv.color.muted} />
            </Press>
          );
        })}
      </View>
      {items.filter(item => expandedKeys.has(item.key)).map(item => (
        <View key={`expanded-${item.key}`} style={styles.expandedItem}>{item.content}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: pv.space.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm },
  // The borderless grey panel, 40 high, its target grown to 48 by Press.
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.xs,
    paddingHorizontal: pv.space.md,
    minHeight: 40,
    borderRadius: pv.round.secondary,
    backgroundColor: pv.color.surface,
  },
  expandedItem: { gap: pv.space.sm },
  notice: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.md, gap: pv.space.xs },
  noticeBody: { flexDirection: 'row', gap: pv.space.md, alignItems: 'flex-start' },
  noticeIcon: { paddingTop: pv.space.hair },
  noticeText: { flex: 1, minWidth: 0, gap: pv.space.xs },
  noticeActions: { flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm, justifyContent: 'flex-end' },
});
