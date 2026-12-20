import { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { circle, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { selectedChoice, selectedRow } from '../styles/selected';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { setGoalLockAdvanced, getGoalLockAdvanced, recordEngineTelemetry } from '../lib/database';
import BackHeader from '../components/BackHeader';
import Page from '../components/Page';
import Press from '../components/Press';
import Type from '../components/Type';
import Button from '../components/Button';
import Card from '../components/Card';

/**
 * GoalLockConsentScreen (Move #2).
 *
 * Reached from the Coach tab as a self-serve edit surface (Coach -> Goal
 * lock). The onboarding interstitial that used to show this for
 * physique_competition / advanced_recomp was removed (founder,
 * 2026-05-29; see ProOnboardingScreen), so onboarding is no longer a
 * caller, the onContinue route param is kept for compatibility.
 * Locked copy: COACHING_VOICE_SYNTHESIS_LOCKED.md Surface 4 (:360-395);
 * a source guard pins the load-bearing sentences.
 *
 * The user picks one of two options:
 *
 *   advanced  -> "I have prior experience or I'm working with a coach"
 *                Raises the ED-pattern detector threshold from 2
 *                signals to 3. FFM floor still applies.
 *   standard  -> "I'm new to this and want the standard safety checks"
 *                Default. 2-signal threshold.
 *
 * Routing:
 * - Used as part of ProOnboarding stack: tap Continue advances to
 *   the next step via `route.params.onContinue` if provided.
 * - Used from Coach tab: shows a "Save" button that pops back.
 */
// The two choices, as written once: the radio's visible words and the words a screen reader
// speaks for it are the same string, so the consent copy cannot drift between them (LOC-873).
// F-120 (owner 11 Dec, register s6): Goal lock no longer delays the ED checks (edPatternDetector.js always needs two
// signs), so neither option may promise a later pause. Locked doc amended in the same commit.
const OPTION_ADVANCED = "I've done hard cuts safely before, or I'm working with a coach.";
const OPTION_STANDARD = "I'm new to this and want Volyume's standard safety checks to apply.";

export default function GoalLockConsentScreen({ navigation, route }) {
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user } = useAppStore(useShallow(s => ({
    user: s.user,
  })));
  const onContinue = route?.params?.onContinue;
  const editMode = route?.params?.editMode === true;
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const t = useTheme();

  // In edit mode we want to show the current value as the default.
  useEffect(() => {
    let cancelled = false;
    if (!editMode || !user?.id) return;
    (async () => {
      try {
        const current = await getGoalLockAdvanced(user.id);
        if (!cancelled) setChoice(current ? 'advanced' : 'standard');
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [editMode, user?.id]);

  async function save() {
    if (!choice || busy) return;
    setBusy(true);
    const advanced = choice === 'advanced';
    try {
      if (user?.id) {
        await setGoalLockAdvanced(user.id, advanced);
        await recordEngineTelemetry(user.id, advanced ? 'goal_lock_set' : 'goal_lock_cleared', {
          source: editMode ? 'you_tab_edit' : 'onboarding',
        }).catch(() => {});
      }
      if (onContinue) {
        onContinue(advanced);
      } else if (navigation?.goBack) {
        navigation.goBack();
      }
    } finally {
      setBusy(false);
    }
  }

  // F-142: layout (LOC-1027) and, since LOC-1211, the two phrases the register called out. The old brand term
  // is now "your coach" (as on the other coach surfaces, F-138) and the closing line names the
  // real path: the Coach tab, Safety checks, Goal lock. Owner ticked the row 11 Dec 2026 and the ceo-fable-1 ruling
  // of 16 Dec treats that as the safety-owner decision. The mechanism, both choices, the at-risk line and the
  // never-below-the-minimum promise are unchanged (goalLockConsent.lockedCopy.guard.test.js pins them).
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <Page header={<BackHeader title="Goal lock" />}>
        <Type role="section" style={styles.title}>A note on aggressive cuts</Type>
        {/* Round 2 (V-104), visual tokens only: the note is one filled panel under its heading, and the choice and the
            two lines about it are the next, 24 apart. No word, order or behaviour changed. */}
        <Card style={styles.panel}>
        <Type role="body" tone="muted" paragraph style={styles.para}>
          You picked a goal that involves an aggressive cut. Your coach can support that. Here is how its safety checks work.
        </Type>
        <Type role="body" tone="muted" paragraph style={styles.para}>
          Volyume has safety checks: if signs of under-eating and rapid weight loss show up together, your coach holds the calorie target so the cut doesn't get sharper.
        </Type>
        {/* Founder device order 2026-08-18: plain understandable British
            English throughout this screen - "threshold"/"signals" jargon
            replaced with warning-sign counts a user can picture. The
            F-120 (owner 11 Dec): the detector's 2-signal gate no longer
            moves on the experienced choice; the FFM floor never moves.
            Locked doc amended in the same commit. */}
        <Type role="body" tone="muted" paragraph style={styles.para}>
          These checks are there for the at-risk users that calorie-tracking apps have historically harmed.
        </Type>
        <Type role="body" tone="muted" paragraph style={styles.para}>
          Whichever option you choose, these checks step in at the same point for everyone. Goal lock never delays them.
        </Type>
        </Card>

        <Type role="labelStrong" style={styles.fieldLabel}>Confirm one of these</Type>

        <Card style={styles.panel}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Confirm your experience with aggressive cuts" style={styles.options}>
          <RadioChoice
            t={t}
            first
            selected={choice === 'advanced'}
            onPress={() => setChoice('advanced')}
            label={OPTION_ADVANCED}
          />
          <RadioChoice
            t={t}
            selected={choice === 'standard'}
            onPress={() => setChoice('standard')}
            label={OPTION_STANDARD}
          />
        </View>

        <Type role="body" tone="muted" paragraph style={styles.para}>
          Whichever you choose, one limit never moves: Volyume will never coach you below the minimum amount of food your body needs.
        </Type>

        <Type role="sub" tone="muted" paragraph style={styles.para}>
          You can change this any time from the Coach tab, under Safety checks, in Goal lock.
        </Type>
        </Card>

        <Button variant="emphatic"
          title={editMode ? 'Save' : 'Continue'}
          onPress={save}
          disabled={!choice}
          disabledReason="Choose one of the two options above."
          loading={busy}
          size="lg"
          style={styles.cta}
          accessibilityLabel={editMode ? 'Save' : 'Continue'}
        />
      </Page>
    </SafeAreaView>
  );
}

// One choice: the radio on the left, the words beside it, in a single row. The chosen one carries the shared
// selected grammar (ink edge, SemiBold words), and the filled dot, so colour is never the only cue.
function RadioChoice({ t, selected, onPress, label, first = false }) {
  // Design round 4 (2026-12-20, Z-010): the two choices are rows of the one panel, split by its hairline (they were
  // outlined cards inside the panel, a panel in a panel). The chosen row still has the filled dot and SemiBold words.
  const choice = selectedChoice(t, selected, {});
  return (
    <>
    {first ? null : <View style={[styles.choiceRule, { backgroundColor: redesignTokens.color.lineInPanel }]} />}
    <Press
      label={label}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.choice, selectedRow(t, selected, { vertical: redesignTokens.space.md, bleed: redesignTokens.space.sm })]}
    >
      <View style={[styles.radio, { borderColor: selected ? t.colors.textPrimary : t.colors.border }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: t.colors.textPrimary }]} /> : null}
      </View>
      <Type role={choice.labelRole} style={styles.choiceText}>{label}</Type>
    </Press>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  title: { marginBottom: redesignTokens.space.sm },
  panel: { gap: redesignTokens.space.md, marginBottom: redesignTokens.space.xl },
  // a gap under each paragraph and a larger one above the choice, so the short paragraphs read as paragraphs
  para: {},
  fieldLabel: { marginBottom: redesignTokens.space.sm },
  options: { gap: 0 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md },
  choiceRule: { height: StyleSheet.hairlineWidth },
  choiceText: { flex: 1 },
  // sweep-allow container-border: the radio ring is a control the size of its dot, not a container
  radio: {
    width: 22, height: 22,
    borderRadius: circle(22),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: circle(10) },
  cta: { marginTop: redesignTokens.space.lg },
});
