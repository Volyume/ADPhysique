/**
 * RangeBar (Progress, recovery heatmap and Consistency elevation, register
 * D214; `docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 00-AUDIT-AND-PLAN.md` sections 7.4 item 5 and 7.5).
 *
 * One bar for a count against the stretch it is meant to land in: the volume
 * heatmap's muscle rows and the plan rows on Consistency. A track from 0 to
 * `max` with
 *   - a shaded stretch from `rangeStart` to `rangeEnd` (the helpful range:
 *     "MEV to MRV" in the volume rows, the one meaning of "range" on every
 *     surface, section 7.4),
 *   - an optional stronger band inside it (`bandStart` to `bandEnd`),
 *   - a tick at the end of the track (`max`; `endTick={false}` leaves it out),
 *   - and the fill from 0 to `value`, in the colour the caller supplies,
 *     drawn at HALF the track's height and centred (a bullet chart), so the
 *     shaded range and the band stay visible above and below it however far
 *     the value runs. A full-height fill hid them the moment the value
 *     passed them, leaving a plain progress bar that claimed nothing about
 *     the range (lane 1 fresh-eyes review, blocker B1).
 * Every number is a count in the same unit; the bar draws positions, it never
 * judges them (the caller picks `fillColor`, the band words live in the row's
 * own text).
 *
 * Inputs are clamped into 0..max. A bound that is not a finite number (NaN,
 * Infinity, a string, undefined) is ignored, so a bad value never throws and
 * never draws a misleading shape: with no usable `max` only the empty track
 * renders. A stretch whose end does not lie after its start is not drawn.
 *
 * `slim` is the 6 dp variant the plan rows use (the default is 8 dp). The
 * whole bar is hidden from assistive tech: the row's own text carries the
 * figures ("5 sets so far this week, range 6 to 22"), so a bar read aloud would only
 * repeat them.
 *
 * Live theme (`useTheme`): the frozen block holds only layout and radius;
 * colours come from the live theme. The track is `surface3`, the range and
 * band are `textSecondary` at the named alpha stops (`alpha.mid`,
 * `alpha.half`), the end tick is `border`, and the default fill is ink
 * (`textSecondary`): no amber, a bar is a fact, not the thing to do.
 */

import { View, StyleSheet } from 'react-native';
import { radius, withAlpha, alpha, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';

const TRACK_HEIGHT = 8;
const SLIM_TRACK_HEIGHT = 6;
// The end tick stands proud of the track by 3 dp above and below (slim: 2 dp),
// so the box is the track plus that overhang.
const BOX_HEIGHT = 14;
const SLIM_BOX_HEIGHT = 10;
const TICK_WIDTH = 2;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** A position as a share of the track, 0..1, or null when it cannot be placed. */
function share(v, max) {
  if (!isNum(v)) return null;
  return Math.min(1, Math.max(0, v / max));
}

/** 0..1 to a percentage string at two decimals, no trailing zeros ('50%', '33.33%'). */
function pct(f) {
  return `${Math.round(f * 10000) / 100}%`;
}

/** { from, to } shares for a stretch, or null when either bound is unusable or it is empty. */
function stretch(start, end, max) {
  const from = share(start, max);
  const to = share(end, max);
  if (from === null || to === null || to <= from) return null;
  return { from, to };
}

export default function RangeBar({
  value,
  max,
  rangeStart,
  rangeEnd,
  bandStart,
  bandEnd,
  fillColor,
  slim = false,
  // The end mark is only the end of the track; a surface that cannot say what it means turns it off.
  endTick = true,
  style,
}) {
  const t = useTheme();
  // Round 8 (LQ8-003, 2026-12-20): the bar grows with the words beside it (1 at normal text, up to 2 at 2.0x), so at
  // large text it is at least 12 dp thick (8 x 1.5 at 1.5x, 8 x 2 at 2.0x; slim 6 x 2 = 12), never a thread beside
  // 32 px words. The end tick keeps its overhang of the track.
  const grow = useGlyphScale();
  const baseTrack = slim ? SLIM_TRACK_HEIGHT : TRACK_HEIGHT;
  const trackHeight = Math.round(baseTrack * grow);
  const boxHeight = trackHeight + (slim ? SLIM_BOX_HEIGHT - SLIM_TRACK_HEIGHT : BOX_HEIGHT - TRACK_HEIGHT);
  const usable = isNum(max) && max > 0;

  // Round 3 (Y-002): the light palette draws the track, range, band and bullet in its own meter greys (each readable on
  // the panel); dark has none, so every colour below falls back to the theme exactly as before.
  const meter = redesignTokens.color;
  const trackColour = meter.meterTrack ?? t.colors.surface3;
  const rangeColour = meter.meterRange ?? withAlpha(t.colors.textSecondary, alpha.mid);
  const bandColour = meter.meterBand ?? withAlpha(t.colors.textSecondary, alpha.half);
  const markerColour = meter.meterMarker ?? t.colors.textSecondary;

  const range = usable ? stretch(rangeStart, rangeEnd, max) : null;
  const band = usable ? stretch(bandStart, bandEnd, max) : null;
  const fillShare = usable ? share(value, max) : null;

  return (
    <View
      style={[styles.box, { height: boxHeight }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        testID="rangebar-track"
        style={[
          styles.track,
          { top: (boxHeight - trackHeight) / 2, height: trackHeight, backgroundColor: trackColour },
        ]}
      >
        {range ? (
          <View
            testID="rangebar-range"
            style={[
              styles.layer,
              { left: pct(range.from), width: pct(range.to - range.from), backgroundColor: rangeColour },
            ]}
          />
        ) : null}
        {band ? (
          <View
            testID="rangebar-band"
            style={[
              styles.layer,
              { left: pct(band.from), width: pct(band.to - band.from), backgroundColor: bandColour },
            ]}
          />
        ) : null}
        {fillShare ? (
          <View
            testID="rangebar-fill"
            style={[
              styles.fill,
              {
                left: 0,
                width: pct(fillShare),
                top: trackHeight / 4,
                height: trackHeight / 2,
                backgroundColor: fillColor || markerColour,
              },
            ]}
          />
        ) : null}
      </View>
      {usable && endTick ? (
        <View
          testID="rangebar-tick"
          style={[styles.tick, { height: boxHeight, backgroundColor: t.colors.border }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
  },
  // The clip: everything drawn on the track is cut to its rounded ends, so a
  // range that starts at 0 or runs to the end takes the track's own curve.
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  // The bullet: half the track's height, centred, so the range and band
  // behind it stay readable past the value.
  fill: {
    position: 'absolute',
    borderRadius: radius.full,
  },
  tick: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: TICK_WIDTH,
    borderRadius: radius.hair,
  },
});
