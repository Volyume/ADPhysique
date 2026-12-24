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
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import SectionHeader from '../SectionHeader';
import { Stat, Stats } from '../progress/PageParts';
import { joinSep } from '../../lib/displayFormat';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import { redesignTokens } from '../../styles/theme';
import { DesignText, TodayRow, TodayTextAction, TodayPanel } from './TodayDesign';

const pv = redesignTokens;

/**
 * @param {{ sessions: {value:string,label:string,ring:?Array}|null, weighIns: {done:number,of:number}|null, foodDays?: {done:number,of:number}|null, onViewProgress: Function }} props
 */
export function TodayWeekStats({ sessions, weighIns, foodDays = null, onViewProgress }) {
  const items = [
    // weeklyWorkoutCount's own figure (value, label, ring), the same one Progress draws.
    sessions ? { key: 'sessions', value: sessions.value, label: sessions.label, ring: sessions.ring } : null,
    weighIns ? { key: 'weighIns', value: `${weighIns.done} of ${weighIns.of}`, label: 'Days weighed', ring: [weighIns.done, weighIns.of] } : null,
    // Track-only Today (F4-4, R4): days with any food logged this week, the same "N of M" and ring as the weigh-ins.
    foodDays ? { key: 'foodDays', value: `${foodDays.done} of ${foodDays.of}`, label: 'Days logged', ring: [foodDays.done, foodDays.of] } : null,
  ].filter(Boolean);
  if (items.length === 0) return null;
  // The one Stats part Progress draws too (progress/PageParts.js): same ring, same rule, same spacing.
  return (
    <View testID="today-week">
      <SectionHeader title="Your week" linkLabel="View progress" onLinkPress={onViewProgress} />
      <TodayPanel style={styles.underHead}>
        <View style={styles.statsInPanel}>
          <Stats>
            {items.map((s) => <Stat key={s.key} testID={`today-week-${s.key}`} value={s.value} label={s.label} ring={s.ring} />)}
          </Stats>
        </View>
      </TodayPanel>
    </View>
  );
}

/**
 * "Coaching" (the approved frame): the block link at the head's right ("Training
 * block on track", opening the block-shape sheet, the production chip's own tap),
 * and the frame's two review rows. No coach paragraph stands on Today (LOC-855 ruling Q1, R33, R232) and
 * no third row is drawn (CEO ruling A, 15 Dec): when the coach has a real signal, "Latest review" opens the
 * brief in full in a sheet, with "Open review" (the row's own destination) and "Dismiss note". With no brief
 * the row goes straight to the review, as before.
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
  const [briefOpen, setBriefOpen] = useState(false);
  if (!latestReview && !nextCheckIn && !block) return null;
  const briefHere = !!(brief && latestReview);
  return (
    <View testID="today-coaching">
      {/* Design audit r8 V-003: one anatomy in every state. The heading carries no link; the training-block line is the
          panel's first row (the same door, the block-shape sheet), then the review and check-in rows when they exist. */}
      <SectionHeader title="Coaching" />
      <TodayPanel style={styles.underHead}>
        {block ? <TodayRow first inPanel label={block.line} accessibilityLabel={block.line} onPress={block.onPress} testID="today-coaching-block" /> : null}
        {latestReview ? <TodayRow first={!block} inPanel label="Latest review" detail={latestReview.date} onPress={briefHere ? () => setBriefOpen(true) : latestReview.onPress} testID="today-latest-review" /> : null}
        {nextCheckIn && nextCheckIn.open ? (
          <TodayRow
            first={!block && !latestReview}
            inPanel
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
            first={!block && !latestReview}
            inPanel
            label="Next check-in"
            detail={nextCheckIn.countdown}
            onPress={nextCheckIn.onPress}
            testID="today-next-checkin"
          />
        ) : null}
      </TodayPanel>
      {briefHere ? (
        <BottomSheet visible={briefOpen} onClose={() => setBriefOpen(false)} accessibilityLabel="Coach's note">
          <View testID="today-coach-note-sheet">
            <DesignText role="sheetTitle" accessibilityRole="header">Coach's note</DesignText>
            <DesignText role="body">{brief.text}</DesignText>
            <Button title="Open review" onPress={() => { setBriefOpen(false); latestReview.onPress(); }} accessibilityLabel="Open latest review" />
            <Button title="Dismiss note" variant="secondary" onPress={() => { setBriefOpen(false); brief.onDismiss?.(); }} accessibilityLabel="Dismiss coaching note" />
          </View>
        </BottomSheet>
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
      {/* Design round 2 (2026-12-19, W-003): the day is a muted fact of the row, not a loose label in the heading slot. */}
      <SectionHeader title="Last workout" />
      <TodayPanel style={styles.underHead}>
        <TodayRow first inPanel label={name} detail={joinSep(when, facts)} onPress={onPress} accessibilityLabel={`Last workout, ${joinSep(name, when, facts)}. Open the summary.`} testID="today-last-workout-row" />
      </TodayPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  // Heading to panel: the one shared heading gap (the same shape as Coach, Settings, Train and Progress).
  underHead: { marginTop: pv.space.headingGap },
  statsInPanel: { paddingVertical: pv.space.md },
});
