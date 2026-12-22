/**
 * TrackerSyncScreen: Settings > Your data > Tracker sync. A person who logs
 * food in MyFitnessPal or Cronometer connects the phone's health store (Apple
 * Health on iOS, Health Connect on Android) and their meals arrive in the
 * diary. Volyume only ever reads.
 *
 * One state at a time: not available on this phone, not connected, connected
 * and waiting, both trackers sharing (the person picks one), or receiving.
 * On Android the permission screen is a separate app, so the answer is read
 * when Volyume returns to the front; it is never reopened by itself.
 */
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import useReturnToTab from '../hooks/useReturnToTab';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import BottomSheet from '../components/BottomSheet';
import Button from '../components/Button';
import Card from '../components/Card';
import ChipRow from '../components/ChipRow';
import EmptyState from '../components/EmptyState';
import PanelFootnote from '../components/PanelFootnote';
import PromptCard from '../components/PromptCard';
import SectionLabel from '../components/SectionLabel';
import { SkeletonPage } from '../components/States';
import Type from '../components/Type';
import { useToast } from '../components/Toast';
import * as haptics from '../lib/haptics';
import { logError } from '../lib/errorLog';
import { formatRelativeTime } from '../lib/syncStatusLabel';
import {
  chooseTracker, connectTracker, disconnectTracker, getTrackerSyncState,
  onTrackerSyncChange, openHealthSettings, recheckAccess, syncTrackerIntake,
} from '../lib/food/trackerSync';
import { TRACKER_LABEL } from '../lib/food/trackerSync/sources';
import { redesignTokens } from '../styles/theme';

const S = redesignTokens.space;
const STORE = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
const CHECK_FAILED = 'The last check did not finish. Volyume tries again each time you open the app.';
const NEEDS_CONNECTION = 'Volyume needs a connection to check your diary first. Nothing was changed.';
const SAVED_OFFLINE = 'Saved. Volyume will check your diary when the connection is back.';

const STEPS = [
  `In MyFitnessPal or Cronometer, open its settings, connect ${STORE} and allow it to share nutrition.`,
  'Tap Connect below and allow Volyume to read energy, protein, carbohydrates and fat.',
];

const WAITING_HELP = Platform.OS === 'ios'
  ? 'If nothing appears, check that your tracker is sharing nutrition with Apple Health, and that Volyume is allowed to read it: Health app, Sharing, Apps, Volyume.'
  : 'If nothing appears, check that your tracker is sharing nutrition with Health Connect.';

const TRACKER_OPTIONS = Object.entries(TRACKER_LABEL).map(([value, label]) => ({ value, label }));

export default function TrackerSyncScreen({ navigation, route }) {
  // The Diary's two doors pass `returnToTab`, so Back goes to the Diary rather than Coach.
  useReturnToTab(navigation, route);
  const userId = useAppStore((s) => s.user?.id);
  const toast = useToast();
  const live = useSettingsStyles();
  const [sync, setSync] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // 'connect' | 'check' | 'choose' | 'stop' while one of those is running.
  const [busy, setBusy] = useState(null);
  const [denied, setDenied] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  // Set while the Health Connect permission screen is expected to be open.
  const awaitingRef = useRef(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setSync(await getTrackerSyncState(userId, { refresh: true }));
      setLoadFailed(false);
    } catch (e) {
      logError('TrackerSyncScreen.load', e);
      setLoadFailed(true);
    }
  }, [userId]);

  const connect = useCallback(async ({ takeOver = false } = {}) => {
    if (!userId) return;
    setBusy('connect');
    setDenied(false);
    try {
      const result = await connectTracker(userId, { takeOver });
      if (result.status === 'awaiting_access') {
        // A permission screen that did not open gets the same way forward as a refusal.
        if (result.opened === false) setDenied(true);
        else awaitingRef.current = { takeOver };
      } else if (result.status === 'offline') {
        toast.show(result.saved ? SAVED_OFFLINE : NEEDS_CONNECTION, { variant: 'error' });
      } else if (result.status === 'error') {
        toast.show(CHECK_FAILED, { variant: 'error' });
      }
    } catch (e) {
      logError('TrackerSyncScreen.connect', e);
      toast.show('Could not connect. Please try again.', { variant: 'error' });
    } finally {
      await load();
      setBusy(null);
    }
  }, [userId, load, toast]);

  const onReturn = useCallback(async () => {
    try {
      const awaiting = awaitingRef.current;
      if (awaiting) {
        awaitingRef.current = null;
        if ((await recheckAccess()) === true) {
          await connect(awaiting);
          return;
        }
        setDenied(true);
      } else {
        await syncTrackerIntake(userId, { reason: 'screen' });
      }
    } catch (e) {
      logError('TrackerSyncScreen.return', e);
    }
    await load();
  }, [userId, connect, load]);

  useFocusEffect(useCallback(() => {
    load();
    const unsubscribe = onTrackerSyncChange(() => { load(); });
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') onReturn();
    });
    return () => {
      unsubscribe();
      subscription?.remove?.();
    };
  }, [load, onReturn]));

  async function checkAgain() {
    haptics.selection();
    setBusy('check');
    try {
      const result = await syncTrackerIntake(userId, { reason: 'screen' });
      const next = await getTrackerSyncState(userId);
      setSync(next);
      if (result.status === 'ok') {
        const changed = result.added + result.updated + result.removed > 0;
        const done = changed || next.daysReceived > 0 ? 'Up to date' : 'Nothing new yet';
        toast.show(done, { variant: 'success' });
      } else if (result.status === 'offline') {
        toast.show('No connection. Volyume will check your diary when it is back.', { variant: 'error' });
      } else if (result.status === 'error') {
        toast.show(CHECK_FAILED, { variant: 'error' });
      }
    } catch (e) {
      logError('TrackerSyncScreen.check', e);
      toast.show(CHECK_FAILED, { variant: 'error' });
    } finally {
      setBusy(null);
    }
  }

  // The open call answers false when the phone could not show the page.
  async function openHealth() {
    if (!(await openHealthSettings())) {
      toast.show("Health Connect could not be opened. Look for it in your phone's settings or app store.", { variant: 'error' });
    }
  }

  async function choose(tracker) {
    if (busy || tracker === sync?.tracker) return;
    haptics.selection();
    setBusy('choose');
    try {
      const result = await chooseTracker(userId, tracker);
      if (result.status === 'offline') toast.show(result.saved ? SAVED_OFFLINE : NEEDS_CONNECTION, { variant: 'error' });
    } catch (e) {
      logError('TrackerSyncScreen.choose', e);
      toast.show('That was not saved. Please try again.', { variant: 'error' });
    } finally {
      await load();
      setBusy(null);
    }
  }

  async function stop(removeRows) {
    setConfirmStop(false);
    setBusy('stop');
    try {
      const result = await disconnectTracker(userId, { removeRows });
      if (result.status === 'offline') toast.show(NEEDS_CONNECTION, { variant: 'error' });
      else if (result.status === 'off') toast.show('Tracker sync is off', { variant: 'success' });
    } catch (e) {
      logError('TrackerSyncScreen.stop', e);
      toast.show('Could not stop syncing. Please try again.', { variant: 'error' });
    } finally {
      await load();
      setBusy(null);
    }
  }

  const importDoor = (sub) => (
    <View style={[styles.section, live.section, local.gapAbove]}>
      <SettingRow
        icon="restaurant-outline"
        label="Import food history"
        sub={sub}
        // The same file picker as that screen's own row, opened on arrival.
        onPress={() => navigation.navigate('SettingsData', { importFood: Date.now() })}
      />
    </View>
  );

  const checkButton = (
    <Button
      title="Check again"
      variant="secondary"
      loading={busy === 'check'}
      onPress={checkAgain}
      style={local.gapAbove}
    />
  );

  function connectedBody() {
    const accessNotice = sync.hasAccess === false ? (
      <PromptCard
        line="Volyume is no longer allowed to read Health Connect."
        actionLabel="Allow"
        actionKind="button"
        onAction={() => connect()}
        // After two refusals Android stops showing its permission screen.
        secondaryLabel={denied ? 'Open Health Connect' : undefined}
        onSecondary={denied ? openHealth : undefined}
      />
    ) : null;

    // Offered whenever both trackers share: to pick one, or to change it.
    const chooser = sync.needsChoice || sync.trackers.length > 1 ? (
      <>
        <SectionHeader title="Which one do you log in?" />
        <View style={[styles.section, live.section]}>
          <View style={local.panelInset}>
            <ChipRow
              columns={1}
              accessibilityLabel="Which one do you log in?"
              options={TRACKER_OPTIONS}
              value={sync.tracker}
              onChange={choose}
            />
          </View>
          <PanelFootnote text="Only one is followed, so nothing is counted twice." />
          {sync.tracker ? <PanelFootnote text="If you switch, days which keep their meals will not get new ones from the tracker." /> : null}
        </View>
      </>
    ) : null;

    if (sync.needsChoice) {
      return (
        <>
          {accessNotice}
          {chooser}
        </>
      );
    }

    if (sync.daysReceived === 0 && !sync.tracker) {
      return (
        <>
          {accessNotice}
          <Card>
            <Type role="labelStrong" accessibilityRole="header">Connected</Type>
            <Type role="sub" style={local.cardLine}>
              {sync.lastError ? CHECK_FAILED : 'Nothing has arrived yet. Log a food in your tracker, then come back.'}
            </Type>
            <Type role="sub" tone="muted" style={local.cardLine}>{WAITING_HELP}</Type>
          </Card>
          {checkButton}
        </>
      );
    }

    const label = sync.trackerLabel;
    return (
      <>
        {accessNotice}
        {chooser}
        <View style={[styles.section, live.section]}>
          {chooser ? null : (
            <SettingRow icon="swap-horizontal-outline" label="Following" value={label ?? 'Not chosen yet'} showArrow={false} />
          )}
          <SettingRow
            icon="time-outline"
            label="Last update"
            value={formatRelativeTime(sync.lastChangeAt, Date.now()) ?? 'Nothing yet'}
            showArrow={false}
          />
          <SettingRow icon="calendar-outline" label="Days received" value={String(sync.daysReceived)} showArrow={false} />
          {sync.lastError ? <PanelFootnote text={CHECK_FAILED} /> : null}
          {label && sync.macrosMissingDays > 0 ? (
            <PanelFootnote text={`${label} has sent calories only for some recent meals, so protein, carbs and fat are not counted for those.`} />
          ) : null}
        </View>
        {checkButton}
      </>
    );
  }

  // Sync can be turned off from every connected state, also when nothing has
  // arrived yet, a choice is pending, or the health store has since gone.
  const stopButton = sync?.connected && !sync.elsewhere ? (
    <Button
      title="Stop syncing"
      variant="destructiveOutline"
      loading={busy === 'stop'}
      onPress={() => setConfirmStop(true)}
      style={local.gapAbove}
    />
  ) : null;

  function body() {
    if (!sync) {
      return loadFailed ? (
        <EmptyState title="Could not load tracker sync" text="Please try again in a moment." actionLabel="Try again" onAction={load} />
      ) : <SkeletonPage />;
    }

    if (!sync.available && sync.reason === 'needs_install') {
      return (
        <>
          <Card>
            <Type role="labelStrong" accessibilityRole="header">Health Connect is needed</Type>
            <Type role="sub" tone="muted" style={local.cardLine}>
              {"MyFitnessPal and Cronometer share your food through Health Connect, Google's free health store. Install or update it, then come back."}
            </Type>
            <Button title="Get Health Connect" onPress={openHealth} style={local.gapAbove} />
          </Card>
          {stopButton}
          {importDoor('For older days')}
        </>
      );
    }

    if (!sync.available && sync.reason === 'unknown') {
      return (
        <>
          <EmptyState title="Could not load tracker sync" text="Please try again in a moment." actionLabel="Try again" onAction={load} />
          {stopButton}
        </>
      );
    }

    if (!sync.available) {
      return (
        <>
          <EmptyState title="This phone cannot share food between apps" text="You can still bring in a file from your tracker." />
          {stopButton}
          {importDoor()}
        </>
      );
    }

    if (sync.elsewhere) {
      return (
        <>
          <Card>
            <Type role="labelStrong" accessibilityRole="header">Syncing was set up on another phone or an earlier install.</Type>
            <Button
              title="Sync from this phone instead"
              variant="secondary"
              loading={busy === 'connect'}
              onPress={() => connect({ takeOver: true })}
              style={local.gapAbove}
            />
          </Card>
          {denied && sync.hasAccess === false ? (
            <PromptCard
              line="Volyume was not allowed to read nutrition, so syncing has not moved."
              actionLabel="Open Health Connect"
              actionKind="button"
              onAction={openHealth}
            />
          ) : null}
          {importDoor('For older days')}
        </>
      );
    }

    if (!sync.connected) {
      return (
        <>
          <Type role="body" paragraph>
            Log your food in MyFitnessPal or Cronometer and your diary, targets and coaching here keep up on their own. There is nothing to enter twice.
          </Type>
          <View style={[styles.section, live.section, local.gapAbove]}>
            <View style={local.panelInset} accessibilityRole="list">
              {STEPS.map((line, i) => (
                <View key={line} style={local.stepLine} accessible accessibilityLabel={`${i + 1}. ${line}`}>
                  <Type role="body" tone="muted" style={local.stepNumber}>{`${i + 1}.`}</Type>
                  <Type role="body" style={local.stepText}>{line}</Type>
                </View>
              ))}
            </View>
          </View>
          <View style={[styles.section, live.section]}>
            <SettingRow icon="nutrition-outline" label="What comes across" sub="Calories, protein, carbs and fat for each meal, and its name when the tracker sends one" showArrow={false} />
            <SettingRow icon="lock-closed-outline" label="What stays in your tracker" sub="Everything else" showArrow={false} />
            <SettingRow icon="eye-outline" label="What Volyume changes there" sub="Nothing. It only reads." showArrow={false} />
          </View>
          {denied && sync.hasAccess === false ? (
            <PromptCard
              line="Volyume was not allowed to read nutrition, so nothing is connected."
              actionLabel="Open Health Connect"
              actionKind="button"
              onAction={openHealth}
            />
          ) : null}
          {/* sweep-allow competing-primary: the other filled buttons are in states never drawn with this one (Health Connect missing, the stop sheet) */}
          <Button title="Connect" loading={busy === 'connect'} onPress={() => connect()} style={local.gapAbove} />
          {importDoor('For older days')}
        </>
      );
    }

    return (
      <>
        {connectedBody()}
        {stopButton}
        {importDoor('For older days')}
      </>
    );
  }

  return (
    <SettingsPage title="Tracker sync">
      {body()}
      <BottomSheet visible={confirmStop} onClose={() => setConfirmStop(false)} scroll accessibilityLabel="Stop syncing?">
        <SectionLabel heading>Stop syncing?</SectionLabel>
        <Type role="sub" style={local.cardLine}>Food that has already come in can stay in your diary or be removed.</Type>
        <Type role="sub" style={local.cardLine}>Days which keep their meals will not get new ones from the tracker if you reconnect.</Type>
        <View style={local.sheetActions}>
          <Button title="Stop and keep it" onPress={() => stop(false)} />
          <Button title="Stop and remove it" variant="destructiveOutline" onPress={() => stop(true)} />
          <Button title="Cancel" variant="tertiary" onPress={() => setConfirmStop(false)} />
        </View>
      </BottomSheet>
    </SettingsPage>
  );
}

const local = StyleSheet.create({
  gapAbove: { marginTop: S.md },
  cardLine: { marginTop: S.sm },
  panelInset: { paddingHorizontal: S.lg, paddingVertical: S.md, gap: S.sm },
  stepLine: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  stepNumber: { minWidth: S.xl },
  stepText: { flex: 1, minWidth: 0 },
  sheetActions: { marginTop: S.lg, gap: S.sm },
});
