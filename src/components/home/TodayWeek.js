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
import { StyleSheet, View } from 'react-native';
import SectionHeader from '../SectionHeader';
import { Stat, Stats } from '../progress/PageParts';
import { redesignTokens } from '../../styles/theme';
import { joinSep } from '../../lib/displayFormat';
import { DesignText, TodayRow, TodayTextAction } from './TodayDesign';

const pv = redesignTokens;

/**
 * @param {{ sessions: {value:string,label:string,ring:?Array}|null, weighIns: {done:number,of:number}|null, onViewProgress: Function }} props
 */
export function TodayWeekStats({ sessions, weighIns, onViewProgress }) {
  const items = [
    // weeklyWorkoutCount's own figure (value, label, ring), the same one Progress draws.
    sessions ? { key: 'sessions', value: sessions.value, label: sessions.label, ring: sessions.ring } : null,
    weighIns ? { key: 'weighIns', value: `${weighIns.done} of ${weighIns.of}`, label: 'Weigh-ins logged', ring: [weighIns.done, weighIns.of] } : null,
  ].filter(Boolean);
  if (items.length === 0) return null;
  // The one Stats part Progress draws too (progress/PageParts.js): same ring, same rule, same spacing.
  return (
    <View testID="today-week">
      <SectionHeader title="Your week" linkLabel="View progress" onLinkPress={onViewProgress} />
      <Stats>
        {items.map((s) => <Stat key={s.key} testID={`today-week-${s.key}`} value={s.value} label={s.label} ring={s.ring} />)}
      </Stats>
    </View>
  );
}

/**
 * "Coaching" (the approved frame): the block link at the head's right ("Training
 * block on track", opening the block-shape sheet, the production chip's own tap),
 * the two review rows, and the coach's brief when it has a real signal (one plain
 * row with its Dismiss, no longer standing between the workout and Start).
 * When the weekly check-in IS open (F-127) its row is the one unmistakable entry: it carries its own
 * "Check in" action, as the Nutrition row carries "Log food" (a row with a trailing action has no
 * chevron), so it cannot be lost behind a dismissed or outranked "needs you" line. Until then it
 * stays the plain row the approved frame draws.
 * "Next check-in" reads the one set of check-in words ("In 5 days", "Tomorrow",
 * "Check-in is open") and nothing else; the weigh-in count is stated once, in "Your week".
 *
 * @param {{ latestReview: {date:string,onPress:Function}|null,
 *   nextCheckIn: {countdown:string,onPress:Function,open?:boolean}|null,
 *   block?: {line:string,onPress:Function}|null,
 *   brief?: {text:string,onDismiss:Function}|null }} props
 */
export function TodayCoaching({ latestReview, nextCheckIn, block = null, brief = null }) {
  if (!latestReview && !nextCheckIn && !block && !brief) return null;
  const hasRows = !!(latestReview || nextCheckIn);
  return (
    <View testID="today-coaching">
      <SectionHeader title="Coaching" linkLabel={block?.line} onLinkPress={block?.onPress} />
      {latestReview ? <TodayRow first label="Latest review" detail={latestReview.date} onPress={latestReview.onPress} testID="today-latest-review" /> : null}
      {nextCheckIn && nextCheckIn.open ? (
        <TodayRow
          first={!latestReview}
          chevron={false}
          label="Next check-in"
          detail={nextCheckIn.countdown}
          trailing={(
            <TodayTextAction
              label="Check in"
              icon={null}
              accessibilityLabel="Weekly check-in is open. Check in"
              onPress={nextCheckIn.onPress}
              testID="today-checkin-action"
            />
          )}
          testID="today-next-checkin"
        />
      ) : nextCheckIn ? (
        <TodayRow
          first={!latestReview}
          label="Next check-in"
          detail={nextCheckIn.countdown}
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
  brief: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.sm, paddingVertical: pv.space.sm },
  briefRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  briefText: { flexShrink: 1 },
});
