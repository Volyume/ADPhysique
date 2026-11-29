/**
 * Train home (LOC-766): plan card, week bar, workouts, Volume, Recent sessions,
 * Saved workouts and one Manage programme list. States: default, empty (no
 * programme), long (look-alike programme and workout names, S10), with the
 * active-session mini bar optional.
 *
 * Programme management sits last and is one list: each destination has ONE entry
 * and a name of its own (LOC-768 item 10). The week's figures and the block card
 * that repeated the header, Today and Progress are not drawn here.
 */
import { useState } from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { T, pv, Icon, Eyebrow, Panel, RowLink, StatusMark } from '../kit';
import { Screen, Blocks, SheetRows } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

/**
 * Programme management: one entry per destination, a name of its own for each. "Past blocks" and the
 * block card were the same door as "Training blocks" (the training blocks screen), so there is one;
 * "Previous plans" and "Archived plans" are the two plan lists of src/screens/PlansScreen.js, told
 * apart by their detail line.
 */
export const MANAGE = [
  row('Adjust training plan', 'Schedule, equipment and focus', 'PlanUpdate'),
  row('Training blocks', 'This block and past blocks', 'MesocycleBuilder'),
  row('Plan library', 'Ready-made plans to start', 'PlanLibrary'),
  row('Create your own', 'Build a plan from scratch', 'ManualBuilder'),
  row('Previous plans', 'Plans you have used before'),
  row('Archived plans', 'Plans you have put away'),
  row('Injuries & limitations', undefined, 'HowYouTrain'),
];

export default function TrainHome({ state = 'default', mini, tab, navigation, sheet }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const [open, setOpen] = useState(!!sheet);
  const long = state === 'long';
  const name = long ? D.PROGRAMME_LONG_A : D.PROGRAMME;

  if (state === 'loading') return <Screen title="Train" tab={tab}><Blocks blocks={[{ t: 'skeleton' }]} /></Screen>;
  if (state === 'empty') {
    return (
      <Screen title="Train" tab={tab} mini={mini}>
        <Blocks go={go} blocks={[
          { t: 'empty', title: 'Choose your programme', sub: 'Build a plan or pick one from the library.', action: 'Choose programme', to: 'PlanLibrary' },
          { t: 'section', title: 'Plans' },
          { t: 'rows', rows: [row('Plan library', undefined, 'PlanLibrary'), row('Create your own', undefined, 'ManualBuilder')] },
          { t: 'section', title: 'Your setup' },
          { t: 'rows', rows: [row('Injuries & limitations', undefined, 'HowYouTrain')] },
        ]} />
      </Screen>
    );
  }
  return (
    <Screen
      title="Train" tab={tab} mini={mini}
      sheet={open ? { title: 'Programme options', children: <SheetRows go={go} rows={[{ label: 'View full plan', to: 'PlanDetail' }, { label: 'Adjust training plan', to: 'PlanUpdate' }, { label: 'Archive plan' }]} /> } : null}
    >
      <View style={styles.eyebrowRow}>
        <Eyebrow>Active programme</Eyebrow>
        <Pressable accessibilityRole="button" accessibilityLabel="Programme options" hitSlop={pv.hit.slop(44)} onPress={() => setOpen(true)} style={styles.more}><Icon name="more" size={22} /></Pressable>
      </View>
      <Blocks go={go} blocks={[
        { t: 'subject', text: name, siblings: long ? D.PROGRAMMES : undefined },
        { t: 'custom', node: (
          <View style={styles.weekRow}>
            <T role="labelStrong">{W.WEEK_LABEL}</T>
            <T role="sub" tone="muted">{`${D.WEEK.perWeek} workouts per week`}</T>
          </View>
        ) },
        { t: 'segbar', total: W.WEEK.of, done: W.WEEK.n - 1 },
        { t: 'section', title: 'Workouts', link: 'View full plan', to: 'PlanDetail' },
        { t: 'custom', node: (
          <Panel>
            {D.PLAN_DAYS.slice(0, 2).map((d, i) => (
              <RowLink key={d.name} first={i === 0} inPanel label={long ? W.longWorkoutName(d.name) : d.name} detail={d.detail} onPress={go ? () => go('RoutineDetail') : undefined} leading={<StatusMark state={d.done ? 'done' : d.next ? 'next' : 'todo'} />} />
            ))}
          </Panel>
        ) },
        { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
        { t: 'rows', rows: [row('Volume', 'Weekly sets per muscle', 'VolumeHeatmap')], top: 14 },
        { t: 'section', title: 'Recent sessions', link: 'All sessions', to: 'WorkoutHistory' },
        { t: 'rows', rows: W.WORKOUTS.slice(0, 3).map((w, i) => {
          const wName = long ? W.longWorkoutName(w.name) : w.name;
          return i === 0 ? row(wName, W.workoutDetail(w, { yesterday: true }), 'WorkoutSummary', { action: 'Repeat', actionIcon: null }) : row(wName, W.workoutDetail(w));
        }), top: 4 },
        { t: 'section', title: 'Saved workouts' },
        { t: 'rows', rows: [row('Push', '5 exercises', 'BuildWorkout'), row('Hotel gym', '6 exercises')], top: 4 },
        { t: 'section', title: 'Manage programme' },
        { t: 'rows', rows: MANAGE, top: 4 },
      ]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  weekRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginTop: 10 },
});
