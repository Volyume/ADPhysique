/**
 * Train home (LOC-766): plan card, week bar, this week, volume strip, block
 * card, Recent sessions, Your setup, Plans, Saved workouts. States: default,
 * empty (no programme), long (look-alike programme names, S10), with the
 * active-session mini bar optional.
 */
import { useState } from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { T, pv, Icon, Eyebrow, Panel, RowLink } from '../kit';
import { Screen, Blocks, SheetRows } from './parts';
import * as D from './data';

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
            <T role="labelStrong">{`Week ${D.WEEK.n} of ${D.WEEK.of}`}</T>
            <T role="sub" tone="muted">{`${D.WEEK.perWeek} workouts per week`}</T>
          </View>
        ) },
        { t: 'segbar', total: 8, done: 2 },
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
        { t: 'stats', items: [{ value: '1 of 4', label: 'Workouts done', ring: [1, 4] }, { value: '20', label: 'Sets across 5 muscles' }] },
        { t: 'rows', rows: [row('Volume', 'Weekly sets per muscle', 'VolumeHeatmap')] },
        { t: 'section', title: 'Training block' },
        { t: 'panel', rows: [{ label: 'Block 3 of this programme', detail: 'Week 3 of 8 · on track', to: 'MesocycleBuilder' }], top: 6 },
        { t: 'section', title: 'Recent sessions', link: 'All sessions', to: 'WorkoutHistory' },
        { t: 'rows', rows: [row(D.WORKOUT_LAST, 'Yesterday · 50 min · 20 sets', 'WorkoutSummary', { action: 'Repeat', actionIcon: null }), row('Legs A', 'Sat 21 Nov · 55 min · 18 sets'), row('Upper Chest & Arms', 'Thu 19 Nov · 52 min · 21 sets')], top: 4 },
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
