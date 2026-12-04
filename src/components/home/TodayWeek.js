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
import Icon from '../Icon';
import { redesignTokens } from '../../styles/theme';
import { joinSep } from '../../lib/displayFormat';
import { DesignText, TodayRow, TodayTextAction } from './TodayDesign';

const pv = redesignTokens;

/** Section heading with an optional right-aligned link; at large text the link drops under it. */
function SectionHead({ title, linkLabel, onLinkPress }) {
  return (
    <View style={styles.sectionHead}>
      <DesignText role="section" accessibilityRole="header" style={styles.sectionTitle}>{title}</DesignText>
      {linkLabel ? (
        <Pressable accessibilityRole="link" accessibilityLabel={linkLabel} hitSlop={pv.hit.slop(44)} onPress={onLinkPress} style={styles.link}>
          <DesignText role="link" muted>{linkLabel}</DesignText>
          <Icon name="chevron" role="inline" color={pv.color.muted} />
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
 * "Coaching" (the approved frame): the block link at the head's right ("Training
 * block on track", opening the block-shape sheet, the production chip's own tap),
 * the two review rows, and the coach's brief when it has a real signal (one plain
 * row with its Dismiss, no longer standing between the workout and Start).
 * "Next check-in" reads the one set of check-in words ("In 5 days", "Tomorrow",
 * "Check-in is open"), and `need` is the ruled weigh-in line, handed in only when
 * the weekly facts are not withheld (the pane that used to carry it is gone).
 *
 * @param {{ latestReview: {date:string,onPress:Function}|null,
 *   nextCheckIn: {countdown:string,need?:string|null,onPress:Function}|null,
 *   block?: {line:string,onPress:Function}|null,
 *   brief?: {text:string,onDismiss:Function}|null }} props
 */
export function TodayCoaching({ latestReview, nextCheckIn, block = null, brief = null }) {
  if (!latestReview && !nextCheckIn && !block && !brief) return null;
  const hasRows = !!(latestReview || nextCheckIn);
  return (
    <View testID="today-coaching">
      <SectionHead title="Coaching" linkLabel={block?.line} onLinkPress={block?.onPress} />
      {latestReview ? <TodayRow first label="Latest review" detail={latestReview.date} onPress={latestReview.onPress} testID="today-latest-review" /> : null}
      {nextCheckIn ? (
        <TodayRow
          first={!latestReview}
          label="Next check-in"
          detail={joinSep(nextCheckIn.countdown, nextCheckIn.need)}
          onPress={nextCheckIn.onPress}
          testID="today-next-checkin"
        />
      ) : null}
      {brief ? (
        <View style={[styles.brief, hasRows && styles.briefRule]} testID="today-coach-brief">
          <DesignText role="detail" muted style={styles.briefText}>{brief.text}</DesignText>
          <TodayTextAction label="Dismiss" icon={null} onPress={brief.onDismiss} accessibilityLabel="Dismiss coaching brief" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * "Last workout · Yesterday" and the one row under it (the approved frame): the
 * finished session's name and its minutes and sets, opening that session's
 * read-only summary. Restores the door D231 moved to Train, so the last
 * workout's summary is reachable from Today again.
 * @param {{ name: string, when: string, facts: string|null, onPress: Function }} props
 */
export function TodayLastWorkout({ name, when, facts, onPress }) {
  return (
    <View testID="today-last-workout">
      <DesignText role="eyebrow" muted>{joinSep('Last workout', when)}</DesignText>
      <TodayRow first label={name} detail={facts} onPress={onPress} accessibilityLabel={`Last workout, ${joinSep(name, when, facts)}. Open the summary.`} testID="today-last-workout-row" />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.sm, minHeight: 36 },
  sectionTitle: { flexShrink: 1 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, flexShrink: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: pv.space.sm },
  stat: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, paddingVertical: pv.space.xs },
  statFull: { flexBasis: '100%' },
  statRule: { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderLeftColor: pv.color.line, paddingLeft: pv.space.md },
  statCopy: { flexShrink: 1, minWidth: 0 },
  brief: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.sm, paddingVertical: pv.space.sm },
  briefRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  briefText: { flexShrink: 1 },
});
