/**
 * CoachWordsNotice: the one-time notice before anything is sent to be worded (the owner, 25 Dec 2026). A small sheet in
 * the app's own style. What it decides is in lib/askCoach/consent.js.
 *
 * The default export is mounted once at the app's root and draws nothing until a note is about to be sent.
 * CoachWordsNoticeBody is the same words and buttons for a sheet that is already open (AskCoachSheet).
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, StyleSheet, View } from 'react-native';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Type from './Type';
import { spacing } from '../styles/theme';
import { answerCoachWords, hostCoachWordsNotice, leaveCoachWordsNotice } from '../lib/askCoach/consent';
import { WORDS_NOTICE } from '../lib/askCoach/copy';

/** focusTitle: it has replaced what an open sheet was showing, so a screen reader is moved to its title. */
export function CoachWordsNoticeBody({ onOk, onOff, focusTitle = false }) {
  const titleRef = useRef(null);
  useEffect(() => {
    if (!focusTitle) return;
    try {
      const node = findNodeHandle(titleRef.current);
      if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
    } catch { /* best effort: there is no native host to move on */ }
  }, [focusTitle]);
  return (
    <View style={styles.body} testID="coach-words-notice">
      <View ref={titleRef} accessible accessibilityRole="header" collapsable={false}>
        <Type role="sheetTitle">{WORDS_NOTICE.title}</Type>
      </View>
      <Type role="body" paragraph>{WORDS_NOTICE.body}</Type>
      <Button title={WORDS_NOTICE.ok} onPress={onOk} />
      <Button title={WORDS_NOTICE.off} variant="secondary" onPress={onOff} />
    </View>
  );
}

export default function CoachWordsNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => hostCoachWordsNotice(setVisible), []);
  return (
    <BottomSheet visible={visible} onClose={leaveCoachWordsNotice} accessibilityLabel={WORDS_NOTICE.title}>
      <CoachWordsNoticeBody onOk={() => answerCoachWords(true)} onOff={() => answerCoachWords(false)} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { rowGap: spacing.md },
});
