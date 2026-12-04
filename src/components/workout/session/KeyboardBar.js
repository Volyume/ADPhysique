/**
 * KeyboardBar
 *
 * The bar docked above the phone's numeric keyboard while a well is being
 * typed into (founder decision 2026-10-09, D220 addendum 18: the phone's
 * keyboard is the input; the invented keypad is gone). Drawn as the approved
 * keyboard frame draws it (LOC-863, piece 6 of LOC-855; src/preview/screens2a/
 * Logger.js): outlined keys, 48 dp high, that wrap rather than clip: the signed
 * steps (-2.5, +2.5), "Same as last", Next, and the last action. The last action
 * (Log set, Done, Finish) is the one filled ink key, so it reads as the one that
 * matters; OK and Note stay as outlined keys. The screen owns every action; the
 * bar is stateless.
 *
 * Props
 *   step        the step size shown on the step keys ("2.5"); in time mode
 *               the keys read "5 s" whatever step says
 *   unit        the weight unit for the spoken step ("kg", "lb", "m", "yd")
 *   mode        'number' (default) | 'time'
 *   onStep      called with the signed step (-step or +step; -5 or +5 in
 *               time mode). When omitted the step keys are not drawn: the
 *               reps well has nothing to step (founder, 2026-10-09: "What's
 *               the -1 and +1? It makes no sense at all"); the weight well
 *               steps by the plate, the time well by 5 s (D220 addendum 24)
 *   onSameAsLast when given, a "Same as last" key puts last session's set into
 *               both wells (the Last cell's own action, one tap; the screen
 *               gives it on the next row when there is a last set to use)
 *   onNext      when given, a Next action moves the keyboard to the next
 *               well
 *   onDone      the last action; it reads "Done" unless `doneLabel` says
 *               otherwise
 *   doneLabel   what the last action does: 'Done' (default), 'Log set', or
 *               the row's own action ('Finish' mid-cluster, 'Other side'
 *               mid-pair, 'Start' for a cluster type). On the next set the
 *               last action LOGS the set (founder, 2026-10-09: "too many
 *               clicks"), so typing the reps and pressing it is the whole
 *               set; on an edit of a logged set it stays Done. It read "Log"
 *               until the founder's 2026-10-11 order: "Change Log to Log Set"
 *   onDismiss   when given, an OK action before the last one puts the
 *               keyboard away and keeps what was typed, without logging
 *               (founder, 2026-10-11: "Maybe we need an Ok button alongside
 *               Log"). The screen gives it whenever the last action logs or
 *               finishes; an edit's Done already closes
 *   onNote      when given, a Note action before OK opens the set's note
 *               (founder, 2026-10-11: notes open from "the notes button
 *               alongside Log" and nothing else). The screen gives it on the
 *               set's last box, where the bar has room; on the weight box
 *               Next leads there
 *   safeBottom  optional bottom inset in dp (default 0) under the row, for
 *               the gesture bar when the keyboard is not covering it
 *
 * On Android the window resizes for the keyboard (the Expo default), so a
 * bar at the bottom of the screen's column sits straight above it; on iOS
 * the screen renders it inside an InputAccessoryView named by the open
 * well, so the system docks it on the keyboard (D220 addendum 23, the
 * mechanism every numeric TextField in the app uses). Nothing here measures
 * the keyboard.
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Press from '../../Press';
import { usePageSide } from '../../Page';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;
const TIME_STEP = 5;
const MINUS = '\u2212';

function spokenUnit(unit) {
  if (unit === 'kg') return 'kilograms';
  if (unit === 'lb' || unit === 'lbs') return 'pounds';
  if (unit === 'm') return 'metres';
  if (unit === 'yd') return 'yards';
  return unit || '';
}

// An outlined key; the last action is the one filled ink key.
function Key({ testID, label, spoken, hint, onPress, strong }) {
  return (
    <Press
      testID={testID}
      style={[styles.key, strong ? styles.keyStrong : styles.keyOutline]}
      onPress={onPress}
      visual={48}
      label={spoken}
      accessibilityHint={hint}
    >
      <Type role="action" tone={strong ? 'onInk' : 'ink'} style={styles.keyText}>{label}</Type>
    </Press>
  );
}

export default function KeyboardBar({ step = 1, stepDown = null, unit = 'kg', mode = 'number', onStep, onSameAsLast, onNext, onDone, onDismiss, onNote, doneLabel = 'Done', safeBottom = 0 }) {
  const side = usePageSide();
  const isTime = mode === 'time';
  const delta = isTime ? TIME_STEP : step;
  // The step down can differ from the step up (a bell steps down to the
  // previous bell on the shelf; D220 addendum 37); it reads as its own number.
  const downDelta = isTime ? TIME_STEP : (stepDown != null ? stepDown : step);
  const stepText = isTime ? `${TIME_STEP} s` : String(step);
  const stepDownText = isTime ? `${TIME_STEP} s` : String(downDelta);
  const stepSpoken = isTime ? `${TIME_STEP} seconds` : `${step} ${spokenUnit(unit)}`;
  const stepDownSpoken = isTime ? `${TIME_STEP} seconds` : `${downDelta} ${spokenUnit(unit)}`;

  return (
    <View style={[styles.bar, { paddingHorizontal: side, paddingBottom: pv.space.sm + Math.max(0, safeBottom) }]}>
      {onStep ? (
        <Key testID="volyume-bar-step-down" label={`${MINUS}${stepDownText}`} spoken={`Remove ${stepDownSpoken}`} onPress={() => onStep(-downDelta)} />
      ) : null}
      {onStep ? (
        <Key testID="volyume-bar-step-up" label={`+${stepText}`} spoken={`Add ${stepSpoken}`} onPress={() => onStep(delta)} />
      ) : null}
      {onSameAsLast ? (
        <Key
          testID="volyume-bar-same-as-last"
          label="Same as last"
          spoken="Same as last session's set"
          hint="Puts last session's weight and reps in this set"
          onPress={onSameAsLast}
        />
      ) : null}
      {onNext ? <Key testID="volyume-bar-next" label="Next" spoken="Next" onPress={onNext} /> : null}
      {onNote ? <Key testID="volyume-bar-note" label="Note" spoken="Note" hint="Adds a note to this set" onPress={onNote} /> : null}
      {onDismiss ? (
        <Key testID="volyume-bar-ok" label="OK" spoken="OK" hint="Puts the keyboard away and keeps what you typed" onPress={onDismiss} />
      ) : null}
      <Key testID="volyume-bar-done" label={doneLabel} spoken={doneLabel} onPress={onDone} strong />
    </View>
  );
}

const styles = StyleSheet.create({
  // The approved bar: the page's paper, a hairline above, keys that size to their
  // words and wrap to a second row when the row is full (so "Same as last" never
  // breaks inside its key, and nothing is cut at the largest text).
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: pv.space.sm,
    paddingTop: pv.space.sm,
    backgroundColor: pv.color.paper,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
  },
  key: {
    flexGrow: 1,
    flexShrink: 0,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: pv.space.md,
    borderRadius: pv.round.secondary,
  },
  // sweep-allow container-border: the approved outlined key on the number bar, design system rule 5
  keyOutline: { borderWidth: 1, borderColor: pv.color.outline, backgroundColor: pv.color.paper },
  keyStrong: { backgroundColor: pv.color.ink },
  keyText: { flexShrink: 0 },
});
