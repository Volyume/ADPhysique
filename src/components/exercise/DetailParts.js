/**
 * DetailParts: the hairline parts of the Exercise Detail screen (LOC-868,
 * F-236). A row carries the one hairline the design draws between rows, at
 * least 48 dp tall, and it grows rather than cuts (long names and set lists
 * wrap, at 1.3x text and over a row's value drops under its label).
 *
 * Design pass round 2 (2026-12-19, the owner order of 19 Dec 2026 that rows
 * drawn straight on the page read as loose text): a run of rows sits in
 * RowPanel, the kit panel (surface, radius 12, inset 16) that NavGroup draws,
 * and the rows inside read the panel's hairline; the first row's rule is
 * clipped by the panel.
 *
 *   StatPair    two figures side by side (best set, times logged), restacked at 1.3x
 *   DetailRow   a tappable row: title, optional detail line, chevron
 *   FactRow     a static label and value, with an optional help tooltip
 *   Disclosure  a row that opens and closes the facts under it
 */
import { createContext, useContext } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import Numeral from '../Numeral';
import InfoTooltip from '../InfoTooltip';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';

const S = redesignTokens.space;
const STACK_AT = 1.3;
const HAIRLINE = StyleSheet.hairlineWidth;
// A figure written with a no-break space (format.js kg()) is split into figure and unit with plain spaces.
const lockup = (v) => String(v).replace(/\u00a0/g, ' ');

// True inside a RowPanel: a row then reads the panel's hairline and lifts its rule by its own width (clipped on the first).
const InPanel = createContext(false);
function useRule() {
  const t = useTheme();
  const inPanel = useContext(InPanel);
  return inPanel
    ? [styles.inPanel, { borderTopColor: redesignTokens.color.lineInPanel }]
    : { borderTopColor: t.colors.borderSubtle };
}

/** The kit panel for a run of rows (or any content): surface, radius 12, 16 in from each side. */
export function RowPanel({ children, style, padded = false }) {
  const t = useTheme();
  return (
    <InPanel.Provider value>
      <View style={[styles.panel, padded && styles.panelPadded, { backgroundColor: t.colors.surface }, style]}>{children}</View>
    </InPanel.Provider>
  );
}

/** @param {{ items: Array<{ value: string, label: string, testID?: string }> }} props */
export function StatPair({ items }) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = (Number(fontScale) || 1) >= STACK_AT;
  return (
    <View style={[styles.stats, stacked && styles.statsStacked]}>
      {items.map((item, i) => (
        <View
          key={item.label}
          testID={item.testID}
          style={[
            styles.stat,
            stacked && styles.statStacked,
            i > 0 && !stacked && [styles.statRule, { borderLeftColor: t.colors.borderSubtle }],
          ]}
        >
          <Numeral>{lockup(item.value)}</Numeral>
          <Type role="detail" tone="muted">{item.label}</Type>
        </View>
      ))}
    </View>
  );
}

/**
 * A tappable hairline row.
 * @param {{ title: string, detail?: string, label?: string, onPress?: Function, onPressWithLayout?: Function, testID?: string }} props
 */
export function DetailRow({ title, detail, label, onPress, onPressWithLayout, testID, leading = null }) {
  const t = useTheme();
  const rule = useRule();
  return (
    <Press
      label={label || (detail ? `${title}. ${detail}` : title)}
      onPress={onPress}
      onPressWithLayout={onPressWithLayout}
      testID={testID}
      style={[styles.row, rule]}
    >
      {leading}
      <View style={styles.copy}>
        <Type role="label">{title}</Type>
        {detail ? <Type role="detail" tone="muted" style={styles.detail}>{detail}</Type> : null}
      </View>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </Press>
  );
}

/**
 * A static label and value row. `value` may be a figure with a unit (drawn as the lockup).
 * @param {{ label: string, value: string, detail?: string, tooltip?: string, testID?: string }} props
 */
export function FactRow({ label, value, detail, tooltip, testID }) {
  const rule = useRule();
  const { fontScale } = useWindowDimensions();
  const stacked = (Number(fontScale) || 1) >= STACK_AT;
  return (
    <View
      testID={testID}
      style={[styles.fact, stacked && styles.factStacked, rule]}
    >
      <View style={styles.factLabel}>
        <View style={styles.factLabelLine}>
          <Type role="label" style={styles.factLabelText}>{label}</Type>
          {tooltip ? <InfoTooltip text={tooltip} /> : null}
        </View>
        {detail ? <Type role="detail" tone="muted" style={styles.detail}>{detail}</Type> : null}
      </View>
      <View style={stacked ? styles.factValueStacked : styles.factValue}>
        <Numeral compact>{lockup(value)}</Numeral>
      </View>
    </View>
  );
}

/** @param {{ title: string, open: boolean, onToggle: Function, children?: any }} props */
export function Disclosure({ title, open, onToggle, children }) {
  const t = useTheme();
  const rule = useRule();
  return (
    <View>
      <Press
        label={title}
        onPress={onToggle}
        accessibilityState={{ expanded: open }}
        style={[styles.row, rule]}
      >
        <View style={styles.copy}>
          <Type role="label">{title}</Type>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
      </Press>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: S.lg, overflow: 'hidden' },
  panelPadded: { paddingVertical: S.lg },
  // A row in a panel is the kit's 52 high row, its rule lifted by its own width (the panel clips the first).
  inPanel: { marginTop: -HAIRLINE, minHeight: 52, paddingVertical: S.row },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  statsStacked: { flexDirection: 'column' },
  stat: { flex: 1, minWidth: 140, gap: S.xs, paddingRight: S.sm },
  statStacked: { flexBasis: '100%', minWidth: 0 },
  statRule: { borderLeftWidth: HAIRLINE, paddingLeft: S.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: S.md,
    minHeight: touchTarget.minimum,
    paddingVertical: S.sm,
    borderTopWidth: HAIRLINE,
  },
  copy: { flex: 1, minWidth: 0 },
  detail: { marginTop: S.hair },
  fact: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: S.md,
    paddingVertical: S.sm,
    borderTopWidth: HAIRLINE,
  },
  factStacked: { flexDirection: 'column', rowGap: S.xs },
  factLabel: { flexShrink: 1, flexGrow: 1 },
  factLabelLine: { flexDirection: 'row', alignItems: 'center', columnGap: S.xs },
  factLabelText: { flexShrink: 1 },
  factValue: { flexShrink: 0, maxWidth: '60%', alignItems: 'flex-end' },
  factValueStacked: { alignItems: 'flex-start' },
});
