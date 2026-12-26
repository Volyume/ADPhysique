import { useEffect, useRef, useState } from 'react';
import { StyleSheet, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Button from '../components/Button';
import Type from '../components/Type';
import Press from '../components/Press';
import Icon from '../components/Icon';
import { selectedChoice } from '../styles/selected';
import { VolyumeIcon } from '../components/BrandMark';
import * as haptics from '../lib/haptics';
import { useToast } from '../components/Toast';
import useAppStore from '../store/useAppStore';
import { loadDraft } from '../lib/proOnboardingDraft';
import { logError } from '../lib/errorLog';
import { trackNow, trackFeatureSeen } from '../lib/telemetry/growth';
import { deferCoachingSetup } from '../lib/onboarding/deferCoachingSetup';
import { hasChallengeActiveFlag } from '../lib/challenges/pending';
import { COACHING_NOTE } from '../lib/challenges/copy';
import { askedToSignIn, accountHasNothingSaved, EMPTY_ACCOUNT_LINE } from '../lib/signInIntent';
import useAccountActions from '../hooks/useAccountActions';

// Founder brief 2026-10-19: coaching-first onboarding with an optional quick
// start. After the Article 9 consent gate the person chooses between the full
// coaching setup (recommended) and going straight to training.
//
// Founder, same day: "MATCH WHAT IS USED EVERYWHERE". This screen is laid out
// as a step of the onboarding wizard (ProOnboardingScreen): the brand row,
// the step title and its sub line, the wizard's selectable option rows (the
// protein target options: label, Recommended, description, a tick when
// chosen), the "Still needed" hint and the wizard's Continue button. Both
// screens read the same shared parts (Type roles, Press, the one selected
// grammar in styles/selected.js, the shared Button), and the page padding is
// the same `scroll` block. Nothing is pre-selected (onboarding enforcement: a
// choice is explicit).
//
// LOC-870 (F-030): step 2 of the wizard has a Back that returns here with
// `route.params.revisit`. The saved draft is kept, so this screen must not do
// what it does on a cold start (send a person with draft answers straight into
// the wizard), or Back would loop. A revisit shows the choice; choosing coaching
// goes back into the wizard, which restores the draft.
//
// LOC-877 (F-404, owner decision 11 Dec 2026): a cold start with draft answers
// no longer replaces this screen with the wizard. The three-way choice always
// shows, and a person with a draft gets a "Continue where you left off" action
// above it that goes straight back into the wizard.

const OPTIONS = [
  {
    key: 'coaching',
    label: 'Set up coaching',
    recommended: true,
    desc: 'A plan built from your goal, schedule and equipment, adjusted each week from your real progress.',
  },
  {
    key: 'library',
    label: 'Pick a ready-made plan',
    desc: 'Start logging straight away. You can set up coaching any time from the Coach tab.',
  },
  {
    key: 'builder',
    label: 'Build my own',
    desc: 'Make your own plan and start logging. You can set up coaching any time from the Coach tab.',
  },
  // F4-3b (N-035, 2026-12-20): for a person who only wants a food and weight tracker.
  {
    key: 'track',
    label: 'Just track food and weight',
    desc: 'Log meals and body weight without a training plan. You can add a plan or coaching any time.',
  },
];

export default function StartChoiceScreen({ navigation }) {
  const t = useTheme();
  const toast = useToast();
  const userId = useAppStore((s) => s.user?.id);
  const { handleSignOut } = useAccountActions();
  // Asked to sign in, yet here with nothing saved: most likely a different sign-in method from last time.
  const [emptyAccount, setEmptyAccount] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!userId) return undefined;
    (async () => {
      const empty = (await askedToSignIn()) && (await accountHasNothingSaved(userId));
      if (alive) setEmptyAccount(empty);
    })().catch(() => {});
    return () => { alive = false; };
  }, [userId]);
  const busy = useRef(false);
  // Hold a blank screen until the draft check settles, so the resume action
  // is on screen from the first frame and does not pop in under the choices.
  const [checked, setChecked] = useState(false);
  // F4-3a (N-035): "Set up coaching" is preselected so Continue works at once. This is a navigation choice, not a
  // required health field (the no-preselect rule is for sex and the other onboarding fields), and no founder
  // verdict says otherwise (grep of src, docs and the register found none).
  const [choice, setChoice] = useState('coaching');
  const [hasDraft, setHasDraft] = useState(false);
  // Gym challenge: set by the join screen. It adds one sentence to the
  // coaching option's description; nothing else depends on it.
  const [inChallenge, setInChallenge] = useState(false);

  useEffect(() => {
    let alive = true;
    hasChallengeActiveFlag(userId).then((on) => { if (alive) setInChallenge(!!on); }).catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // A saved draft is offered back as "Continue where you left off", on a
        // cold start and when Back from wizard step 2 lands here alike (F-404).
        const draft = userId ? await loadDraft(userId) : null;
        const hasAnswers = !!draft && draft.answers && Object.keys(draft.answers).length > 0;
        if (cancelled) return;
        setHasDraft(hasAnswers);
      } catch (e) {
        logError('StartChoiceScreen.resume', e);
      }
      if (!cancelled) setChecked(true);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  // The choice is on screen once the draft check settles.
  useEffect(() => {
    if (checked) trackFeatureSeen('start_choice');
  }, [checked]);

  async function quickStart(openRoute, profileExtra = null) {
    if (busy.current) return;
    busy.current = true;
    try {
      if (openRoute) {
        trackNow('onboarding_path_chosen', {
          path: 'quick_start',
          plan_source: openRoute === 'PlanLibrary' ? 'library' : 'builder',
        });
      }
      // The same four writes the wizard's "Finish later" runs. "Just track" lands on Today (no route to open) and
      // stores startChoice 'track' on the profile JSON (no schema change) beside coachingDeferred.
      await deferCoachingSetup({ openRoute, profileExtra });
    } catch (e) {
      logError('StartChoiceScreen.quickStart', e);
      toast.show('That did not go through. Try again in a moment.', { variant: 'error' });
      busy.current = false;
    }
  }

  function onContinue() {
    if (!choice) return;
    if (choice === 'coaching') {
      trackNow('onboarding_path_chosen', { path: 'coaching', plan_source: 'none' });
      navigation.replace('ProOnboarding');
      return;
    }
    if (choice === 'track') {
      trackNow('onboarding_path_chosen', { path: 'track_only', plan_source: 'none' });
      quickStart(null, { startChoice: 'track' });
      return;
    }
    quickStart(choice === 'library' ? 'PlanLibrary' : 'ManualBuilder');
  }

  if (!checked) {
    return <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} />;
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]}>
      <ScrollView style={styles.scrollFlex} contentContainerStyle={[styles.scroll, { paddingHorizontal: t.screenPadding }]}>
        <View style={styles.headerBlock}>
          <View style={styles.brandRow}>
            <VolyumeIcon size={22} />
          </View>
          <Type role="pageTitle" style={styles.stepTitle} accessibilityRole="header">
            How do you want to start?
          </Type>
          <Type role="sub" tone="muted">
            Coaching is free, like everything else in Volyume. You can change your mind later.
          </Type>
        </View>

        {emptyAccount ? (
          <View style={styles.resume} testID="start-choice-empty-account">
            <Type role="detail" tone="muted">{EMPTY_ACCOUNT_LINE}</Type>
            <Button variant="secondary" title="Sign out" onPress={handleSignOut} accessibilityLabel="Sign out" />
          </View>
        ) : null}

        {hasDraft ? (
          <View style={styles.resume}>
            <Type role="detail" tone="muted">You started setting up coaching earlier. Your answers are saved.</Type>
            <Button
              variant="secondary"
              title="Continue where you left off"
              onPress={() => navigation.replace('ProOnboarding')}
              accessibilityLabel="Continue where you left off"
              testID="start-choice-resume"
            />
          </View>
        ) : null}

        <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="How do you want to start?">
          {OPTIONS.map((o) => {
            const active = choice === o.key;
            const desc = o.key === 'coaching' && inChallenge ? `${o.desc} ${COACHING_NOTE}` : o.desc;
            // The one selected grammar (styles/selected.js): an ink edge, a
            // SemiBold label and a tick, never colour alone.
            const picked = selectedChoice(t, active, { horizontal: spacing.lg, vertical: spacing.md });
            return (
              <Press
                key={o.key}
                style={[styles.opt, picked.box]}
                onPress={() => { haptics.selection(); setChoice(o.key); }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                label={`${o.label}${o.recommended ? ', recommended' : ''}. ${desc}`}
                testID={`start-choice-${o.key}`}
              >
                <View style={styles.optCopy}>
                  <View style={styles.optTop}>
                    <Type role={active ? 'labelStrong' : 'label'}>{o.label}</Type>
                    {o.recommended ? (
                      // Design audit r13 W-039: the tag is a chip, not a second muted word beside the title.
                      <View style={[styles.tag, { backgroundColor: t.colors.surface2 }]} testID="start-choice-recommended">
                        <Type role="detail">Recommended</Type>
                      </View>
                    ) : null}
                  </View>
                  <Type role="detail" tone="muted">{desc}</Type>
                </View>
                {active ? <Icon name="check" role="row" color={t.colors.textPrimary} /> : null}
              </Press>
            );
          })}
        </View>

        {/* Offered while the history is still in the other app; Settings, Your data has it for later. */}
        <Button
          variant="tertiary"
          fullWidth={false}
          title="Import from Hevy or Strong"
          onPress={() => navigation.navigate('Import')}
          testID="start-choice-import"
        />
      </ScrollView>
      <View style={[styles.cta, { paddingHorizontal: t.screenPadding }]}>
        <Button
          title="Continue"
          size="lg"
          fullWidth
          trailingIcon="arrow-forward"
          onPress={onContinue}
          disabled={!choice}
          disabledReason="Still needed: choose how you want to start."
          accessibilityLabel="Continue"
          testID="start-choice-continue"
        />
      </View>
    </SafeAreaView>
  );
}

// The page padding and header rhythm are the wizard's (ProOnboardingScreen
// `scroll`, `headerBlock`, `brandRow`, `stepTitle`), so this step and the
// wizard's steps cannot look different.
const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollFlex: { flex: 1 },
  scroll: { flexGrow: 1, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  headerBlock: { marginBottom: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  stepTitle: { marginBottom: spacing.sm },
  resume: { gap: spacing.sm, marginBottom: spacing.lg },
  options: { gap: spacing.sm, marginBottom: spacing.xl },
  opt: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64 },
  optCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
  optTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  tag: { borderRadius: redesignTokens.round.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  cta: { paddingTop: spacing.md, paddingBottom: spacing.md },
});
