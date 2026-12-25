/**
 * AskCoachSheet: "Ask your coach", from a finished workout and from the Coach tab (founder 25 Dec 2026).
 *
 * The coach decides and holds every figure; a service only words the answer, and the coach's own sentences are shown
 * under it. What may be asked, sent and shown is decided in lib/askCoach (client.js); this draws it.
 *
 * Nothing is typed (founder 25 Dec 2026): the sheet lists ready-made questions the coach has the facts to answer, and on
 * a tap shows the steps it takes (CheckingLines) and then the answer. It is not a conversation and must not look like one.
 *
 * SAFETY: the person's state is read fresh when the sheet opens and again at every question. If nothing may be shown by
 * then, the sheet closes.
 *
 * Props:
 *   visible, onClose
 *   surface   'summary' (then `request`: what loadFeedbackWorkout needs) or 'coach' (then `decision`: the latest weekly
 *             decision as its own screen draws it)
 *   userId, units
 *   prepared  the facts the screen has already read (useAskCoachOpen), or null: shown while the fresh ones are read
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, View } from 'react-native';
import BottomSheet from './BottomSheet';
import CheckingLines from './CheckingLines';
import { NavRow, NavGroup } from './NavRow';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import { askListed, openAskCoach } from '../lib/askCoach/client';
import { checkingLines } from '../lib/askCoach/checkingLines';
import { CHECKING_FLOOR_MS } from '../hooks/useCoachText';
import { timesSign } from '../lib/displayFormat';
import { ASK_COACH_TITLE, FROM_COACH, LINES, WORDS_NOTICE, refusedLine } from '../lib/askCoach/copy';
import { answerCoachWords, coachWordsAllowed } from '../lib/askCoach/consent';
import { CoachWordsNoticeBody } from './CoachWordsNotice';
import { suggestedQuestions } from '../lib/askCoach/suggested';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures } from '../lib/hideNumbers';

/** The words of a result, and the coach's own sentences under them. */
function shownFor(result) {
  const facts = result.cited ?? result.facts ?? [];
  if (result.kind === 'answer') return { words: result.words, facts };
  if (result.kind === 'refusedTopic') return { words: refusedLine(result.topic), facts };
  if (result.kind === 'unavailable' && !facts.length) return { words: LINES.unavailableNoFacts, facts };
  return { words: LINES[result.kind], facts };
}

export default function AskCoachSheet({ visible, onClose, surface, userId, units, request, decision, prepared = null }) {
  const t = useTheme();
  // The Coach tab's answers are about food and body weight; a workout's are about gym weights, which stay.
  const hideNumbers = useHideNumbers();
  const cover = (text) => coverFigures(hideNumbers && surface === 'coach', text);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const [load, setLoad] = useState({ status: 'loading', candidates: [] });
  const [tries, setTries] = useState(0);
  const [steps, setSteps] = useState([]);
  const [asking, setAsking] = useState(false);
  const [answered, setAnswered] = useState(null);
  const [lastAsked, setLastAsked] = useState(null);
  // The question waiting on the one-time notice, which is drawn in this sheet and not over it.
  const [waiting, setWaiting] = useState(null);
  // The latest of each, without a new object on every render of the screen starting another read.
  const latest = useRef(null);
  latest.current = { surface, userId, request, decision, prepared, onClose };
  // Counts openings and closings, so an answer that arrives after the sheet was dismissed goes nowhere.
  const openingRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    busyRef.current = false;
    const ready = latest.current.prepared;
    setLoad(ready ? { status: 'ready', candidates: ready } : { status: 'loading', candidates: [] });
    setSteps([]);
    setAsking(false);
    setAnswered(null);
    setLastAsked(null);
    setWaiting(null);
    openAskCoach(latest.current).then((opened) => {
      if (!alive) return;
      if (opened.withheld) latest.current.onClose();
      else if (opened.failed && ready) return; // what the screen read is still there to ask about
      else setLoad(opened.failed ? { status: 'failed', candidates: [] } : { status: 'ready', candidates: opened.candidates });
    });
    return () => { alive = false; openingRef.current += 1; };
  }, [visible, surface, userId, tries]);

  async function ask(listed) {
    const { id, text: question } = listed;
    if (busyRef.current) return;
    busyRef.current = true;
    const opening = openingRef.current;
    const allowed = await coachWordsAllowed();
    if (opening !== openingRef.current) return;
    if (!allowed) { busyRef.current = false; setWaiting(listed); return; }
    setAsking(true);
    setAnswered(null);
    setLastAsked(question);
    const lines = reduceMotion ? [] : checkingLines(load.candidates);
    setSteps(lines);
    const [result] = await Promise.all([
      askListed({ surface, userId, questionId: id, units, candidates: load.candidates }),
      lines.length ? new Promise((r) => { setTimeout(r, CHECKING_FLOOR_MS); }) : null,
    ]);
    if (opening !== openingRef.current) return;
    busyRef.current = false;
    if (result.kind === 'withheld') { onClose(); return; }
    setAsking(false);
    const shown = shownFor(result);
    setAnswered({ question, ...shown });
    // Words that have only just been drawn are no change inside a live region, and iOS has none (as FieldError.js).
    AccessibilityInfo?.announceForAccessibility?.(cover(shown.words));
  }

  async function answerNotice(ok) {
    const listed = waiting;
    const opening = openingRef.current;
    await answerCoachWords(ok);
    if (opening !== openingRef.current) return;
    if (!ok) { onClose(); return; }
    setWaiting(null);
    ask(listed);
  }

  const suggested = suggestedQuestions(surface, load.candidates).filter((q) => q.text !== lastAsked);

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel={waiting ? WORDS_NOTICE.title : ASK_COACH_TITLE}>
      {waiting ? <CoachWordsNoticeBody focusTitle onOk={() => answerNotice(true)} onOff={() => answerNotice(false)} /> : (
      <View style={styles.body}>
        <Type role="sheetTitle" accessibilityRole="header">{ASK_COACH_TITLE}</Type>
        {load.status === 'loading' ? (
          <View style={styles.waiting}>
            <ActivityIndicator color={t.colors.textPrimary} accessibilityLabel={surface === 'coach' ? 'Getting your latest decision' : 'Getting your workout'} />
          </View>
        ) : null}
        {load.status === 'failed' ? (
          <>
            <Type role="body">{surface === 'coach' ? 'Your latest decision could not be read from your phone.' : 'This workout could not be read from your phone.'}</Type>
            <NavGroup>
              <NavRow first label="Try again" onPress={() => setTries((n) => n + 1)} />
            </NavGroup>
          </>
        ) : null}
        {load.status === 'ready' ? (
          <>
            {/* Above the questions, so the answer is in view when it comes. */}
            {asking && steps.length ? <CheckingLines lines={steps} testID="ask-coach-checking" /> : null}
            {answered ? (
              <View style={styles.answer} accessibilityLiveRegion="polite" testID="ask-coach-answer">
                <Type role="detail" tone="muted">{answered.question}</Type>
                <Type role="body" paragraph>{timesSign(cover(answered.words))}</Type>
                {answered.facts.length ? (
                  <View style={styles.facts}>
                    <Type role="label" accessibilityRole="header">{FROM_COACH}</Type>
                    {answered.facts.map((fact) => <Type key={fact.id} role="sub" paragraph>{timesSign(cover(fact.value))}</Type>)}
                  </View>
                ) : null}
              </View>
            ) : null}
            {suggested.length ? (
              <NavGroup>
                {suggested.map((q, i) => (
                  <NavRow key={q.id} first={i === 0} label={q.text} disabled={asking} onPress={() => ask(q)} testID={`ask-coach-${q.id}`} />
                ))}
              </NavGroup>
            ) : null}
          </>
        ) : null}
      </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { rowGap: spacing.lg },
  // Room under it, so it sits under the title and not on the sheet's edge.
  waiting: { minHeight: spacing.xxl * 4 },
  answer: { rowGap: spacing.sm },
  facts: { rowGap: spacing.sm, marginTop: spacing.sm },
});
