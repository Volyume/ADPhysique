/**
 * Today (LOC-766, piece 2a). One component draws every Today frame from a
 * small state description, so each state is the same screen with one thing
 * changed (S11, S15). Safety states follow `LOC-754-suggestions.md` S15 and
 * `src/lib/home/evidencePanel.js`: under calm mode, an open ED flag, a failed
 * read or a positive screening score the weekly evidence pane drops to its
 * neutral variant (no weigh-in count, no weight ask); the last-weight figure
 * in the weigh-in box is withheld under an open flag or a failed read only.
 * Preview-only: no store, no engine; the strings marked "code" are copied from
 * the files named in `data.js`.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { T, pv, Icon, CommunityEntry, Eyebrow, PrimaryButton, Panel, RowLink, TextAction, SectionHead, formatCount, joinSep } from '../kit';
import { Screen, Blocks, SheetRows, Stats } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const MORE_LABEL = 'Workout options';

function MoreButton({ onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={MORE_LABEL} hitSlop={pv.hit.slop(44)} onPress={onPress} style={styles.more}>
      <Icon name="more" size={22} />
    </Pressable>
  );
}

const NEXT = {
  next: { eyebrow: 'Next workout', name: D.WORKOUT_NEXT, sub: `${W.EXERCISE_COUNT} exercises`, button: 'Start workout' },
  weekComplete: { eyebrow: 'This week', name: 'Week complete', sub: `${W.WEEK.perWeek} of ${W.WEEK.perWeek} workouts done. Your next workout starts on Monday.`, button: 'Start a blank workout' },
  blockComplete: { eyebrow: 'Training block', name: 'Block complete', sub: `${W.WEEK.of} weeks done. Choose what comes next.`, button: 'Choose next block' },
  reEntry: { eyebrow: 'Next workout', name: D.WORKOUT_NEXT, sub: joinSep(`${W.EXERCISE_COUNT} exercises`, 'last session 12 days ago'), button: 'Start workout' },
  inProgress: { eyebrow: 'Workout in progress', name: 'Workout in progress', sub: 'Tap to return to your workout', button: 'Return to workout' },
};

/** The "needs you" line texts, keyed as todayLineArbiter keys them. */
export const LINES = {
  block_complete: { text: D.CODE.blockFinished, action: 'Choose' },
  plan_update: { text: D.CODE.planUpdate, action: 'Update' },
  coach_decision: { text: D.CODE.coachDecisionKcal(W.TARGETS.kcal), action: 'See why' },
  check_in: { text: D.CODE.checkIn, action: 'Check in' },
  limitation: { text: D.CODE.limitationNamed('your left shoulder'), action: 'Open' },
  limitation_generic: { text: D.CODE.limitationGeneric, action: 'Open' },
  recovery_planned: { text: D.CODE.recoveryPlanned, action: 'Read' },
  recovery_fatigue: { text: D.CODE.recoveryFatigue, action: 'See why' },
  re_entry: { text: D.CODE.reEntry, action: 'Answer' },
  plan_rebuilt: { text: D.CODE.planRebuilt, action: 'See' },
  nutrition_phase: { text: D.CODE.nutritionPhase('a cut'), action: 'Update' },
};

const EXTRAS = {
  plateau: { t: 'note', title: 'Incline dumbbell press', text: `Your best set has stayed at ${W.RECENT_BEST.bestText} for four sessions.` },
  friends: { t: 'rows', rows: [{ icon: 'community', label: `${W.SOCIAL.trainedToday} people you follow trained today`, to: 'Community' }] },
  // A row, not a second dark button: "Start workout" stays the one primary action on Today (LOC-768 round 3, item 50).
  offerCoaching: { t: 'rows', rows: [{ label: 'Set up coaching', detail: 'Answer a few questions and your weekly coaching starts.' }] },
  offerInjuries: { t: 'note', title: 'Any injuries or limitations?', text: 'Tell us once and your plan and swaps will work around them.' },
  offerWho: { t: 'rows', rows: [{ icon: 'community', label: 'See who is training', detail: 'People at your gym and people you follow', to: 'Community' }] },
};

/**
 * @param {{ state?: 'default'|'empty'|'loading'|'offline'|'long', next?: keyof typeof NEXT, line?: keyof typeof LINES,
 *   extra?: keyof typeof EXTRAS, safety?: 'normal'|'calm'|'flag'|'scoff', sheet?: 'options'|'weighin'|'rebuild'|'whatsnew'|null,
 *   toast?: string, mini?: object, tab?: string, navigation?: any }} props
 */
export default function TodayScreen({ state = 'default', next = 'next', line, extra, safety = 'normal', sheet = null, toast, mini, tab, navigation, unread = W.SOCIAL.unread }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const [open, setOpen] = useState(sheet);
  const neutral = safety !== 'normal'; // calm, open flag, failed read and positive screening all read the neutral pane
  const n = NEXT[next];
  const longNames = state === 'long';
  // The long frames name the same two workouts as Train's long frame: the next one "...A", yesterday's "...B" (item 8).
  const name = longNames && next === 'next' ? W.longWorkoutName(D.WORKOUT_NEXT) : n.name;
  const lastName = longNames ? W.longWorkoutName(D.WORKOUT_LAST) : D.WORKOUT_LAST;
  const lineItem = line ? LINES[line] : null;

  let sheetNode = null;
  if (open === 'options') {
    sheetNode = {
      title: MORE_LABEL,
      children: <SheetRows go={go} rows={[...D.CODE.sheet.map((r) => ({ ...r, to: r.label === 'View workout' ? 'RoutinePreview' : undefined })), { label: 'Pick a different session', detail: `Up next: ${D.PLAN_DAYS.filter((d) => !d.done && !d.next).map((d) => d.name).join(', ')}` }]} />,
    };
  } else if (open === 'weighin') {
    sheetNode = {
      title: 'Morning weight',
      children: (
        <View>
          <T role="sub" tone="muted">Log today's weight.</T>
          <View style={styles.weighBox}>
            <T role="big">{safety === 'flag' ? '' : D.load(D.BODY.last)}</T>
            {safety === 'flag' ? <T role="sub" tone="muted">Enter today's weight.</T> : <T role="detail" tone="muted">Last weigh-in. Change it to today's reading.</T>}
          </View>
          <PrimaryButton label="Save weight" />
        </View>
      ),
    };
  } else if (open === 'rebuild') {
    sheetNode = {
      title: 'Your plan was updated',
      children: (
        <View>
          <T role="body" style={styles.sheetLine}>{`Training days stay at ${W.WEEK.perWeek} a week.`}</T>
          <T role="body" style={styles.sheetLine}>Two exercises were swapped for what you have at your gym.</T>
          <View style={{ marginTop: 14 }}><PrimaryButton label="Got it" /></View>
        </View>
      ),
    };
  } else if (open === 'whatsnew') {
    sheetNode = {
      title: "What's new",
      children: (
        <View>
          <T role="label" style={styles.sheetLine}>A new look for Volyume</T>
          <T role="detail" tone="muted">Five tabs: Today, Train, Nutrition, Progress and Coach.</T>
          <View style={{ marginTop: 14 }}><PrimaryButton label="Got it" /></View>
        </View>
      ),
    };
  }

  const header = {
    title: 'Today', date: D.DATE,
    trailing: <CommunityEntry unread={unread} onPress={go ? () => go('Community') : undefined} />,
  };

  if (state === 'loading') {
    return <Screen {...header} tab={tab}><Blocks blocks={[{ t: 'skeleton' }]} /></Screen>;
  }

  const attention = lineItem ? { t: 'attention', text: lineItem.text, action: lineItem.action, top: 4 } : null;
  const emptyBlock = state === 'empty'
    ? { t: 'empty', title: 'Choose your programme', sub: 'Build a plan or pick one from the library, and your next workout appears here.', action: 'Choose programme', to: 'PlanLibrary' }
    : null;

  const hero = state === 'empty' ? null : (
    <View style={{ marginTop: lineItem ? 14 : 4 }}>
      <View style={styles.eyebrowRow}>
        <Eyebrow>{n.eyebrow}</Eyebrow>
        {next === 'next' || next === 'reEntry' ? <MoreButton onPress={() => setOpen('options')} /> : null}
      </View>
      {next === 'inProgress' ? <T role="subject">{n.name}</T> : <Blocks blocks={[{ t: 'subject', text: name, siblings: longNames ? D.WORKOUTS_LONG : undefined }]} />}
      <T role="sub" tone="muted" style={{ marginTop: 3 }}>{n.sub}</T>
      <View style={{ marginTop: 14 }}>
        <PrimaryButton label={n.button} icon="play" onPress={go ? () => go('ActiveWorkout') : undefined} testID="today-start" />
      </View>
    </View>
  );

  const panel = state === 'empty' ? null : (
    <View style={{ marginTop: 14 }}>
      <Panel>
        <RowLink
          first inPanel chevron={false} leadingIcon="weight" label="Morning weight"
          detail={neutral ? undefined : 'Not logged today'}
          trailing={<TextAction label="Log weight" onPress={() => setOpen('weighin')} />}
        />
        <RowLink inPanel chevron={false} leadingIcon="nutrition" label="Nutrition" detail={W.REMAINING_TEXT} trailing={<TextAction label="Log food" />} />
      </Panel>
    </View>
  );

  const week = state === 'empty' ? null : (
    <>
      <View style={{ marginTop: 22 }}><SectionHead title="Your week" linkLabel="View progress" onLinkPress={go ? () => go('Progress') : undefined} /></View>
      <Stats top={8} items={[{ value: `${W.THIS_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`, label: 'Workouts done', ring: [W.THIS_WEEK_TRAINING.sessions, W.WEEK.perWeek] }, ...(neutral ? [] : [{ value: `${W.WEIGH_INS_THIS_WEEK.logged} of ${W.WEIGH_INS_THIS_WEEK.of}`, label: 'Weigh-ins logged', ring: [W.WEIGH_INS_THIS_WEEK.logged, W.WEIGH_INS_THIS_WEEK.of] }])]} />
      <View style={styles.rule} />
      <SectionHead title="Coaching" linkLabel={neutral ? undefined : 'Training block on track'} />
      <RowLink first label="Latest review" detail={W.LAST_REVIEW_TEXT} onPress={go ? () => go('Coach') : undefined} />
      <RowLink label="Next check-in" detail={W.CHECKIN.inDays} />
      <View style={styles.rule} />
      <Eyebrow>{joinSep('Last workout', 'Yesterday')}</Eyebrow>
      <RowLink first label={lastName} detail={joinSep(`${W.LAST_WORKOUT.min} min`, `${W.LAST_WORKOUT.sets} sets`, `${formatCount(W.LAST_WORKOUT.loadKg)} kg lifted`)} onPress={go ? () => go('WorkoutSummary') : undefined} />
    </>
  );

  return (
    <Screen {...header} tab={tab} offline={state === 'offline'} toast={toast} mini={mini} sheet={sheetNode}>
      {attention ? <Blocks blocks={[attention]} go={go} /> : null}
      {hero}
      {panel}
      {extra ? <Blocks blocks={[EXTRAS[extra]]} go={go} /> : null}
      {emptyBlock ? <Blocks blocks={[emptyBlock]} go={go} /> : null}
      {week}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  rule: { height: 1, backgroundColor: pv.color.line, marginVertical: 14 },
  weighBox: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 14, marginVertical: 14, minHeight: 72 },
  sheetLine: { marginBottom: 8 },
});
