/**
 * Train home (LOC-766): plan card, week bar, this week, volume strip, block
 * card, Recent sessions, Your setup, Plans, Saved workouts. States: default,
 * empty (no programme), long (look-alike programme names, S10), with the
 * active-session mini bar optional.
 */
import { useState } from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { T, pv, Icon, Eyebrow, Panel, RowLink, joinSep } from '../kit';
import { Screen, Blocks, SheetRows } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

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
              <RowLink key={d.name} first={i === 0} inPanel label={d.name} detail={d.detail} onPress={go ? () => go('RoutineDetail') : undefined} leadingIcon={d.done ? 'check' : 'play'} />
            ))}
          </Panel>
        ) },
        { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
        { t: 'section', title: 'This week' },
        { t: 'stats', items: [{ value: `${W.THIS_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`, label: 'Workouts done', ring: [W.THIS_WEEK_TRAINING.sessions, W.WEEK.perWeek] }, { value: String(W.THIS_WEEK_TRAINING.sets), label: `Sets across ${W.MUSCLES_TRAINED_THIS_WEEK} muscles` }] },
        { t: 'rows', rows: [row('Volume', 'Weekly sets per muscle', 'VolumeHeatmap')] },
        { t: 'section', title: 'Training block' },
        { t: 'panel', rows: [{ label: `Block ${W.CURRENT_BLOCK} of this programme`, detail: joinSep(W.WEEK_LABEL, 'on track'), to: 'MesocycleBuilder' }], top: 6 },
        { t: 'section', title: 'Recent sessions', link: 'All sessions', to: 'WorkoutHistory' },
        { t: 'rows', rows: W.WORKOUTS.slice(0, 3).map((w, i) => (i === 0 ? row(w.name, W.workoutDetail(w, { yesterday: true }), 'WorkoutSummary', { action: 'Repeat', actionIcon: null }) : row(w.name, W.workoutDetail(w)))), top: 4 },
        { t: 'section', title: 'Manage programme' },
        { t: 'rows', rows: [row('Adjust training plan', 'Schedule, equipment and focus', 'PlanUpdate'), row('Training blocks', 'Previous blocks and long-term progress', 'MesocycleBuilder'), row('Injuries & limitations', undefined, 'HowYouTrain'), row('Plan library', undefined, 'PlanLibrary')], top: 4 },
        { t: 'section', title: 'Plans' },
        { t: 'rows', rows: [row('Create your own', undefined, 'ManualBuilder'), row('Past blocks', undefined, 'MesocycleBuilder'), row('Previous plans'), row('Archived plans')], top: 4 },
        { t: 'section', title: 'Saved workouts' },
        { t: 'rows', rows: [row('Push', '5 exercises', 'BuildWorkout'), row('Hotel gym', '6 exercises')], top: 4 },
      ]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  weekRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginTop: 10 },
});
