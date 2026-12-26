import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Press from './Press';
import AmberDot from './AmberDot';
import { colors, radius, spacing, type, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import ChipRow from './ChipRow';

// Equal-width segmented control: a bordered track with pill segments, the
// selected one filled amber. Shared by the onboarding wizard and the coached
// builder for short choices (training days, session length) so the two flows
// read as one product. Options are { label, value }; value is matched against
// the current `value` prop. An option may carry its own `accessibilityLabel` ("3 training days per week",
// "Show front photos"), so a bare figure or a short word is spoken with its meaning. A tab option may carry
// `marked: true` for the amber dot just after its word (D246: its Guide not yet opened; founder verdict
// 26 Dec 2026: a dot, not an outline). Only the underline marks the selected tab.
//
// `equalWidth` (default true) splits the track into equal segments, which
// reads cleanly for short, even labels. Set it false when one label is much
// longer than the others (e.g. "Best estimate" beside BIA/Caliper/DEXA): the
// segments then size to their content and share the slack, so the long label
// keeps its room instead of truncating to "Best estim...".
// error (D146): true renders the track border in the error colour; the
// message beneath is the caller's (FieldError), since the label and hint are.
// Design pass round 3 (2026-12-19): one switch grammar. `variant="tabs"` (the underline) is ONLY for the
// top-level views of a screen (Community Feed/People/Groups/You, an exercise's Guide/History/Records). Every
// other use (a time range, a metric, a sort, a single-choice filter, training days, session length) is the kit
// chip row (ChipRow): equal chips, the house selected edge (no tick on a single choice). Same options, same order, same handler.
export default function SegmentedControl({ options, value, onChange, accessibilityLabel, equalWidth = true, error = false, variant = 'chips', columns: asked }) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  if (t.redesign && variant !== 'tabs') {
    // A long label beside short ones (equalWidth false) takes two to a line, so no word breaks inside a chip.
    const columns = asked ?? (!equalWidth && options.length > 3 ? 2 : undefined);
    return (
      <ChipRow
        options={options}
        value={value}
        onChange={onChange}
        columns={columns}
        accessibilityLabel={accessibilityLabel}
        chipStyle={error ? { borderColor: t.colors.error } : null}
      />
    );
  }
  if (t.redesign) {
    // LOC-742 Step 2 (review item 49; kit SegmentedSwitch): the selected
    // segment is ink at weight 600 with a 3 px amber underline, the others
    // muted at weight 500, so the selected state is visible without colour
    // and the control is plainly not the block-progress bar. Segments share
    // the row (equal width, or content-sized when `equalWidth` is false), keep
    // a 48/44 dp hit area, and their labels stop growing at the 1.3x chrome (round 4, Q-007)
    // cap so four never collide at 2.0x. A label wider than its segment wraps.
    return (
      <View style={[styles.designRow, error ? { borderBottomColor: t.colors.error } : { borderBottomColor: t.colors.borderSubtle }]} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
        {options.map((opt) => {
          const active = opt.value === value;
          const r = designRole(active ? 'switchLabelActive' : 'switchLabel', active ? t.colors.textPrimary : t.colors.textMuted);
          const word = <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, styles.designText]}>{opt.label}</Text>;
          return (
            <Press
              key={String(opt.value)}
              label={opt.accessibilityLabel || opt.label}
              style={equalWidth ? styles.designSegment : styles.designSegmentFit}
              onPress={() => onChange(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
            >
              {opt.marked ? (
                // The dot hangs off the word's right edge, out of the layout, so the word never moves. Centred on the
                // line box, which is the middle of the capitals in the app's face.
                <View>
                  {word}
                  <View testID="segment-marker" pointerEvents="none" style={styles.designMarker}><AmberDot /></View>
                </View>
              ) : word}
              {active ? <View testID="segment-underline" style={[styles.designUnderline, { backgroundColor: t.colors.marker }]} /> : null}
            </Press>
          );
        })}
      </View>
    );
  }
  return (
    <View style={[styles.row, live.row, error ? { borderColor: t.colors.error } : null]} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Press
            key={String(opt.value)}
            label={opt.accessibilityLabel || opt.label}
            style={[equalWidth ? styles.segment : styles.segmentFit, active && [styles.segmentActive, live.segmentActive]]}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
          >
            <Text
              style={[styles.segmentText, live.segmentText, active && [styles.segmentTextActive, live.segmentTextActive]]}
              numberOfLines={1}
            >{opt.label}</Text>
          </Press>
        );
      })}
    </View>
  );
}

// The gap the redesigned row leaves between segments. One constant, read by HubSegments to place the
// new-activity dot, so the dot cannot drift off its label when the gap changes.
export const SEGMENT_GAP = spacing.xs;

const styles = StyleSheet.create({
  // sweep-allow container-border: the old-look switch track is a control, its outline is the control outline
  row: {
    flexDirection: 'row', backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: spacing.xs,
  },
  segment: {
    flex: 1, paddingVertical: spacing.sm + 2,
    alignItems: 'center', borderRadius: radius.sm - 2,
  },
  // Content-sized variant (equalWidth={false}): each segment starts at its
  // label width (flexBasis auto) and grows to share the leftover track space,
  // so a long label keeps its room instead of cropping inside an equal quarter.
  segmentFit: {
    flexGrow: 1, flexShrink: 1, flexBasis: 'auto',
    paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md,
    alignItems: 'center', borderRadius: radius.sm - 2,
  },
  designRow: { flexDirection: 'row', borderBottomWidth: 1, gap: SEGMENT_GAP },
  designSegment: { flex: 1, minHeight: redesignTokens.hit.min, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  designSegmentFit: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: redesignTokens.hit.min, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  designText: { textAlign: 'center' },
  designMarker: { position: 'absolute', top: 0, bottom: 0, left: '100%', marginLeft: spacing.xs, justifyContent: 'center' },
  designUnderline: { position: 'absolute', bottom: 0, height: 3, width: '60%', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  segmentActive: { backgroundColor: colors.primaryFill },
  segmentText: { ...type.label, color: colors.textMuted },
  segmentTextActive: { color: colors.onPrimary },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    row: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    segmentActive: { backgroundColor: t.colors.primaryFill },
    segmentText: { ...t.type.label, color: t.colors.textMuted },
    segmentTextActive: { color: t.colors.onPrimary },
  };
}
