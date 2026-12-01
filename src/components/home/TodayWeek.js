/**
 * TodayWeek: "Your week" and "Coaching" on the redesigned Today (LOC-742 Step 4;
 * CEO ruling C2 and D2 on LOC-825, from the approved frame's Stats, Section
 * heads and rows). Drawn from facts HomeScreen already loads: the week's
 * sessions from the programme position, this week's weigh-in days from the
 * first-review facts, the latest coach output's date, and the weekly pane's
 * countdown. It reads nothing new.
 *
 * Safety (S15): HomeScreen passes `weighIns` as null in every withheld state
 * (calm mode, an open flag, a failed read, a positive screening score, or no
 * facts yet), so the weigh-ins ring is never drawn there. "Latest review" is
 * the title and a date, never a figure or the coach's words, in every state.
 */
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { redesignTokens } from '../../styles/theme';
import { DesignText, TodayRow } from './TodayDesign';

const pv = redesignTokens;

/** Section heading with an optional right-aligned link; at large text the link drops under it. */
function SectionHead({ title, linkLabel, onLinkPress }) {
  return (
    <View style={styles.sectionHead}>
      <DesignText role="section" accessibilityRole="header" style={styles.sectionTitle}>{title}</DesignText>
      {linkLabel ? (
        <Pressable accessibilityRole="link" accessibilityLabel={linkLabel} hitSlop={pv.hit.slop(44)} onPress={onLinkPress} style={styles.link}>
          <DesignText role="link" muted>{linkLabel}</DesignText>
          <Ionicons name="chevron-forward" size={16} color={pv.color.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * @param {{ sessions: {done:number,of:number}|null, weighIns: {done:number,of:number}|null, onViewProgress: Function }} props
 */
export function TodayWeekStats({ sessions, weighIns, onViewProgress }) {
  // Required here so the pane's svg ring loads only on the redesigned path.
  const { Ring } = require('../Indicators'); // eslint-disable-line global-require
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.3;
  const items = [
    sessions && sessions.of > 0 ? { key: 'sessions', value: `${sessions.done} of ${sessions.of}`, label: 'Workouts done', ring: sessions } : null,
    weighIns ? { key: 'weighIns', value: `${weighIns.done} of ${weighIns.of}`, label: 'Weigh-ins logged', ring: weighIns } : null,
  ].filter(Boolean);
  if (items.length === 0) return null;
  return (
    <View testID="today-week">
      <SectionHead title="Your week" linkLabel="View progress" onLinkPress={onViewProgress} />
      <View style={styles.stats}>
        {items.map((s, j) => (
          <View
            key={s.key}
            testID={`today-week-${s.key}`}
            accessible
            accessibilityLabel={`${s.label}, ${s.value}`}
            style={[styles.stat, stacked && styles.statFull, j > 0 && !stacked && styles.statRule]}
          >
            <Ring value={s.ring.done} max={s.ring.of} startTick={s.ring.done === 0} />
            <View style={styles.statCopy}>
              <DesignText role="value">{s.value}</DesignText>
              <DesignText role="detail" muted>{s.label}</DesignText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * @param {{ latestReview: {date:string,onPress:Function}|null, nextCheckIn: {countdown:string,onPress:Function}|null }} props
 */
export function TodayCoaching({ latestReview, nextCheckIn }) {
  if (!latestReview && !nextCheckIn) return null;
  return (
    <View testID="today-coaching">
      <SectionHead title="Coaching" />
      {latestReview ? <TodayRow first label="Latest review" detail={latestReview.date} onPress={latestReview.onPress} testID="today-latest-review" /> : null}
      {nextCheckIn ? <TodayRow first={!latestReview} label="Next check-in" detail={nextCheckIn.countdown} onPress={nextCheckIn.onPress} testID="today-next-checkin" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6, minHeight: 35 },
  sectionTitle: { flexShrink: 1 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  stat: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  statFull: { flexBasis: '100%' },
  statRule: { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderLeftColor: pv.color.line, paddingLeft: 14 },
  statCopy: { flexShrink: 1, minWidth: 0 },
});
