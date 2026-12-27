import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, StyleSheet, TouchableOpacity, ScrollView, Platform, BackHandler,
} from 'react-native';
import Text from '../components/Text';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fontSize, fontWeight, spacing, radius, type, circle, motion, iconSize, fontFamily, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { VolyumeIcon } from '../components/BrandMark';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import Card from '../components/Card';
import { NavRow } from '../components/NavRow';
import SectionLabel from '../components/SectionLabel';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { energyUnitLabel, joinDot, formatEnergy } from '../lib/format';
import { holdHyphens } from '../lib/displayFormat';
import { GOAL_LABELS, PHASE_LABELS, isCompetitionGoal } from '../lib/coachingGoals';
import { getSplitRationale, getSetupReceiptLine } from '../lib/whyThisTemplates';
import {
  getActivePlan, getRoutinesForPlan, getMorningWeightsLast14Days, getOpenEdPatternFlag,
  getProgrammePlanFacts, getRoutineExercisesWithDetails,
} from '../lib/database';
import { getNotificationPermissionStatus } from '../lib/notifications/permissions';
import { firstReviewUnlockDate } from '../lib/trialActivation';
import { formatUnlockDate } from '../lib/coachLedger';
import { planNextWeek } from '../lib/food/mealPlanService';
import { PLAN_WHYTHIS_KEY } from '../lib/planAutoGen';
import { explainPlan, sessionsFromRoutines } from '../lib/plan/explain';
import PlanExplainLines from '../components/PlanExplainLines';
import { planReady } from '../lib/haptics';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import { isPhotoSuppressed } from '../hooks/usePhotoSuppression';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { BLOCK_START_SENTENCE } from '../lib/blockExplain';
import { touchTarget } from '../styles/layout';
import { AttentionLine } from '../components/States';
import { EA_LINE_START } from '../lib/energyChoiceView';
import useHideNumbers from '../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY, coverFigures } from '../lib/hideNumbers';

// Order the rationale reads top-to-bottom: how the week is structured,
// then why the volume and progression, then exercise selection and the
// recovery / nutrition adjustments that shaped it.
const WHY_ORDER = ['schedule', 'goal', 'experience', 'progression', 'equipment', 'recovery', 'nutrition', 'weakPoints'];

const MEALS_FAILED_TOAST = 'Could not create your week. Try again.';

export default function ProSetupCompleteScreen({ navigation }) {
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, completeFirstRun, setPostSetupLanding } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    completeFirstRun: s.completeFirstRun,
    setPostSetupLanding: s.setPostSetupLanding,
  })));
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const energyUnit = useAppStore(s => s.accessibility?.energyUnit ?? 'kcal');
  const firstName = userProfile?.firstName || 'there';
  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  // Memoised: this screen renders a mapped macroTargets list.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  // RB-1 (D96, Review B): this screen is reached by navigation.replace, so
  // the stack holds one screen and hardware Back exited the APP from the
  // hand-off - then, with firstRunComplete still false, relaunch re-ran the
  // whole wizard. There is genuinely nowhere to go back to from here; the
  // only exit is Start training.
  // B6: held only while this screen is the focused one. NotificationSettings, Nutrition education and the methodology
  // page are pushed above it, and the system Back must work on them.
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []));

  const [nutritionSummary, setNutritionSummary] = useState(null);
  const [planRoutines, setPlanRoutines] = useState([]);
  const [planName, setPlanName] = useState(null);
  // Keep the reveal scannable. The split receipt is available immediately, but
  // the user should reach Start training before reading every rationale line.
  const [planOpen, setPlanOpen] = useState(false);
  const [whyThis, setWhyThis] = useState(null);
  // D219 lane B5 (design section 6): for a plan the new planner built, the lines
  // that say what the plan did and why, computed from its own facts. Null for
  // every other plan, which keeps the rationale it showed before.
  const [explainLines, setExplainLines] = useState(null);
  const sessionLengthMinutes = userProfile?.sessionLengthMinutes ?? null;
  // Optional head start: build the first week of meals from the targets shown
  // above (founder 2026-06-15). It persists, so it's waiting in Meal planning
  // when the user enters the app.
  const [buildingMeals, setBuildingMeals] = useState(false);
  const [mealsBuilt, setMealsBuilt] = useState(false);
  // A3 (audit OB-4): the first review is 5 to 11 days away and this reveal used
  // to say only "end of your training week". Name the actual date, computed
  // with the same helper the check-in gate honours (kept-promise rule).
  const [loadedReviewLabel, setFirstReviewLabel] = useState(null);
  // Item 42: a flag opened on this phone since the read below withholds the dated line and the motion on this render.
  const raised = useRaisedSafety(user?.id);
  const firstReviewLabel = raised.edFlag ? null : loadedReviewLabel;
  // MO-4/D7 (docs/design-usability-audit-2026-07-09/coverage-02-motion.md):
  // the staged reveal's motion (stage(), including the kcal-ring hero beat)
  // collapses to instant/static under calm mode or an open ED-pattern flag,
  // mirroring the copy-side gate on the same flag in the effect below.
  // Default false (not yet suppressed): the celebratory reveal is a
  // one-shot Reanimated `entering` mount, so an initial "fail closed" true
  // would silently disable it for every user, flagged or not, since
  // `entering` never replays after a later state flip. Every block after
  // the header stages at least motion.micro later, which is margin enough
  // for the read below (local SQLite + AsyncStorage) to land first.
  const [loadedMotionOff, setMotionSuppressed] = useState(false);
  const motionSuppressed = loadedMotionOff || raised.edFlag;
  // T13 (comprehension-trust-audit-2026-08-06): the "Coach reminders set"
  // row used to render unconditionally, even when the user had declined the
  // OS notification permission (nothing was actually scheduled in that
  // case). Read-only status check on mount, same idiom as the hasPlan row
  // below - default false (pessimistic) until the real status resolves, no
  // re-request here.
  const [remindersSet, setRemindersSet] = useState(false);

  // Read on every focus: the row opens NotificationSettings, and what was
  // changed there must show on the way back. "Set" needs both the permission
  // and the saved choice; "No reminders" with permission held is not set.
  useFocusEffect(useCallback(() => {
    let cancelled = false;
    Promise.all([
      getNotificationPermissionStatus(),
      AsyncStorage.getItem('@volyume_notification_prefs'),
    ])
      .then(([status, raw]) => {
        const chosen = raw ? JSON.parse(raw)?.checkinEnabled === true : false;
        if (!cancelled) setRemindersSet(status === 'granted' && chosen);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // ED-safety (hostile review): the dated line carries a "keep logging
        // your morning weight" ask, so under an open ED-pattern flag this
        // surface stays on the generic weight-free copy like Home's ledger
        // and CoachOutput's receipt. (Re-onboarding can reach this screen
        // with a flag already open.)
        //
        // MO-4/D7: the same flag, OR'd with calm mode via the shared
        // isPhotoSuppressed() helper (CoachOutputScreen's exact idiom: a raw
        // wellbeing read, fail CLOSED on a read error), also decides
        // motionSuppressed above.
        let flag = null;
        try {
          const [f, wbMode] = await Promise.all([
            user?.id ? getOpenEdPatternFlag(user.id).catch(() => 'read_failed') : Promise.resolve(null),
            AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
          ]);
          flag = f;
          const calmNow = isCalm(wbMode) || wbMode === 'read_failed';
          if (!cancelled) setMotionSuppressed(isPhotoSuppressed(calmNow, flag));
          if (flag) return;
        } catch (_) {
          if (!cancelled) setMotionSuppressed(true); // unknown state: fail closed on motion too
          return; /* unknown flag state: keep the neutral copy */
        }
        let checkinDay = 0;
        const raw = await AsyncStorage.getItem('@volyume_notification_prefs');
        if (raw) {
          const p = JSON.parse(raw);
          if (Number.isFinite(p?.checkinDay)) checkinDay = p.checkinDay;
        }
        // Enrolment seeds a morning weight, so the earliest reading (or now,
        // for safety) anchors the FIRST_CHECKIN_MIN_DAYS clock.
        let firstWeightAt = Date.now();
        try {
          const weights = await getMorningWeightsLast14Days(user?.id);
          const earliest = weights?.length ? Math.min(...weights.map(w => w.loggedAt ?? Infinity)) : null;
          if (Number.isFinite(earliest)) firstWeightAt = earliest;
        } catch (_) {}
        const label = formatUnlockDate(firstReviewUnlockDate(firstWeightAt, checkinDay));
        if (!cancelled && label) setFirstReviewLabel(label);
      } catch (_) { /* copy falls back to the generic line */ }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const handleBuildMeals = async () => {
    if (!user?.id || buildingMeals || mealsBuilt) return;
    setBuildingMeals(true);
    try {
      const res = await planNextWeek(user.id, userProfile, { repeat: false });
      setMealsBuilt(!res?.error);
      if (res?.error) toast.show(MEALS_FAILED_TOAST, { variant: 'error' });
    } catch (_) {
      // The affordance stays so they can retry.
      toast.show(MEALS_FAILED_TOAST, { variant: 'error' });
    }
    setBuildingMeals(false);
  };

  useEffect(() => {
    // D2: the plan reveal is the Pro funnel's peak; a single success note
    // marks it (the vocabulary no-ops under reduce-motion).
    planReady();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // E9: the reveal is staged, not a single fade. Each block lands in
  // sequence on the UI thread (Reanimated entering); the step is the micro
  // token so the whole page settles inside ~a second. Under Reduce Motion
  // every block renders in place immediately.
  // MO-4/D7: also collapses to instant under calm mode or an open
  // ED-pattern flag (motionSuppressed, set above) — the reveal must never
  // play a celebratory beat over a possibly-flagged user's calorie/macro
  // targets (the kcal-ring block below stages through this same helper).
  const stage = (i, duration = motion.enter) =>
    (reduceMotion || motionSuppressed) ? undefined : FadeInDown.duration(duration).delay(i * motion.micro);

  useEffect(() => {
    AsyncStorage.getItem('@volyume_nutrition_targets')
      .then(raw => {
        if (raw) {
          const parsed = JSON.parse(raw);
          setNutritionSummary(parsed);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      try {
        const active = await getActivePlan(user.id);
        if (active) {
          setPlanName(active.name);
          const routines = await getRoutinesForPlan(active.id);
          setPlanRoutines(routines || []);
          // D219 lane B5: its own try, so a plan without readable facts shows
          // the rationale below exactly as before and never blocks it.
          try {
            const facts = await getProgrammePlanFacts(active.id);
            if (facts?.version === 2) {
              const withRows = [];
              for (const routine of routines || []) {
                // eslint-disable-next-line no-await-in-loop
                withRows.push({ routine, rows: await getRoutineExercisesWithDetails(routine.id) });
              }
              const explained = explainPlan({
                facts,
                sessions: sessionsFromRoutines(facts, withRows),
                week: 1,
                sessionLengthMinutes,
              });
              if (explained?.lines?.length) setExplainLines(explained.lines);
            }
          } catch (_) { /* the reveal keeps the rationale it showed before */ }
        }
        const raw = await AsyncStorage.getItem(PLAN_WHYTHIS_KEY(user.id));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') setWhyThis(parsed);
        }
      } catch (_) {}
    })();
  }, [user?.id, sessionLengthMinutes]);

  async function handleStart() {
    await completeFirstRun();
  }

  // F4-6 (2026-12-20): "Log your first meal" lands on the Nutrition tab. Lane F3's option (a): the post-setup landing
  // is the Nutrition tab, then first run completes; no food screen is registered in the onboarding stack.
  async function handleLogFirstMeal() {
    setPostSetupLanding('DiaryTab');
    await completeFirstRun();
  }

  const goalLabel = GOAL_LABELS[userProfile?.trainingGoal] ?? 'Build Muscle';
  const phaseLabel = PHASE_LABELS[userProfile?.trainingPhase] ?? null;
  const hasPlan = planRoutines.length > 0;

  // COMP-013: the personalisation receipt, the one line that makes the user
  // feel seen. Built only from inputs the engine acted on (division, weak
  // points the plan prioritised, days committed).
  const receiptLine = getSetupReceiptLine({
    trainingGoal: userProfile?.trainingGoal,
    weakPointLabels: userProfile?.planWeakPoints || [],
    daysPerWeek: userProfile?.daysPerWeek,
  });

  // Macro bars for the targets card. The bar length is each macro's share of
  // the day's calories (protein and carbs 4 kcal/g, fat 9), so the three bars
  // read as the real composition of the plan rather than three identical
  // blocks. The number on each bar stays the gram target. Protein keeps the
  // single weight emphasis, matching the Nutrition tab.
  const macroTargets = nutritionSummary ? [
    { label: 'Protein', g: nutritionSummary.proteinG, kcal: (nutritionSummary.proteinG || 0) * 4, primary: true },
    { label: 'Carbs', g: nutritionSummary.carbsG, kcal: (nutritionSummary.carbsG || 0) * 4 },
    { label: 'Fat', g: nutritionSummary.fatG, kcal: (nutritionSummary.fatG || 0) * 9 },
  ].filter(m => m.g) : [];
  const hideNumbers = useHideNumbers();
  const lowEnergyLine = nutritionSummary?.eaCaution?.underLeanMassLine
    ? (nutritionSummary.warnings ?? []).find((w) => String(w).startsWith(EA_LINE_START)) ?? null : null;
  const maxMacroKcal = Math.max(1, ...macroTargets.map(m => m.kcal));

  return (
    <SafeAreaView style={[styles.safe, live.safe]}>
      <ScrollView style={styles.scrollFlex} contentContainerStyle={[styles.scroll, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.mainBlock}>
          {/* Same header furniture as the wizard steps, so this reads as the
              last beat of that flow rather than a different screen: brand row,
              the progress bar drawn full, then the title and sub. The
              completion signal is the full amber bar and the eyebrow, not a
              glowing orb. The bar matches the wizard's continuous track so the
              two screens share one system. */}
          <Animated.View entering={stage(0, motion.hero)}>
          <View style={styles.brandRow}>
            <VolyumeIcon size={22} />
          </View>

          <View style={[styles.progressTrack, live.progressTrack]}>
            <View style={[styles.progressFill, live.progressFill]} />
          </View>
          <View style={styles.doneRow}>
            <Ionicons name="checkmark-circle" size={iconSize.md} color={t.colors.primary} />
            <Text style={[styles.doneEyebrow, live.doneEyebrow]}>Setup complete</Text>
          </View>

          <Text style={[styles.headline, live.headline]}>You're all set, {firstName}.</Text>
          <Text style={[styles.sub, live.sub]}>{receiptLine || "Here's your daily routine."}</Text>
          {/* Design audit 2026-12-19 (round 2): the three statuses are one panel with in-panel hairlines, not three
              floating tiles. */}
          {/* Design round 4 (2026-12-20, X-047): the three statuses wear the same 36 dp icon tile as the step cards below. */}
          <Card padding="none" style={styles.readyGrid} accessibilityLabel="Setup summary">
            <View style={[styles.readyItem, live.readyItem]}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}><Ionicons name="flame-outline" size={18} color={t.colors.primary} /></View>
              <Text style={[styles.readyText, live.readyText]}>Targets saved</Text>
            </View>
            <View style={[styles.readyItem, styles.readyItemNext, live.readyItem]}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}><Ionicons name="barbell-outline" size={18} color={t.colors.primary} /></View>
              <Text style={[styles.readyText, live.readyText]}>{hasPlan ? 'Plan ready' : 'Plan pending'}</Text>
            </View>
            <TouchableOpacity
              style={[styles.readyItem, styles.readyItemNext, live.readyItem]}
              onPress={remindersSet ? undefined : () => navigation.navigate('NotificationSettings')}
              activeOpacity={remindersSet ? 1 : 0.7}
              disabled={remindersSet}
              accessibilityRole={remindersSet ? undefined : 'button'}
              accessibilityLabel={remindersSet ? undefined : 'Reminders off. Enable them any time in Settings.'}
            >
              <View style={[styles.routineIconWrap, live.routineIconWrap]}><Ionicons name="calendar-outline" size={18} color={t.colors.primary} /></View>
              <Text style={[styles.readyText, live.readyText]}>
                {remindersSet ? 'Coach reminders set' : 'Reminders off. Enable them any time in Settings.'}
              </Text>
            </TouchableOpacity>
          </Card>
          </Animated.View>

          {/* 1. Log your weight, first thing each morning */}
          <Animated.View entering={stage(1)}>
          <Card style={[styles.routineCardChrome, live.routineCardChrome]}>
            <View style={styles.routineHeader}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}>
                <Ionicons name="scale-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.routineTitle, live.routineTitle]}>1. Log your weight</Text>
                <Text style={[styles.routineBody, live.routineBody]}>
                  Weigh yourself every morning before food and after the bathroom. It takes about three seconds, and it feeds your weight trend so Coach can make steadier weekly decisions.
                </Text>
              </View>
            </View>
          </Card>
          </Animated.View>


          {/* 2. Train your split (RA-5: moved above the button, renumbered) */}
          {/* Item 10b (D141): a failed generation leaves hasPlan false, but
              the chevron and the expandable content below only ever render
              when hasPlan -- so the row used to toggle `planOpen` on every
              press regardless, an inert tap exactly in the one state where
              a user might expect it to do something. Now the row is only
              a button (toggle, accessibilityState.expanded, chevron) when
              it has a plan to expand; with no plan it renders as a plain,
              non-interactive View -- no onPress, no accessibilityRole,
              no expanded state -- and its body honestly says where a plan
              actually comes from: the Train tab's "Start with a plan"
              action (D137's EmptyState is the one route to a first plan;
              the old "create or choose a routine" copy described a
              separate flow that no longer exists). */}
          <Animated.View entering={stage(2)}>
          {(() => {
            const RowWrapper = hasPlan ? TouchableOpacity : View;
            const rowProps = hasPlan
              ? {
                onPress: () => setPlanOpen(v => !v),
                activeOpacity: 0.85,
                accessibilityRole: 'button',
                accessibilityState: { expanded: planOpen },
                accessibilityLabel: 'Train your split',
              }
              : {};
            return (
          <RowWrapper
            style={[styles.routineCard, live.routineCard, planOpen && [styles.routineCardOpen, live.routineCardOpen]]}
            {...rowProps}
          >
            <View style={styles.routineHeader}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}>
                <Ionicons name="barbell-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.routineTitle, live.routineTitle]}>2. Train your split</Text>
                {hasPlan ? (
                  <>
                    <Text style={[styles.routineBody, live.routineBody]}>
                      {holdHyphens(joinDot(planName ?? 'Your plan', `${planRoutines.length} workout${planRoutines.length !== 1 ? 's' : ''} per week`))}
                    </Text>
                    {/* C5-P10-01 (D96, wave C carry-over): setup generated
                        and activated a plan, so a training block is already
                        running, and nothing on the hand-off said so. The
                        user met "Week 1 of 6" days later for something they
                        never knowingly started. Same canonical sentence as
                        every activation decision point, outside the collapse
                        so it is read without a tap. */}
                    <Text style={[styles.routineBody, live.routineBody]}>
                      {BLOCK_START_SENTENCE}
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.routineBody, live.routineBody]}>
                    No plan yet. Head to the Train tab and start with a plan to get your split going.
                  </Text>
                )}
              </View>
            </View>
            {hasPlan && planOpen && (
              <View style={[styles.splitList, live.splitList]}>
                {/* The richer engine rationale supersedes the one-line split
                    note when it's available. */}
                {!explainLines && !whyThis && planRoutines[0]?.split_type ? (
                  <Text style={[styles.splitWhy, live.splitWhy]}>{getSplitRationale(planRoutines[0].split_type)}</Text>
                ) : null}
                {planRoutines.map((r, i) => (
                  <View key={r.id} style={[styles.splitRow, i < planRoutines.length - 1 && [styles.splitRowBorder, live.splitRowBorder]]}>
                    <View style={[styles.splitBadge, live.splitBadge]}>
                      <Text style={[styles.splitBadgeText, live.splitBadgeText]}>{i + 1}</Text>
                    </View>
                    <Text style={[styles.splitName, live.splitName]}>{r.name}</Text>
                  </View>
                ))}
                {explainLines ? (
                  <View style={[styles.whyPlanWrap, live.whyPlanWrap]}>
                    <SectionLabel>Why this plan, for you</SectionLabel>
                    <PlanExplainLines lines={explainLines} />
                  </View>
                ) : whyThis && WHY_ORDER.some(k => whyThis[k]) ? (
                  <View style={[styles.whyPlanWrap, live.whyPlanWrap]}>
                    <SectionLabel>Why this plan, for you</SectionLabel>
                    {WHY_ORDER.filter(k => whyThis[k]).map(k => (
                      <View key={k} style={styles.whyPlanItem}>
                        <View style={[styles.whyPlanBullet, live.whyPlanBullet]} />
                        <Text style={[styles.whyPlanText, live.whyPlanText]}>{whyThis[k]}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            )}
            {/* Design round 6 (V6-016, 2026-12-20): the disclosure is a last row of the card, drawn as step 3's "How your coaching works"
                is, not a chevron alone at the top corner of one card. The whole card is still the one toggle. */}
            {hasPlan ? (
              // Usability round one, R2-5 (2026-12-20): the kit row (disclosure), the card body's own type size, 44 dp or more.
              <View style={styles.cardRow}>
                <NavRow
                  label={planOpen ? 'Hide the workouts' : 'Show the workouts'}
                  expanded={planOpen}
                  onPress={() => setPlanOpen(v => !v)}
                  accessibilityLabel={planOpen ? 'Hide the workouts' : 'Show the workouts'}
                  testID="setup-show-workouts"
                />
              </View>
            ) : null}
          </RowWrapper>
            );
          })()}
          </Animated.View>


        </View>

        {/* RA-5 (D96, Review A): the hand-off taught the whole product
            before use - ~300 words, four lessons and three onward
            navigations ahead of the primary button, against the
            campaign's second law. Nothing is deleted: the two cards a
            user needs BEFORE the first session (morning weight, the
            split and its block sentence) stay above Start training;
            the daily-targets and weekly check-in cards now follow the
            button, read when they become relevant. */}
        {/* FQ-1(c) (D96, founder-approved wording): the one first-run mention
            of calm coaching. A quiet pointer, not a step: no choice is asked,
            Standard stays the normal default, and the canonical editor
            remains Settings → Coaching (named, not navigated - this stack has
            no tabs yet, so a live link would be the silent-drop class C5
            closed). Neutral by design: it must never imply Standard is
            unsafe or that safety rules differ between modes. */}
        <View style={[styles.mainBlock, styles.mainBlockNext]}>
          {/* 3. Hit your calorie + macro targets */}
          {nutritionSummary?.targetKcal ? (
            <Animated.View entering={stage(3)}>
            <Card style={[styles.routineCardChrome, live.routineCardChrome]}>
              <View style={styles.routineHeader}>
                <View style={[styles.routineIconWrap, live.routineIconWrap]}>
                  <Ionicons name="flame-outline" size={18} color={t.colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.routineTitle, live.routineTitle]}>3. Hit your daily targets</Text>
                </View>
              </View>
              {/* Wave A B5: the primer is offered BEFORE the numbers. Most
                  users seeing macro targets for the first time have never
                  tracked, so the escape hatch comes ahead of the possibly
                  confusing content, not after it. */}
              <NavRow
                first
                label="New to calories and macros? 5-minute guide"
                onPress={() => navigation.navigate('NutritionEducation')}
                accessibilityLabel="New to calories and macros? Open the five-minute guide"
              />
              {/* The kcal ring is the Nutrition tab's signature, so the reveal
                  shows the same shape the first time these numbers appear.
                  Target framing, not progress: the ring is drawn full, since
                  the whole ring is the day's allowance and nothing is logged
                  yet. No "remaining" readout, that belongs in the diary. */}
              {hideNumbers ? <Text style={[styles.targetsNote, live.targetsNote]}>{HIDE_NUMBERS_COPY.line}</Text> : (
              <>
              <View style={styles.ringWrap}>
                <View style={[styles.ring, live.ring]}>
                  <Text style={[styles.ringValue, live.ringValue]}>{formatEnergy(nutritionSummary.targetKcal, energyUnit)}</Text>
                  <Text style={[styles.ringSub, live.ringSub]}>{energyUnitLabel(energyUnit)} per day</Text>
                </View>
              </View>
              {/* Same horizontal macro bars the Nutrition tab uses. */}
              <View style={[styles.macroBars, live.macroBars]}>
                {macroTargets.map(m => (
                  <View key={m.label} style={styles.macroBar}>
                    <View style={styles.macroBarTop}>
                      <Text style={[styles.macroBarLabel, live.macroBarLabel, m.primary && [styles.macroBarLabelPrimary, live.macroBarLabelPrimary]]}>{m.label}</Text>
                      <Text style={[styles.macroBarValue, live.macroBarValue, m.primary && [styles.macroBarValuePrimary, live.macroBarValuePrimary]]}>{m.g}g</Text>
                    </View>
                    <View style={[styles.macroTrack, live.macroTrack]}>
                      <View style={[styles.macroFill, { width: `${Math.round((m.kcal / maxMacroKcal) * 100)}%` }]} />
                    </View>
                  </View>
                ))}
              </View>
              </>
              )}
              {/* The Nutrition targets page's own low-energy caution, where the figure is first seen (founder, 27 Dec
                  2026): only for a starting target under the lean-mass line, in the same component and words. */}
              {lowEnergyLine ? <AttentionLine>{coverFigures(hideNumbers, lowEnergyLine)}</AttentionLine> : null}
              <View style={styles.goalRow}>
                <View style={styles.goalChip}>
                  <Ionicons
                    name={isCompetitionGoal(userProfile?.trainingGoal) ? 'trophy-outline' : 'body-outline'}
                    size={11}
                    color={t.colors.primary}
                  />
                  <Text style={[styles.goalChipText, live.goalChipText]}>{goalLabel}</Text>
                </View>
                {phaseLabel ? (
                  <View style={styles.goalChip}>
                    <Ionicons name="layers-outline" size={11} color={t.colors.textMuted} />
                    <Text style={[styles.goalChipText, live.goalChipText, { color: t.colors.textMuted }]}>{phaseLabel}</Text>
                  </View>
                ) : null}
              </View>
              {/* C5-P21-01 (D96, lead at the D/E landing): the FIRST place
                  the calorie and macro targets ever appear carries their
                  provenance - profile and research now, personalised by
                  evidence later. Third first-use law: no claimed learning
                  before history exists. */}
              <Text style={[styles.targetsNote, live.targetsNote]}>
                These start from your profile and the research, then adjust as your logs and weight trend come in.
              </Text>
              <Text style={[styles.targetsNote, live.targetsNote]}>
                Hit these most days. What you log tells your coach what you're eating, and your weight over the weeks tells it how that's going.
              </Text>
              {/* Optional head start: a full week of meals built to these
                  targets, with a shopping list, waiting in Meal planning. */}
              {mealsBuilt ? (
                <View style={[styles.eduLearnRow, live.eduLearnRow]}>
                  <Ionicons name="checkmark-circle" size={iconSize.md} color={t.colors.success} />
                  <Text style={[styles.eduLearnText, live.eduLearnText, { color: t.colors.textSecondary }]}>
                    Your first week of meals is ready in Meal planning.
                  </Text>
                </View>
              ) : (
                <View style={styles.cardRow}>
                  <NavRow
                    label={buildingMeals ? 'Creating your week' : 'Create my first week of meals'}
                    chevron={!buildingMeals}
                    onPress={buildingMeals ? undefined : handleBuildMeals}
                    accessibilityLabel="Create my first week of meals to these targets"
                  />
                </View>
              )}
            </Card>
            </Animated.View>
          ) : null}

          {/* F4-6: the food step, numbered after the targets card only when that card shows. This screen's existing steps
              (weight, targets) are not hidden under an ED state (only the dated review line and the motion are, see
              the edSafety suite), and this step shows no figure, so it follows the same rule: always drawn. The row's
              own action is the quiet kind; "Start training" stays the one primary. */}
          <Animated.View entering={stage(3)}>
          <Card style={[styles.routineCardChrome, live.routineCardChrome]}>
            <View style={styles.routineHeader}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}>
                <Ionicons name="restaurant-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.routineTitle, live.routineTitle]}>{`${nutritionSummary?.targetKcal ? 4 : 3}. Log your first meal`}</Text>
                <Text style={[styles.routineBody, live.routineBody]}>
                  Search for a food or scan a barcode, and it goes into today in your Nutrition tab.
                </Text>
              </View>
            </View>
            <View style={styles.cardRow}>
              <NavRow
                label="Open Nutrition"
                onPress={handleLogFirstMeal}
                accessibilityLabel="Log your first meal. Opens the Nutrition tab."
                testID="setup-log-first-meal"
              />
            </View>
          </Card>
          </Animated.View>

          {/* 4 or 5. Check in once a week: numbered after the targets and food cards, so the steps never skip a number. */}
          <Animated.View entering={stage(4)}>
          <Card style={[styles.routineCardChrome, live.routineCardChrome]}>
            <View style={styles.routineHeader}>
              <View style={[styles.routineIconWrap, live.routineIconWrap]}>
                <Ionicons name="calendar-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.routineTitle, live.routineTitle]}>{`${nutritionSummary?.targetKcal ? 5 : 4}. Check in once a week`}</Text>
                <Text style={[styles.routineBody, live.routineBody]}>
                  {/* F3-9 (N-039, 2026-12-20): when it happens and what it does, in two lines at most. The dated line
                      is still drawn only when the ED state allows it (firstReviewLabel stays null under a flag). */}
                  {firstReviewLabel
                    ? `Your first review is ready from ${firstReviewLabel}. Your coach explains any change before you apply it.`
                    : 'At the end of your training week, your coach reviews it and explains any change before you apply it.'}
                </Text>
                {/* D15 (founder ruling 2026-07-09, plan-G section 2.2/4, Q3
                    "both" placement): the adherence-why line, said once here.
                    Adapted from ReadinessCards.js:182's approved substance
                    ("Consistency is the biggest predictor of long-term
                    progress... the better Volyume understands how your body
                    responds, so it can suggest the right weights, spot when
                    your reps are slipping, and time your lighter weeks
                    correctly"), shortened for this card's register. Sessions
                    only, deliberately no mention of weight/weigh-ins (this
                    screen already treats "keep logging your weight" as
                    sensitive enough to drop under an ED flag/calm mode a few
                    lines above; keeping this line to training-session
                    logging only means it never needs that same gate). The
                    other placement is CoachOutputScreen's first real weekly
                    output. */}
                <Text style={[styles.routineBody, live.routineBody]}>
                  The more workouts you log, the better your coach can work out how much training you need, and when to give you an easier week.
                </Text>
              </View>
            </View>
            {/* Wave A B3: this link means how the coaching works is
                explained BEFORE it ever acts. LOC-872 (F-446): named in plain
                words, not by the product term. */}
            <View style={styles.cardRow}>
              <NavRow
                label="How your coaching works"
                onPress={() => navigation.navigate('Methodology', { source: 'setup_complete' })}
                accessibilityLabel="How your coaching works"
              />
            </View>
          </Card>
          </Animated.View>
        </View>

      </ScrollView>
      {/* Owner order 19 Dec 2026: the screen's one primary is pinned at the foot, not set between the step cards. */}
      <View style={[styles.footer, { paddingHorizontal: t.screenPadding, borderTopColor: t.colors.borderSubtle }]}>
        <Text style={[styles.calmPointer, live.calmPointer]}>
          Prefer gentler coaching? You can turn on Calmer coaching any time in Settings, under Coaching.
        </Text>

        <Animated.View entering={(reduceMotion || motionSuppressed) ? undefined : FadeInUp.duration(motion.enter).delay(5 * motion.micro)}>
          <Button variant="emphatic" fullWidth
            title="Start training"
            trailingIcon="arrow-forward"
            size="lg"
            onPress={handleStart}
          />
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scrollFlex: { flex: 1 },
  scroll: { flexGrow: 1, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  footer: { paddingTop: spacing.md, paddingBottom: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },

  mainBlock: { flex: 1, marginTop: spacing.sm },
  // The steps after the first block keep the one 12 gap between step cards (it was 12 + 8).
  mainBlockNext: { marginTop: 0 },

  // Header furniture, matched to ProOnboardingScreen so the wizard and this
  // completion screen share one visual system.
  brandRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg,
  },
  // Matched to the wizard's continuous track, drawn full here (setup complete).
  progressTrack: {
    height: 3, borderRadius: radius.hair, backgroundColor: colors.border,
    overflow: 'hidden', marginBottom: spacing.lg,
  },
  progressFill: { width: '100%', height: '100%', borderRadius: radius.hair, backgroundColor: colors.primary },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  doneEyebrow: { ...type.num('label'), color: colors.primary, fontWeight: fontWeight.semibold },

  headline: {
    ...type.h2,
    color: colors.textPrimary, marginBottom: spacing.sm,
  },
  sub: {
    ...type.bodySm, color: colors.textSecondary, marginBottom: spacing.md,
  },
  readyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  readyItem: {
    flexGrow: 1,
    flexBasis: '100%',
    minHeight: touchTarget.minimum,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  // W-042: the glyph sits in the step cards' 36 slot, so the summary's words start where the cards' words do.
  readyItemNext: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel },
  readyText: { ...type.label, color: colors.textPrimary, flexShrink: 1 },

  // Cards 1, 2 and 4 (plain, non-collapsible) now render via the shared
  // Card component; this is just the residual chrome Card doesn't own
  // (its hairline border is 1px, this reveal has always drawn 1.5px, so
  // it stays explicit here to keep the conversion visually identical).
  // backgroundColor/borderRadius/padding come from Card's defaults
  // (surface, radius.lg, spacing.lg) and match what this used to set.
  // Round 8: no `borderWidth: 0` here any more: Card draws the one panel edge itself (a 0 here hid it in light).
  routineCardChrome: {
    marginBottom: spacing.md,
  },
  // Card 3 (the collapsible split card) stays a hand-rolled TouchableOpacity:
  // it needs accessibilityState={{expanded}} which Card doesn't forward, so
  // it keeps its own full chrome rather than going through Card.
  routineCard: {
    backgroundColor: colors.surface, borderRadius: redesignTokens.round.panel,
    borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    padding: spacing.lg, marginBottom: spacing.md,
  },
  // Round 8: an open card keeps the one panel edge (the amber-tinted edge it had was never drawn in dark: width 0).
  routineCardOpen: { borderColor: redesignTokens.color.panelEdge },
  routineHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  routineIconWrap: {
    width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.primaryBg,
    alignItems: 'center', justifyContent: 'center',
  },
  routineTitle: { ...type.bodyStrong, color: colors.textPrimary, marginBottom: spacing.xs },
  routineBody: { ...type.bodySm, color: colors.textSecondary },

  // Full amber ring drawn as a thick-bordered circle. At full progress a Skia
  // arc and a bordered circle are visually identical, and this keeps the native
  // canvas (and its test setup) out of the onboarding flow. The surface2 inner
  // fill matches the Diary ring's track colour.
  ringWrap: { alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.md },
  ring: {
    width: 128, height: 128, borderRadius: circle(128),
    borderWidth: 13, borderColor: colors.primary,
    backgroundColor: colors.surface2,
    alignItems: 'center', justifyContent: 'center',
  },
  // eslint-disable-next-line no-restricted-syntax -- setup-complete hero numeral
  ringValue: { fontSize: 34, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary, lineHeight: 38, fontVariant: ['tabular-nums'] },
  ringSub: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.xxs },
  // Macro bars, matched to the Nutrition tab's MacroRings so the reveal and the
  // place the user tracks every day read as one component.
  macroBars: {
    gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border,
    paddingTop: spacing.md, marginBottom: spacing.md,
  },
  macroBar: { gap: spacing.xs2 },
  macroBarTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  macroBarLabel: { color: colors.textMuted, fontSize: fontSize.xs, fontFamily: fontFamily.medium, fontWeight: fontWeight.medium },
  macroBarLabelPrimary: { color: colors.textSecondary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  macroBarValue: { color: colors.textSecondary, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  macroBarValuePrimary: { color: colors.textPrimary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  macroTrack: { height: 6, borderRadius: radius.full, backgroundColor: colors.surface2, overflow: 'hidden' },
  macroFill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
  goalRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  goalChip: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  goalChipText: { fontSize: fontSize.xs, color: colors.primary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  eduLearnRow: {
    minHeight: touchTarget.minimum,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    borderRadius: radius.md,
  },
  // Variant for a primer offered ABOVE content (B5): no divider, tighter.
  // R2-5: a kit row in a card sits one step under the body above it, and its own row padding stands in for the card's foot.
  cardRow: { marginTop: spacing.sm, marginBottom: -spacing.xs },
  eduLearnText: { color: colors.textPrimary, ...type.label, flex: 1 },
  targetsNote: { ...type.captionTight, color: colors.textMuted, marginTop: spacing.sm },

  splitList: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  splitWhy: { ...type.bodySm, color: colors.textMuted, marginBottom: spacing.sm },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  splitRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  splitBadge: {
    width: 24, height: 24, borderRadius: circle(24),
    backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  splitBadgeText: { fontSize: fontSize.xs, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textSecondary },
  splitName: { ...type.label, color: colors.textPrimary, flex: 1 },
  whyPlanWrap: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.sm },
  // B-5: whyPlanTitle's typography now comes from SectionLabel (default tone).
  whyPlanItem: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  whyPlanBullet: { width: 6, height: 6, borderRadius: circle(6), backgroundColor: colors.primary, marginTop: 7 },
  whyPlanText: { ...type.bodySm, flex: 1, color: colors.textSecondary },


  // FQ-1(c): the quiet calm-coaching pointer above the start button.
  calmPointer: {
    ...type.bodySm, color: colors.textSecondary,
    textAlign: 'center', paddingHorizontal: spacing.md, marginBottom: spacing.sm,
  },
});

// CP-10 batch G lane 1 (2026-07-11): the frozen `styles` block above stays
// byte-identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/padding/gap/margin/width/height/borderRadius/borderWidth, no
// token) and fontWeight (not part of useTheme()'s shape) are correctly
// omitted. The 34px hero numeral (ringValue) keeps its explicit magic-number
// fontSize (already lint-exempted on the frozen style); only its colour
// unfreezes. No plan-generation or ED-safety logic touched -- colours only.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    progressTrack: { backgroundColor: t.colors.border },
    progressFill: { backgroundColor: t.colors.primary },
    doneEyebrow: { ...t.type.num('label'), color: t.colors.primary },
    headline: { ...t.type.h2, color: t.colors.textPrimary },
    sub: { ...t.type.bodySm, color: t.colors.textSecondary },
    readyItem: {},
    readyText: { ...t.type.label, color: t.colors.textPrimary },
    routineCardChrome: {},
    routineCard: { backgroundColor: t.colors.surface },
    routineCardOpen: { borderColor: redesignTokens.color.panelEdge },
    routineIconWrap: { backgroundColor: t.colors.primaryBg },
    routineTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    routineBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    ring: { borderColor: t.colors.primary, backgroundColor: t.colors.surface2 },
    ringValue: { color: t.colors.textPrimary },
    ringSub: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    macroBars: { borderTopColor: t.colors.border },
    macroTrack: { backgroundColor: t.colors.surface2 },
    macroFill: { backgroundColor: t.colors.primary },
    macroBarLabel: { color: t.colors.textMuted, fontSize: t.fontSize.xs },
    macroBarLabelPrimary: { color: t.colors.textSecondary },
    macroBarValue: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    macroBarValuePrimary: { color: t.colors.textPrimary },
    goalChipText: { fontSize: t.fontSize.xs, color: t.colors.primary },
    eduLearnRow: { borderTopColor: t.colors.borderSubtle },
    eduLearnText: { color: t.colors.textPrimary, ...t.type.label },
    targetsNote: { ...t.type.captionTight, color: t.colors.textMuted },
    splitList: { borderTopColor: t.colors.border },
    splitWhy: { ...t.type.bodySm, color: t.colors.textMuted },
    splitRowBorder: { borderBottomColor: t.colors.borderSubtle },
    splitBadge: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    splitBadgeText: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    splitName: { ...t.type.label, color: t.colors.textPrimary },
    whyPlanWrap: { borderTopColor: t.colors.border },
    whyPlanBullet: { backgroundColor: t.colors.primary },
    whyPlanText: { ...t.type.bodySm, color: t.colors.textSecondary },
    calmPointer: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
