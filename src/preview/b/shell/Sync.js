/**
 * Toast, sync status and offline, one tab each (A5 toast, A6). Every line is
 * the app's own; the figures are sample data.
 *
 * YourData (Coach tab: Settings sits in the Coach stack), SettingsDataScreen
 * "Your data", Cloud sync row. The sub line is built by lib/syncStatusLabel.js
 * formatLastSynced:
 *   'pending'  "Last saved online just now. 1 change waiting to be saved online."
 *              (saved just now, one change in the queue: the smallest sample)
 *   'saved'    "Last saved online just now." with the toast the manual sync shows
 *              when nothing is waiting, "Everything is backed up and safe."
 *              (handleSyncNow, success variant; the kit toast is the one ink toast)
 * FoodOffline (Nutrition tab), FoodSearchScreen: the empty state it shows when
 *   a search finds nothing and the phone is offline, "You are offline, so live
 *   search cannot check the food library. ..." with Add custom food and Clear search.
 * FailedSave (Nutrition tab), DiaryScreen handleLog failure toast, "That food
 *   was not logged. Try again in a moment.", over the diary's meals as they were
 *   (the entry was not added). Meals and figures are the persona's (render 024).
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, RowLink, MealRow, ScreenHeader, OfflineNotice, Toast, SecondaryButton, TextAction } from '../../kit';
import { BackHeader } from '../settings/common';
import { ModalBar, SearchBox } from '../nutrition/common';
import { MEALS, SAMPLE_QUERY } from '../nutrition/data';
import { ToastDock } from './common';

export const SYNC_LINE = {
  pending: 'Last saved online just now. 1 change waiting to be saved online.',
  saved: 'Last saved online just now.',
};
const SYNC_TOAST = 'Everything is backed up and safe.'; // SettingsDataScreen handleSyncNow
const OFFLINE_LINE = 'You are offline, so live search cannot check the food library. Saved foods still work, or add a custom food.'; // FoodSearchScreen
const NOT_LOGGED = 'That food was not logged. Try again in a moment.'; // DiaryScreen handleLog

export function YourData({ navigation, route }) {
  const p = route?.params || {};
  const sync = p.sync || 'pending';
  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title="Your data" navigation={navigation} />} testID="shell-your-data">
        <Panel>
          <RowLink first inPanel label="Cloud sync" detail={SYNC_LINE[sync]} />
          <RowLink inPanel label="Refresh food library" detail="Pull the latest food data now" />
          <RowLink inPanel label="Import from another app" detail="Bring sessions over from Hevy or Strong" />
          <RowLink inPanel label="Back up app data (JSON)" detail="Database records; photo image files stay on this device" />
          <RowLink inPanel label="Restore a snapshot" detail="Automatic safety copies from before each app update" />
        </Panel>
      </Page>
      {p.toast ? <ToastDock><Toast message={SYNC_TOAST} /></ToastDock> : null}
    </View>
  );
}

export function FoodOffline({ navigation }) {
  const [cleared, setCleared] = useState(false);
  return (
    <Page header={<ModalBar title="Add to Lunch" navigation={navigation} />} testID="shell-food-offline">
      <View style={styles.gap}><SearchBox value={cleared ? '' : SAMPLE_QUERY} placeholder="Search foods or brands" /></View>
      {cleared ? null : (
        <>
          <OfflineNotice>{OFFLINE_LINE}</OfflineNotice>
          <View style={styles.actions}>
            <SecondaryButton label="Add custom food" onPress={() => navigation.navigate('AddCustomFood')} />
            <TextAction label="Clear search" icon={null} onPress={() => setCleared(true)} />
          </View>
        </>
      )}
    </Page>
  );
}

export function FailedSave({ navigation }) {
  return (
    <View style={styles.fill}>
      <Page header={<ScreenHeader title="Nutrition" date="Sample data" />} testID="shell-failed-save">
        <View style={styles.gap}>
          {MEALS.map((m, i) => (
            <MealRow key={m.title} first={i === 0} title={m.title} detail={m.detail} actionLabel="Add food" items={m.items} onAction={() => navigation.navigate('FoodSearch')} />
          ))}
        </View>
      </Page>
      <ToastDock><Toast message={NOT_LOGGED} /></ToastDock>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gap: { marginTop: 14 },
  actions: { marginTop: 10, gap: 4, alignItems: 'flex-start' },
});
