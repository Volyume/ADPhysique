import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { setupFormSignature, SETUP_CHANGED_NOTICE, COACH_FORM_FIELDS } from '../lib/setupFormSeed';
import {
  View, StyleSheet, ScrollView,
} from 'react-native';
import KeyboardAvoid from '../components/KeyboardAvoid';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../store/useAppStore';
// Final pass S3 (certification 2026-09-05): this screen lives in the Coach
// tab's stack and PlanLibrary in the Train tab's, so the jump must cross tabs.
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { useShallow } from 'zustand/react/shallow';
import { redesignTokens } from '../styles/theme';
import { selectedChoice, selectedRow } from '../styles/selected';
import useTheme from '../hooks/useTheme';
import Dropdown from '../components/Dropdown';
import BackHeader from '../components/BackHeader';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import Button from '../components/Button';
import Card from '../components/Card';
import SectionLabel from '../components/SectionLabel';
import Type from '../components/Type';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { NavRow, NavGroup } from '../components/NavRow';
import { usePageSide, PageHeader } from '../components/Page';
import { useToast } from '../components/Toast';
import {
  TRAINING_PHASES,
  isCompetitionGoal,
} from '../lib/coachingGoals';
import { parseShowDate } from '../lib/contestCountdown';
import { localDayKey } from '../lib/dayKey';
import PhotoDatePicker from '../components/PhotoDatePicker';
import { PROTEIN_APPROACHES, ADVANCED_PROTEIN_GOALS } from '../lib/nutritionEngine';
import { previewGoalPhase, goalChangeSummaryParams } from '../lib/goalPhaseSave';
import { goalsOffered } from '../lib/deficitHold';
import useDeficitHold from '../hooks/useDeficitHold';
import { setGoalReviewSaved } from '../lib/goalReview';
import { logError } from '../lib/errorLog';
import {
  getNutritionTargets, getMorningWeightsLast14Days, getActivePeakWeekPlan,
} from '../lib/database';
import { computeEWMA } from '../lib/weeklyCoach';
import { formatBodyWeight } from '../lib/units';
import { keepRangeUnbroken } from '../lib/displayFormat';
import useHideNumbers from '../hooks/useHideNumbers';
import { shown } from '../lib/hideNumbers';

const APPROACH_SHORT = {
  standard:  'Enough for consistent training. Easy to sustain day to day.',
  optimised: 'The proven target for serious training. Best for most people.',
  advanced:  'Upper end for competitive athletes and harder cuts.',
};

// A show is booked ahead, so this picker reaches three years forward (the photo pickers stop at today).
const SHOW_DATE_HORIZON_MS = 3 * 366 * 86400000;

// Owns goal, phase, protein target, show date and the calorie and macro targets
// (proposal 10, Option B). The training setup (category, style, weak points,
// experience, days, session length, equipment, recovery) is owned by "Adjust
// training plan" on the Train tab. The phase does not feed the plan builder
// (planAutoGen.buildPlanInputs -> structure/adapt.structureArgs reads no phase),
// so this save never rebuilds the plan.
export default function ProGoalSetupScreen({ navigation }) {
  // Coaching-first onboarding (founder brief 2026-10-19): goal and phase set
  // nutrition targets, so a quick-start person sets them through coaching
  // setup, the one path that enforces the required baseline.
  const coachingSetUp = useCoachingSetUp();
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, bodyWeightUnits } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    bodyWeightUnits: s.bodyWeightUnits,
  })));

  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // F-140: page side padding from the token, never typed here.
  const side = usePageSide();
  // The physique category is owned by Adjust training plan: read here only, for
  // the show-date question and the target calculation.
  const selectedGoal = userProfile?.trainingGoal ?? null;
  // Wave A B4: the footer names the next check-in day. Same flat prefs blob
  // the check-in screen reads (checkinDay 0=Sunday, default 0); best-effort.
  const [nextCheckinLabel, setNextCheckinLabel] = useState(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('@volyume_notification_prefs');
        const day = raw ? (JSON.parse(raw).checkinDay ?? 0) : 0;
        const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        if (!cancelled) setNextCheckinLabel(DAYS[day] ?? 'Sunday');
      } catch (_) { /* footer falls back to the undated line */ }
    })();
    return () => { cancelled = true; };
  }, []);
  const [selectedPhase, setSelectedPhase] = useState(userProfile?.trainingPhase ?? 'lean_gain');
  // One save at a time. The ref is the guard (state lags a render, so two
  // quick taps would both read it as idle); the state drives the spinner.
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [proteinApproach, setProteinApproach] = useState(
    userProfile?.proteinApproach
    ?? (ADVANCED_PROTEIN_GOALS.includes(userProfile?.trainingGoal) ? 'advanced' : 'optimised')
  );
  // What the form opened with (UX audit A3): leaving asks first only when the
  // form differs from it. Each later load of a saved value moves it too.
  const [seed, setSeed] = useState(() => ({
    phase: selectedPhase, protein: proteinApproach, showDate: '',
  }));
  // D94 (Campaign 3, ownership finding 6): every live consumer reads the
  // nutrition_targets row, and NutritionTargetsScreen writes ONLY that row.
  // Seeding this picker from the profile copy alone meant a save here
  // recalculated targets with a STALE approach and silently reverted a
  // choice the user made on Nutrition Targets. The saved row is the live
  // truth, so it takes precedence over the profile mirror at seed time;
  // the save path (which writes both stores) is unchanged and now cannot
  // regress an untouched picker.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const userId = useAppStore.getState().user?.id;
        if (!userId) return;
        const t = await getNutritionTargets(userId);
        const saved = t?.proteinApproach ?? t?.protein_approach;
        if (!cancelled && saved && PROTEIN_APPROACHES[saved]) {
          setProteinApproach(saved);
          setSeed((s) => ({ ...s, protein: saved }));
        }
      } catch (_) { /* profile-seeded default stands */ }
    })();
    return () => { cancelled = true; };
  }, []);
  // B4: optional show date for competition divisions, stored on the user's
  // active peak_week_plans row (its only writer). Feeds the ED-gated
  // countdown on CoachOutput (docs/b4-contest-countdown-ed-review).
  const [showDateInput, setShowDateInput] = useState('');
  const [showDateOpen, setShowDateOpen] = useState(false);
  const showDateMs = parseShowDate(showDateInput.trim());
  // Proposal 10 (F1): reload the form from the saved profile whenever the
  // screen regains focus AND the saved setup has changed since this form last
  // seeded. Tabs keep their stack, so this form can sit mounted while the other
  // setup screen saves; without this, pressing save writes the old values back.
  // Unsaved edits survive a trip to a sub-screen (same signature, no reseed).
  const seededSigRef = useRef(setupFormSignature(userProfile, COACH_FORM_FIELDS));
  const [setupReloaded, setSetupReloaded] = useState(false);
  useFocusEffect(useCallback(() => {
    const sig = setupFormSignature(userProfile, COACH_FORM_FIELDS);
    if (sig === seededSigRef.current) return;
    seededSigRef.current = sig;
    const p = userProfile || {};
    const phase = p.trainingPhase ?? 'lean_gain';
    setSelectedPhase(phase);
    setSeed((s) => ({ ...s, phase }));
    if (p.proteinApproach && PROTEIN_APPROACHES[p.proteinApproach]) {
      setProteinApproach(p.proteinApproach);
      setSeed((s) => ({ ...s, protein: p.proteinApproach }));
    }
    setSetupReloaded(true);
  }, [userProfile]));

  // The weight the targets are actually built from: the smoothed morning-weight
  // trend if there's history, otherwise the profile value. Read-only here, the
  // user changes it by logging a morning weight on Home, not in the builder.
  const hideNumbers = useHideNumbers();
  const [displayWeightKg, setDisplayWeightKg] = useState(userProfile?.weightKg ?? null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.id) return;
      try {
        const weights = await getMorningWeightsLast14Days(user.id);
        if (cancelled || !weights?.length) return;
        const ewma = computeEWMA(weights);
        const latest = ewma[ewma.length - 1]?.ewmaKg ?? weights[weights.length - 1]?.weightKg;
        if (typeof latest === 'number' && latest > 0) setDisplayWeightKg(latest);
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const suggestedApproach = ADVANCED_PROTEIN_GOALS.includes(selectedGoal) ? 'advanced' : 'optimised';
  const showDateApplicable = isCompetitionGoal(selectedGoal);
  // Founder ruling 24 Dec 2026: under 18, or under a BMI of 18.5, losing fat is not offered. A saved phase that is no
  // longer offered is not carried into a new save: the person picks one that is.
  const phases = goalsOffered(TRAINING_PHASES, useDeficitHold(navigation));
  const canSave = phases.some((p) => p.value === selectedPhase);

  // Pre-fill the show date from the active peak-week plan, if one exists.
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      try {
        const plan = await getActivePeakWeekPlan(user.id);
        if (plan?.showDate) {
          setShowDateInput(String(plan.showDate));
          setSeed((s) => ({ ...s, showDate: String(plan.showDate) }));
        }
      } catch (_) {} // best effort: an unreadable plan just leaves the field blank
    })();
  }, [user?.id]);

  const dirty = coachingSetUp && (
    selectedPhase !== seed.phase
    || proteinApproach !== seed.protein
    || showDateInput.trim() !== seed.showDate.trim()
  );
  const { allowLeave } = useUnsavedChangesGuard(navigation, dirty);

  async function handleReview() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await openReview();
    } catch (e) {
      logError('ProGoalSetupScreen.review', e, { userId: user?.id });
      toast.show('Your changes could not be worked out. Please try again.', { variant: 'warning' });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function openReview() {
    if (!canSave) return;

    // B4: validate the optional show date up front so nothing
    // unreadable reaches the review.
    const trimmedShowDate = showDateInput.trim();
    if (showDateApplicable && trimmedShowDate && parseShowDate(trimmedShowDate) === null) {
      toast.show('Choose the show date again.', { variant: 'warning' });
      return;
    }

    // Nothing is saved here: the review shows what would change and holds the Save button, and Back
    // returns to this form with the edits still in it.
    const { previousProfile, previousTargets, nextTargets, heldReason } = await previewGoalPhase({
      user, userProfile, selectedPhase, proteinApproach,
    });
    setGoalReviewSaved((updatedProfile) => {
      // Our own save is not "another screen": keep the reload check quiet, and leave without asking.
      seededSigRef.current = setupFormSignature(updatedProfile, COACH_FORM_FIELDS);
      setSetupReloaded(false);
      allowLeave();
    });

    // The plan is not part of this save: the phase is no input to the plan
    // builder, and the category and every training field are set on Adjust
    // training plan, which previews and rebuilds. The summary says so.
    navigation.navigate('GoalChangeSummary', {
      ...goalChangeSummaryParams({ previousProfile, previousTargets, nextTargets, selectedPhase, proteinApproach }),
      review: {
        selectedPhase, proteinApproach, heldReason,
        // B4: stored or cleared with the goal, on the active peak-week plan row.
        ...(showDateApplicable ? { showDate: trimmedShowDate || null } : {}),
        showDateChanged: showDateApplicable && trimmedShowDate !== seed.showDate.trim(),
      },
    });
  }

  // Opens the review of what would change; the review saves. Same words as the owner's Stage 2 answer for item 10.
  const primaryLabel = 'Review and save';

  // F-140: the person's own body-weight setting. The profile carries the explicit choice (the
  // setter writes it on every change); the store field defaults to stones until it is hydrated,
  // so the profile is read first and the store second, and kg users no longer see stones.
  const weightUnit = userProfile?.bodyWeightUnits || bodyWeightUnits || 'st';

  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Update goal and phase" /></PageHeader>
        <View style={{ paddingHorizontal: side }}>
          <CoachingSetupCard surface="goal_setup" onPress={() => navigation.navigate('CoachingSetup')} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Update goal and phase" /></PageHeader>

      {/* L03-C5 (2026-07-09 design audit): standardise on the app's
          KeyboardAvoidingView pattern for consistency, no fixed footer was
          found below this scroll. */}
      <KeyboardAvoid style={styles.keyboardAvoid}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingHorizontal: side }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {setupReloaded ? (
          <Type role="detail" tone="muted" accessibilityLiveRegion="polite">
            {SETUP_CHANGED_NOTICE}
          </Type>
        ) : null}
        {/* ── Show date (competition divisions only, optional) ──
            B4: feeds the ED-gated countdown on CoachOutput. Process copy
            only; safety holds always outrank the countdown. */}
        {showDateApplicable && (
          <>
            <SectionLabel variant="title" style={styles.sectionLabelSpaced}>Show date</SectionLabel>
            <Type role="detail" tone="muted" style={styles.sectionSub}>
              Optional. Adds a quiet weeks-out line and a prep checklist to your weekly coaching. You can clear it any time.
            </Type>
            {/* Round 7 (2026-12-20): a labelled field sits in a filled form panel under its heading, never bare on the page. */}
            <NavGroup>
              <NavRow
                icon="calendar"
                label={showDateMs ? new Date(showDateMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Choose a show date'}
                onPress={() => setShowDateOpen(true)}
                accessibilityLabel="Show date, optional"
              />
              {showDateInput.trim() ? (
                <NavRow label="Clear show date" chevron={false} onPress={() => setShowDateInput('')} accessibilityLabel="Clear show date" />
              ) : null}
            </NavGroup>
            <PhotoDatePicker
              visible={showDateOpen}
              valueMs={showDateMs ?? Date.now()}
              maxMs={Date.now() + SHOW_DATE_HORIZON_MS}
              onChange={(ms) => setShowDateInput(localDayKey(ms))}
              onClose={() => setShowDateOpen(false)}
            />
          </>
        )}

        {/* ── Current focus (primary question post-merge) ──
            Drives nutrition, plan structure, and emphasis overlays
            (weak_point spec, strength_size's isolation reduction). */}
        <SectionLabel variant="title" style={styles.sectionLabelSpaced}>What are you focused on right now?</SectionLabel>
        <Type role="detail" tone="muted" style={styles.sectionSub}>
          Drives your calorie and protein targets.
        </Type>

        <Card padding="lg">
          <Dropdown
            value={selectedPhase}
            options={phases.map(p => ({ value: p.value, label: p.label, sub: p.detail }))}
            onChange={setSelectedPhase}
            placeholder="Choose your focus"
            style={styles.inPanelField}
          />
        </Card>

        {/* Proposal 10 (Option B): the training setup lives on the Train tab's
            "Adjust training". F-140: here it is a read-out and one hairline row, not a second
            big button in the middle of the form, so Review and save is the one main action. */}
        <SectionLabel variant="title" style={[styles.sectionLabelSpaced, styles.afterDropdown]}>Training setup</SectionLabel>
        <NavGroup style={styles.rowsPanel}>
          {/* Round 2 (V-102): the sentence that explains the row is inside the panel it explains, not floating above it. */}
          <View style={styles.panelCaption}>
            <Type role="detail" tone="muted">
              {`${userProfile?.daysPerWeek ?? 4} days a week, ${userProfile?.sessionLengthMinutes ?? 60} minutes a workout. Your category, training style, experience, days and equipment are set on the Train tab, which also changes your goal.`}
            </Type>
          </View>
          <NavRow
            icon="train"
            label="Adjust training plan"
            sub="Opens the Train tab"
            onPress={() => navigateCrossTab(navigation, 'PlansTab', 'PlanUpdate')}
          />
        </NavGroup>

        {/* ── Protein target ── */}
        <SectionLabel variant="title" style={styles.sectionLabelSpaced}>Protein target</SectionLabel>
        <Type role="detail" tone="muted" style={styles.sectionSub}>
          How much protein your daily targets include. Optimised works for most people.
        </Type>

        <Card>
        <View accessibilityRole="radiogroup" accessibilityLabel="Protein target" style={styles.options}>
          {['standard', 'optimised', 'advanced'].map((key, i) => (
            <ApproachOption
              key={key}
              first={i === 0}
              approach={PROTEIN_APPROACHES[key]}
              detail={APPROACH_SHORT[key]}
              active={proteinApproach === key}
              suggested={suggestedApproach === key}
              onPress={() => setProteinApproach(key)}
              theme={t}
            />
          ))}
        </View>
        </Card>

        {/* Round 2 (V-102): the two notes under the options are one panel, not two floating paragraphs before the button. */}
        <Card style={styles.noteCard}>
        {displayWeightKg ? (
          // C6 Phase 7 (D97): displayWeightKg is the LAST logged weigh-in (or the profile
          // weight) at any age, so "last logged weight" is true at any age. F-140: written in
          // the person's own unit by the one formatter. Text only; the value and the
          // calculation are untouched.
          <Type role="detail" tone="muted" style={styles.footerNoteIn}>
            Targets use your last logged weight{shown(hideNumbers, `, ${formatBodyWeight(displayWeightKg, weightUnit)}`)}. Log a new weigh-in on Today.
          </Type>
        ) : null}

        {/* Wave A B4: the next check-in is a date, not an abstract future event. Same prefs
            source the check-in screen reads. The line agrees with the button: you see
            the new targets first, and nothing is saved until you confirm them. */}
        <Type role="detail" tone="muted" style={displayWeightKg ? styles.footerNoteNext : styles.footerNoteIn}>
          Next you see your new calorie and protein targets. Nothing is saved until you confirm.
          {nextCheckinLabel
            ? ` Your coach adjusts at your next check-in on ${nextCheckinLabel}.`
            : ' Your coach adjusts at the next check-in.'}
        </Type>
        </Card>

        <View style={styles.cta}>
          <Button
            title={primaryLabel}
            onPress={handleReview}
            loading={saving}
            disabled={!canSave || saving}
            disabledReason="Choose what you are focused on to continue"
            accessibilityLabel={primaryLabel}
          />
        </View>
      </ScrollView>
      </KeyboardAvoid>

    </SafeAreaView>
  );
}

/**
 * One protein approach. F-140: the name, the range and the "Suggested" tag each sit on
 * their own line (the range was crammed beside the tag), "Suggested" is a plain text tag so
 * it never rests on colour alone, and the chosen card uses the one shared selected grammar
 * (SemiBold label, a tick, an ink edge).
 */
function ApproachOption({ approach, detail, active, suggested, onPress, theme, first = false }) {
  // Design round 4 (2026-12-20, Z-010): the three approaches are rows of the one panel they sit in, split by its
  // hairlines (they were outlined cards inside the panel, a panel in a panel). The chosen one still carries the
  // SemiBold label and the tick, neither of them a colour.
  const choice = selectedChoice(theme, active, {});
  return (
    <>
    {first ? null : <View style={[styles.optionRule, { backgroundColor: redesignTokens.color.lineInPanel }]} />}
    <Press
      label={`${approach.label}, ${approach.range}${suggested ? ', suggested' : ''}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[styles.option, selectedRow(theme, active, { vertical: S.md, bleed: S.sm })]}
    >
      <View style={styles.optionBody}>
        <Type role={choice.labelRole}>{approach.label}</Type>
        <Type role="detail" tone="muted">{keepRangeUnbroken(approach.range)}</Type>
        {suggested ? <Type role="detail">Suggested</Type> : null}
        <Type role="detail" tone="muted" style={styles.optionDetail}>{detail}</Type>
      </View>
      {choice.tick ? <Icon name="check" role="row" color={theme.colors.textPrimary} /> : null}
    </Press>
    </>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  keyboardAvoid: { flex: 1 },
  scroll: { paddingTop: S.md, paddingBottom: S.xl },

  sectionLabelSpaced: { marginTop: S.xl, marginBottom: S.xs },
  // Design audit 2026-12-19 (#105): one rhythm down the form, 24 between sections, 8 from a section's line to its
  // control. The Dropdown keeps its own 24 under it, so the section after it adds nothing more (it read 48).
  afterDropdown: { marginTop: S.lg },
  rowsPanel: { marginTop: 0 },
  sectionSub: { marginBottom: S.sm },
  // A field inside its form panel: the panel's 16 inset is the only space round it (the dropdown's own foot margin is dropped).
  inPanelField: { marginBottom: 0 },
  options: { gap: 0 },
  option: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: S.md },
  optionRule: { height: StyleSheet.hairlineWidth },
  optionBody: { flex: 1, minWidth: 0, gap: S.xs },
  optionDetail: { marginTop: S.xs },
  noteCard: { marginTop: S.xl, gap: S.sm },
  footerNoteIn: {},
  footerNoteNext: {},
  panelCaption: { paddingVertical: S.md },
  cta: { marginTop: S.xl },
});

// CP-10: the one light palette follows the live theme, so the safe-area background is read from
// the hook. Every other colour here comes from a shared component, which reads the live theme
// itself (F-140: the local style table this used to mirror is gone).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
