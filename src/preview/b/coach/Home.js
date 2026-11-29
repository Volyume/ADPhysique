/**
 * Coach home (YouScreen) in the stage 2 kit. One component, seven states chosen
 * by `route.params.state`: 'default', 'empty' (coaching not set up), 'check-in-due',
 * 'decision' (this week's decision waiting, with the injuries line S7) and
 * 'screening', 'calm' and 'flag' (the neutral ledger line, S15).
 * Strings: see ./data.js. Layout follows the approved Coach screen (status,
 * View coaching review, Weekly check-in panel). Progress is its own tab, so Coach holds
 * one row that opens it and none of its figures (LOC-768 round 2, item 26).
 *
 * Safety (S15, read from code): YouScreen.js:287-288 `edSuppressed = safety.suppressed || safety.scoffPositive`
 * draws the neutral check-in line (buildPendingCoachCopy, YouScreen.js:117-125 and :335) under calm mode, an open
 * ED flag, a failed read and a positive screening score alike, with no weigh-in counts. No bodyweight figure
 * or Progress photos row is drawn on Coach in any state; the Progress row's own line drops "body" and "photos"
 * under calm mode and an open flag, as CoachProgress.js withholds them.
 */
import { StyleSheet, View } from 'react-native';
import {
  T, Page, ScreenHeader, Eyebrow, SectionHead, Panel, RowLink, PrimaryButton, TextAction,
} from '../../kit';
import {
  STATUS, CHECKIN_DEFAULT_DETAIL, CHECKIN_OPEN_TITLE, FIRST_CHECKIN_NO_WEIGHT_TITLE, THIS_WEEK_DECISION_TITLE,
  ESTABLISHED_CHECKIN_TITLE, YOUR_WEEK_SUB, PROGRESS_LINK, GOAL_SUB, TARGETS_SUB,
  GOAL_LOCK_SUB, WELLBEING_SUB, INJURIES_SUB, PROFILE_SUB, SETUP_COPY,
} from './data';

function SetupCard({ navigation }) {
  return (
    <Panel style={styles.setup} testID="coaching-setup-card">
      <T role="section" accessibilityRole="header">{SETUP_COPY.title}</T>
      <T role="sub" tone="muted" style={styles.setupBody}>{SETUP_COPY.body}</T>
      <View style={styles.setupAction}><PrimaryButton label={SETUP_COPY.action} onPress={() => navigation.navigate('CoachingSetup')} /></View>
      <TextAction label={SETUP_COPY.notNow} icon={null} onPress={() => {}} />
    </Panel>
  );
}

export default function Home({ navigation, route }) {
  const state = route?.params?.state || 'default';
  const empty = state === 'empty';
  const due = state === 'check-in-due';
  const decision = state === 'decision';
  const neutral = state === 'screening' || state === 'calm' || state === 'flag';
  const quiet = state === 'calm' || state === 'flag';

  // The card under the status: the check-in state, or this week's decision once it exists (YouScreen.js).
  let panelLabel = 'Weekly check-in';
  let panelDetail = CHECKIN_DEFAULT_DETAIL;
  let panelPress = () => navigation.navigate('WeeklyCheckIn');
  let panelA11y;
  if (due) panelDetail = CHECKIN_OPEN_TITLE;
  if (neutral) panelDetail = ESTABLISHED_CHECKIN_TITLE;
  if (empty) panelDetail = FIRST_CHECKIN_NO_WEIGHT_TITLE;
  if (decision) {
    panelLabel = THIS_WEEK_DECISION_TITLE;
    panelDetail = null;
    panelPress = () => navigation.navigate('CoachOutput');
    panelA11y = "Open this week's coaching decision";
  }

  return (
    <Page header={<ScreenHeader title="Coach" />} testID="coach-home">
      {empty ? <SetupCard navigation={navigation} /> : null}

      {!empty ? (
        <View style={styles.status}>
          <Eyebrow>{STATUS.eyebrow}</Eyebrow>
          <T role="subject" accessibilityRole="header" style={styles.statusTitle}>{STATUS.title}</T>
          <T role="sub" tone="muted">{STATUS.sub}</T>
          <View style={styles.statusAction}><PrimaryButton label={STATUS.action} onPress={() => navigation.navigate('CoachReview')} /></View>
        </View>
      ) : null}

      <Panel style={styles.panel}>
        <RowLink
          first
          inPanel
          leadingIcon={decision ? 'coach' : 'calendar'}
          label={panelLabel}
          detail={panelDetail}
          accessibilityLabel={panelA11y}
          onPress={panelPress}
        />
      </Panel>

      <View style={styles.rows}>
        <RowLink first label="Your week" detail={YOUR_WEEK_SUB} onPress={() => navigation.navigate('WeeklyStory')} />
        {!empty ? <RowLink label="Past decisions" onPress={() => navigation.navigate('CoachOutput')} /> : null}
        {!empty ? <RowLink label={PROGRESS_LINK.label} detail={quiet ? PROGRESS_LINK.quiet : PROGRESS_LINK.open} onPress={() => navigation.navigate('Progress')} /> : null}
      </View>

      {!empty ? (
        <View style={styles.section}>
          <SectionHead title="Your coaching setup" />
          <RowLink first label="Goal and phase" detail={GOAL_SUB} onPress={() => navigation.navigate('ProGoalSetup')} />
          <RowLink label="Nutrition targets" detail={TARGETS_SUB} onPress={() => navigation.navigate('NutritionTargets')} />
          {decision ? <RowLink label="Injuries and limitations" detail={INJURIES_SUB} onPress={() => navigation.navigate('HowYouTrain')} /> : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHead title="Safety checks" />
        <RowLink first label="Goal lock" detail={GOAL_LOCK_SUB} onPress={() => navigation.navigate('GoalLockConsent', { editMode: true })} />
        <RowLink label="Wellbeing check" detail={WELLBEING_SUB} onPress={() => navigation.navigate('WellbeingCheck')} />
      </View>

      <View style={styles.section}>
        <SectionHead title="Community and profile" />
        <RowLink first label="Community" onPress={() => navigation.navigate('Community')} />
        <RowLink label="Your profile" detail={PROFILE_SUB} onPress={() => navigation.navigate('Settings')} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  status: { paddingTop: 6 },
  statusTitle: { marginTop: 5, marginBottom: 7 },
  statusAction: { marginTop: 16, marginBottom: 20 },
  panel: { marginTop: 4 },
  rows: { marginTop: 14 },
  section: { marginTop: 22 },
  setup: { paddingVertical: 14, marginBottom: 14 },
  setupBody: { marginTop: 6 },
  setupAction: { marginTop: 14, marginBottom: 4 },
});
