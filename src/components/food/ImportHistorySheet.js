import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { fontWeight, spacing, fontFamily } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import { useToast } from '../Toast';
import { logError } from '../../lib/errorLog';
import { summariseImport, summariseResult, problemLines } from '../../lib/food/importHistory';
import { writePlan } from '../../lib/food/importHistoryFlow';
import { themedStyles } from '../../hooks/useThemedStyles';

/**
 * Import food history (D230 R21): one sheet, four moments.
 *   review   what the file holds, BEFORE anything is written ("Read 412 rows
 *            from 3 March to 14 October. 408 will be added. 4 could not be
 *            read."), then Cancel or Import. Cancel writes nothing.
 *   writing  the import in whole-day batches, with how far it has got.
 *   done     what was added ("408 added. 4 could not be read.").
 *   failed   a calm sentence; days already written stay, and importing the
 *            same file again leaves them alone.
 * What could not be read is listed by row on tap, in review and in done.
 * No food name or figure from the file goes into a log line.
 *
 * Props: visible, userId, plan (from planFromText), onClose.
 */
export default function ImportHistorySheet({ visible, userId, plan, onClose }) {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const [phase, setPhase] = useState('review');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);
  const [showReasons, setShowReasons] = useState(false);
  const toast = useToast();
  // A dismissal asked for while the write runs, or the sheet going away: the
  // result is then said in a toast as well, so it is never lost.
  const closeAskedRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (visible) {
      setPhase('review'); setProgress(0); setResult(null); setProblem(null); setShowReasons(false);
    }
  }, [visible, plan]);

  if (!plan) return null;
  const writing = phase === 'writing';
  const canImport = plan.addedRows > 0;
  const reasons = problemLines(plan.problems);
  const lines = phase === 'done' && result ? summariseResult(plan, result) : summariseImport(plan);

  function close() {
    // The write runs to its end; the sheet stays to say so.
    if (writing) { closeAskedRef.current = true; return; }
    onClose?.();
  }

  async function handleImport() {
    if (writing || !canImport) return;
    setPhase('writing');
    setProblem(null);
    closeAskedRef.current = false;
    const sayIfDismissed = (text, variant) => {
      if (closeAskedRef.current || !mountedRef.current) toast.show(text, { variant });
    };
    try {
      const out = await writePlan(userId, plan, { onProgress: (n) => setProgress(n) });
      setResult(out);
      setPhase('done');
      sayIfDismissed(summariseResult(plan, out).join(' '), 'success');
    } catch (e) {
      const written = Number(e?.written) || 0;
      logError('ImportHistory.write', e, { stage: e?.stage ?? 'unknown', format: plan.format ?? null });
      const said = written > 0
        ? `${written} added before a problem stopped the import. Import the same file again and the days already added will be left as they are.`
        : 'Your food history was not added. Try again in a moment.';
      setProblem(said);
      setPhase('failed');
      sayIfDismissed(said, 'error');
    }
  }

  const showReasonToggle = reasons.length > 0 && (phase === 'review' || phase === 'done');

  return (
    <BottomSheet visible={visible} onClose={close} scroll accessibilityLabel="Import food history">
      <Text style={styles.title} accessibilityRole="header">Import food history</Text>
      {phase === 'failed' ? (
        <Text style={styles.line} accessibilityRole="alert" testID="import-history-problem">{problem}</Text>
      ) : (
        <View style={styles.lines} testID="import-history-lines">
          {lines.map((line) => (
            <Text key={line} style={styles.line}>{line}</Text>
          ))}
          {writing ? (
            <Text style={[styles.line, styles.muted]} accessibilityLiveRegion="polite" testID="import-history-progress">
              {`Adding your history: ${progress} of ${plan.addedRows} so far.`}
            </Text>
          ) : null}
        </View>
      )}
      {showReasonToggle ? (
        <View style={styles.reasons}>
          <Button
            title={showReasons ? 'Hide what could not be read' : 'See what could not be read'}
            variant="tertiary"
            size="sm"
            fullWidth={false}
            trailingIcon={showReasons ? 'chevron-up' : 'chevron-down'}
            onPress={() => setShowReasons((v) => !v)}
            accessibilityState={{ expanded: showReasons }}
            testID="import-history-reasons-toggle"
          />
          {showReasons ? reasons.map((line) => (
            <Text key={line} style={[styles.reason, styles.muted]}>{line}</Text>
          )) : null}
        </View>
      ) : null}
      <View style={styles.actions}>
        {phase === 'review' && canImport ? (
          <>
            <Button title="Cancel" variant="secondary" onPress={close} fullWidth={false} style={styles.actionButton} testID="import-history-cancel" />
            <Button title="Import" onPress={handleImport} fullWidth={false} style={styles.actionButton} testID="import-history-import" />
          </>
        ) : null}
        {writing ? (
          <Button title="Importing" loading onPress={() => {}} fullWidth={false} style={styles.actionButton} testID="import-history-writing" />
        ) : null}
        {(phase === 'review' && !canImport) || phase === 'done' || phase === 'failed' ? (
          <Button
            title={phase === 'done' ? 'Done' : 'Close'}
            variant={phase === 'done' ? 'primary' : 'secondary'}
            onPress={close}
            fullWidth={false}
            style={styles.actionButton}
            testID="import-history-close"
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    title: {
      fontSize: t.fontSize.lg,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      color: t.colors.textPrimary,
    },
    lines: { gap: spacing.xs, marginTop: spacing.sm },
    line: { fontSize: t.fontSize.md, color: t.colors.textPrimary },
    reasons: { gap: spacing.xs, marginTop: spacing.sm, alignItems: 'flex-start' },
    reason: { fontSize: t.fontSize.sm },
    actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
    actionButton: { flex: 1 },

    muted: { color: t.colors.textMuted },
  });
}


