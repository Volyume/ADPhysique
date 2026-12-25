/**
 * BlockDecisionPanel: the block advisor on Train, compact (LOC-864, piece 7; F-154, F-339).
 *
 * The advisor card was the most text-dense surface in the app and could sit between the plan and Recent
 * sessions and dominate the screen. The face is now one headline, one line, the choices (when a block has
 * finished, the two next-block options, three lines each) and one "See why" link. Everything the old card
 * carried is still here, one tap away in the sheet: the longer body, the review heads-up, the programme
 * verdict, the signals, the next-block explanation, the muscle-by-muscle story, the real difference between
 * Repeat and Adjust, the recovery proposal and the glossary. Nothing was dropped; it moved behind the link.
 *
 * Presentational only. The decision, the dry run, the receipts and the snooze stay in PlansScreen; this part
 * is handed what to say and what each tap does, so the coaching decision cannot change here.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Type from '../Type';
import Button from '../Button';
import BottomSheet from '../BottomSheet';
import InfoTooltip from '../InfoTooltip';
import { GLOSSARY } from '../../lib/coachGlossary';
import { adjustPreviewLines } from '../../lib/nextBlockPreview';
import { spacing } from '../../styles/theme';

/**
 * @param {{
 *   advice: object,
 *   decided: { headline?: string, body?: string }|null,
 *   options: Array<{ intent: string, label: string, detail?: string, recommended?: boolean }>,
 *   reachableCount: number,
 *   ledgerStory: { rows?: Array<{ muscle: string, rationale: string }>, allUnjudged?: boolean, recoveryLine?: string }|null,
 *   adjustPreview: object|null,
 *   canShowSummary: boolean,
 *   preparing: boolean,
 *   onChoose: (intent: string) => void,
 *   onChange: () => void,
 *   onSummary: () => void,
 *   onSnooze: () => void,
 *   openChooser?: boolean,
 *   onChooserOpened?: () => void,
 * }} props
 */
export default function BlockDecisionPanel({
  advice, decided, options, reachableCount, ledgerStory, adjustPreview, canShowSummary, preparing,
  onChoose, onChange, onSummary, onSnooze, openChooser = false, onChooserOpened,
}) {
  const [whyOpen, setWhyOpen] = useState(false);
  const [chooseOpen, setChooseOpen] = useState(false);
  const chooserAsked = openChooser && advice?.action === 'post_recovery';
  useEffect(() => {
    if (!chooserAsked) return;
    setChooseOpen(true);
    onChooserOpened?.();
  }, [chooserAsked, onChooserOpened]);
  if (!advice) return null;
  const action = advice.action;
  const postRecovery = action === 'post_recovery';
  const signals = (advice.signals || []).filter((s) => s.severity !== 'info');
  const hasWhy = !!(advice.body || advice.reviewHeadsUp || advice.programmeReview?.copy || signals.length
    || decided?.body || ledgerStory?.rows?.length || ledgerStory?.recoveryLine);

  const snoozeLabel = action === 'in_recovery'
    ? 'Remind me after recovery week'
    : postRecovery ? 'Not quite ready. Remind me later.' : 'Got it';

  return (
    <View testID="train-block-decision" style={styles.panel}>
      <Type role="label" accessibilityRole="header">{advice.headline}</Type>
      {!postRecovery && advice.body ? <Type role="sub" tone="muted" numberOfLines={2}>{advice.body}</Type> : null}

      {postRecovery ? (
        // Owner ruling (LOC-1117 Q3): a finished block is one short line and one button; the choices open in a sheet.
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Choose next block"
          onPress={() => setChooseOpen(true)}
          accessibilityLabel="Choose next block"
        />
      ) : (
        <View style={styles.links}>
          {hasWhy ? (
            <Button variant="secondary" size="sm" fullWidth={false} title="See why" onPress={() => setWhyOpen(true)} accessibilityLabel="See why" />
          ) : null}
          {action === 'early_deload' ? (
            <Button variant="secondary" size="sm" fullWidth={false} title="Got it" onPress={onSnooze} accessibilityLabel="Got it" />
          ) : (
            <Button variant="secondary" size="sm" fullWidth={false} title={snoozeLabel} onPress={onSnooze} accessibilityLabel={snoozeLabel} />
          )}
        </View>
      )}

      <BottomSheet visible={chooseOpen} onClose={() => setChooseOpen(false)} accessibilityLabel="Choose next block" scroll>
        <View style={styles.sheet}>
          <Type role="sheetTitle" accessibilityRole="header">{decided?.headline || advice.headline}</Type>
          <View style={styles.options}>
            {options.map((opt) => (
              <View key={opt.intent} style={styles.option}>
                <Button
                  variant="secondary"
                  icon={opt.intent === 'repeat' ? 'refresh-outline' : 'trending-up-outline'}
                  title={opt.label}
                  onPress={() => { setChooseOpen(false); onChoose(opt.intent); }}
                  // The adjusted route reads the plan and dry-runs the generator before it can show the review,
                  // so the button reports that rather than sitting inert.
                  loading={preparing && opt.intent === 'adjust'}
                  disabled={preparing}
                  accessibilityLabel={opt.label}
                />
                {opt.detail || opt.recommended ? (
                  <Type role="detail" tone="muted">{opt.recommended ? `Suggested. ${opt.detail || ''}`.trim() : opt.detail}</Type>
                ) : null}
              </View>
            ))}
          </View>
          <View style={styles.links}>
            {advice.nextBlock?.secondaryLabel ? (
              <Button
                variant="secondary"
                size="sm"
                fullWidth={false}
                title={advice.nextBlock.secondaryLabel}
                onPress={() => { setChooseOpen(false); onChange(); }}
                accessibilityLabel={advice.nextBlock.secondaryLabel}
              />
            ) : null}
            {hasWhy ? (
              <Button variant="secondary" size="sm" fullWidth={false} title="See why" onPress={() => { setChooseOpen(false); setWhyOpen(true); }} accessibilityLabel="See why" />
            ) : null}
            {canShowSummary ? (
              <Button variant="secondary" size="sm" fullWidth={false} title="See what this block showed" onPress={() => { setChooseOpen(false); onSummary(); }} accessibilityLabel="See what this block showed" />
            ) : null}
            <Button variant="secondary" size="sm" fullWidth={false} title={snoozeLabel} onPress={() => { setChooseOpen(false); onSnooze(); }} accessibilityLabel={snoozeLabel} />
          </View>
        </View>
      </BottomSheet>

      <BottomSheet visible={whyOpen} onClose={() => setWhyOpen(false)} accessibilityLabel="Why this decision" scroll>
        <View style={styles.sheet}>
          <Type role="sheetTitle" accessibilityRole="header">{advice.headline}</Type>
          {advice.body ? <Type role="body" tone="muted">{advice.body}</Type> : null}
          {advice.reviewHeadsUp ? <Type role="body" tone="muted">{advice.reviewHeadsUp}</Type> : null}
          {advice.programmeReview?.copy ? (
            <View style={styles.block}>
              <Type role="label">{advice.programmeReview.copy.title}</Type>
              <Type role="body" tone="muted">{advice.programmeReview.copy.body}</Type>
            </View>
          ) : null}
          {signals.length > 0 ? (
            <View style={styles.block}>
              {signals.map((sig, i) => (<Type key={`sig-${i}`} role="body" tone="muted">{sig.label}</Type>))}
            </View>
          ) : null}
          {decided?.body ? (
            <View style={styles.block}>
              {advice.action === 'in_recovery' ? <Type role="detail" tone="muted">After your recovery week</Type> : null}
              <Type role="label">{decided.headline}</Type>
              <Type role="body" tone="muted">{decided.body}</Type>
            </View>
          ) : null}
          {postRecovery && (ledgerStory?.rows?.length || ledgerStory?.recoveryLine) ? (
            <View style={styles.block}>
              {ledgerStory.rows?.length ? <Type role="label">What this block showed</Type> : null}
              {(ledgerStory.rows || []).map((row) => (<Type key={row.muscle} role="body" tone="muted">{row.rationale}</Type>))}
              {ledgerStory.rows?.length ? (
                adjustPreview ? (
                  <>
                    <Type role="label">
                      {adjustPreview.meaningful
                        ? 'What continuing with adjustments would change'
                        : 'What continuing with adjustments would change: nothing'}
                    </Type>
                    {adjustPreviewLines(adjustPreview).map((line, i) => (<Type key={`adj-${i}`} role="body" tone="muted">{line}</Type>))}
                    <Type role="body" tone="muted">
                      {adjustPreview.meaningful
                        ? 'Running the plan again keeps the same targets as last time.'
                        : 'Either option gives you the same training week.'}
                    </Type>
                  </>
                ) : (
                  <Type role="body" tone="muted">
                    {ledgerStory.allUnjudged
                      ? 'This block did not log enough recovery feedback to judge these, so this time both options start the next block from the same targets.'
                      : 'These apply if you continue with adjustments. Running the plan again keeps the same targets as last time.'}
                  </Type>
                )
              ) : null}
              {ledgerStory.recoveryLine ? <Type role="body" tone="muted">{ledgerStory.recoveryLine}</Type> : null}
            </View>
          ) : null}
          {postRecovery && reachableCount > 1 ? (
            // The whole difference between the two options rests on "weekly set targets", so the term is glossed here.
            <Type role="body" tone="muted">
              Both options are open. Whichever you choose, the new block starts today.{' '}
              <InfoTooltip text={GLOSSARY.volume} size={13} />
            </Type>
          ) : null}
          <Button variant="secondary" title="Close" onPress={() => setWhyOpen(false)} accessibilityLabel="Close" />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.sm },
  options: { gap: spacing.md, marginTop: spacing.xs },
  option: { gap: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.md, rowGap: spacing.sm },
  sheet: { gap: spacing.md },
  block: { gap: spacing.xs },
});
