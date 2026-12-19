import { View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Card from '../components/Card';
import Button from '../components/Button';
import SectionLabel from '../components/SectionLabel';
import BackHeader from '../components/BackHeader';
import Type from '../components/Type';
import Icon from '../components/Icon';
import { usePageSide, PageHeader } from '../components/Page';
import { labelFor, gramsText, gramsChangeWords } from '../lib/goalChangeLabels';
import { GOAL_LABELS, PHASE_LABELS } from '../lib/coachingGoals';
import { phaseDisplayName } from '../lib/coachGoalLabel';
import { PROTEIN_APPROACHES } from '../lib/nutritionEngine';
import useSafetyState from '../hooks/useSafetyState';
// F-16 REVISED (parity, 2026-09-11): the ONE line shown when a kit answer
// installed a library plan, shared with first run and Adjust training.
import { libraryKitInstalledLine } from '../lib/startWithPlan';
import useAppStore from '../store/useAppStore';
import { formatEnergy, energyUnitLabel } from '../lib/format';

// ─── Reasoning helpers ────────────────────────────────────────────────────────

function buildPhaseReason(prevPhase, nextPhase) {
  if (!prevPhase || prevPhase === nextPhase) return null;
  if (prevPhase === 'cut' && nextPhase !== 'cut') {
    return `You are stepping out of a deficit. Calories rise so your body has the fuel to rebuild and train hard again.`;
  }
  if (prevPhase !== 'cut' && nextPhase === 'cut') {
    return `You are entering a controlled calorie deficit. Protein stays high to protect the muscle you have built while fat comes off.`;
  }
  if ((prevPhase === 'bulk' || prevPhase === 'lean_gain') && nextPhase === 'maintain') {
    return `You are moving to maintenance, eating the calories that keep your weight steady. The focus shifts to consistency and performance rather than weight change.`;
  }
  if (prevPhase === 'lean_gain' && nextPhase === 'bulk') {
    return `Bigger surplus for faster gains. Expect some fat to come with the muscle. That's the trade-off.`;
  }
  if (prevPhase === 'bulk' && nextPhase === 'lean_gain') {
    return `Pulling the calorie surplus back so you gain less fat along with the muscle. Slower, but you stay in shape throughout.`;
  }
  if (nextPhase === 'recomp') {
    return `Eating around the calories that keep your weight steady, with a little more protein. A slow process, but it works well for beginners and people returning after a break.`;
  }
  return `Your nutrition targets adjust to match the new phase.`;
}

function buildGoalReason(prevGoal, nextGoal) {
  if (!prevGoal || prevGoal === nextGoal) return null;
  // The legacy general_hypertrophy / strength_hypertrophy / weak_point_spec
  // values are migrated away (coachingGoals.migrateProfileGoals) before they
  // reach this screen, so only physique categories land here.
  return `Your plan shifts more of its weekly sets to the muscles judged in this category.`;
}

function buildKcalReason(prevKcal, nextKcal, nextPhase, energyUnit = 'kcal') {
  if (prevKcal == null || nextKcal == null) return null;
  const delta = nextKcal - prevKcal;
  if (Math.abs(delta) < 50) return `Your daily calories stay roughly the same.`;
  const up = delta > 0;
  const direction = up ? 'up' : 'down';
  // Display only: the threshold above stays in stored kcal, the figure shown
  // is in the person's own unit.
  const absDelta = formatEnergy(Math.abs(delta), energyUnit);
  const unitLabel = energyUnitLabel(energyUnit);
  if (nextPhase === 'cut') {
    // Reason must track the actual direction: a deeper cut goes down, a milder
    // cut goes up. Never imply a rise sets a bigger deficit.
    return up
      ? `Calories come up by ${absDelta} ${unitLabel}/day for the smaller deficit your new phase needs.`
      : `Calories come down by ${absDelta} ${unitLabel}/day to set the deficit your new phase needs.`;
  }
  if (nextPhase === 'bulk' || nextPhase === 'lean_gain') {
    // A rise fuels growth; a fall is a leaner, more controlled gain. Do not say
    // a calorie cut "fuels new muscle growth": that reads as contradictory.
    return up
      ? `Calories go up by ${absDelta} ${unitLabel}/day to fuel new muscle growth.`
      : `Calories come down by ${absDelta} ${unitLabel}/day for a leaner, more controlled gain.`;
  }
  return `Calories shift ${direction} by ${absDelta} ${unitLabel}/day to match your new phase.`;
}

function buildProteinApproachReason(prevApproach, nextApproach) {
  if (!prevApproach || prevApproach === nextApproach) return null;
  const next = PROTEIN_APPROACHES?.[nextApproach];
  if (!next) return null;
  return `Your protein approach moves to ${next.label}. ${next.description || ''}`.trim();
}

// ─── Row components ───────────────────────────────────────────────────────────

// F-433: one change, drawn once. The old value is struck through and muted, then the word
// "to", then the new value, so neither side is a label beside a raw id. The row is one
// spoken sentence ("Daily calories, was 2,500 kcal, now 2,200 kcal").
// Design audit 2026-12-19 (round 2): a section is ONE panel, so the changes in it are items split by the in-panel
// hairline, not a card each (Nutrition drew Daily calories and Daily macros as two panels under one heading).
function ChangeCard({ icon, title, prev, next, reason, first = true }) {
  const t = useTheme();
  return (
    <View style={[styles.card, !first && styles.itemNext]}>
      <View style={styles.cardHeader}>
        <Icon name={icon} role="row" color={t.colors.textMuted} />
        <Type role="label" style={styles.cardTitle}>{title}</Type>
      </View>
      <View style={styles.diffRow} accessible accessibilityLabel={`${title}, was ${prev}, now ${next}`}>
        <Type role="sub" tone="muted" style={styles.struck}>{prev}</Type>
        <Type role="detail" tone="muted">to</Type>
        <Type role="valueSmall">{next}</Type>
      </View>
      {!!reason && <Type role="detail" tone="muted">{reason}</Type>}
    </View>
  );
}

// F-433: a macro row is "Carbs", then "313 g to 285 g (down 28 g)": spaced figures, words for
// the direction, and the whole row restacks at large text instead of cutting a word.
function MacroRow({ label, prev, next }) {
  // Round 2 (M-010): at large text every row is one template, the label above and its figures left-aligned below.
  const stack = useStackAtLargeText();
  const delta = (next ?? 0) - (prev ?? 0);
  const changed = Math.abs(delta) >= 1;
  const words = gramsChangeWords(delta);
  const spoken = changed
    ? `${label}, was ${gramsText(prev)}, now ${gramsText(next)}, ${words}`
    : `${label}, ${gramsText(next)}`;
  return (
    <View style={[styles.macroRow, stack && styles.macroRowStacked]} accessible accessibilityLabel={spoken}>
      <Type role="label" tone="muted" style={styles.macroLabel}>{label}</Type>
      <View style={[styles.macroValues, stack && styles.macroValuesStacked]}>
        {changed ? (
          <>
            <Type role="detail" tone="muted" style={styles.struck}>{gramsText(prev)}</Type>
            <Type role="detail" tone="muted">to</Type>
            <Type role="valueSmall">{gramsText(next)}</Type>
            <Type role="detail" tone="muted">({words})</Type>
          </>
        ) : (
          <Type role="valueSmall">{gramsText(next)}</Type>
        )}
      </View>
    </View>
  );
}

/** One line under "What happens next". */
function NextLine({ children }) {
  return (
    <View style={styles.nextRow}>
      <Type role="sub" tone="muted">{'\u2022'}</Type>
      <Type role="sub" style={styles.nextText}>{children}</Type>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function GoalChangeSummaryScreen({ navigation, route }) {
  const {
    previous = {}, next = {}, planRerolled = false,
    // F-16 REVISED point 3 (docs/final-certification-2026-09-05/
    // 07-FINDINGS.md): a kettlebell, circuit or band library plan is
    // deliberately NOT rebuilt by a goal change, because generation cannot
    // rebuild it as the same kind of plan. Without this the summary reported
    // the intended outcome as "didn't rebuild this time", and its retry
    // instruction ("Start with a plan") would have GENERATED over the very
    // plan being protected.
    planKeptReason = null, planStyleLabel = null,
    // F-16 REVISED (parity, 2026-09-11): a kit answer on the goal screen
    // installed the library plan that fits the week, in place of the active
    // plan. The receipt shows the one shared installed line and never claims
    // a plan was built for them.
    planInstalledKit = null, planInstalledName = null,
  } = route.params || {};
  const planKeptOnPurpose = planKeptReason === 'style_lock';
  // Item 10: a goal or phase save never touches the plan; training is set on Train.
  const planOnTrain = planKeptReason === 'training_on_train';
  // The person's energy unit (kcal or kJ), read as CoachOutputScreen reads it.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const side = usePageSide();

  // D7 (founder decision, 2026-07-03), now through src/lib/safetyState.js
  // (proposal 10, owner answer): under an open ED flag, calm mode, or a failed
  // or unknown read (fail closed, `suppressed` starts true) the deficit-phase
  // framing and the eight-week diet-break notice give way to the neutral
  // register; the goal-change receipt itself stays honest. Tier-blind.
  const edFlagOpen = useSafetyState().suppressed;

  const goalChanged = previous.goal && next.goal && previous.goal !== next.goal;
  const phaseChanged = previous.phase && next.phase && previous.phase !== next.phase;
  const approachChanged = previous.approach && next.approach && previous.approach !== next.approach;

  const prevKcal = previous.kcal ?? null;
  const nextKcal = next.kcal ?? null;
  const kcalChanged = prevKcal != null && nextKcal != null && Math.abs(nextKcal - prevKcal) >= 50;

  const prevP = previous.protein ?? null;
  const nextP = next.protein ?? null;
  const prevC = previous.carbs ?? null;
  const nextC = next.carbs ?? null;
  const prevF = previous.fat ?? null;
  const nextF = next.fat ?? null;
  const macrosChanged =
    (prevP != null && nextP != null && Math.abs(nextP - prevP) >= 1) ||
    (prevC != null && nextC != null && Math.abs(nextC - prevC) >= 1) ||
    (prevF != null && nextF != null && Math.abs(nextF - prevF) >= 1);

  const anyChanged = goalChanged || phaseChanged || approachChanged || kcalChanged || macrosChanged;

  const phaseReason = edFlagOpen
    ? (previous.phase && next.phase && previous.phase !== next.phase
      ? 'Your nutrition targets adjust to match the new phase.'
      : null)
    : buildPhaseReason(previous.phase, next.phase);
  const goalReason = buildGoalReason(previous.goal, next.goal);
  const kcalReason = edFlagOpen
    ? (kcalChanged ? 'Your daily calories adjust to match your goal.' : null)
    : buildKcalReason(prevKcal, nextKcal, next.phase, energyUnit);
  const approachReason = buildProteinApproachReason(previous.approach, next.approach);

  function handleDone() {
    // Pop summary off the stack and go back to You (the stack root)
    if (typeof navigation.popToTop === 'function') {
      navigation.popToTop();
    } else {
      navigation.goBack();
    }
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {/* D1 sweep (DD34): plain-push registration (RootNavigator.js sets
          headerShown:false only, no presentation:'modal'), and handleDone
          pops/goes back rather than replacing -- so this matches its
          sibling plain-push screens (GoalLockConsentScreen,
          BlockReflectionScreen) via BackHeader, not a ModalHeader X-close.
          F-433: the header is the one title, "What changed"; the panel under it does not
          print a second "Goals updated" heading. */}
      <PageHeader><BackHeader title="What changed" onBack={handleDone} /></PageHeader>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: side }]} showsVerticalScrollIndicator={false}>
        {/* F-433: the borderless grey panel with ink text. No green card and no success tint:
            the approved design has no success colour, the words carry it. */}
        <Card style={styles.heroCard}>
          <Icon name="check" role="row" />
          <Type role="sub" style={styles.heroBody}>
            {anyChanged
              ? (planOnTrain
                ? `Goals updated. Your nutrition targets have been updated to match. Here's a breakdown of what shifted and why.`
                : `Goals updated. Your plan and nutrition targets have been updated to match. Here's a breakdown of what shifted and why.`)
              : `Nothing meaningful changed. Your plan and nutrition stay as they were.`}
          </Type>
        </Card>

        {(goalChanged || phaseChanged) && (
          <>
            <SectionLabel variant="title" heading style={styles.sectionLabelSpacing}>Training</SectionLabel>
            <Card>
            {goalChanged && (
              <ChangeCard
                icon="coach"
                title="Physique goal"
                prev={labelFor(previous.goal, GOAL_LABELS)}
                next={labelFor(next.goal, GOAL_LABELS)}
                reason={goalReason}
              />
            )}
            {phaseChanged && (
              <ChangeCard
                icon="coach"
                title="Training phase"
                prev={phaseDisplayName(previous.phase, PHASE_LABELS)}
                next={phaseDisplayName(next.phase, PHASE_LABELS)}
                reason={phaseReason}
                first={!goalChanged}
              />
            )}
            </Card>
          </>
        )}

        {(kcalChanged || macrosChanged || approachChanged) && (
          <>
            <SectionLabel variant="title" heading style={styles.sectionLabelSpacing}>Nutrition</SectionLabel>
            <Card>

            {kcalChanged && (
              <ChangeCard
                icon="nutrition"
                title="Daily calories"
                prev={`${formatEnergy(prevKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}
                next={`${formatEnergy(nextKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}
                reason={kcalReason}
              />
            )}

            {(macrosChanged || (!kcalChanged && nextP != null)) && (
              <View style={[styles.card, kcalChanged && styles.itemNext]}>
                <View style={styles.cardHeader}>
                  <Icon name="nutrition" role="row" color={t.colors.textMuted} />
                  <Type role="label" style={styles.cardTitle}>Daily macros</Type>
                </View>
                <MacroRow label="Protein" prev={prevP} next={nextP} />
                <MacroRow label="Carbs"   prev={prevC} next={nextC} />
                <MacroRow label="Fat"     prev={prevF} next={nextF} />
                {!macrosChanged && (
                  <Type role="detail" tone="muted">Your macros stay where they are. The change you made does not shift them meaningfully.</Type>
                )}
              </View>
            )}

            {approachChanged && (
              <ChangeCard
                icon="nutrition"
                title="Protein approach"
                prev={labelFor(previous.approach, PROTEIN_APPROACHES)}
                next={labelFor(next.approach, PROTEIN_APPROACHES)}
                reason={approachReason}
                first={!kcalChanged && !(macrosChanged || (!kcalChanged && nextP != null))}
              />
            )}
            </Card>
          </>
        )}

        <SectionLabel variant="title" heading style={styles.sectionLabelSpacing}>What happens next</SectionLabel>
        <Card style={styles.nextCard}>
          <NextLine>
            {planOnTrain
              ? 'Your training plan stays as it is. Your goal and phase do not change it. To change your training, use Adjust training on the Train tab.'
              : planKeptOnPurpose
              ? `Your ${planStyleLabel ?? 'library'} plan stays as it is, so your next session is unchanged. To train differently, choose another ${planStyleLabel ?? 'library'} plan in the Plan Library.`
              : planInstalledKit
                ? `${libraryKitInstalledLine(planInstalledKit, planInstalledName)} It is now your active plan and your next session comes from it. Review the full plan from Train.`
              : planRerolled
                ? 'A fresh plan has been built for your new goal and is now your active plan. Your next session comes from it. Review the full plan from Train.'
                : 'Your goal is saved, but the training plan didn\'t rebuild this time. Open Train, tap Choose programme, then Plan built from your answers to retry.'}
          </NextLine>
          <NextLine>
            Nutrition targets in the Coach tab now reflect the updated numbers. Open Nutrition Targets to see the full breakdown.
          </NextLine>
          {next.phase === 'cut' && !edFlagOpen && (
            <NextLine>
              If you stay in a deficit for more than eight weeks, Volyume will suggest a short diet break, so you are not eating below your target for months on end.
            </NextLine>
          )}
        </Card>

        <View style={styles.cta}>
          <Button title="Got it" onPress={handleDone} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingTop: S.md, gap: S.md, paddingBottom: S.xl },

  heroCard: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
  heroBody: { flex: 1, minWidth: 0 },

  sectionLabelSpacing: { marginTop: S.md },

  card: { gap: S.sm },
  itemNext: { marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  cardTitle: { flex: 1, flexShrink: 1 },
  diffRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.sm },
  struck: { textDecorationLine: 'line-through' },

  macroRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: S.md, paddingVertical: S.xs },
  macroRowStacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: S.xs },
  macroValuesStacked: { justifyContent: 'flex-start' },
  macroLabel: { flexShrink: 1 },
  macroValues: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.sm, justifyContent: 'flex-end', flexShrink: 1 },

  nextCard: { gap: S.sm },
  nextRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  nextText: { flex: 1, minWidth: 0 },

  cta: { marginTop: S.md },
});

// CP-10: the one light palette follows the live theme, so the safe-area background is read from
// the hook. Every other colour here comes from a shared component, which reads the live theme
// itself (F-433: the local style table this used to mirror is gone).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
