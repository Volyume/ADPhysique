/**
 * SendToAiSheet: "Send to AI" on a finished workout (founder 25 Dec 2026).
 *
 * One tap: the message is copied, then handed to the chosen AI app, or to the phone's own share sheet for anywhere else.
 * Volyume calls no model and sends nothing itself. The words come from askForFeedback/buildFeedbackPrompt.js, the facts
 * from feedbackWorkout.js and the addresses and intents from askForFeedback/aiTargets.js; nothing is written here.
 *
 * HAND-OVER: on Android the message goes straight into the named app (askForFeedback/handOff.js). If that app is not
 * installed, and always on iPhone, the target's web address is opened; if that will not open, the share sheet.
 *
 * SAFETY: the builder is asked again on every render with the live safety state, and once more with a fresh read at the
 * tap, before anything is copied, opened or shared. If it is blocked by then, the sheet closes and nothing leaves.
 *
 * Body weight goes in only when the person has turned it on in Settings and it may be offered for this safety state. It
 * may go in a direct Android hand-off, but never in a web address.
 *
 * Props:
 *   visible, onClose
 *   safety      the settled safety state (useSafetyState), the same one that decided the action could be shown
 *   holdReason  useDeficitHold's reason: body weight is then never included
 *   request     what loadFeedbackWorkout needs for this workout
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Share, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import BottomSheet from './BottomSheet';
import { NavRow, NavGroup } from './NavRow';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import { AI_TARGETS, buildAiLink } from '../lib/askForFeedback/aiTargets';
import { getSendBodyWeight } from '../lib/askForFeedback/bodyWeightPref';
import { handToAndroidApp } from '../lib/askForFeedback/handOff';
import { buildFeedbackPrompt } from '../lib/askForFeedback/buildFeedbackPrompt';
import { bodyWeightOffered, loadFeedbackWorkout } from '../lib/feedbackWorkout';
import { readSafetyState } from '../lib/safetyState';
import { logError } from '../lib/errorLog';

const NOTICE = 'This leaves Volyume. Whatever you send it to handles it under its own terms, and Volyume\'s safety system cannot act there.';

export const feedbackNoticeKey = (userId) => `@volyume_feedback_notice_seen_${userId ?? 'unknown'}`;

export default function SendToAiSheet({ visible, onClose, safety, holdReason, request }) {
  const t = useTheme();
  const userId = request?.userId;
  const [state, setState] = useState({ status: 'loading', facts: null, notice: false });
  const [tries, setTries] = useState(0);
  // The latest request, without a new object on each render of the summary starting another read.
  const requestRef = useRef(request);
  requestRef.current = request;
  // The read in flight, so a tap made before it finishes waits for it rather than being lost.
  const loadRef = useRef(null);
  // One send at a time; after a send it stays set until the sheet is opened again.
  const busyRef = useRef(false);
  // What the person sees of that: the rows rest and a spinner shows while the message is handed over.
  const [sending, setSending] = useState(false);
  // Counts openings and closings, so a send still waiting when the sheet was dismissed goes nowhere.
  const openingRef = useRef(0);

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    busyRef.current = false;
    setSending(false);
    setState({ status: 'loading', facts: null, notice: false });
    loadRef.current = Promise.all([
      loadFeedbackWorkout(requestRef.current),
      getSendBodyWeight(),
    ]).then(([facts, wantsBodyWeight]) => ({ facts, wantsBodyWeight }));
    (async () => {
      try {
        const [{ facts }, seen] = await Promise.all([
          loadRef.current,
          // An unreadable mark shows the notice again rather than never.
          AsyncStorage.getItem(feedbackNoticeKey(userId)).catch(() => null),
        ]);
        if (!alive) return;
        setState({ status: 'ready', facts, notice: seen !== 'true' });
        if (seen !== 'true') AsyncStorage.setItem(feedbackNoticeKey(userId), 'true').catch(() => { /* it shows once more */ });
      } catch (e) {
        logError('SendToAiSheet.load', e);
        if (alive) setState({ status: 'failed', facts: null, notice: false });
      }
    })();
    return () => { alive = false; openingRef.current += 1; setSending(false); };
  }, [visible, userId, tries]);

  const { status, facts, notice } = state;
  const failed = status === 'failed';
  const blocked = !!facts && !!buildFeedbackPrompt({ ...facts.input, safety, includeBodyWeight: false }).blocked;

  useEffect(() => { if (visible && blocked) onClose(); }, [visible, blocked, onClose]);

  async function shareElsewhere(text) {
    await Share.share({ message: text });
  }

  /** `targetId` is one of AI_TARGETS, or null for "Another app". */
  async function send(targetId) {
    if (busyRef.current || !loadRef.current) return;
    busyRef.current = true;
    setSending(true);
    const opening = openingRef.current;
    try {
      const loaded = await loadRef.current;
      const safetyNow = await readSafetyState(userId, { scoffScore: useAppStore.getState().userProfile?.scoffScore });
      if (opening !== openingRef.current) return;
      const includeBodyWeight = loaded.wantsBodyWeight && bodyWeightOffered({
        safety: safetyNow, holdReason: holdReason ?? loaded.facts.holdReason, bodyWeightKg: loaded.facts.bodyWeightKg,
      });
      const out = buildFeedbackPrompt({ ...loaded.facts.input, safety: safetyNow, includeBodyWeight });
      if (!out.blocked) {
        try {
          await Clipboard.setStringAsync(out.text);
        } catch (e) {
          // It still goes: the hand-off, a filled address and the share sheet all carry the message without the copy.
          logError('SendToAiSheet.copy', e);
        }
        if (!targetId) {
          await shareElsewhere(out.text);
        } else if (!(Platform.OS === 'android' && await handToAndroidApp(targetId, out.text))) {
          // Dismissed while the app was being tried: nothing more opens.
          if (opening !== openingRef.current) return;
          try {
            await Linking.openURL(buildAiLink(targetId, out.text, { includesBodyWeight: includeBodyWeight }).url);
          } catch (e) {
            logError('SendToAiSheet.open', e);
            await shareElsewhere(out.text);
          }
        }
      }
      onClose();
    } catch (e) {
      // The sheet stays open to try again.
      logError('SendToAiSheet.send', e);
      busyRef.current = false;
      setSending(false);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel="Send to AI">
      <View style={styles.body}>
        <View style={styles.head}>
          <Type role="sheetTitle" accessibilityRole="header">Send to AI</Type>
          <Type role="sub">Your workout with your coach&apos;s reasons, so the answer fits your plan.</Type>
          <Type role="detail" tone="muted">It is copied as well. If it doesn&apos;t appear, paste it.</Type>
          {status === 'ready' && notice ? <Type role="detail" tone="muted" testID="send-ai-notice">{NOTICE}</Type> : null}
        </View>
        {status === 'loading' ? <ActivityIndicator color={t.colors.textPrimary} accessibilityLabel="Getting your workout" /> : null}
        {sending ? <ActivityIndicator color={t.colors.textPrimary} accessibilityLabel="Sending your workout" /> : null}
        {failed ? (
          <>
            <Type role="body">This workout could not be read from your phone.</Type>
            <NavGroup>
              <NavRow first label="Try again" onPress={() => setTries((n) => n + 1)} />
            </NavGroup>
          </>
        ) : (
          <NavGroup>
            {AI_TARGETS.map((target, i) => (
              <NavRow
                key={target.id}
                first={i === 0}
                label={target.name}
                disabled={sending}
                accessibilityLabel={`Send to ${target.name}`}
                onPress={() => send(target.id)}
              />
            ))}
            <NavRow label="Another app" disabled={sending} accessibilityLabel="Send with another app" onPress={() => send(null)} />
          </NavGroup>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { rowGap: spacing.lg },
  head: { rowGap: spacing.xs },
});
