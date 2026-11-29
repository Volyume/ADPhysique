/**
 * Coach home (YouScreen) in the stage 2 kit. One component, five states chosen
 * by `route.params.state`: 'default', 'empty' (coaching not set up), 'check-in-due',
 * 'decision' (this week's decision waiting, with the injuries line S7) and
 * 'screening' (positive screening score: the neutral ledger line, S15).
 * Strings: see ./data.js. Layout follows the approved Coach screen (status,
 * View coaching review, Weekly check-in panel) with the Progress rows drawn
 * inline below it, as the navigation recommendation chose.
 */
import { StyleSheet, View } from 'react-native';
import {
  T, Page, ScreenHeader, Eyebrow, SectionHead, Panel, RowLink, PrimaryButton, TextAction, AttentionLine, Icon, pv,
} from '../../kit';
import Press from '../../kit/Press';
import {
  STATUS, CHECKIN_DEFAULT_DETAIL, CHECKIN_OPEN_TITLE, FIRST_CHECKIN_NO_WEIGHT_TITLE, THIS_WEEK_DECISION_TITLE,
  ESTABLISHED_CHECKIN_TITLE, CHECKIN_DUE_LINE, CHECKIN_DUE_ACTION, YOUR_WEEK_SUB, PILLARS, GOAL_SUB, TARGETS_SUB,
  GOAL_LOCK_SUB, WELLBEING_SUB, INJURIES_SUB, PROFILE_SUB, SETUP_COPY,
} from './data';

function PillarRow({ pillar, onPress, first }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${pillar.label}, ${pillar.state}, ${pillar.evidence}`}
      onPress={onPress}
      style={[styles.pillar, !first && styles.rule]}
      pressedStyle={styles.pressed}
    >
      <View style={styles.pillarCopy}>
        <Eyebrow>{pillar.label}</Eyebrow>
        <T role="label" style={styles.pillarState}>{pillar.state}</T>
        <T role="detail" tone="muted" style={styles.pillarEvidence}>{pillar.evidence}</T>
      </View>
      <Icon name="chevron" size={17} color={pv.color.muted} />
    </Press>
  );
}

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
  const screening = state === 'screening';

  // The card under the status: the check-in state, or this week's decision once it exists (YouScreen.js).
  let panelLabel = 'Weekly check-in';
  let panelDetail = CHECKIN_DEFAULT_DETAIL;
  let panelPress = () => navigation.navigate('WeeklyCheckIn');
  let panelA11y;
  if (due) panelDetail = CHECKIN_OPEN_TITLE;
  if (screening) panelDetail = ESTABLISHED_CHECKIN_TITLE;
  if (empty) panelDetail = FIRST_CHECKIN_NO_WEIGHT_TITLE;
  if (decision) {
    panelLabel = THIS_WEEK_DECISION_TITLE;
    panelDetail = null;
    panelPress = () => navigation.navigate('CoachOutput');
    panelA11y = "Open this week's coaching decision";
  }

  return (
    <Page header={<ScreenHeader title="Coach" date="Sample data" />} testID="coach-home">
      {empty ? <SetupCard navigation={navigation} /> : null}

      {due ? (
        <View style={styles.block}>
          <AttentionLine actionLabel={CHECKIN_DUE_ACTION} onAction={() => navigation.navigate('WeeklyCheckIn')}>{CHECKIN_DUE_LINE}</AttentionLine>
        </View>
      ) : null}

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
      </View>

      {!empty ? (
        <>
          <View style={styles.section}>
            <SectionHead title="Your progress" />
            {PILLARS.map((p, i) => <PillarRow key={p.key} pillar={p} first={i === 0} onPress={() => navigation.navigate(p.route)} />)}
          </View>
          <View style={styles.section}>
            <SectionHead title="Looking back" />
            <RowLink first label="Consistency" onPress={() => navigation.navigate('Consistency')} />
            <RowLink label="Recaps" onPress={() => navigation.navigate('RecapStory')} />
          </View>
        </>
      ) : null}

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
        <RowLink first leadingIcon="community" label="Community" onPress={() => navigation.navigate('Community')} />
        <RowLink label="Your profile" detail={PROFILE_SUB} onPress={() => navigation.navigate('Settings')} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 4, marginBottom: 12 },
  status: { paddingTop: 6 },
  statusTitle: { marginTop: 5, marginBottom: 7 },
  statusAction: { marginTop: 16, marginBottom: 20 },
  panel: { marginTop: 4 },
  rows: { marginTop: 14 },
  section: { marginTop: 22 },
  setup: { paddingVertical: 14, marginBottom: 14 },
  setupBody: { marginTop: 6 },
  setupAction: { marginTop: 14, marginBottom: 4 },
  pillar: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  pillarCopy: { flex: 1, minWidth: 0 },
  pillarState: { marginTop: 2 },
  pillarEvidence: { marginTop: 2 },
  pressed: { opacity: 0.7 },
});
