/**
 * AskForFeedbackSheet: "Ask for feedback" on a finished workout (founder 24 Dec 2026).
 *
 * It shows exactly the text that will leave, and the phone's own share sheet sends it where the person chooses. Volyume
 * calls no model and sends nothing. The words come from askForFeedback/buildFeedbackPrompt.js and the facts from
 * feedbackWorkout.js; nothing is written here.
 *
 * SAFETY: the builder is asked again on every render with the live safety state, and once more with a fresh read at the
 * press of Share. If it is blocked by then, the sheet closes and nothing is sent.
 *
 * Props:
 *   visible, onClose
 *   safety      the settled safety state (useSafetyState), the same one that decided the action could be shown
 *   holdReason  useDeficitHold's reason: body weight is then not offered at all
 *   request     what loadFeedbackWorkout needs for this workout
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Card from './Card';
import Type from './Type';
import SwitchRow from './community/SwitchRow';
import { PanelContext } from './community/pageContext';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import { buildFeedbackPrompt } from '../lib/askForFeedback/buildFeedbackPrompt';
import { bodyWeightOffered, cutNote, loadFeedbackWorkout } from '../lib/feedbackWorkout';
import { readSafetyState } from '../lib/safetyState';
import { logError } from '../lib/errorLog';

const NOTICE = 'This leaves Volyume. Whatever you send it to handles it under its own terms, and Volyume\'s safety system cannot act there.';

export const feedbackNoticeKey = (userId) => `@volyume_feedback_notice_seen_${userId ?? 'unknown'}`;

export default function AskForFeedbackSheet({ visible, onClose, safety, holdReason, request }) {
  const t = useTheme();
  const userId = request?.userId;
  const [state, setState] = useState({ status: 'loading', facts: null, notice: false });
  const [includeBodyWeight, setIncludeBodyWeight] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [tries, setTries] = useState(0);
  // The latest request, without a new object on each render of the summary starting another read.
  const requestRef = useRef(request);
  requestRef.current = request;

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    setState({ status: 'loading', facts: null, notice: false });
    setIncludeBodyWeight(false);
    (async () => {
      try {
        const [facts, seen] = await Promise.all([
          loadFeedbackWorkout(requestRef.current),
          // An unreadable mark shows the notice again rather than never.
          AsyncStorage.getItem(feedbackNoticeKey(userId)).catch(() => null),
        ]);
        if (!alive) return;
        setState({ status: 'ready', facts, notice: seen !== 'true' });
        if (seen !== 'true') AsyncStorage.setItem(feedbackNoticeKey(userId), 'true').catch(() => { /* it shows once more */ });
      } catch (e) {
        logError('AskForFeedbackSheet.load', e);
        if (alive) setState({ status: 'failed', facts: null, notice: false });
      }
    })();
    return () => { alive = false; };
  }, [visible, userId, tries]);

  const { status, facts, notice } = state;
  const failed = status === 'failed';
  const offersBodyWeight = !!facts && bodyWeightOffered({
    safety, holdReason: holdReason ?? facts.holdReason, bodyWeightKg: facts.bodyWeightKg,
  });
  const build = (safetyNow) => buildFeedbackPrompt({
    ...facts.input, safety: safetyNow, includeBodyWeight: includeBodyWeight && offersBodyWeight,
  });
  const built = facts ? build(safety) : null;
  const blocked = !!built?.blocked;
  const cut = blocked ? null : cutNote(built?.omitted);

  useEffect(() => { if (visible && blocked) onClose(); }, [visible, blocked, onClose]);

  async function share() {
    if (sharing || !facts) return;
    setSharing(true);
    try {
      const out = build(await readSafetyState(userId, { scoffScore: useAppStore.getState().userProfile?.scoffScore }));
      if (!out.blocked) await Share.share({ message: out.text });
      onClose();
    } catch (e) {
      // The text stays on screen to try again.
      logError('AskForFeedbackSheet.share', e);
    } finally {
      setSharing(false);
    }
  }

  const footer = (
    <View style={styles.footer}>
      {/* Pinned with the button, so the text is in view while it changes. */}
      {offersBodyWeight && !blocked ? (
        <PanelContext.Provider value>
          <SwitchRow title="Include body weight" value={includeBodyWeight} onValueChange={setIncludeBodyWeight} />
        </PanelContext.Provider>
      ) : null}
      {status === 'ready' && notice ? <Type role="detail" tone="muted" testID="ask-feedback-notice">{NOTICE}</Type> : null}
      <Button
        title={failed ? 'Try again' : 'Share'}
        icon={failed ? undefined : 'share-social-outline'}
        onPress={failed ? () => setTries((n) => n + 1) : share}
        loading={sharing}
        disabled={!failed && (!built || blocked)}
        accessibilityLabel={failed ? 'Try again' : 'Share this text'}
        testID="ask-feedback-share"
      />
    </View>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll footer={footer} accessibilityLabel="Ask for feedback">
      <View style={styles.body}>
        <View style={styles.head}>
          <Type role="sheetTitle" accessibilityRole="header">Ask for feedback</Type>
          <Type role="sub" tone="muted">Paste this into ChatGPT, Claude or a message to your coach.</Type>
        </View>
        {status === 'loading' ? <ActivityIndicator color={t.colors.textPrimary} accessibilityLabel="Getting your workout" /> : null}
        {failed ? <Type role="body">This workout could not be read from your phone.</Type> : null}
        {built && !blocked ? (
          <>
            <Card surface="surface2">
              <Type role="sub" selectable testID="ask-feedback-text">{built.text}</Type>
            </Card>
            {cut ? <Type role="detail" tone="muted">{cut}</Type> : null}
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { rowGap: spacing.lg },
  head: { rowGap: spacing.xs },
  footer: { rowGap: spacing.md },
});
