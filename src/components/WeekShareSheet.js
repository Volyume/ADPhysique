/**
 * WeekShareSheet: "Share this week", from the weekly review (founder 24-25 Dec 2026).
 *
 * One sheet, two forms of the same week: an image (the share screen's own card, looks, formats and capture) and a plain
 * text summary for a human coach, sent through the phone's share sheet. Nothing is worked out here: lib/weekShare.js
 * reads the week and builds both.
 *
 * The person sees the exact text before it goes. Check-in answers start switched off and only an answer they gave is
 * offered. SAFETY: `withheld` is live from the review screen, and is read strictly when the sheet opens and again at the tap;
 * any one of them takes the coach's reasons out of the text (weekShare.js), and a read that fails withholds. No food or
 * body figure is ever offered.
 *
 * Props:
 *   visible, onClose
 *   request       { userId, weekStart, output, profile }: what loadWeekShare needs
 *   withheld      the review screen's safety verdict, true until known
 *   units         the gym unit
 *   onShareImage  (card) => void, with weekCardData's result; the caller closes the sheet and opens the share screen
 *   onShareRecap  () => void on a great week, which adds the recap card's row; undefined on any other week
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Card from './Card';
import ChipRow from './ChipRow';
import { NavRow, NavGroup } from './NavRow';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import { buildWeekDigest, digestChoices, loadWeekShare, readWeekShareWithheld, weekCardData } from '../lib/weekShare';
import { logError } from '../lib/errorLog';

const readNow = (userId) => readWeekShareWithheld(userId, useAppStore.getState().userProfile?.scoffScore);

export default function WeekShareSheet({ visible, onClose, request, withheld: withheldByScreen = true, units = 'kg', onShareImage, onShareRecap }) {
  const t = useTheme();
  const { userId, weekStart } = request ?? {};
  const [state, setState] = useState({ status: 'loading', week: null });
  const [tries, setTries] = useState(0);
  const [forCoach, setForCoach] = useState(false);
  const [include, setInclude] = useState([]);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  // The latest request, without a new object on each render of the review starting another read.
  const requestRef = useRef(request);
  requestRef.current = request;
  const withheld = withheldByScreen || state.withheld !== false;
  const withheldRef = useRef(withheld);
  withheldRef.current = withheld;
  // Counts openings and closings, so a send still waiting when the sheet was dismissed goes nowhere.
  const openingRef = useRef(0);

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    setState({ status: 'loading', week: null });
    setForCoach(false);
    setInclude([]);
    setSending(false);
    setSendFailed(false);
    Promise.all([loadWeekShare(requestRef.current), readNow(userId)]).then(
      ([week, read]) => { if (alive) setState({ status: 'ready', week, withheld: read }); },
      (e) => {
        logError('WeekShareSheet.load', e);
        if (alive) setState({ status: 'failed', week: null });
      },
    );
    return () => { alive = false; openingRef.current += 1; };
  }, [visible, userId, weekStart, tries]);

  const { status, week } = state;
  const card = useMemo(() => weekCardData(week), [week]);
  const choices = useMemo(() => digestChoices(week), [week]);
  const text = useMemo(
    () => (week ? buildWeekDigest(week, { units, withheld, include }) : ''),
    [week, units, withheld, include],
  );

  async function send() {
    if (sending || !week) return;
    setSending(true);
    setSendFailed(false);
    const opening = openingRef.current;
    try {
      const nowWithheld = await readNow(userId);
      if (opening !== openingRef.current) return;
      await Share.share({ message: buildWeekDigest(week, { units, withheld: nowWithheld || withheldRef.current, include }) });
      if (opening === openingRef.current) onClose();
    } catch (e) {
      logError('WeekShareSheet.send', e);
      if (opening === openingRef.current) setSendFailed(true);
    } finally {
      if (opening === openingRef.current) setSending(false);
    }
  }

  const coachStep = forCoach && status === 'ready';
  const footer = coachStep ? (
    <Button title="Share summary" onPress={send} loading={sending} disabled={sending} accessibilityLabel="Share summary" />
  ) : undefined;

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll footer={footer} accessibilityLabel="Share this week">
      <View style={styles.body}>
        <View style={styles.head}>
          <Type role="sheetTitle" accessibilityRole="header">{coachStep ? 'For your coach' : 'Share this week'}</Type>
          {coachStep ? <Type role="sub">Your week as a message, to send however you talk to them.</Type> : null}
        </View>
        {status === 'loading' ? <ActivityIndicator color={t.colors.textPrimary} accessibilityLabel="Getting your week" /> : null}
        {status === 'failed' ? (
          <>
            <Type role="body">This week could not be read from your phone.</Type>
            <NavGroup>
              <NavRow first label="Try again" onPress={() => setTries((n) => n + 1)} />
            </NavGroup>
          </>
        ) : null}
        {status === 'ready' && !forCoach ? (
          <NavGroup>
            <NavRow
              first
              label="Share an image"
              sub={card ? 'Your workouts, sets, lifts and muscles trained.' : 'There are no workouts to show for this week.'}
              disabled={!card}
              onPress={() => onShareImage(card)}
              haptic={false}
            />
            {onShareRecap ? (
              <NavRow
                label="Share your textbook week"
                sub="The recap card for a week that went to plan."
                onPress={onShareRecap}
                haptic={false}
              />
            ) : null}
            <NavRow
              label="Send to your coach"
              sub="A written summary for a coach or trainer."
              onPress={() => setForCoach(true)}
              haptic={false}
            />
          </NavGroup>
        ) : null}
        {coachStep ? (
          <>
            {choices.length ? (
              <View style={styles.group}>
                <Type role="label">Add your own answers</Type>
                <Type role="detail" tone="muted">Only what you pick is added.</Type>
                <ChipRow
                  multi
                  columns={2}
                  options={choices.map((c) => ({ value: c.key, label: c.label, accessibilityLabel: `Add ${c.line}` }))}
                  value={include}
                  onChange={(key) => setInclude((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]))}
                  accessibilityLabel="Answers to add"
                />
              </View>
            ) : null}
            <View style={styles.group}>
              <Type role="label">What you will send</Type>
              <Card>
                <Type role="sub" testID="week-digest-text">{text}</Type>
              </Card>
            </View>
            {sendFailed ? <Type role="body" accessibilityLiveRegion="polite">The share sheet could not be opened. Try again.</Type> : null}
            <Button title="Back" variant="tertiary" onPress={() => setForCoach(false)} disabled={sending} accessibilityLabel="Back" />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { rowGap: spacing.lg },
  head: { rowGap: spacing.xs },
  group: { rowGap: spacing.sm },
});
