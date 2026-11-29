/**
 * Notification settings and Coaching reminders (NotificationSettingsScreen,
 * CoachingRemindersScreen; renders 093 and 095). Words are the screens' own.
 * Notifications, today's defaults as the render shows them: Remind me to train
 * off (08:00 once on), Getting-started nudges and Welcome-back note on, the
 * three Community alerts on, Community quiet hours off, Breakfast, Lunch and
 * Dinner off (08:00, 12:30, 18:30 once on), Quiet hours on 22:00 to 07:00. The
 * "denied permission" banner is not drawn (the render's persona has permission).
 * Coaching reminders, as the render shows them: all four on, Morning weight at
 * 7 AM, Weekly check-in at 6 PM on the persona's check-in day (Sunday, five days
 * from the sample date: sampleWorld.js CHECKIN). The "next check-in" line gives
 * that date and is shown only while that day and hour are chosen. Time pickers
 * and the system notification settings are not drawn; the time rows are
 * display only.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, RowLink, T } from '../../kit';
import { BackHeader, SwitchRow, ChoiceChips, GroupHead, Note, Gap } from './common';
import { CHECKIN } from '../../sampleWorld';

const TIME = (v) => <T role="valueSmall">{v}</T>;

export function NotificationSettings({ navigation }) {
  const [s, setS] = useState({ train: false, nudge: true, back: true, follow: true, react: true, msg: true, cq: false, b: false, l: false, d: false, quiet: true });
  const f = (k) => (v) => setS((x) => ({ ...x, [k]: v }));
  const meals = [['b', 'Breakfast', '08:00'], ['l', 'Lunch', '12:30'], ['d', 'Dinner', '18:30']];
  return (
    <Page header={<BackHeader title="Notifications" navigation={navigation} />}>
      <T role="sub" tone="muted">Volyume uses local notifications only, never marketing.</T>
      <Gap n={14} />
      <Panel>
        <RowLink first inPanel label="Coaching reminders" detail="Weigh-in and check-in times, check-in follow-ups and meal-plan reminders." onPress={() => navigation.navigate('CoachingReminders')} />
      </Panel>
      <GroupHead>Training reminders</GroupHead>
      <Panel>
        <SwitchRow first label="Remind me to train" accessibilityLabel="Training reminder toggle" value={s.train} onChange={f('train')} />
        {s.train ? <RowLink inPanel label="Reminder time" trailing={TIME('08:00')} /> : null}
        <Note style={styles.inPanel}>Pick the time. Volyume learns the days you usually train from your recent workouts, and reminds you then. It needs a couple of weeks of logged sessions before it can tell which days those are, so these start once it can.</Note>
      </Panel>
      <GroupHead>Getting started</GroupHead>
      <Panel>
        <SwitchRow first label="Getting-started nudges" sub="A gentle reminder in your first couple of weeks if you have not logged a session yet. It stops on its own once you are into a routine." value={s.nudge} onChange={f('nudge')} />
        <SwitchRow label="Welcome-back note" sub="One calm note if three weeks pass without you opening Volyume, so you know your plan is still here. Never more than one." value={s.back} onChange={f('back')} />
      </Panel>
      <GroupHead>Community</GroupHead>
      <Panel>
        <SwitchRow first label="New followers" sub="Follow requests and new followers." value={s.follow} onChange={f('follow')} />
        <SwitchRow label="Reactions and comments" sub="When someone reacts to or comments on your posts." value={s.react} onChange={f('react')} />
        <SwitchRow label="Messages" sub="From people you are connected with." value={s.msg} onChange={f('msg')} />
        <Note style={styles.inPanel}>These arrive when something happens, and never while a wellbeing check is open.</Note>
        <SwitchRow label="Community quiet hours" sub="A Community push that would land inside this window waits until it ends and shows in-app instead." value={s.cq} onChange={f('cq')} />
        {s.cq ? <RowLink inPanel label="Starts" trailing={TIME('22:00')} /> : null}
        {s.cq ? <RowLink inPanel label="Ends" trailing={TIME('07:00')} /> : null}
      </Panel>
      <GroupHead>Meal reminders</GroupHead>
      <Panel>
        {meals.map(([k, label, time], i) => (
          <View key={k}>
            <SwitchRow first={i === 0} label={label} accessibilityLabel={`${label} reminder toggle`} value={s[k]} onChange={f(k)} />
            {s[k] ? <RowLink inPanel label="Reminder time" trailing={TIME(time)} /> : null}
          </View>
        ))}
        <Note style={styles.inPanel}>Optional reminders to log meals. No streaks and no pressure. Turn any of them off whenever you like.</Note>
      </Panel>
      <GroupHead>Quiet hours</GroupHead>
      <Panel>
        <SwitchRow first label="Quiet hours" value={s.quiet} onChange={f('quiet')} />
        {s.quiet ? <RowLink inPanel label="Starts" trailing={TIME('22:00')} /> : null}
        {s.quiet ? <RowLink inPanel label="Ends" trailing={TIME('07:00')} /> : null}
        <Note style={styles.inPanel}>A reminder that would land inside this window waits until it ends. Applies to every reminder Volyume schedules.</Note>
      </Panel>
      <Note style={styles.bottom}>Volyume never sends marketing notifications. These are local reminders with no server involved. You can disable them any time from your device settings. To stay unobtrusive, Volyume also caps how many nudges it sends in a week, so an expected one can occasionally be skipped. Your device groups these into notification channels you can tune in system settings.</Note>
    </Page>
  );
}

const MORNING_HOURS = ['5 AM', '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CHECKIN_HOURS = ['2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM'];
const opts = (list) => list.map((x) => [x, x]);

export function CoachingReminders({ navigation }) {
  const [s, setS] = useState({ morning: true, checkin: true, missed: true, planned: true });
  const [mh, setMh] = useState('7 AM');
  const [day, setDay] = useState(CHECKIN.weekdayShort);
  const [ch, setCh] = useState(CHECKIN.time);
  const f = (k) => (v) => setS((x) => ({ ...x, [k]: v }));
  return (
    <Page header={<BackHeader title="Coaching reminders" navigation={navigation} />}>
      <T role="sub" tone="muted">These reminders help your coach make accurate decisions each week. Pick times that fit your normal routine.</T>
      <Gap n={14} />
      <Panel>
        <RowLink first inPanel label="Notifications and reminders" detail="Training reminder, meal reminders and quiet hours." onPress={() => navigation.navigate('NotificationSettings')} />
      </Panel>
      <GroupHead>Morning weight</GroupHead>
      <Panel>
        <SwitchRow first label="Morning weight reminder" accessibilityLabel="Morning weight reminder toggle" value={s.morning} onChange={f('morning')} />
        {s.morning ? (
          <View style={styles.pick}>
            <T role="detail" tone="muted" style={styles.pickLabel}>Hour</T>
            <ChoiceChips groupLabel="Hour" value={mh} onChange={setMh} options={opts(MORNING_HOURS)} />
            <T role="label" style={styles.sched}>{`Notification at ${mh}`}</T>
          </View>
        ) : null}
        <Note style={styles.inPanel}>Body weight shifts naturally each day with fluid, food, and hormones. Logging every other day at minimum gives Volyume enough readings to see the trend. Three or more readings per week opens up the weekly check-in.</Note>
        <Note style={styles.inPanelEnd}>If the morning gets away from you, a quiet backstop at 7.30 pm offers one more chance that day. It goes quiet as soon as the weight is logged, and it turns off with this reminder.</Note>
      </Panel>
      <GroupHead>Weekly check-in</GroupHead>
      <Panel>
        <SwitchRow first label="Weekly check-in reminder" accessibilityLabel="Weekly check-in reminder toggle" value={s.checkin} onChange={f('checkin')} />
        {s.checkin ? (
          <View style={styles.pick}>
            <T role="detail" tone="muted" style={styles.pickLabel}>Day</T>
            <ChoiceChips groupLabel="Day" value={day} onChange={setDay} options={opts(DAYS)} />
            <T role="detail" tone="muted" style={[styles.pickLabel, styles.gapTop]}>Hour</T>
            <ChoiceChips groupLabel="Check-in hour" value={ch} onChange={setCh} options={opts(CHECKIN_HOURS)} />
            <T role="label" style={styles.sched}>{`Reminder every ${day} at ${ch}`}</T>
            {day === CHECKIN.weekdayShort && ch === CHECKIN.time ? <T role="detail" tone="muted">{`Your next check-in will be ${CHECKIN.dayText} at ${CHECKIN.time}, so your coach has a full week of fresh information to work from.`}</T> : null}
          </View>
        ) : null}
        <Note style={styles.inPanelEnd}>You can change the day any time. The next reminder will be at least 7 days after your last check-in so the trend has enough data to be useful.</Note>
      </Panel>
      <GroupHead>Check-in follow-up</GroupHead>
      <Panel>
        <SwitchRow first label="Follow up if a check-in slips by" accessibilityLabel="Check-in follow-up toggle" value={s.missed} onChange={f('missed')} />
        <Note style={styles.inPanelEnd}>If a check-in day passes without one, you'll get a gentle nudge that evening and a look at your weekly trend two days later. Never more than that, and never a guilt trip.</Note>
      </Panel>
      <GroupHead>Meal-plan reminder</GroupHead>
      <Panel>
        <SwitchRow first label="Remind me to confirm planned meals" accessibilityLabel="Meal-plan reminder toggle" value={s.planned} onChange={f('planned')} />
        <Note style={styles.inPanelEnd}>If you have planned meals you've not marked as eaten, we'll send one gentle nudge in the evening so you can confirm them and keep your coach accurate.</Note>
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  inPanel: { marginTop: 4, marginBottom: 10 },
  inPanelEnd: { marginTop: 4, marginBottom: 12 },
  bottom: { marginTop: 22, marginBottom: 6, textAlign: 'center' },
  pick: { paddingBottom: 6 },
  pickLabel: { marginBottom: 6 },
  gapTop: { marginTop: 12 },
  sched: { marginTop: 12, marginBottom: 6 },
});
