import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View, StyleSheet, ScrollView,
  Platform,
} from 'react-native';
import KeyboardAvoid from '../components/KeyboardAvoid';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format } from 'date-fns/format';

import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { gramText } from '../lib/food/gramText';
import DisplayFigure from '../components/DisplayFigure';
import { formatEnergy, energyUnitLabel } from '../lib/format';
import { joinSep, formatGrams, keepRangeUnbroken } from '../lib/displayFormat';
import BackHeader from '../components/BackHeader';
import Card from '../components/Card';
import Type from '../components/Type';
import Press from '../components/Press';
import Icon from '../components/Icon';
import { usePageSide, PageSideContext } from '../components/Page';
import EmptyState from '../components/EmptyState';
import { NavRow, NavGroup } from '../components/NavRow';
import LabelValueRow from '../components/LabelValueRow';
import { MacroBar } from '../components/Indicators';
import { AttentionLine } from '../components/States';
import { PrimaryButton, SecondaryButton, TextAction } from '../components/Button';
import { selectedChoice } from '../styles/selected';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import ChipRow from '../components/ChipRow';
import SectionHeader from '../components/SectionHeader';
import ConsentCheckboxRow from '../components/ConsentCheckboxRow';
import TextField from '../components/TextField';
import Switch from '../components/Switch';
import { SettingRow } from '../components/SettingsPrimitives';
import useDiaryGrouping from '../hooks/useDiaryGrouping';
import { refreshDiaryGrouping, setDiaryGrouped } from '../lib/food/diaryGrouping';
import { useToast } from '../components/Toast';
import { holdRecalculatedTargets, leanMassLineKcal, lowestRecalculated } from '../lib/leanMassLine';
import { calculateNutritionTargets, PROTEIN_APPROACHES, surplusPercentFor } from '../lib/nutritionEngine';
import { normaliseMaintenanceInputs, resolveEffectiveMaintenanceForUser } from '../lib/effectiveMaintenanceService';
import { readMaintenanceInputs } from '../lib/maintenanceInputs';
import { saveNutritionTargets, getNutritionTargets, logBodyMetric, getUserBodyProfile, getLatestBodyWeight, getLatestBodyComposition } from '../lib/database';
import { daysToActivityLevel } from '../lib/coachingGoals';
// Campaign 17A job 5: a target change has to reach the user's actual FOOD, and
// they have to see what it does before it does it.
import BottomSheet from '../components/BottomSheet';
import {
  reviewTargetChangeAgainstActivePlan, commitReconciledPlan,
  CONTINUITY_ACTION, REBUILD_REASON, regenerateActiveMealPlan,
} from '../lib/food/mealPlanService';
import { buildContinuityReceipt } from '../lib/food/planExplain';
import { hydrateLoadedTargetsWithAuthority, getRecommendedMeals } from '../lib/nutritionTargetsView';
import { DEFAULT_MEALS_PER_DAY } from '../lib/food/mealSlots';
import { isValidBodyWeightKg, isValidBodyFatPercent } from '../lib/bodyMetricValidate';
import useAppStore from '../store/useAppStore';
import { navigateCrossTab, navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { useShallow } from 'zustand/react/shallow';
import * as haptics from '../lib/haptics';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import EnergySlider from '../components/EnergySlider';
import { readEdOrCalmSuppressed } from '../hooks/usePhotoSuppression';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { choicePosition, resolveChosenTarget, strictestBounds, floorInputsFromProfile } from '../lib/energyChoice';
import { readChoiceRecord, writeChoiceRecord, enforceEnergyChoice } from '../lib/energyChoiceEnforce';
import { goalsOffered, isDeficitGoal, readDeficitHold } from '../lib/deficitHold';
import { BODY_ANSWER_COPY, medicineLineFor, pregnancyAnswerOf, pregnancyIn } from '../lib/bodyAnswers';
import { cutUnderWay, phaseLengthLine } from '../lib/phaseLength';
import useSafetyState from '../hooks/useSafetyState';
import { withholdsFiguresWiderChain } from '../lib/safetyState';
import { subscribeTargetRaised } from '../lib/targetInputsSignal';
import useDeficitHold from '../hooks/useDeficitHold';
import { applyChoiceToResults } from '../lib/energyChoiceView';
import { getTrainingStatus, setTrainingStatus, TRAINING_STATUS } from '../lib/trainingStatus';
import { femaleNutritionAwareness } from '../lib/femaleNutritionAwareness';
import { ageYearsFromDateOfBirth } from '../lib/profileAge';
// Campaign 24 hostile-review F3: display-units helpers for the weight and
// rate strings (single-system rule, §15 of the C23 spec).
import {
  formatBodyWeight, formatBodyWeightRate, usesImperialHeight, ftInToCm,
  resolveBodyWeightUnit, parseBodyWeightToKg, kgToStoneLbsStrings, kgToLbs,
} from '../lib/units';
import HeightFeetInchesField from '../components/HeightFeetInchesField';
import AgeYearsField from '../components/AgeYearsField';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { CALCULATION_ONLY_NOTES } from '../lib/sensitiveFieldNotes';
import useHideNumbers from '../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY, coverFigures, shown } from '../lib/hideNumbers';

// ─── Constants ────────────────────────────────────────────────────────────────

const STORAGE_KEY = '@volyume_nutrition_targets';
// The record only describes the saved targets when the saved target is the
// one it chose; a target changed elsewhere (a coach adjustment) wins.
function recordMatches(rec, saved) {
  return !!(rec && rec.base && Number(rec.chosenKcal) === Number(saved?.targetKcal));
}

// Founder device order 2026-08-17: the derivation explainers used to live in
// InfoTooltip bubbles - static, overflowing the screen, raw text. They are
// now structured content presented in ONE shared bottom sheet (scrollable,
// designed rows), opened from a proper entry row / quiet info buttons. Copy
// is carried over verbatim, split into sections.
const EXPLAINERS = {
  calories: {
    title: 'How these numbers are worked out',
    sections: [
      { heading: 'Calorie baseline', lines: [
        'Your sex, age, height and weight give an estimate of how many calories you burn at rest. If you add a body-fat figure, your coach also takes your lean mass into account: a measured figure counts for more than an estimate.',
      ] },
      { heading: 'Maintenance', lines: [
        'Maintenance calories are the calories that hold your weight steady. The first figure is an estimate. Once you have logged enough food and weigh-ins, your coach adjusts it to what your own log shows.',
      ] },
      { heading: 'Target', lines: [
        'Your target is the calories that hold your weight steady, moved up or down for your goal: about 10% more to build muscle slowly, about 13% less to lose fat steadily. Newer lifters get a slightly bigger increase.',
      ] },
      { heading: 'Protein', lines: [
        'Between 1.2 and 3.3 g for each kg you weigh, depending on the approach you choose. The harder the cut, the more protein, to protect muscle. You choose your approach in the Protein Target section.',
      ] },
      { heading: 'Fat', lines: [
        'Between 0.7 and 1.0 g for each kg you weigh, set by your goal. When you are building, fat is a little lower so there is more room for carbs. When you are cutting, carbs come down before fat does. It never goes below 0.5 g per kg, or below 40 g, because your body needs fat to make hormones.',
      ] },
      { heading: 'Carbs', lines: [
        'All remaining calories after protein and fat are set.',
      ] },
      { heading: 'A note on estimates', lines: [
        'These are starting estimates. Your coach checks them against your weigh-ins and food log at each weekly check-in and adjusts them for you.',
        'The estimated range under your daily target is a plus or minus 10% range showing normal uncertainty in the estimate. Aim for the single target, not the edges of the range.',
      ] },
    ],
  },
  proteinApproaches: {
    title: 'Protein target guidelines',
    sections: [
      { heading: '1.2 to 1.5 g/kg', lines: [
        'General athletic guidelines. Adequate for muscle growth and easy to hit day-to-day.',
      ] },
      { heading: '1.6 to 2.2 g/kg', lines: [
        'The range most often recommended for building muscle. Gains level off at about 1.6 g for each kg of body weight, so the top of the range leaves some room to spare.',
      ] },
      { heading: '2.2 to 3.3 g/kg', lines: [
        'The upper end, used by serious athletes and people cutting aggressively. Effective at preserving muscle, but harder to sustain day-to-day.',
      ] },
      { heading: 'Choosing a level', lines: [
        'There is no single right answer. The level you can consistently hit every day will produce better results than an aggressive target you miss half the time.',
        'The approaches below are the specific targets Volyume uses; they sit within these ranges, higher in a deficit where muscle retention is at risk.',
      ] },
    ],
  },
  perMeal: {
    title: 'Splitting protein across the day',
    sections: [
      { heading: 'The per-meal window', lines: [
        'The effective window per meal is roughly 0.4 to 0.55 g of protein per kilogram of bodyweight. Below that, the meal does not give you the full muscle-building benefit. Above it, the extra protein mostly goes to waste at that meal.',
      ] },
      { heading: 'How Volyume splits it', lines: [
        'Volyume picks the smallest meal count that keeps every meal at or below the ceiling, so your daily target is hit without overshooting per-meal. Your daily total stays exactly the same. This is purely how to split it.',
      ] },
    ],
  },
};

const ACTIVITY_OPTIONS = [
  { key: 'sedentary',    label: 'Sedentary' },
  { key: 'light',        label: 'Light' },
  { key: 'moderate',     label: 'Moderate' },
  { key: 'active',       label: 'Active' },
  { key: 'very_active',  label: 'Very active' },
];


const BF_SOURCES = [
  { key: 'visual',  label: 'Best estimate' },
  { key: 'bia',     label: 'BIA' },
  { key: 'caliper', label: 'Caliper' },
  { key: 'dexa',    label: 'DEXA' },
];
const BF_SOURCE_KEYS = BF_SOURCES.map(source => source.key);

function isBodyFatSource(source) {
  return BF_SOURCE_KEYS.includes(source) || source === 'manual' || source === 'self_reported';
}

function normaliseBodyFatSource(source) {
  if (BF_SOURCE_KEYS.includes(source)) return source;
  if (source === 'manual' || source === 'self_reported') return 'visual';
  return 'visual';
}

const GOALS = [
  // E3 P2: the two surplus details are derived from the engine's own constants and the
  // person's experience (see goalOptionsFor below), so the percentage stated is the one applied.
  { key: 'lean_gain',        label: 'Build muscle (slow)',   detail: '' },
  { key: 'build',            label: 'Build muscle (fast)',   detail: '' },
  { key: 'maintain',         label: 'Maintain weight',       detail: '0%' },
  { key: 'recomp',           label: 'Hold muscle, lose fat',  detail: '−5%' },
  { key: 'mild_cut',         label: 'Lose weight (steady)',  detail: '−13%' },
  { key: 'aggressive_cut',   label: 'Lose weight (fast)',    detail: '−22%' },
];

/** Under a concerning Wellbeing check score a place below the engine's target (0) counts as the engine's; none moves down. */
function raisedPosition(position, concerning) {
  return concerning ? Math.max(0, position) : position;
}

function goalOptionsFor(experienceLevel) {
  return GOALS.map(g => {
    const pct = surplusPercentFor(g.key, experienceLevel);
    return pct == null ? g : { ...g, detail: `about +${pct}% surplus` };
  });
}

const PHASE_DESCRIPTIONS = {
  lean_gain:       'A modest calorie surplus to gain muscle slowly while keeping fat gain low.',
  build:           'A larger calorie surplus to fuel hard training and build muscle faster.',
  maintain:        'Enough calories to fuel your training and hold your current body composition.',
  recomp:          'A slight calorie reduction with high protein allows for gradual fat loss while holding muscle.',
  mild_cut:        'A moderate calorie reduction that preserves strength and muscle while steadily losing fat.',
  aggressive_cut:  'A significant calorie reduction for faster fat loss. Protein is raised to protect muscle during the deficit.',
};

const CONFIDENCE_LABELS = {
  high:   'High confidence. Body fat measured by a precise method.',
  medium: 'Medium confidence. Based on a formula estimate.',
  low:    'Low confidence. Useful for a starting baseline, not a safety floor.',
};

// Confidence is told in words ("High confidence. ..."), never by a coloured icon alone.

// ─── Small helpers ──────────────────────────────────────────────────────────────

// A raw engine label ("lean gain") read as a heading starts with a capital (F-281).
const sentenceCase = (text) => (typeof text === 'string' && text ? text.charAt(0).toUpperCase() + text.slice(1) : text);
// One decimal for a grams-per-kilo figure (2.06 reads as 2.1): display only, the stored figure is untouched (F-281).
const oneDp = (n) => (Number.isFinite(Number(n)) ? Number(Number(n).toFixed(1)) : n);

function PillGroup({ options, selected, onSelect, keyExtractor, labelExtractor }) {
  const rows = options.map(opt => ({
    value: keyExtractor ? keyExtractor(opt) : opt.key ?? opt,
    label: labelExtractor ? labelExtractor(opt) : opt.label ?? String(opt),
  }));
  return (
    <ChipRow
      options={rows}
      value={selected}
      onChange={(key) => { haptics.selection(); onSelect(key); }}
      columns={rows.length > 3 ? 2 : undefined}
    />
  );
}

function NumericField({ ref, fieldStyle, inputStyle, ...props }) {
  const t = useTheme();
  return (
    <TextField
      ref={ref}
      surface={t.colors.inputBg}
      fieldStyle={[styles.numInputField, fieldStyle]}
      inputStyle={[styles.numInput, t.type.body, inputStyle]}
      placeholderTextColor={t.colors.textMuted}
      {...props}
    />
  );
}

// The current weight in the person's body weight unit. `boxes` is what each box shows; `covered` is the "Hide numbers"
// cover over a saved figure. Stones and pounds are two boxes, and two digits of stone move on to the pounds box.
function CurrentWeightField({ unit, boxes, covered, onType }) {
  const poundsRef = useRef(null);
  const box = (value, placeholder) => ({
    value: covered ? '' : value,
    placeholder: covered ? HIDE_NUMBERS_COPY.word : placeholder,
  });
  if (unit === 'st') {
    return (
      <View style={styles.weightRow}>
        <View style={styles.weightHalf}>
          <NumericField
            {...box(boxes.st, 'e.g. 12')}
            onChangeText={(v) => {
              const digits = String(v).replace(/[^0-9]/g, '');
              onType('st', digits);
              if (digits.length >= 2) poundsRef.current?.focus?.();
            }}
            onAccessoryNext={() => poundsRef.current?.focus?.()}
            keyboardType="number-pad"
            maxLength={2}
            accessibilityLabel="Current weight in stones"
            trailing={<Type role="detail" tone="muted">st</Type>}
          />
        </View>
        <View style={styles.weightHalf}>
          <NumericField
            ref={poundsRef}
            {...box(boxes.lbs, 'e.g. 7')}
            onChangeText={(v) => onType('lbs', v)}
            keyboardType="decimal-pad"
            maxLength={4}
            accessibilityLabel="Current weight, remaining pounds"
            trailing={<Type role="detail" tone="muted">lb</Type>}
          />
        </View>
      </View>
    );
  }
  return (
    <NumericField
      {...box(boxes.value, unit === 'lbs' ? 'e.g. 180' : 'e.g. 82')}
      onChangeText={(v) => onType('value', v)}
      keyboardType="decimal-pad"
      maxLength={5}
      accessibilityLabel={unit === 'lbs' ? 'Current weight in pounds' : 'Current weight in kilograms'}
    />
  );
}

// One boxed choice (a goal, a protein approach): the shared selected grammar, an ink edge, a SemiBold label and a tick,
// never colour alone (F-322). A Press, so the hit area and the spoken name come with it.
function ChoiceCard({ label, detail, selected, onPress, accessibilityLabel, children }) {
  const t = useTheme();
  const choice = selectedChoice(t, selected, { horizontal: spacing.md, vertical: spacing.md });
  return (
    <Press
      label={accessibilityLabel ?? label}
      onPress={onPress}
      accessibilityState={{ selected }}
      style={[styles.choiceCard, choice.box]}
    >
      <View style={styles.choiceHead}>
        <Type role={choice.labelRole} style={styles.flexFill}>{label}</Type>
        {selected ? <Icon name="check" role="inline" color={t.colors.textPrimary} /> : null}
      </View>
      {detail ? <Type role="detail" tone="muted">{detail}</Type> : null}
      {children}
    </Press>
  );
}

// D3 (design audit 03): each "why" compresses to its one bolded claim (the
// title carries the number) with the full paragraph behind a disclosure.
function WhySection({ icon, title, body }) {
  const [open, setOpen] = useState(false);
  const t = useTheme();
  return (
    <View style={styles.whySection}>
      <Press
        label={`${gramText(title, !!t.redesign)}. ${open ? 'Hide' : 'Show'} the explanation`}
        onPress={() => { haptics.selection(); setOpen(v => !v); }}
        accessibilityState={{ expanded: open }}
        style={styles.whySectionHeader}
      >
        <Icon name={icon} role="inline" color={t.colors.textMuted} />
        <Type role="label" style={styles.flexFill}>{gramText(title, !!t.redesign)}</Type>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
      </Press>
      {open ? <Type role="sub" tone="muted" style={styles.whySectionBody}>{gramText(body, !!t.redesign)}</Type> : null}
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

const BODY_METRICS_KEY_PREFIX = '@volyume_body_metrics_';
const PHYSIQUE_PREF_KEY = '@volyume_physique_tracking_enabled';

export default function NutritionTargetsScreen({ navigation, route }) {
  const toast = useToast();
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): targets are set only through coaching setup, the one path that
  // enforces the required fields. The card replaces the form, after all hooks.
  const coachingSetUp = useCoachingSetUp();
  // A6 (certification 2026-09-05): a screen that sent the person here can ask
  // to get them back: Today passes returnToTab, because navigateCrossTab pops
  // the destination stack to its root, so Back from here would land on the
  // Coach tab root. The Nutrition tab's screens pass nothing: this screen is in
  // their own stack too (26 Dec 2026), so Back returns to them by itself.
  //
  // Honoured on EVERY way out of this screen (header chevron, Android
  // hardware back, iOS swipe-back) through one beforeRemove listener rather
  // than a handler per surface, so no exit can quietly miss it. With no
  // params present nothing is intercepted and goBack behaves exactly as
  // before.
  const returnToTab = route?.params?.returnToTab;
  const returnToScreen = route?.params?.returnToScreen;
  const returningRef = useRef(false);
  useEffect(() => {
    if (!returnToTab) return undefined;
    if (typeof navigation?.addListener !== 'function') return undefined;
    return navigation.addListener('beforeRemove', (e) => {
      // The cross-tab jump below does not remove this route, so this can only
      // re-enter if something else pops the screen afterwards; the ref keeps
      // that from looping.
      if (returningRef.current) return;
      if (!returnToScreen) {
        // Only a tab to go back to: let this screen close, then switch tab,
        // so it is not left sitting on top of this tab's stack.
        const type = e?.data?.action?.type;
        if (type !== 'GO_BACK' && type !== 'POP') return;
        returningRef.current = true;
        const parent = navigation.getParent?.();
        setTimeout(() => {
          try { parent?.navigate?.(returnToTab); } catch (_e) { /* best effort: stay where Back landed */ }
        }, 0);
        return;
      }
      e.preventDefault();
      returningRef.current = true;
      navigateCrossTab(navigation, returnToTab, returnToScreen);
    });
  }, [navigation, returnToTab, returnToScreen]);
  // Campaign 17A job 5: the dry-run plan reconciliation awaiting the user's yes.
  const [planReview, setPlanReview] = useState(null);
  // Founder device order 2026-08-17: which derivation explainer (from the
  // EXPLAINERS table) the shared bottom sheet is showing, or null.
  const [explainer, setExplainer] = useState(null);
  const [planUpdating, setPlanUpdating] = useState(false);
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen renders its rows via plain .map() inside a ScrollView (no
  // FlatList/FlashList/SectionList), so an unmemoised call matches
  // AddCustomFoodScreen's/FoodInsightsScreen's own precedent (batch D/E).
  // Every valence mapping below (which colour maps to which state: the
  // floor banner reads success/protective, warnings read warning/caution,
  // confidence reads success/warning/error) is preserved in meaning --
  // colours convert 1:1 from the frozen `colors` import to the live `t.colors`
  // equivalent at the exact same property path, never reordered or swapped.
  // The confidence table is live too, via buildConfidenceColors(t) (module
  // scope, above) on the buildMarkStyle(c) precedent — lead ruling at the
  // batch E review.
  const t = useTheme();
  const pageSide = usePageSide();
  // Use a shallow selector instead of useAppStore() with no args. The
  // bare call subscribes to the entire store object, so every store
  // mutation (rest timer ticks, sync events, etc.) re-renders this
  // huge screen. Selecting just the two fields we read means we only
  // re-render when those change.
  // Campaign 24 hostile-review F3: bodyWeightUnits added so the four
  // weight/rate strings below follow the user's display system (the same
  // UNIT_DEFECT class waves A/D fixed elsewhere; this screen's Wave F
  // NO_CHANGE verdict missed them).
  const { user, userProfile, energyUnit, bodyWeightUnits } = useAppStore(useShallow(s => ({ user: s.user, userProfile: s.userProfile, energyUnit: s.accessibility?.energyUnit ?? 'kcal', bodyWeightUnits: s.bodyWeightUnits })));
  const pregnancyNow = useAppStore(pregnancyIn);
  // Founder ruling 24 Dec 2026: under 18, or under a BMI of 18.5, the goals below maintenance are not offered.
  const deficitHeld = useDeficitHold(navigation);
  const safety = useSafetyState(user?.id);
  const medicineLine = medicineLineFor(userProfile, { withheld: withholdsFiguresWiderChain(safety) || !!deficitHeld });
  const goalOptions = useMemo(
    () => goalsOffered(goalOptionsFor(userProfile?.experience ?? 'intermediate'), deficitHeld),
    [userProfile?.experience, deficitHeld],
  );
  // Whether the athlete has ever accepted a calorie intervention. This is
  // still target provenance; Campaign 19 maintenance provenance is loaded
  // separately from the canonical memo below.
  const [calorieEverApplied, setCalorieEverApplied] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!user?.id) return;
        // eslint-disable-next-line global-require
        const { getCoachOutputHistory } = require('../lib/database');
        const history = await getCoachOutputHistory(user.id, 52);
        const applied = (history ?? []).some((o) => o?.appliedAdjustments?.calories);
        if (!cancelled) setCalorieEverApplied(applied);
      } catch (_) { /* keep day-0 wording */ }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // ── Form state ────────────────────────────────────────────────────────────────
  // F6: no silent default. Sex is empty until the saved profile has loaded
  // (and stays empty if the profile holds none), so the person chooses it.
  // The calculation stays blocked until they have (formComplete requires it).
  const [sex,            setSex]            = useState(null);
  const [profileLoaded,  setProfileLoaded]  = useState(false);
  // D255: the saved targets could not be read and nothing else holds them: that is said as a failure, never drawn
  // as the first-time setup.
  const [savedReadFailed, setSavedReadFailed] = useState(false);
  const [savedReadAttempt, setSavedReadAttempt] = useState(0);
  const [age,            setAge]            = useState('');
  const [heightFt,       setHeightFt]       = useState('');
  const [heightIn,       setHeightIn]       = useState('');
  // "Hide numbers" is drawing only: it is never read where `suppressed` is, which also decides what may be saved.
  const hideNumbers = useHideNumbers();
  const [typedOver, setTypedOver] = useState({});
  const [weight,         setWeight]         = useState('');
  // `weight` is always kilograms. In stones or pounds, what the person is typing is held here as typed.
  const [weightDraft,    setWeightDraft]    = useState(null);
  const [bodyFat,        setBodyFat]        = useState('');
  const [bfSource,       setBfSource]       = useState('visual');
  const [activity,       setActivity]       = useState('moderate');
  const [chosenGoal,     setGoal]           = useState('lean_gain');
  // A goal that is no longer offered reads as Maintain weight, which is what the engine gives for it.
  const goal = deficitHeld && isDeficitGoal(chosenGoal) ? 'maintain' : chosenGoal;
  const [proteinApproach, setProteinApproach] = useState('optimised');
  const [customProteinGPerKg, setCustomProteinGPerKg] = useState('');
  const [consent,        setConsent]        = useState(false);

  // ── Results / UI state ──────────────────────────────────────────────────────────
  const [rawResults,   setResults]      = useState(null);
  // D226: the engine's own target and macros, the person's place in the
  // range, the inputs the range was sized with, a live drag preview, and the
  // fail-closed ED-or-calm read (suppressed until proven otherwise).
  const [engineBase,   setEngineBase]   = useState(null);
  // D226 review fix: the floors come from SAVED records only (the body
  // profile, the latest logged weight and body composition) and from the
  // inputs of the last actual calculation, never from the form being edited.
  const [savedFloorInputs, setSavedFloorInputs] = useState(null);
  const [lastCalcInputs, setLastCalcInputs] = useState(null);
  const [position,     setPosition]     = useState(0);
  const [dragKcal,     setDragKcal]     = useState(null);
  const [suppressed,   setSuppressed]   = useState(true);
  const [suppressionKnown, setSuppressionKnown] = useState(false);
  const [trainingStatus, setTrainingStatusState] = useState(TRAINING_STATUS.NATURAL);
  const commitChain = useRef(Promise.resolve());
  // L05-NT2 (design audit 2026-07-09): was default-expanded, which forced all
  // four "why" disclosures open on first read and was the single biggest
  // contributor to the ~11-block stacked scroll the finding flagged. Now
  // collapsed by default. LOC-865 (F-281): the old "How was this calculated?"
  // disclosure is folded into this one, so a single door opens the whole
  // calculation: the four "why" rows and the working underneath them.
  const [whyExpanded,  setWhyExpanded]  = useState(false);
  const [calculating,  setCalculating]  = useState(false);
  const [calm,         setCalm]         = useState(false);
  // U-C-1: the full form starts collapsed behind the "Set it for me" fast path;
  // "Fine-tune these numbers" (or "Adjust" after results) opens it.
  const [formCollapsed, setFormCollapsed] = useState(true);

  // ── Per-meal distribution, guidance only, daily totals unchanged ───────────────
  // Per-meal MPS window: ~0.4 g/kg (floor) to ~0.55 g/kg (above this, diminishing
  // returns). We pick the smallest meal count where per-meal protein stays at or
  // below the ceiling, so bodybuilders on high daily targets automatically split
  // across more meals rather than overshooting the per-meal ceiling.
  const [mealsPerDay,     setMealsPerDay]     = useState(null);  // null = never chosen (the diary shows its default)
  useEffect(() => {
    const read = () => {
      refreshDiaryGrouping();
      AsyncStorage.getItem('@volyume_meals_per_day')
        .then(v => { const n = parseInt(v, 10); if (n >= 3 && n <= 8) setMealsPerDay(n); })
        .catch(() => {});
    };
    read();
    // Coach and Nutrition each have a copy of this page: one left open shows what the other saved.
    const unsub = typeof navigation?.addListener === 'function' ? navigation.addListener('focus', read) : null;
    return () => { if (typeof unsub === 'function') unsub(); };
  }, [navigation]);
  // Founder ruling 26 Dec 2026: the diary is one list by default, and split into meals only when this is on.
  const { grouped } = useDiaryGrouping();
  function changeMealsPerDay(n) {
    setMealsPerDay(n);
    AsyncStorage.setItem('@volyume_meals_per_day', String(n)).catch(() => {});
  }
  // Recommended meal count (getRecommendedMeals): smallest count keeping
  // per-meal protein ≤ 0.55 g/kg, falling back to 4 without bodyweight. Lives
  // in lib/nutritionTargetsView so the rule is locked with tests.

  // D226: calm mode OR an open ED flag hides the slider and the status row.
  // readEdOrCalmSuppressed is the app's fail-closed read (any read failure
  // counts as suppressed); no signed-in user is suppressed too. Re-read on
  // focus so a flag raised elsewhere applies without a remount.
  useEffect(() => {
    let alive = true;
    const read = async () => {
      let s = true;
      try { s = user?.id ? await readEdOrCalmSuppressed(user.id) : true; } catch (_) { s = true; }
      if (alive) { setSuppressed(s !== false); setSuppressionKnown(true); }
    };
    read();
    const unsub = typeof navigation?.addListener === 'function'
      ? navigation.addListener('focus', () => { read(); })
      : null;
    return () => { alive = false; if (typeof unsub === 'function') unsub(); };
  }, [user?.id, navigation]);
  // Item 42: a flag opened on this phone while the page is up counts now, not at the next focus.
  const raised = useRaisedSafety(user?.id);
  useEffect(() => { if (raised.edFlag) { setSuppressed(true); setSuppressionKnown(true); } }, [raised.edFlag]);

  useEffect(() => {
    let alive = true;
    getTrainingStatus().then((v) => { if (alive) setTrainingStatusState(v); }).catch(() => {}); // natural default
    return () => { alive = false; };
  }, []);

  // ── Load saved targets on mount, SQLite primary, AsyncStorage fallback ────────────
  useEffect(() => {
    // Fail CLOSED: read the raw wellbeing flag rather than getWellbeingMode()
    // (which swallows a storage read error down to 'unspecified'). A genuine
    // read failure must be treated as calm/suppressed, not unsuppressed.
    AsyncStorage.getItem(WELLBEING_KEY)
      .then(v => v || 'unspecified')
      .catch(() => 'read_failed')
      .then(m => {
        const c = isCalm(m) || m === 'read_failed';
        setCalm(c);
        // If the aggressive cut was previously selected, step back to a
        // gentler default when calmer experience is on.
        if (c) setGoal(g => (g === 'aggressive_cut' ? 'mild_cut' : g));
      });
  }, []);

  useEffect(() => {
    // Point the Adjust form's goal + protein approach at whatever was actually
    // saved, so the form can't show a different goal (e.g. "Build muscle (slow)")
    // than the calories were built from. Without this the form fell back to its
    // hardcoded defaults and read as inconsistent with the saved targets.
    const VALID_SYNC_GOALS = ['lean_gain', 'build', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut'];
    function syncFormFromTargets(t) {
      // Prefer the goal key; the DB record only persists the phase label, so
      // fall back to inverting the label when the key is absent.
      let goalKey = (t?.goal && VALID_SYNC_GOALS.includes(t.goal)) ? t.goal : null;
      if (!goalKey && t?.phase) goalKey = GOALS.find(g => g.label === t.phase)?.key ?? null;
      if (goalKey) setGoal(goalKey);
      if (t?.proteinApproach && PROTEIN_APPROACHES[t.proteinApproach]) setProteinApproach(t.proteinApproach);
    }
    // D226: when the saved target is the one the person chose, recover the
    // engine's baseline and their place; otherwise the saved target is the
    // engine's (nothing chosen, or changed elsewhere).
    async function restoreChoice(saved) {
      const rec = await readChoiceRecord();
      if (recordMatches(rec, saved)) {
        setEngineBase(rec.base);
        setPosition(Number.isFinite(rec.appliedPosition) ? rec.appliedPosition : choicePosition(saved.targetKcal, rec.base.targetKcal));
      } else {
        setEngineBase({ targetKcal: saved.targetKcal, proteinG: saved.proteinG, fatG: saved.fatG, carbsG: saved.carbsG, floorApplied: saved.floorApplied === true });
        setPosition(0);
      }
    }
    async function loadSaved() {
      let readFailed = false;
      setSavedReadFailed(false);
      try {
        // The rich AsyncStorage copy is written by the same save as the DB row
        // and carries goal + proteinApproach, which the DB columns don't. Read
        // it up front so we can backfill those onto a DB-loaded record.
        let rich = null;
        try {
          const r = await AsyncStorage.getItem(STORAGE_KEY);
          if (r) rich = JSON.parse(r);
        } catch (_) {}

        async function hydrateWithCurrentAuthority(raw) {
          if (!user?.id) {
            return hydrateLoadedTargetsWithAuthority(raw, userProfile?.weightKg ?? null, null);
          }
          // D214 addendum 4 (BM-14): the resolver's inputs through the one
          // mapping every surface uses (maintenanceInputs.js).
          const inputs = await readMaintenanceInputs(user.id, { userProfile, targets: raw });
          const authority = await resolveEffectiveMaintenanceForUser(user.id, inputs);
          return hydrateLoadedTargetsWithAuthority(raw, inputs.weightKg, authority.resolved);
        }

        if (user?.id) {
          const fromDb = await getNutritionTargets(user.id).catch(() => { readFailed = true; return null; });
          if (fromDb?.targetKcal) {
            const hydrated = await hydrateWithCurrentAuthority(fromDb);
            if (rich && Number(rich.targetKcal) === Number(hydrated.targetKcal)) {
              if (hydrated.goal == null && rich.goal != null) hydrated.goal = rich.goal;
              if (hydrated.proteinApproach == null && rich.proteinApproach != null) hydrated.proteinApproach = rich.proteinApproach;
            }
            await restoreChoice(hydrated);
            setResults(hydrated);
            syncFormFromTargets(hydrated);
            // The person ticked this box when these targets were saved, and the tick was stored with
            // them. Show it as it stands, so it is asked once, not on every recalculation (D258). A
            // person with no saved tick still starts with the box clear.
            if (fromDb.gdprConsented) setConsent(true);
            setFormCollapsed(true);
            return;
          }
        }
        if (rich?.targetKcal) {
          // The rich mirror can outlive SQLite across reinstall/restore. Its
          // prescription fields are useful, but its old maintenance value is
          // never accepted as present-day authority.
          const hydrated = await hydrateWithCurrentAuthority(rich);
          await restoreChoice(hydrated);
          setResults(hydrated);
          syncFormFromTargets(hydrated);
          if (rich.gdprConsented) setConsent(true); // D258, as above
          setFormCollapsed(true);
        } else if (readFailed) {
          setSavedReadFailed(true);
        }
      } catch (_) {
        setSavedReadFailed(true);
      }
    }
    loadSaved();
    // userProfile?.weightKg is only a fallback for the protein-per-kg ratio;
    // we deliberately do not reload the saved targets when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, savedReadAttempt]);

  // The target went up under this page (energyChoiceEnforce.js, the deficit hold): read the row again.
  useEffect(() => subscribeTargetRaised((uid) => { if (uid === user?.id) setSavedReadAttempt((n) => n + 1); }), [user?.id]);

  // Pre-populate form from saved body profile so users don't re-enter stats
  useEffect(() => {
    async function prefill() {
      if (!user?.id) { setProfileLoaded(true); return; }
      try {
        const profile = await getUserBodyProfile(user.id).catch(() => null);
        if (profile?.sex === 'male' || profile?.sex === 'female') setSex(profile.sex);
        if (profile?.heightCm) {
          const totalIn = Math.round(profile.heightCm / 2.54);
          setHeightFt(String(Math.floor(totalIn / 12)));
          setHeightIn(String(totalIn % 12));
        }
        if (profile?.dateOfBirth) {
          const ageNum = ageYearsFromDateOfBirth(profile.dateOfBirth);
          if (ageNum > 0 && ageNum < 100) setAge(String(ageNum));
        }

        // Weight and body fat aren't on user_body_profile, they live on the
        // body-metric log / store profile. Prefill them so the form shows the
        // user's real current numbers instead of blank fields.
        const lw = await getLatestBodyWeight(user.id).catch(() => null);
        const wkg = lw?.weightKg ?? userProfile?.weightKg ?? null;
        if (typeof wkg === 'number' && wkg > 0) { setWeight(String(Math.round(wkg * 10) / 10)); setWeightDraft(null); }

        const comp = await getLatestBodyComposition(user.id).catch(() => null);
        const bf = comp?.bodyFatPercent ?? (typeof userProfile?.bodyFatPct === 'number' ? userProfile.bodyFatPct : null);
        const bfSrc = comp?.bodyFatSource ?? userProfile?.bodyFatSource ?? null;
        if (typeof bf === 'number' && bf > 0 && isBodyFatSource(bfSrc)) {
          setBodyFat(String(bf));
          setBfSource(normaliseBodyFatSource(bfSrc));
        }
        const bfSaved = typeof bf === 'number' && bf > 0 && isBodyFatSource(bfSrc);
        setSavedFloorInputs(floorInputsFromProfile({
          sex: profile?.sex ?? null,
          weightKg: wkg,
          bodyFatPercent: bfSaved ? bf : null,
          bodyFatSource: bfSaved ? normaliseBodyFatSource(bfSrc) : null,
          ageYears: profile?.dateOfBirth ? ageYearsFromDateOfBirth(profile.dateOfBirth) : null,
          heightCm: profile?.heightCm ?? null,
          pregnancy: pregnancyNow,
        }));

        // Activity should track how often the user actually trains, not a fixed
        // "moderate" default. 5 days/week is "active", not "moderate".
        if (typeof userProfile?.daysPerWeek === 'number' && userProfile.daysPerWeek > 0) {
          setActivity(daysToActivityLevel(userProfile.daysPerWeek));
        }
      } catch (_) { /* the form stays blank; the person fills it in */ } finally { setProfileLoaded(true); }
    }
    prefill();
    // Runs once per user. userProfile fields are read as one-shot prefill seeds,
    // we deliberately don't re-run when they change so we never stomp on a value
    // the user is editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Pre-fill goal from profile (userProfile.goal stores the nutritionKey directly)
  useEffect(() => {
    const VALID_GOALS = ['lean_gain', 'build', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut'];
    const profileGoal = userProfile?.goal;
    if (profileGoal && VALID_GOALS.includes(profileGoal)) setGoal(profileGoal);
  }, [userProfile?.goal]);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const formComplete =
    sex && age.trim() && heightFt.trim() && weight.trim() && consent;

  // ── D226: the energy choice ────────────────────────────────────────────────
  // `rawResults` is the saved record; `results` (what every render below
  // reads) is that record with the person's choice applied, or the engine's
  // own target when suppressed.
  // Under 18 or a low BMI (by a weigh-in or age saved since this page opened): those records bound the slider as well, so
  // its lowest point is never under maintenance. One more set can only raise the lowest point (strictestBounds).
  const [heldFloorInputs, setHeldFloorInputs] = useState(null);
  useEffect(() => {
    if (!deficitHeld || !user?.id) { setHeldFloorInputs(null); return undefined; }
    let alive = true;
    readDeficitHold(user.id)
      .then(({ inputs }) => { if (alive) setHeldFloorInputs(floorInputsFromProfile(normaliseMaintenanceInputs(inputs))); })
      .catch(() => { /* the saved target is still raised by the hold itself */ });
    return () => { alive = false; };
  }, [deficitHeld, user?.id, savedReadAttempt]);
  const effInputs = savedFloorInputs ?? lastCalcInputs;
  const cut = cutUnderWay(userProfile);
  const lengthLine = cut.shown
    ? phaseLengthLine({ goal: rawResults?.goal ?? null, safety, holdReason: deficitHeld, startedAt: cut.startedAt }) : null;
  const bounds = useMemo(() => {
    if (!rawResults || !engineBase) return null;
    return strictestBounds({
      targetKcal: engineBase.targetKcal,
      maintenanceKcal: Number(rawResults.maintenanceKcal ?? rawResults.tdee),
    }, [savedFloorInputs, lastCalcInputs, heldFloorInputs]);
  }, [rawResults, engineBase, savedFloorInputs, lastCalcInputs, heldFloorInputs]);
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score hides the slider and the status row as an open flag
  // does. On the target itself it only ever raises: a chosen place below the engine's target goes back up to it, a place
  // at or above it stays (raisedPosition here, the saved row in the effect below).
  const chooseActive = !suppressed && !raised.scoffHeld && !!bounds?.canChoose;
  const committedKcal = engineBase
    ? resolveChosenTarget({ position: raisedPosition(position, raised.scoffHeld), suppressed, bounds, targetKcal: engineBase.targetKcal })
    : null;
  const shownKcal = chooseActive && dragKcal != null ? dragKcal : committedKcal;
  const results = useMemo(
    () => (rawResults && engineBase ? applyChoiceToResults(rawResults, engineBase, shownKcal, effInputs, bounds) : rawResults),
    [rawResults, engineBase, shownKcal, effInputs, bounds],
  );
  // The saved goal and phase as this page names them: one that is no longer offered reads as Maintain weight, as `goal` does.
  const savedGoal = results?.goal ?? GOALS.find((g) => g.label === results?.phase)?.key ?? null;
  const goalHeld = !!deficitHeld && isDeficitGoal(savedGoal);
  const shownGoal = goalHeld ? 'maintain' : results?.goal;
  const shownPhase = goalHeld ? GOALS.find((g) => g.key === 'maintain').label : results?.phase;

  // Save a targets record the way handleCalculate does: the AsyncStorage copy,
  // then the database row (a failure is surfaced, never silent).
  async function persistTargets(targets) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(targets));
    if (user?.id) {
      try {
        await saveNutritionTargets(user.id, { ...targets, gdprConsented: true });
      } catch (e) {
        // eslint-disable-next-line global-require
        try { require('../lib/errorLog').logError('NutritionTargets.save', e, { userId: user.id }); } catch (_) {}
        toast.show('Your choice is saved on this device, but the full save did not finish. Please try again.', { variant: 'warning', duration: 6000 });
      }
    }
  }

  // On release only (never per move): save the choice, remember the place,
  // and run the plan-continuity review once.
  function handleChoiceComplete(kcal) {
    if (!chooseActive || !engineBase || !rawResults || !bounds) return;
    const base = engineBase;
    const pos = choicePosition(Math.max(bounds.min, Math.min(bounds.max, kcal)), base.targetKcal);
    const chosen = resolveChosenTarget({ position: pos, suppressed: false, bounds, targetKcal: base.targetKcal });
    if (chosen === committedKcal) { setDragKcal(null); return; }
    const finalTargets = applyChoiceToResults(rawResults, base, chosen, effInputs, bounds);
    setPosition(pos);
    setDragKcal(null);
    setResults(finalTargets);
    commitChain.current = commitChain.current.then(async () => {
      try {
        await persistTargets(finalTargets);
        await writeChoiceRecord({ position: pos, appliedPosition: pos, chosenKcal: finalTargets.targetKcal, base });
        if (user?.id) {
          try {
            const review = await reviewTargetChangeAgainstActivePlan(user.id, finalTargets, userProfile);
            if (!review?.error && review.action !== CONTINUITY_ACTION.KEEP) setPlanReview(review);
          } catch (_) { /* off-plan is the common, silent case */ }
        }
      } catch (e) {
        // eslint-disable-next-line global-require
        try { require('../lib/errorLog').logError('NutritionTargets.choice', e); } catch (_) {}
        toast.show('Could not save your choice. Please try again.', { variant: 'error' });
      }
    });
  }

  // Calm mode or an open ED flag while a chosen target is saved: the shared
  // enforcement (also run at start-up, after each sync, on the calm toggle and
  // when a flag is raised) saves the engine's target back; the screen shows it.
  const revertedRef = useRef(null);
  useEffect(() => {
    if (!suppressionKnown || (!suppressed && !raised.scoffHeld) || !engineBase || !rawResults || !user?.id) return;
    if (Number(rawResults.targetKcal) === Number(engineBase.targetKcal)) return;
    // A concerning score alone: raise only.
    if (!suppressed && !(Number(rawResults.targetKcal) < Number(engineBase.targetKcal))) return;
    if (revertedRef.current === rawResults.targetKcal) return;
    revertedRef.current = rawResults.targetKcal;
    setResults(applyChoiceToResults(rawResults, engineBase, engineBase.targetKcal, effInputs, null));
    setPosition(0);
    enforceEnergyChoice(user.id).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suppressionKnown, suppressed, raised.scoffHeld, engineBase, rawResults]);

  const handleTrainingStatus = useCallback(async (next) => {
    const prev = trainingStatus;
    setTrainingStatusState(next);
    try {
      await setTrainingStatus(next);
    } catch (_) {
      setTrainingStatusState(prev);
      toast.show('Could not save that on this phone. Please try again.', { variant: 'error' });
    }
  }, [trainingStatus, toast]);

  // ── Calculate ──────────────────────────────────────────────────────────────
  async function handleCalculate(goalOverride) {
    if (!formComplete) return;
    const goalToUse = (typeof goalOverride === 'string') ? goalOverride : goal;

    const ageNum    = parseInt(age, 10);
    const weightNum = parseDecimalInput(weight);
    // Number.isFinite so a partial entry like "." (parseFloat('.') === NaN)
    // resolves to null rather than flowing a NaN body fat into the engine,
    // which produced NaN calorie/macro targets that then persisted.
    const bfParsed  = parseDecimalInput(bodyFat);
    const bfNum     = bodyFat.trim() && Number.isFinite(bfParsed) ? bfParsed : null;
    const baselineBfSource = bfNum != null ? normaliseBodyFatSource(bfSource) : null;
    const ftNum     = parseInt(heightFt, 10) || 0;
    const inNum     = parseDecimalInput(heightIn) || 0;
    const heightNum = ftNum * 30.48 + inNum * 2.54; // convert to cm

    if (!ageNum || !heightNum || !weightNum) {
      toast.show('Age, height and weight must be valid numbers', { variant: 'error' });
      return;
    }

    // AC-08 (Codex adversarial audit, 2026-07-12): the truthiness check above
    // let an out-of-range weight/body-fat (a mistyped 99999 kg, a negative
    // body fat) straight through to the engine, AsyncStorage AND the
    // auto-seeded body_metric_log below. Gate on the same shared bounds
    // bodyMetricValidate.js uses for the Body Metrics form, so a corrupt
    // figure is rejected here too rather than clamped silently and persisted.
    if (!isValidBodyWeightKg(weightNum)) {
      toast.show('That body weight looks off. Enter a realistic figure and try again.', { variant: 'error' });
      return;
    }
    if (bfNum != null && !isValidBodyFatPercent(bfNum)) {
      toast.show('That body fat looks off. Enter a percentage between 1 and 80.', { variant: 'error' });
      return;
    }

    // Custom protein approach without a g/kg value used to crash the
    // engine. The engine now falls back, but warn here so the user knows
    // their custom value didn't take effect.
    if (proteinApproach === 'custom') {
      const customNum = parseDecimalInput(customProteinGPerKg);
      if (!customNum || customNum <= 0) {
        toast.show('Enter a protein value in g/kg, or switch to Optimised', { variant: 'warning' });
        return;
      }
    }

    setCalculating(true);
    try {
      const engineInputs = {
        sex,
        ageYears:           ageNum,
        pregnancy:          pregnancyNow,
        heightCm:           heightNum,
        weightKg:           weightNum,
        bodyFatPercent:     bfNum,
        bodyFatSource:      baselineBfSource,
        activityLevel:      activity,
        goal: goalToUse,
        // Scale the surplus by training experience, matching onboarding and the
        // plan-update flow. Sourced from the profile since this form has no
        // experience field of its own.
        experienceLevel:    userProfile?.experience ?? 'intermediate',
        proteinApproach,
        customProteinGPerKg: proteinApproach === 'custom' && customProteinGPerKg.trim()
          ? parseDecimalInput(customProteinGPerKg)
          : null,
      };
      const authority = user?.id
        ? await resolveEffectiveMaintenanceForUser(user.id, engineInputs)
        : null;
      const calculatedTargets = calculateNutritionTargets({
        ...engineInputs,
        effectiveMaintenanceResidualKcal: authority?.resolved?.appliedResidualKcal ?? 0,
      });
      const inputsSnap = { sex, weightKg: weightNum, bodyFatPercent: bfNum, bodyFatSource: baselineBfSource, ageYears: ageNum, heightCm: heightNum, pregnancy: pregnancyNow };
      const prevRec = await readChoiceRecord();
      // Option A (founder, 27 Dec 2026): with the goal unchanged, a recalculation never lowers the target under the
      // lean-mass line. The row is read now, not taken from the page. The engine's own figure is held as well as the
      // chosen one, because calm mode and an open flag put the engine's figure back.
      const savedRow = user?.id ? await getNutritionTargets(user.id).catch(() => null) : null;
      const heldNow = savedRow?.targetKcal ? savedRow : rawResults;
      const heldGoal = heldNow?.goal ?? GOALS.find((g) => g.label === heldNow?.phase)?.key ?? null;
      // A row the person typed in themselves carries no goal, so it never matches.
      const lineNow = heldGoal === goalToUse
        ? leanMassLineKcal([savedFloorInputs, inputsSnap]) : null;
      const enginePrev = Number(recordMatches(prevRec, heldNow)
        ? Math.min(prevRec.base.targetKcal, heldNow.targetKcal) : heldNow?.targetKcal);
      const targets = {
        ...holdRecalculatedTargets(calculatedTargets, { currentKcal: enginePrev, lineKcal: lineNow, inputs: inputsSnap }),
        maintenanceAuthority: authority?.resolved ?? null,
      };

      // D226: keep the person's place in the range across a recalculation.
      // The ED-or-calm read is taken fresh here (fail closed); when
      // suppressed the engine's target applies and the saved place is not.
      const engineBaseNow = {
        targetKcal: targets.targetKcal,
        proteinG: targets.proteinG,
        fatG: targets.fatG,
        carbsG: targets.carbsG,
        floorApplied: targets.floorApplied === true,
      };
      let suppressedNow = true;
      try { suppressedNow = user?.id ? await readEdOrCalmSuppressed(user.id) !== false : true; } catch (_) { suppressedNow = true; }
      const storedPosition = Number.isFinite(prevRec?.position) ? prevRec.position : 0;
      const boundsFor = (targetKcal) => strictestBounds({
        targetKcal, maintenanceKcal: Number(calculatedTargets.maintenanceKcal ?? calculatedTargets.tdee),
      }, [savedFloorInputs, inputsSnap]);
      const boundsNow = boundsFor(engineBaseNow.targetKcal);
      // The person's place is read against the fresh calculation, as before; the hold can only stop the result dropping.
      const placed = resolveChosenTarget({
        position: raisedPosition(storedPosition, raised.scoffHeld), suppressed: suppressedNow,
        bounds: boundsFor(calculatedTargets.targetKcal), targetKcal: calculatedTargets.targetKcal,
      });
      const chosenNow = Math.max(placed, engineBaseNow.targetKcal > calculatedTargets.targetKcal ? engineBaseNow.targetKcal : 0,
        lowestRecalculated(heldNow?.targetKcal, lineNow));
      const finalTargets = applyChoiceToResults(targets, engineBaseNow, chosenNow, savedFloorInputs ?? inputsSnap, boundsNow);
      const appliedPosition = choicePosition(chosenNow, engineBaseNow.targetKcal);
      setEngineBase(engineBaseNow);
      setLastCalcInputs(inputsSnap);
      setPosition(appliedPosition);
      setSuppressed(suppressedNow);
      setResults(finalTargets);
      // Write to both stores: SQLite (primary) + AsyncStorage (read by other screens).
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(finalTargets));
      writeChoiceRecord({
        position: storedPosition, appliedPosition, chosenKcal: finalTargets.targetKcal, base: engineBaseNow,
      }).catch(() => {}); // best effort: the next recalculation starts from the engine's target
      if (user?.id) {
        // FF-005: await the database save and surface a failure rather than
        // fire-and-forget. The AsyncStorage copy above is already written, so
        // the user keeps their targets locally; the toast tells them the full
        // save didn't complete and to recalculate to retry.
        try {
          await saveNutritionTargets(user.id, { ...finalTargets, gdprConsented: true });
        } catch (e) {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('NutritionTargets.save', e, { userId: user.id }); } catch (_) {}
          toast.show('Targets calculated and saved on this device, but the full save didn\'t finish. Recalculate to retry.', { variant: 'warning', duration: 6000 });
        }
      }

      // Auto-seed Body Metrics with today's weight if no entry exists for today
      if (user?.id && weightNum) {
        try {
          const metricsKey = BODY_METRICS_KEY_PREFIX + user.id;
          const today = format(new Date(), 'yyyy-MM-dd');
          const raw = await AsyncStorage.getItem(metricsKey);
          const entries = raw ? JSON.parse(raw) : [];
          const hasToday = entries.some(e => e.metric_date === today);
          if (!hasToday) {
            const entry = { id: Date.now().toString(), metric_date: today, body_weight: weightNum };
            if (bfNum) entry.body_fat = bfNum;
            entries.unshift(entry);
            await AsyncStorage.setItem(metricsKey, JSON.stringify(entries));
            // Also write to SQLite so BodyMetricsScreen picks it up
            logBodyMetric(user.id, {
              weightKg: weightNum,
              bodyFatPercent: bfNum ?? null,
              bodyFatSource: baselineBfSource,
              loggedAt: Date.now(),
            }).catch(() => {});
          }
        } catch (_e) {}
      }

      // Campaign 17A job 5: the target has changed, so the user's PLAN has to
      // change with it. Reviewed, never silently applied: the sheet shows the
      // real food changes and they confirm. Best-effort - a user with no meal
      // plan, or a review that fails, still keeps the target they just saved.
      if (user?.id) {
        try {
          const review = await reviewTargetChangeAgainstActivePlan(user.id, finalTargets, userProfile);
          if (!review?.error && review.action !== CONTINUITY_ACTION.KEEP) {
            setPlanReview(review);
          }
        } catch (_) { /* off-plan is the common, silent case */ }
      }

      // Auto-enable physique tracking
      AsyncStorage.setItem(PHYSIQUE_PREF_KEY, 'true').catch(() => {});
      // Collapse form to show results prominently
      setFormCollapsed(true);
    } catch (e) {
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logError('NutritionTargets.calculate', e, { userId: user?.id }); } catch (_) {}
      toast.show('Could not calculate your targets. Please try again.', { variant: 'error' });
    } finally {
      setCalculating(false);
    }
  }

  // ── Campaign 17A job 5: target change -> real food change ──────────────────
  //
  // The whole point of this block is one founder sentence: "The user must not
  // end up with new target = 2650, meal plan still = old 2450 plan with no
  // useful reconciliation." Before it, saving a target on this screen wrote a
  // number and touched nothing else.
  //
  // The review is a DRY RUN. Nothing is persisted until the user reads the
  // receipt and taps Update, because the other half of the same law is "do not
  // silently rewrite the whole diet without explanation".
  const handleConfirmPlanReview = useCallback(async () => {
    if (!planReview || !user?.id || planUpdating) return;
    setPlanUpdating(true);
    try {
      if (planReview.action === CONTINUITY_ACTION.REBUILD) {
        const res = await regenerateActiveMealPlan(user.id, userProfile);
        if (res?.error) {
          toast.show('Could not rebuild your meals. Open your meal plan and try again.', { variant: 'error' });
          return;
        }
        toast.show('Your meals have been rebuilt around your new target.', { variant: 'success' });
      } else {
        await commitReconciledPlan(user.id, planReview.planId, planReview.plan);
        toast.show('Your meals now match your new target.', { variant: 'success' });
      }
      setPlanReview(null);
    } catch (_) {
      toast.show('Could not update your meals. Please try again.', { variant: 'error' });
    } finally {
      setPlanUpdating(false);
    }
  }, [planReview, user?.id, userProfile, planUpdating, toast]);

  const planReviewReceipt = planReview?.receipt
    ? buildContinuityReceipt(planReview.receipt, { proteinChanged: planReview.proteinChanged })
    : null;

  // Why a fresh plan is the honest answer, in the user's words rather than the
  // engine's. Each maps to one REBUILD_REASON.
  const REBUILD_COPY = {
    [REBUILD_REASON.MAJOR_TARGET_MOVE]: 'Your target has moved a long way, so stretching your current meals would leave you with odd portions. A fresh plan will fit properly.',
    [REBUILD_REASON.MEAL_COUNT_CHANGED]: 'You have changed how many meals you eat, so your plan needs building around the new shape.',
    [REBUILD_REASON.DIET_CHANGED]: 'You have changed your diet, so your plan needs building again around it.',
    [REBUILD_REASON.EXCLUSIONS_CHANGED]: 'You have changed the foods you leave out, so your plan needs building again around them.',
    [REBUILD_REASON.CANNOT_REACH_TARGET]: 'Your current meals cannot reach the new target sensibly, so a fresh plan is the better fit.',
    [REBUILD_REASON.USER_REQUESTED]: 'A fresh plan will be built around your new target.',
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  // The number the diary really shows: the chips are the diary's own setting, so with nothing chosen they show its
  // default, never the recommendation (which read as 6 here and 4 on the diary).
  const diaryMeals = mealsPerDay ?? DEFAULT_MEALS_PER_DAY;
  // The one control for the diary's meal count, on every state of this page (founder review, 26 Dec 2026).
  // Campaign 3 discoverability audit, finding #4 (docs/discoverability-audit-2026-08-10/SETTINGS-INVENTORY.md
  // section 4 #4): MealPlanScreen's meal-count row used to share an identical label while writing a different key.
  // Every reader of @volyume_meals_per_day: DiaryScreen.js sizes the diary's meal ladder by it and FoodSearchScreen.js
  // splits what is left today across the Suggested tab. MealPlanScreen's own key only sizes the auto-generated plan.
  const mealsPerDayControl = (caption, recommended = null) => (
    <>
      <Type role="label" style={styles.perMealLabel}>Diary meals per day</Type>
      <Type role="detail" tone="muted">{caption}</Type>
      <ChipRow
        options={[3, 4, 5, 6, 7, 8].map(n => ({
          value: n,
          label: String(n),
          accessibilityLabel: `${n} meals per day${recommended === n ? ', recommended' : ''}`,
        }))}
        value={diaryMeals}
        onChange={(n) => { haptics.selection(); changeMealsPerDay(n); }}
        columns={3}
        accessibilityLabel="Diary meals per day"
      />
    </>
  );
  // The switch over that control, on every state of this page that shows it. The count sizes meals the diary does not
  // show while this is off, so the control goes with it.
  const groupDiaryRow = (
    <SettingRow
      label="Group diary by meal"
      sub="Off: one list for the day. On: the day is split into numbered meals."
      showArrow={false}
      rightElement={(
        <Switch
          value={grouped}
          onValueChange={(on) => { haptics.selection(); setDiaryGrouped(on); }}
          accessibilityLabel="Group diary by meal"
        />
      )}
    />
  );
  // With no targets there is no protein to split, so the control stands alone with what it does.
  const mealsPerDayCard = (
    <Card padding="none" style={styles.mealsCard}>
      {groupDiaryRow}
      {grouped ? (
        <View style={styles.mealsCardPart}>{mealsPerDayControl('Sets how many meals your diary shows.')}</View>
      ) : null}
    </Card>
  );

  const calcDisabledReason = 'Fill in sex, age, height and weight, and tick the consent box, to calculate.';

  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <PageSideContext.Provider value={pageSide}>
          <BackHeader title="Nutrition targets" />
        </PageSideContext.Provider>
        <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: pageSide }]}>
          {/* Coaching setup is Coach's own screen, so from Nutrition's copy of this page it opens there. */}
          <CoachingSetupCard surface="targets" onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'CoachingSetup')} />
          {mealsPerDayCard}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // A saved figure filled in for the person is covered until they type over it; the calculation still reads it.
  const prefilledField = (key, value, set, placeholder) => {
    const covered = hideNumbers && !!value && !typedOver[key];
    return {
      value: covered ? '' : value,
      onChangeText: (v) => { setTypedOver((o) => ({ ...o, [key]: true })); set(v); },
      placeholder: covered ? HIDE_NUMBERS_COPY.word : placeholder,
    };
  };

  // Current weight, typed in the person's body weight unit and turned into kilograms as it is typed: `weight`, and so
  // every calculation, only ever holds kilograms. A saved figure nobody types over is passed on exactly as it was read.
  const weightUnit = resolveBodyWeightUnit(bodyWeightUnits);
  const savedKg = parseDecimalInput(weight);
  const weightBoxes = weightDraft?.unit === weightUnit ? weightDraft : {
    st: '',
    lbs: '',
    ...(weightUnit === 'st' && savedKg > 0
      ? { st: kgToStoneLbsStrings(savedKg).stoneStr, lbs: kgToStoneLbsStrings(savedKg).lbsStr }
      : null),
    value: weightUnit === 'kg' ? weight : (savedKg > 0 ? String(Math.round(kgToLbs(savedKg) * 10) / 10) : ''),
  };
  const weightCovered = hideNumbers && !!weight && !typedOver.weight;
  const typeWeight = (box, text) => {
    setTypedOver((o) => ({ ...o, weight: true }));
    if (weightUnit === 'kg') { setWeight(text); return; }
    // Under the cover the other box starts empty: a hidden pounds figure is never kept or shown.
    const next = { ...(weightCovered ? { st: '', lbs: '', value: '' } : weightBoxes), unit: weightUnit, [box]: text };
    setWeightDraft(next);
    const typed = weightUnit === 'st' ? next.st : next.value;
    const kg = typed.trim() ? parseBodyWeightToKg(typed, weightUnit, next.lbs || '0') : NaN;
    setWeight(kg > 0 ? String(kg) : '');
  };
  const weightLabel = `Current weight (${weightUnit === 'st' ? 'st and lb' : (weightUnit === 'lbs' ? 'lb' : 'kg')})`;

  // The one line that says who the numbers are for. Height and weight are written in the same
  // system: centimetres with kilograms, feet and inches with stones or pounds (F-281).
  const summaryLine = (() => {
    const phaseWord = sentenceCase(shownPhase ?? GOALS.find(g => g.key === goal)?.label ?? goal);
    if (age && weight && heightFt) {
      const heightText = usesImperialHeight(bodyWeightUnits)
        ? `${heightFt} ft${heightIn ? ` ${heightIn} in` : ''}`
        : `${ftInToCm(heightFt, heightIn)} cm`;
      return joinSep(
        sex === 'male' ? 'Male' : sex === 'female' ? 'Female' : null,
        age,
        heightText,
        shown(hideNumbers, formatBodyWeight(Number(weight), bodyWeightUnits)),
        phaseWord,
      );
    }
    return phaseWord || 'Targets set during coaching setup';
  })();

  if (savedReadFailed && !results) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <PageSideContext.Provider value={pageSide}>
          <BackHeader title="Nutrition targets" />
        </PageSideContext.Provider>
        <View style={[styles.content, { paddingHorizontal: pageSide }]}>
          <EmptyState
            icon="warning-outline"
            title="Could not load your nutrition targets"
            text="Your saved targets are safe on this phone."
            actionLabel="Try again"
            onAction={() => setSavedReadAttempt((n) => n + 1)}
          />
          {mealsPerDayCard}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageSideContext.Provider value={pageSide}>
        <BackHeader title="Nutrition targets" />
      </PageSideContext.Provider>
      <KeyboardAvoid
        style={styles.flexFill}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingHorizontal: pageSide }]}
          keyboardShouldPersistTaps="handled"
          // 'interactive' on iOS: iOS fires 'on-drag' for the PROGRAMMATIC
          // auto-scroll that keeps the focused input visible, so the keyboard
          // dropped after one keystroke (founder device report 2026-07-13).
          // 'none' on Android (input-focus fix, pre-gym build defect pass):
          // the same class of bug reaches Android too - see the identical fix
          // and full root-cause note on ActiveWorkoutScreen.js's own
          // ScrollView, the screen where it was device-reproduced. This
          // screen's multiple decimal-pad calorie/macro fields are the same
          // reachable numeric-entry surface.
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        >
          {/* F-281: the subtitle names what the page is. With saved numbers it is a read-only page
              of those numbers, so it no longer says "Calculate". */}
          <Type role="sub" tone="muted">
            {results
              ? 'Your daily calorie and protein targets, and the reasons behind them.'
              : 'Calculate your personalised daily calorie and protein targets.'}
          </Type>

          {pregnancyAnswerOf(userProfile) ? <Type role="sub" testID="pregnancy-signpost">{BODY_ANSWER_COPY.pregnancySignpost}</Type> : null}
          {medicineLine ? <Type role="sub" testID="medicine-line">{medicineLine}</Type> : null}
          {lengthLine ? <Type role="sub" tone="muted" testID="phase-length">{lengthLine}</Type> : null}

          {/* Founder device order 2026-08-17: the derivation tooltip (a lone glyph hiding an essay that
              overflowed the screen) is a proper entry row opening the shared explainer sheet below.
              F-281: this is the one door to "how these numbers are worked out"; the working for
              this person's own numbers sits behind "Open the full calculation" in the results. */}
          <NavGroup>
            <NavRow
              first
              label="How these numbers are worked out"
              onPress={() => setExplainer(EXPLAINERS.calories)}
            />
            <NavRow
              label="New to calories and macros?"
              sub="5-minute guide to what these numbers mean and how to actually use them."
              onPress={() => navigation.navigate('NutritionEducation')}
            />
          </NavGroup>

          {/* The summary of who the numbers are for, with the door to the editable calculator. */}
          {formCollapsed && results ? (
            // Design audit 2026-12-19 (#37, #38): the summary is a panel row with the panel's own 16 inset and radius
            // (it was a 12-inset, 10-radius card a visible 4 px off the cards round it), and "Adjust" is the kit's
            // compact outlined action at the row's end, not a bare icon and word. It opens the form in place.
            <NavGroup>
              {/* Round 2 (V-093): who the numbers are for is one panel line that never shares its row with a button (it wrapped
                  to three lines beside "Adjust"); the action is the panel's last row, the same shape as every other row. */}
              <NavRow first label={summaryLine} chevron={false} />
              <NavRow label="Adjust" onPress={() => setFormCollapsed(false)} accessibilityLabel={`Adjust. ${summaryLine}`} />
            </NavGroup>
          ) : null}

          {/* U-C-1: "Set it for me" fast path. Gives a usable daily target from
              the prefilled body stats before the full form. Reuses the single
              handleCalculate path (engine floors + calm-mode goal filtering
              unchanged); the full form is one tap away via "Fine-tune". */}
          {formCollapsed && !results ? (
            <Card style={styles.fastCard}>
              <Type role="section">Set it for me</Type>
              <Type role="sub" tone="muted">
                Answer a few quick questions and your coach will set a starting daily target. You can fine-tune anything afterwards.
              </Type>

              <Type role="label">Your goal</Type>
              <View style={styles.goalGrid}>
                {goalOptions.filter(g => !(calm && g.key === 'aggressive_cut')).map(g => (
                  <ChoiceCard
                    key={g.key}
                    label={g.label}
                    detail={shown(hideNumbers, g.detail)}
                    selected={goal === g.key}
                    onPress={() => { haptics.selection(); setGoal(g.key); }}
                    accessibilityLabel={hideNumbers ? g.label : `${g.label}, ${g.detail}`}
                  />
                ))}
              </View>

              {/* U-C-1: the minimum inputs the engine needs (sex, age, height,
                  weight, see formComplete) collected inline so the fast path
                  produces a real target instead of redirecting to the full form.
                  Prefilled from the saved body profile when available; activity,
                  protein approach and body fat % keep their defaults behind
                  "Fine-tune these numbers". */}
              <View style={styles.formGroup}>
                <Type role="label">Sex</Type>
                <PillGroup
                  options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }]}
                  selected={sex}
                  onSelect={(v) => { if (profileLoaded) setSex(v); }}
                />
                <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.sex}</Type>
              </View>
              <View style={styles.formGroup}>
                <Type role="label">Age</Type>
                <AgeYearsField value={age} onChangeText={setAge} />
                <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.age}</Type>
              </View>
              <View style={styles.formGroup}>
                <Type role="label">Height</Type>
                <HeightFeetInchesField
                  feet={heightFt}
                  onChangeFeet={setHeightFt}
                  inches={heightIn}
                  onChangeInches={setHeightIn}
                />
                <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.height}</Type>
              </View>
              <View style={styles.formGroup}>
                <Type role="label">{weightLabel}</Type>
                <CurrentWeightField unit={weightUnit} boxes={weightBoxes} covered={weightCovered} onType={typeWeight} />
                <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.weight}</Type>
              </View>

              {/* The same GDPR consent the full form requires, bound to the same
                  state, only one of the two ever renders at a time. */}
              <Card style={styles.consentCard}>
                <Icon name="lock-closed-outline" role="row" color={t.colors.textMuted} />
                <View style={styles.consentBody}>
                  <Type role="sub" tone="muted">
                    Your body data is stored on this device and synced to your Volyume account so your devices stay in step. It is never shared with anyone beyond the secure EU service that stores your Volyume data, and you can delete it at any time.
                  </Type>
                  <ConsentCheckboxRow
                    checked={consent}
                    onPress={() => setConsent(v => !v)}
                    label="I consent to storing this data"
                    accessibilityLabel="I consent to storing this data"
                  />
                </View>
              </Card>

              <PrimaryButton
                label={calculating ? 'Setting…' : 'Set my targets'}
                icon={calculating ? 'hourglass-outline' : 'calculator-outline'}
                onPress={handleCalculate}
                disabled={!formComplete || calculating}
                disabledReason={calculating ? undefined : calcDisabledReason}
                accessibilityLabel="Set my targets"
              />

              {/* Founder device report 2026-08-06 (bare text links on the
                  check-in flow): standalone quiet actions render the shared
                  Button. */}
              <TextAction
                label="Fine-tune these numbers"
                icon="options-outline"
                onPress={() => { haptics.selection(); setFormCollapsed(false); }}
                accessibilityLabel="Fine-tune these numbers"
              />
            </Card>
          ) : null}

          {!formCollapsed ? (
          <>

          {/* ── SECTION 1: ABOUT YOU ───────────────────────────────────────────────────── */}

          <SectionHeader title="About you" style={styles.sectionHeading} />

          {/* Biological sex */}
          <View style={styles.formGroup}>
            <Type role="label">Sex</Type>
            <PillGroup
              options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }]}
              selected={sex}
              onSelect={(v) => { if (profileLoaded) setSex(v); }}
            />
            <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.sex}</Type>
          </View>

          {/* Age */}
          <View style={styles.formGroup}>
            <Type role="label">Age</Type>
            <AgeYearsField value={age} onChangeText={setAge} />
            <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.age}</Type>
          </View>

          {/* Height */}
          <View style={styles.formGroup}>
            <Type role="label">Height</Type>
            <HeightFeetInchesField
              feet={heightFt}
              onChangeFeet={setHeightFt}
              inches={heightIn}
              onChangeInches={setHeightIn}
            />
            <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.height}</Type>
          </View>

          {/* Weight */}
          <View style={styles.formGroup}>
            <Type role="label">{weightLabel}</Type>
            <CurrentWeightField unit={weightUnit} boxes={weightBoxes} covered={weightCovered} onType={typeWeight} />
            <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.weight}</Type>
          </View>

          {/* Body fat */}
          <View style={styles.formGroup}>
            <Type role="label">Body fat estimate % <Type role="label" tone="muted">(optional)</Type></Type>
            <NumericField
              {...prefilledField('bodyFat', bodyFat, setBodyFat, 'e.g. 15')}
              keyboardType="decimal-pad"
              maxLength={4}
              accessibilityLabel="Body fat estimate percentage"
            />
            <Type role="detail" tone="muted">{CALCULATION_ONLY_NOTES.bodyFat}</Type>
          </View>

          {/* BF Source, only shown when BF is entered */}
          {bodyFat.trim() ? (
            <View style={styles.formGroup}>
              <Type role="label">Estimate source</Type>
              <PillGroup
                options={BF_SOURCES}
                selected={bfSource}
                onSelect={setBfSource}
              />
            </View>
          ) : null}

          {/* ── SECTION 2: ACTIVITY & TRAINING ────────────────────────────────────────── */}

          <SectionHeader title="Activity & training" style={styles.sectionHeading} />

          <View style={styles.formGroup}>
            <Type role="label">Activity level</Type>
            <PillGroup
              options={ACTIVITY_OPTIONS}
              selected={activity}
              onSelect={setActivity}
            />
          </View>

          {/* D226: private training status. Shown nowhere else, and hidden
              under calm mode, an open ED flag or a concerning Wellbeing check score. */}
          {!suppressed && !raised.scoffHeld ? (
            <View style={styles.formGroup}>
              <Type role="label">Training status</Type>
              <PillGroup
                options={[{ key: TRAINING_STATUS.NATURAL, label: 'Natural' }, { key: TRAINING_STATUS.ENHANCED, label: 'Enhanced' }]}
                selected={trainingStatus}
                onSelect={handleTrainingStatus}
              />
              <Type role="detail" tone="muted">
                Kept on this phone only. Enhanced lets the weekly coach accept faster weight gain during a building phase.
              </Type>
            </View>
          ) : null}

          {/* ── SECTION 3: GOAL & PHASE ────────────────────────────────────────────────────── */}

          <SectionHeader title="Goal & phase" style={styles.sectionHeading} />

          <View style={styles.goalGrid}>
            {goalOptions.filter(g => !(calm && g.key === 'aggressive_cut')).map(g => (
              <ChoiceCard
                key={g.key}
                label={g.label}
                detail={shown(hideNumbers, g.detail)}
                selected={goal === g.key}
                onPress={() => { haptics.selection(); setGoal(g.key); }}
                accessibilityLabel={g.label}
              />
            ))}
          </View>

          {/* ── SECTION 4: PROTEIN APPROACH ───────────────────────────────────────────────── */}

          <SectionHeader title="Protein target" style={styles.sectionHeading} />

          <View style={styles.approachNote}>
            {/* F-195: the 16 dp glyph keeps its place; the touch area grows to 48 dp through hitSlopFor. */}
            <Press
              label="About protein target guidelines"
              onPress={() => { haptics.selection(); setExplainer(EXPLAINERS.proteinApproaches); }}
              visual={16}
            >
              <Icon name="information-circle-outline" role="inline" color={t.colors.textMuted} />
            </Press>
            <Type role="detail" tone="muted" style={styles.flexFill}>Different guidelines use different targets. Pick the level you can consistently sustain.</Type>
          </View>

          {['standard', 'optimised', 'advanced', 'custom'].map(key => {
            const ap = PROTEIN_APPROACHES[key];
            const active = proteinApproach === key;
            return (
              <ChoiceCard
                key={key}
                label={ap.label}
                selected={active}
                onPress={() => { haptics.selection(); setProteinApproach(key); }}
                accessibilityLabel={ap.label}
              >
                {key !== 'custom' ? (
                  <Type role="detail" tone="muted">
                    {joinSep(keepRangeUnbroken(ap.range), key === 'optimised' ? 'Recommended' : null)}
                  </Type>
                ) : null}
                <Type role="detail" tone="muted">{ap.description}</Type>
                {active && key === 'custom' && (
                  <View style={styles.customProteinRow}>
                    <Type role="label" style={styles.flexFill}>Protein target</Type>
                    <NumericField
                      fieldStyle={styles.customProteinInputField}
                      inputStyle={styles.customProteinInput}
                      value={customProteinGPerKg}
                      onChangeText={setCustomProteinGPerKg}
                      placeholder="e.g. 2.0"
                      keyboardType="decimal-pad"
                      maxLength={4}
                      accessibilityLabel="Protein target, grams per kilogram"
                    />
                    <Type role="label">g/kg</Type>
                  </View>
                )}
              </ChoiceCard>
            );
          })}

          {/* ── GDPR Consent ───────────────────────────────────────────────────────────────────── */}

          <Card style={styles.consentCard}>
            <Icon name="lock-closed-outline" role="row" color={t.colors.textMuted} />
            <View style={styles.consentBody}>
              <Type role="sub" tone="muted">
                Your body data is stored on this device and synced to your Volyume account so your devices stay in step. It is never shared with anyone beyond the secure EU service that stores your Volyume data, and you can delete it at any time.
              </Type>
              <ConsentCheckboxRow
                checked={consent}
                onPress={() => setConsent(v => !v)}
                label="I consent to storing this data"
                accessibilityLabel="I consent to storing this data"
              />
            </View>
          </Card>

          </>) : null}

          {/* ── Calculate button, only shown when form is open ───────────────────────────── */}

          {!formCollapsed && (
            <PrimaryButton
              label={calculating ? 'Calculating…' : 'Calculate targets'}
              icon={calculating ? 'hourglass-outline' : 'calculator-outline'}
              onPress={handleCalculate}
              disabled={!formComplete || calculating}
              disabledReason={calculating ? undefined : calcDisabledReason}
              accessibilityLabel="Calculate targets"
            />
          )}

          {/* ── RESULTS ─────────────────────────────────────────────────────────────────────── */}

          {results ? (
            <View style={styles.resultsSection}>
              {/* Hero panel. targetKcal is persisted but the ±10% range is
                  not, so a record loaded from the DB has no kcalMin/kcalMax
                 , derive them rather than crash on undefined. */}
              {(() => {
                const tk = Math.round(Number(results.targetKcal) || 0);
                const kMin = Math.round(Number(results.kcalMin) || tk * 0.9);
                const kMax = Math.round(Number(results.kcalMax) || tk * 1.1);
                return (
                  <Card padding="lg" style={styles.heroCard}>
                    <Type role="eyebrow" tone="muted">Daily energy target</Type>
                    {/* LOC-742 Step 7: the hero figure is a wrapping row of
                        whole pieces ("2,650" and "kcal"), never shrunk or cut. */}
                    {hideNumbers ? <Type role="sub" tone="muted">{HIDE_NUMBERS_COPY.line}</Type> : <DisplayFigure role="stat" testID="hero-kcal">{`${formatEnergy(tk, energyUnit)} ${energyUnitLabel(energyUnit)}`}</DisplayFigure>}
                    {/* Usability round one (R1-8, presentation only): with the slider drawn, its "Lowest" and "Highest"
                        ends are the only range shown, so the estimate line is not drawn beside them (two near-identical
                        pairs read as a contradiction). With no slider (calm mode, an open flag, cannot choose) the line
                        stays exactly as it was. Bounds, floors and saved values are untouched. */}
                    {!chooseActive && !hideNumbers ? (
                      <Type role="detail" tone="muted" testID="hero-estimated-range">
                        Estimated range: {formatEnergy(kMin, energyUnit)} to {formatEnergy(kMax, energyUnit)} {energyUnitLabel(energyUnit)}
                      </Type>
                    ) : null}
                    {/* D226: the slider, inside the estimated range. Hidden
                        under calm mode or an open ED flag (chooseActive).
                        F-281: its two ends are the lowest and highest target
                        you can choose, named so they do not read as a second
                        estimate beside the range above. */}
                    {chooseActive && !hideNumbers ? (
                      <View style={styles.energyChoice}>
                        <EnergySlider
                          value={shownKcal}
                          min={bounds.min}
                          max={bounds.max}
                          step={bounds.step}
                          onValueChange={setDragKcal}
                          onSlidingComplete={handleChoiceComplete}
                          onDragEnd={() => setDragKcal(null)}
                          formatValue={(k) => formatEnergy(k, energyUnit)}
                          unitWord={energyUnit === 'kj' ? 'kilojoules' : 'kilocalories'}
                          accessibilityLabel="Daily energy target"
                        />
                        <View style={styles.energyChoiceEnds}>
                          <Type role="detail" tone="muted">{`Lowest ${formatEnergy(bounds.min, energyUnit)}`}</Type>
                          <Type role="detail" tone="muted">{`Highest ${formatEnergy(bounds.max, energyUnit)}`}</Type>
                        </View>
                        {bounds.heldBy ? (
                          <Type role="detail" tone="muted">
                            {bounds.heldBy === 'ffm_floor' && bounds.min === engineBase?.targetKcal
                              ? 'This is already the lowest you can choose.'
                              : 'The lowest you can choose is set by the minimum your body needs.'}
                          </Type>
                        ) : null}
                      </View>
                    ) : null}
                    {/* NU-7: make the floor's action legible. floorApplied is the
                        engine's structured signal that a safety system raised
                        this target (sex floor or the 1.5% rate gate). The words
                        carry it; no colour is the only carrier. */}
                    {results.floorApplied ? (
                      <View style={styles.heroFloorRow}>
                        <Icon name="shield-checkmark-outline" role="inline" color={t.colors.textPrimary} />
                        <Type role="sub" style={styles.flexFill}>Held at your safe minimum</Type>
                      </View>
                    ) : null}
                    {/* C5-P21-01 (D96): provenance, stated where the number
                        is. Both halves, in the register the audit asks for:
                        profile plus research now, learned from your own data
                        over time. C6 closeout B4: two variants of the same
                        sentence, selected on whether a calorie change has
                        ever been APPLIED; the calibrated variant claims only
                        what is true, with no counts, no percentages, no
                        precision claims. */}
                    <Type role="detail" tone="muted">
                      {calorieEverApplied
                        ? 'Started from your profile and the research; this target has since been adjusted from your own weigh-ins and logging.'
                        : 'Worked out from your profile and the research, then adjusted as your weigh-ins and food logging build up.'}
                    </Type>
                  </Card>
                );
              })()}

              {/* Macro panel: one ink, a bar each. The %-of-kcal figure is descriptive:
                  each macro's grams × its Atwater factor (P/C 4, F 9) ÷ the target kcal. */}
              {hideNumbers ? null : (() => {
                const tk = Math.round(Number(results.targetKcal) || 0);
                const pct = (grams, factor) =>
                  tk > 0 && grams > 0 ? Math.round(((grams * factor) / tk) * 100) : null;
                const perKgText =
                  results.proteinBasis === 'lbm' && results.proteinGPerKgLbm != null
                    ? `${oneDp(results.proteinGPerKgLbm)} g/kg lean`
                    : results.proteinGPerKg != null
                      ? `${oneDp(results.proteinGPerKg)} g/kg`
                      : null;
                const macroRows = [
                  { key: 'protein', label: 'Protein', grams: results.proteinG, ratio: perKgText, percent: pct(results.proteinG, 4) },
                  { key: 'carbs', label: 'Carbs', grams: results.carbsG, ratio: null, percent: pct(results.carbsG, 4) },
                  { key: 'fat', label: 'Fat', grams: results.fatG, ratio: null, percent: pct(results.fatG, 9) },
                ];
                return (
                  <Card padding="lg">
                    {macroRows.map(({ key, label, grams, ratio, percent }, i) => (
                      <MacroBar
                        key={key}
                        first={i === 0}
                        label={label}
                        figures={joinSep(
                          gramText(`${grams}g`, !!t.redesign),
                          ratio,
                          // Round 2 (M-009): the percentage and its unit are held together (no-break spaces), so "kcal" is never left alone on a line.
                          percent != null ? `~${percent}%\u00A0of\u00A0${energyUnitLabel(energyUnit)}` : null,
                        )}
                        value={percent ?? 0}
                        max={100}
                      />
                    ))}
                  </Card>
                );
              })()}

              {/* ── Per-meal protein distribution ───────────────────
                  Guidance only, daily total unchanged. Splits the
                  prescribed daily protein across 3 to 8 meals, with
                  the recommended count chosen to keep per-meal in the
                  0.4 to 0.55 g/kg muscle protein synthesis window. */}
              {results.proteinG > 0 && (() => {
                // Derive bodyweight from form or back-calculate from results
                const formWeightKg = parseDecimalInput(weight) > 0 ? parseDecimalInput(weight) : null;
                const derivedWeightKg = (results.proteinGPerKg > 0)
                  ? Math.round(results.proteinG / results.proteinGPerKg)
                  : null;
                const weightKg = formWeightKg ?? derivedWeightKg;
                const recommended = getRecommendedMeals(results.proteinG, weightKg);
                const effectiveMeals = mealsPerDay ?? recommended;
                // The protein figure is still split over the recommendation until a number is chosen.
                const perMeal = Math.round(results.proteinG / effectiveMeals);
                const perMealPerKg = weightKg ? perMeal / weightKg : null;

                // Window hint: only surface if user has manually picked a sub-optimal count
                let windowHint = null;
                if (mealsPerDay !== null && weightKg) {
                  if (perMealPerKg > 0.55) {
                    windowHint = `${formatGrams(perMeal)} is over the per-meal sweet spot. ${recommended} meals (${formatGrams(Math.round(results.proteinG / recommended))} each) hits it better.`;
                  } else if (perMealPerKg < 0.4 && results.proteinG / Math.max(3, effectiveMeals - 1) <= weightKg * 0.55) {
                    windowHint = `${formatGrams(perMeal)} is below the per-meal threshold that maximises growth. Try fewer meals.`;
                  }
                }

                return (
                  <View>
                    <View style={styles.perMealHeader}>
                      {/* The diary as one list has no meals, so nothing on this page is said per meal: only the switch is left. */}
                      <SectionHeader title={grouped ? 'Per meal' : 'Diary'} style={styles.resultHead} />
                      {grouped ? <Press
                        label="About splitting protein across the day"
                        onPress={() => { haptics.selection(); setExplainer(EXPLAINERS.perMeal); }}
                        visual={16}
                      >
                        <Icon name="information-circle-outline" role="inline" color={t.colors.textMuted} />
                      </Press> : null}
                    </View>
                    <Card padding="none" style={styles.mealsCard}>
                      {hideNumbers || !grouped ? null : (
                        <View style={styles.mealsCardPart}>
                          <Type role="stat">{gramText(`${perMeal}g`, !!t.redesign)}</Type>
                          <Type role="detail" tone="muted">{effectiveMeals === diaryMeals ? 'protein per meal' : `protein per meal, over the recommended ${effectiveMeals} meals`}</Type>
                        </View>
                      )}
                      {groupDiaryRow}
                      {grouped ? (
                      <View style={styles.mealsCardPart}>
                      {mealsPerDayControl(
                        'Sets how many meal slots your diary shows and how suggestions split what is left today. Also splits the protein target above.',
                        recommended,
                      )}

                      <Type role="detail" tone="muted">{`Recommended: ${recommended} meals per day for this protein target`}</Type>

                      {diaryMeals !== recommended && (
                        <TextAction
                          label="Use recommended"
                          icon="checkmark-circle-outline"
                          onPress={() => changeMealsPerDay(recommended)}
                          accessibilityLabel={`Use Volyume's recommended ${recommended} meals per day`}
                        />
                      )}

                      {windowHint && (
                        <AttentionLine>{coverFigures(hideNumbers, gramText(windowHint, !!t.redesign))}</AttentionLine>
                      )}
                      </View>
                      ) : null}
                    </Card>
                  </View>
                );
              })()}

              {/* ── Why these targets (D3, design audit 03): the rationale,
                  phase and confidence merged into ONE panel. LOC-865 (F-280,
                  F-281): the working behind the numbers opens from ONE row,
                  "Open the full calculation", which holds both the four
                  "why" rows and the formula table that used to sit behind a
                  third link. ── */}
              <View>
              <SectionHeader title="Why these targets" style={styles.resultHead} />
              <Card padding="lg" style={styles.whyCard}>

              {/* Phase, may be absent when loaded from DB */}
              {(shownGoal || shownPhase) ? (
                <View style={styles.howPhaseBlock}>
                  <Type role="label">
                    {sentenceCase(shownPhase || GOALS.find(g => g.key === shownGoal)?.label || '')}
                  </Type>
                  <Type role="detail" tone="muted">
                    {PHASE_DESCRIPTIONS[shownGoal] ?? ''}
                  </Type>
                </View>
              ) : null}

              {/* ── Why these numbers for you? ─────────────────────── */}
              {hideNumbers ? null : (() => {

                // Derive weight, form state is preferred; fall back to back-calculation
                const formWeightKg = parseDecimalInput(weight) > 0 ? parseDecimalInput(weight) : null;
                // proteinGPerKg may be absent when results come from the DB (DB stores
                // only core numbers). Derive it from proteinG / weightKg as a fallback.
                const safeProteinGPerKg = results.proteinGPerKg != null
                  ? results.proteinGPerKg
                  : (formWeightKg && results.proteinG)
                    ? parseFloat((results.proteinG / formWeightKg).toFixed(2))
                    : null;
                const weightKg = formWeightKg
                  ?? (safeProteinGPerKg > 0 ? Math.round(results.proteinG / safeProteinGPerKg) : null);
                const lbmKg = results.proteinBasis === 'lbm' && results.proteinGPerKgLbm > 0
                  ? Math.round(results.proteinG / results.proteinGPerKgLbm * 10) / 10
                  : null;
                const maintenanceKcal = Number(results.maintenanceKcal) > 0
                  ? Number(results.maintenanceKcal) : null;
                const surplusDelta = maintenanceKcal == null
                  ? null : Math.round((results.targetKcal ?? 0) - maintenanceKcal);
                const absPct = maintenanceKcal > 0 ? Math.round(Math.abs(surplusDelta / maintenanceKcal) * 100) : 0;
                const rateAbs = Math.abs(results.targetRateKgPerWeek);
                const rateDir = results.targetRateKgPerWeek >= 0 ? 'gain' : 'lose';
                // Mirror the engine's fat floor exactly (nutritionEngine.js:
                // fatFloor = max(0.5 * weight, 40)). Showing 30 here understated
                // the real floor the engine enforces for sub-80 kg users.
                const fatFloorG = weightKg ? Math.round(Math.max(0.5 * weightKg, 40)) : 40;
                const carbKcal = results.carbsG * 4;

                // Goal-aware text helpers. Maintain (0% deficit) and
                // Recomp (~5% deficit) need separate copy, they're
                // different intents. Maintain used to inherit the
                // recomp template which rendered "A slight 0% deficit"
                //, nonsense.
                const isGain     = ['lean_gain', 'build'].includes(shownGoal);
                const isCut      = ['mild_cut', 'aggressive_cut'].includes(shownGoal);
                const isRecomp   = shownGoal === 'recomp';
                const isMaintain = shownGoal === 'maintain';

                const calorieWhy = maintenanceKcal == null
                  ? 'Your target is saved, but the calories that hold your weight steady could not be worked out from your profile. Check your age, height and weight, then tap Recalculate.'
                  : isGain
                  ? `Your maintenance is ${formatEnergy(maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}. That is what you need to stay the same weight. Adding a ${absPct}% surplus (+${formatEnergy(surplusDelta, energyUnit)} ${energyUnitLabel(energyUnit)}) puts you on track to gain roughly ${formatBodyWeightRate(rateAbs, bodyWeightUnits).replace('+', '')}. ${rateAbs <= 0.3 ? 'That rate is slow and lean. Most of what you gain will be muscle, with very little fat alongside it.' : rateAbs <= 0.5 ? 'That rate is steady. Some fat alongside the muscle is inevitable, but the ratio stays favourable.' : 'That rate is on the faster side. Muscle gain is quicker but more fat comes along with it.'} Consistency over weeks matters far more than perfection each day.`
                  : isCut
                  ? `Your maintenance is ${formatEnergy(maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}. A ${absPct}% deficit (${formatEnergy(Math.abs(surplusDelta), energyUnit)} ${energyUnitLabel(energyUnit)} below maintenance) puts you on track to ${rateDir} roughly ${formatBodyWeightRate(rateAbs, bodyWeightUnits).replace('+', '')}. That rate is ${rateAbs <= 0.5 ? 'conservative. You will lose mostly fat while holding onto more muscle' : rateAbs <= 0.8 ? 'moderate. Effective fat loss with manageable risk to muscle' : 'aggressive. Protein has been set higher to protect your muscle'}. Consistency over weeks matters far more than perfection each day.`
                  : isMaintain
                  ? `Your target is ${formatEnergy(results.targetKcal ?? 0, energyUnit)} ${energyUnitLabel(energyUnit)}, which matches your maintenance level. Eating at maintenance gives you the energy to recover hard and train hard, without gaining fat. With high protein and consistent training, you can still build muscle slowly and improve body composition. No deficit, no surplus: a steady baseline.`
                  : isRecomp
                  ? `Your maintenance is ${formatEnergy(maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}. A small ${Math.abs(absPct)}% deficit (${formatEnergy(Math.abs(surplusDelta), energyUnit)} ${energyUnitLabel(energyUnit)} below maintenance) gives just enough of a calorie gap to use body fat as fuel, while high protein and consistent training keep muscle on. Progress is slower than a dedicated muscle building or fat loss phase, but your body composition improves at the same time.`
                  : `Your target is ${formatEnergy(results.targetKcal ?? 0, energyUnit)} ${energyUnitLabel(energyUnit)} based on your maintenance of ${formatEnergy(maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}.`;

                const approachLabel =
                  results.proteinApproach === 'standard'
                    ? 'general athletic guidelines'
                    : results.proteinApproach === 'advanced'
                    ? 'a higher-end competitive protocol'
                    : results.proteinApproach === 'custom'
                    ? 'your custom target'
                    : 'the most commonly recommended range for building muscle';

                const proteinWhy = results.proteinBasis === 'lbm'
                  ? (() => {
                      const estimatedLabel = results.confidence === 'low' ? 'about' : 'roughly';
                      const lbmLine = `${estimatedLabel === 'about' ? 'About' : 'Roughly'} ${lbmKg} kg of you is lean mass, which is everything that is not fat. At ${oneDp(results.proteinGPerKgLbm)} g per kg of lean mass, your protein target is ${formatGrams(results.proteinG)}, based on ${approachLabel}. `;
                      const scalingLine = results.confidence === 'low'
                        ? `Because this uses a best estimate, treat it as a sensible starting point rather than an exact measurement. `
                        : `Your coach works from lean mass rather than total weight because fat needs very little protein. `;
                      const purposeLine = isGain
                        ? `Protein is the raw material your muscles rebuild with after every workout. Your target is above the threshold where muscle repair and growth is fully supported.`
                        : isRecomp
                        ? `High protein does two things: it gives your muscles what they need to rebuild after training, and it signals your body to hold on to muscle even as the slight calorie gap burns fat. That combination is what separates losing weight from actually improving how you look.`
                        : isMaintain
                        ? `Even at maintenance, protein is the raw material your muscles rebuild with after every workout. Hitting this target consistently is what lets you add muscle slowly even on a stable bodyweight.`
                        : `In a deficit, the body can start breaking down muscle for fuel. High protein is the main way to prevent that. Your target keeps you well above the amount needed to preserve muscle.`;
                      return lbmLine + scalingLine + purposeLine;
                    })()
                  : (() => {
                      const bwLine = safeProteinGPerKg != null
                        ? `At ${oneDp(safeProteinGPerKg)} g/kg bodyweight (${formatGrams(results.proteinG)}), your target is based on ${approachLabel}. `
                        : `Your target of ${formatGrams(results.proteinG)} is based on ${approachLabel}. `;
                      const tipLine = `Tip: entering a body-fat estimate or measured figure lets your coach scale closer to your lean mass instead of total weight. A measured source is stronger, but even a good estimate can improve the starting point. `;
                      const purposeLine = isGain
                        ? `Protein is the raw material muscles rebuild with after every workout. At this target you are above the threshold where muscle repair and growth is fully supported.`
                        : isRecomp
                        ? `When you are trying to hold muscle while losing fat, high protein provides the amino acids needed for muscle repair while telling your body to use fat as fuel instead.`
                        : isMaintain
                        ? `At maintenance, protein supplies the amino acids your muscles need to rebuild after each workout. Hitting this target consistently is what lets you add muscle slowly on a stable bodyweight.`
                        : `In a calorie deficit, muscle tissue can become a fuel source if protein is too low. This target keeps you well above that threshold, and protein keeps you fuller, which makes it easier to stick to your calories.`;
                      return bwLine + tipLine + purposeLine;
                    })();

                const fatWhy = `Fat does two essential jobs: it supports hormone production, and lets your body absorb vitamins A, D, E, and K. Your ${formatGrams(results.fatG)} target is set by your phase rather than a fixed percentage of calories. ${isGain ? 'In a surplus fat is kept moderate so carbs can take the lion\'s share and fuel hard training.' : isCut ? 'In a deficit fat holds reasonably steady while carbs come down first, since carbs are easier to reduce without affecting hormonal recovery.' : isMaintain ? 'At maintenance fat sits at a comfortable middle, leaving carbs as your main training fuel.' : 'Fat is held moderate so carbs can cover most of your training fuel needs.'} The hard floor is ${formatGrams(fatFloorG)}. Sustained drops below that can disrupt hormonal recovery.`;

                const carbWhy = isGain
                  ? `Carbs are your main training fuel. Your ${formatGrams(results.carbsG)} keeps your muscles stocked between workouts, so you arrive ready to push.`
                  : isCut
                  ? `After protein and fat are set, carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)}. They get reduced in a deficit because protein protects muscle and your body needs some fat to work well. Your ${formatGrams(results.carbsG)} still fuels your training. Eating most of them before and after a workout gets the most out of them.`
                  : isMaintain
                  ? `Carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)} after protein and fat are set. At maintenance there is no need to restrict them. Your ${formatGrams(results.carbsG)} keeps your muscles stocked, so every workout has the fuel to push hard. Eating most of them around training helps a little; the rest is up to you.`
                  : `Carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)} after protein and fat are set. When holding muscle while losing fat, carbs are kept moderate: enough to fuel your workouts and top up your energy stores, but not so many that they cancel the small deficit needed for fat loss. Eat most of your carbs around your workouts. The rest of the day can be lower-carb without affecting performance.`;


                return (
                  <View style={styles.whyGroup}>
                    <Press
                      label="Open the full target calculation"
                      onPress={() => { haptics.selection(); setWhyExpanded(v => !v); }}
                      accessibilityState={{ expanded: whyExpanded }}
                      style={styles.whyHeader}
                    >
                      <Type role="label" style={styles.flexFill}>Open the full calculation</Type>
                      <Icon name={whyExpanded ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
                    </Press>
                    {whyExpanded && (
                      <View style={styles.whyBody}>
                        <WhySection icon="flame-outline" title={`Calories: ${formatEnergy(results.targetKcal ?? 0, energyUnit)} ${energyUnitLabel(energyUnit)}`} body={calorieWhy} />
                        <WhySection icon="barbell-outline" title={`Protein: ${formatGrams(results.proteinG)}`} body={proteinWhy} />
                        <WhySection icon="water-outline" title={`Fat: ${formatGrams(results.fatG)}`} body={fatWhy} />
                        <WhySection icon="leaf-outline" title={`Carbs: ${formatGrams(results.carbsG)}`} body={carbWhy} />

                        {/* The working (formerly its own "How was this calculated?" row). */}
                        <View>
                          <LabelValueRow label="Formula" value={results.bmrFormula ?? ''} muted />
                          <LabelValueRow label="Resting calorie burn" value={`${formatEnergy(results.bmrKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`} />
                          <LabelValueRow
                            label="Maintenance calories"
                            value={Number(results.maintenanceKcal) > 0
                              ? `${formatEnergy(results.maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`
                              : 'Not worked out yet'}
                          />
                          <LabelValueRow
                            label="Maintenance source"
                            value={!(Number(results.maintenanceKcal) > 0)
                              ? 'Finish your profile and this will be worked out for you'
                              : results.maintenanceAuthority?.source === 'athlete_history'
                                ? 'Your logged intake and weight trend'
                                : results.maintenanceAuthority?.source === 'held_athlete_history'
                                  ? 'Earlier logged history, being rechecked'
                                  : 'Formula estimate, building your history'}
                          />
                          <LabelValueRow label="Phase adjustment" value={sentenceCase(shownPhase) ?? ''} />
                          <LabelValueRow
                            label="Projected weekly change"
                            value={results.targetRateKgPerWeek != null && results.targetRateKgPerWeek !== ''
                              && Number.isFinite(Number(results.targetRateKgPerWeek))
                              ? formatBodyWeightRate(results.targetRateKgPerWeek, bodyWeightUnits)
                              : 'Not worked out yet'}
                          />
                          <Type role="labelStrong" style={styles.calcGroupTitle}>Macro method</Type>
                          <LabelValueRow
                            label="Protein basis"
                            value={results.proteinBasis === 'lbm'
                              ? `${oneDp(results.proteinGPerKgLbm) ?? 'n/a'} g/kg lean mass`
                              : `${oneDp(results.proteinGPerKg) ?? 'n/a'} g/kg bodyweight`}
                          />
                          <LabelValueRow label="Fat" value="Depends on your phase: 0.7 to 1.0 g per kg of body weight, never below 0.5 g" />
                          <LabelValueRow label="Carbs" value="Remaining calories" />
                          <Type role="detail" tone="muted" style={styles.disclaimer}>
                            These targets are estimates, not medical advice. Consult a qualified professional before making significant dietary changes.
                          </Type>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })()}

              {/* Confidence, only shown when available, in words. */}
              {results.confidence ? (
                <Type role="detail" tone="muted">
                  {CONFIDENCE_LABELS[results.confidence]}
                </Type>
              ) : null}

              </Card>
              </View>

              {/* Warnings. NU-7: when a floor raised the target, the technical
                  floor lines collapse into one plain-register explanation (the
                  phrase checks below are DISPLAY-ONLY routing; every structural
                  decision still gates on results.floorApplied, the engine's
                  contract). Remaining warnings de-duplicate before stacking.
                  Redesign: each is the shared attention row, so the words
                  carry the meaning and no colour does it alone. */}
              {(() => {
                const all = [...new Set(results.warnings ?? [])];
                const isFloorLine = (w) =>
                  w.includes('Raising to floor') || w.includes('hard gate');
                const rest = results.floorApplied ? all.filter(w => !isFloorLine(w)) : all;
                return (
                  <>
                    {results.floorApplied ? (
                      <AttentionLine>
                        Your numbers came out below the safe minimum, so they were raised
                        to it. The target above is your safe minimum. Eating below it
                        would work against your training, recovery and health.
                      </AttentionLine>
                    ) : null}
                    {rest.map((w, i) => (
                      <AttentionLine key={i}>{coverFigures(hideNumbers, w)}</AttentionLine>
                    ))}
                  </>
                );
              })()}

              {/* U3: one-tap nudge to ease the deficit when energy availability is
                  low. Steps the goal down one notch and recalculates. Only ever
                  RAISES calories; the hard floors are unchanged either way. */}
              {results.eaCaution?.suggestedKcal ? (() => {
                const easedGoal = { aggressive_cut: 'mild_cut', mild_cut: 'recomp', recomp: 'maintain' }[shownGoal];
                if (!easedGoal) return null;
                return (
                  // Haptics completion pass (2026-07-10): this is the
                  // energy-availability-caution "ease this cut" nudge --
                  // ED-safety-adjacent (wellbeing.js/nutritionEngine.js
                  // territory) -- left without an added haptic.
                  <SecondaryButton
                    label={hideNumbers ? 'Ease this cut' : `Ease this cut to about ${formatEnergy(results.eaCaution.suggestedKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}
                    icon="trending-up-outline"
                    onPress={() => { setGoal(easedGoal); handleCalculate(easedGoal); }}
                    accessibilityLabel={hideNumbers ? 'Ease this cut' : `Ease this cut to about ${formatEnergy(results.eaCaution.suggestedKcal, energyUnit)} ${energyUnit === 'kj' ? 'kilojoules' : 'kilocalories'}`}
                  />
                );
              })() : null}

              {/* U6: iron / micronutrient awareness for female athletes.
                  Awareness only (no tracking, no schema); female-only via the
                  helper, which returns null for everyone else. */}
              {(() => {
                const awareness = femaleNutritionAwareness(sex);
                if (!awareness) return null;
                return (
                  <Card padding="lg" style={styles.awarenessCard}>
                    <Type role="label">{awareness.title}</Type>
                    <Type role="sub" tone="muted">{awareness.intro}</Type>
                    {awareness.nutrients.map(n => (
                      <View key={n.key} style={styles.awarenessNutrient}>
                        <Type role="labelStrong">{n.name}</Type>
                        <Type role="sub" tone="muted">{n.why}</Type>
                        <Type role="sub" tone="muted">{n.foods}</Type>
                      </View>
                    ))}
                    <Type role="detail" tone="muted">{awareness.footnote}</Type>
                  </Card>
                );
              })()}

              {/* Recalculate. F-281: never a dead-looking button. With the saved details complete it
                  recalculates; with them not yet confirmed (saved targets without the consent flag
                  leave the box unticked, D258) it opens the form, the one place to confirm them. The calculation itself still
                  needs every field and the consent, exactly as before. */}
              <SecondaryButton
                label="Recalculate"
                icon="refresh-outline"
                onPress={formComplete ? handleCalculate : () => { haptics.selection(); setFormCollapsed(false); }}
                disabled={calculating}
                accessibilityLabel="Recalculate"
              />
            </View>
          ) : null}

          {results?.proteinG > 0 ? null : mealsPerDayCard}

          <View style={styles.endSpace} />
        </ScrollView>
      </KeyboardAvoid>

      {/* Campaign 17A job 5: the change receipt. Real slots, real foods, real
          grams - never reverse-engineered generic copy - and nothing is
          written until the user taps Update. The "what stays" line leads,
          because the point of continuity is that they recognise their plan
          before they are told what moved. */}
      <BottomSheet
        visible={!!planReview}
        onClose={() => setPlanReview(null)}
        accessibilityLabel="Update your meals to match your new target"
      >
        {planReview ? (
          <View style={styles.sheetStack}>
            <Type role="sheetTitle">Your meals and your new target</Type>
            {planReview.action === CONTINUITY_ACTION.REBUILD ? (
              <Type role="body" tone="muted">
                {REBUILD_COPY[planReview.reason] ?? REBUILD_COPY[REBUILD_REASON.USER_REQUESTED]}
              </Type>
            ) : (
              (planReviewReceipt?.lines ?? []).map((line, i) => (
                <Type key={`receipt-${i}`} role="body" tone="muted">{line}</Type>
              ))
            )}
            <PrimaryButton
              label={planReview.action === CONTINUITY_ACTION.REBUILD ? 'Build a new plan' : 'Update my meals'}
              onPress={handleConfirmPlanReview}
              loading={planUpdating}
              accessibilityLabel={planReview.action === CONTINUITY_ACTION.REBUILD
                ? 'Build a new meal plan around your new target'
                : 'Update your meals to match your new target'}
            />
            {/* Founder order 2026-09-26 (D206): "Not now" is the quieter sibling of the action it declines. */}
            <SecondaryButton
              label="Not now"
              onPress={() => setPlanReview(null)}
              disabled={planUpdating}
              accessibilityLabel="Leave your meals as they are for now"
            />
          </View>
        ) : null}
      </BottomSheet>

      {/* Founder device order 2026-08-17: the shared explainer sheet
          replacing the three overflowing InfoTooltips - scrollable,
          designed section rows, fits every screen. */}
      <BottomSheet
        visible={!!explainer}
        onClose={() => setExplainer(null)}
        scroll
        accessibilityLabel={explainer?.title ?? 'Explanation'}
      >
        {explainer ? (
          <View style={styles.sheetStack}>
            <Type role="sheetTitle">{explainer.title}</Type>
            {explainer.sections.map((section) => (
              <View key={section.heading} style={styles.explainerSection}>
                <Type role="label">{section.heading}</Type>
                {section.lines.map((line, i) => (
                  <Type key={`${section.heading}-${i}`} role="sub" tone="muted">{line}</Type>
                ))}
              </View>
            ))}
          </View>
        ) : null}
      </BottomSheet>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
// Layout only: every colour, size and weight comes from the shared parts (Type, Card, Chip, Press), so
// this file holds no type or colour of its own (LOC-865, piece 8).

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flexFill: { flex: 1, minWidth: 0 },
  content: { gap: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  endSpace: { height: spacing.xxl },
  sheetStack: { gap: spacing.md },
  explainerSection: { gap: spacing.xs },
  fastCard: { gap: spacing.md },
  sectionHeading: { marginTop: spacing.sm },
  resultHead: { marginBottom: spacing.sm },
  formGroup: { gap: spacing.sm },
  weightRow: { flexDirection: 'row', gap: spacing.lg },
  weightHalf: { flex: 1, minWidth: 0 },
  numInputField: { alignSelf: 'flex-start', minWidth: 120 },
  numInput: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choiceCard: { gap: spacing.xs, flexGrow: 1, flexBasis: '45%' },
  choiceHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  consentCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  consentBody: { flex: 1, minWidth: 0, gap: spacing.md },
  resultsSection: { gap: spacing.lg },
  heroCard: { gap: spacing.sm },
  energyChoice: { alignSelf: 'stretch', gap: spacing.xs },
  energyChoiceEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  heroFloorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  perMealHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // The switch is a full-width row with the kit's own inset, so the card is unpadded and its other parts carry theirs.
  mealsCard: { overflow: 'hidden' },
  mealsCardPart: { padding: spacing.lg, gap: spacing.sm },
  perMealLabel: { marginTop: spacing.sm },
  howPhaseBlock: { gap: spacing.xs },
  whyCard: { gap: spacing.md },
  whyGroup: { gap: spacing.xs },
  whyHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: spacing.xxxl },
  whyBody: { gap: spacing.md },
  whySection: { gap: spacing.xs },
  whySectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: spacing.xxxl },
  whySectionBody: { paddingLeft: spacing.xl },
  calcGroupTitle: { marginTop: spacing.md },
  disclaimer: { marginTop: spacing.md },
  awarenessCard: { gap: spacing.sm },
  awarenessNutrient: { gap: spacing.xs },
  approachNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  customProteinRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xs },
  customProteinInputField: { width: 96, minWidth: 96 },
  customProteinInput: { textAlign: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
