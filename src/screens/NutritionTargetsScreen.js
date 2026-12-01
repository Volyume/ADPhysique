import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format } from 'date-fns/format';

import { colors, fontSize, fontWeight, spacing, radius, type, withAlpha, alpha, circle, iconSize, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { gramText } from '../lib/food/gramText';
import DisplayFigure from '../components/DisplayFigure';
import { formatEnergy, energyUnitLabel } from '../lib/format';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import Card from '../components/Card';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import Chip from '../components/Chip';
import SectionLabel from '../components/SectionLabel';
import ConsentCheckboxRow from '../components/ConsentCheckboxRow';
import TextField from '../components/TextField';
import { useToast } from '../components/Toast';
import { calculateNutritionTargets, PROTEIN_APPROACHES } from '../lib/nutritionEngine';
import { resolveEffectiveMaintenanceForUser } from '../lib/effectiveMaintenanceService';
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
import { isValidBodyWeightKg, isValidBodyFatPercent } from '../lib/bodyMetricValidate';
import useAppStore from '../store/useAppStore';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { useShallow } from 'zustand/react/shallow';
import * as haptics from '../lib/haptics';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import EnergySlider from '../components/EnergySlider';
import { readEdOrCalmSuppressed } from '../hooks/usePhotoSuppression';
import { choicePosition, resolveChosenTarget, strictestBounds, floorInputsFromProfile } from '../lib/energyChoice';
import { readChoiceRecord, writeChoiceRecord, enforceEnergyChoice } from '../lib/energyChoiceEnforce';
import { applyChoiceToResults } from '../lib/energyChoiceView';
import { getTrainingStatus, setTrainingStatus, TRAINING_STATUS } from '../lib/trainingStatus';
import { femaleNutritionAwareness } from '../lib/femaleNutritionAwareness';
import { ageYearsFromDateOfBirth } from '../lib/profileAge';
// Campaign 24 hostile-review F3: display-units helpers for the weight and
// rate strings (single-system rule, §15 of the C23 spec).
import { formatBodyWeight, formatBodyWeightRate } from '../lib/units';
import HeightFeetInchesField from '../components/HeightFeetInchesField';
import AgeYearsField from '../components/AgeYearsField';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { touchTarget } from '../styles/layout';
import { CALCULATION_ONLY_NOTES } from '../lib/sensitiveFieldNotes';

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
        'A standard formula using your sex, age, height, and weight to estimate how many calories you burn at rest. If you enter a body-fat estimate or measured figure, your coach can account for your likely lean mass with lower or higher confidence depending on the source.',
      ] },
      { heading: 'Maintenance', lines: [
        'The formula estimate is adjusted using your logged food and weight once you have logged enough for it to be reliable. Without enough logging, the formula estimate stays as your honest starting point.',
      ] },
      { heading: 'Target', lines: [
        'Your maintenance adjusted for your goal (for example around +10% for slow muscle building, -13% for steady fat loss). Surplus amounts are scaled to your training experience.',
      ] },
      { heading: 'Protein', lines: [
        'Varies by your chosen approach (1.2 to 3.3 g/kg). Rates rise in deeper deficits to protect muscle. Select your approach in the Protein Target section.',
      ] },
      { heading: 'Fat', lines: [
        'Set by phase (0.7 to 1.0 g/kg bodyweight). Surplus phases use a lower fat target so carbs stay high for training performance. Deficit phases hold fat constant while carbs reduce first. Minimum 0.5 g/kg (never below 40 g) for hormonal health.',
      ] },
      { heading: 'Carbs', lines: [
        'All remaining calories after protein and fat are set.',
      ] },
      { heading: 'A note on estimates', lines: [
        'These are estimates. Adjust based on real-world progress over 2 to 4 weeks.',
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
        'The approaches below are the specific targets Volyume uses; they sit towards the higher end of these ranges, where muscle retention is strongest.',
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
  { key: 'lean_gain',        label: 'Build muscle (slow)',   detail: '~+10% surplus' },
  { key: 'build',            label: 'Build muscle (fast)',   detail: '~+17% surplus' },
  { key: 'maintain',         label: 'Maintain weight',       detail: '0%' },
  { key: 'recomp',           label: 'Hold muscle, lose fat',  detail: '−5%' },
  { key: 'mild_cut',         label: 'Lose weight (steady)',  detail: '−13%' },
  { key: 'aggressive_cut',   label: 'Lose weight (fast)',    detail: '−22%' },
];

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

const CONFIDENCE_ICONS = { high: 'checkmark-circle', medium: 'information-circle', low: 'alert-circle' };
// CP-10 batch E (2026-07-10, lead ruling at review): the confidence valence
// mapping goes live as a build function on the buildMarkStyle(c) precedent
// (WorkoutHistory, item 8) — the high=success / medium=warning / low=error
// assignment is byte-identical in meaning to the frozen table it replaces
// and must never be reordered or swapped; only the token SOURCE moved from
// the frozen import to the live theme so this screen carries no static
// island under a live toggle.
const buildConfidenceColors = (t) => ({ high: t.colors.success, medium: t.colors.warning, low: t.colors.error });

// ─── Small helpers ──────────────────────────────────────────────────────────────

function SectionHeading({ title }) {
  return <SectionLabel variant="title" style={styles.sectionHeading}>{title}</SectionLabel>;
}

function PillGroup({ options, selected, onSelect, keyExtractor, labelExtractor }) {
  return (
    <View style={styles.pillWrap}>
      {options.map(opt => {
        const key   = keyExtractor ? keyExtractor(opt) : opt.key ?? opt;
        const label = labelExtractor ? labelExtractor(opt) : opt.label ?? String(opt);
        return (
          <Chip
            key={key}
            label={label}
            selected={selected === key}
            onPress={() => { haptics.selection(); onSelect(key); }}
          />
        );
      })}
    </View>
  );
}

function NumericField({ fieldStyle, inputStyle, ...props }) {
  // CP-10 batch E (2026-07-10): sibling function-component scope (not
  // prop-drilled `live`/`t` from NutritionTargetsScreen, matching
  // AddCustomFoodScreen's Field/NumField precedent from batch D), own
  // useTheme() call and shared buildLiveStyles(t).
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <TextField
      surface={t.colors.inputBg}
      fieldStyle={[styles.numInputField, fieldStyle]}
      inputStyle={[styles.numInput, live.numInput, inputStyle]}
      placeholderTextColor={t.colors.textMuted}
      {...props}
    />
  );
}

function MacroCard({ label, grams, perKg, perKgLbm, basis, kcalPercent, barColor, energyUnit = 'kcal' }) {
  // CP-10 batch E (2026-07-10): sibling function-component scope, own
  // useTheme() call and shared buildLiveStyles(t). `barColor` itself already
  // arrives live from the caller (t.colors.macroProtein/macroCarb/macroFat,
  // see the render sites below), so it is used as-is; it is theme-neutral
  // macro-category identity, never an adherence/valence colour (D3 comment
  // above), so it converts mechanically like any other colour token.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const ratioText =
    basis === 'lbm' && perKgLbm != null
      ? `${perKgLbm} g/kg lean`
      : perKg != null
        ? `${perKg} g/kg`
        : null;
  return (
    <Card radius="md" padding="md" style={styles.macroCard}>
      <Text style={[styles.macroGrams, live.macroGrams]}>{gramText(`${grams}g`, !!t.redesign)}</Text>
      <Text style={[styles.macroLabel, live.macroLabel]}>{label}</Text>
      {/* D3 (design audit 03): a thin proportional bar in the macro's
          category hue, sized by its share of the day's calories. Category
          identity only, never adherence, it does not change on hit/miss. */}
      {kcalPercent != null && barColor ? (
        <View style={[styles.macroBarTrack, live.macroBarTrack]}>
          <View
            style={[
              styles.macroBarFill,
              { width: `${Math.min(100, Math.max(0, kcalPercent))}%`, backgroundColor: barColor },
            ]}
          />
        </View>
      ) : null}
      {ratioText ? (
        <Text style={[styles.macroPerKg, live.macroPerKg]}>{ratioText}</Text>
      ) : null}
      {/* Descriptive %-of-calories this macro contributes (grams × its Atwater
          factor ÷ target kcal). Factual readout, not a judgement. */}
      {kcalPercent != null ? (
        <Text style={[styles.macroPercent, live.macroPercent]}>{`~${kcalPercent}% of ${energyUnitLabel(energyUnit)}`}</Text>
      ) : null}
    </Card>
  );
}

// D3 (design audit 03): each "why" compresses to its one bolded claim (the
// title carries the number) with the full paragraph behind a disclosure.
function WhySection({ icon, color, title, body }) {
  const [open, setOpen] = useState(false);
  // CP-10 batch E (2026-07-10): sibling function-component scope, own
  // useTheme() call and shared buildLiveStyles(t). The `color` prop itself
  // already arrives live from the caller (t.colors.warning/primary/success,
  // see the WhySection render sites below); this is per-topic icon identity
  // (calories/protein/fat/carbs), not an ED-gated valence mapping, so it
  // converts mechanically like any other colour token.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={styles.whySection}>
      <TouchableOpacity
        style={styles.whySectionHeader}
        onPress={() => { haptics.selection(); setOpen(v => !v); }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${gramText(title, !!t.redesign)}. ${open ? 'Hide' : 'Show'} the explanation`}
      >
        <View style={[styles.whySectionIcon, { backgroundColor: withAlpha(color, alpha.tint) }]}>
          <Ionicons name={icon} size={14} color={color} />
        </View>
        <Text style={[styles.whySectionTitle, live.whySectionTitle]}>{gramText(title, !!t.redesign)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={t.colors.textMuted} />
      </TouchableOpacity>
      {open ? <Text style={[styles.whySectionBody, live.whySectionBody]}>{gramText(body, !!t.redesign)}</Text> : null}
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
  // to get them back. MealPlanScreen.js:430-434 has always passed
  // returnToTab/returnToScreen when a missing target blocked plan generation
  // ("Set your nutrition targets first, then your plan builds from them"),
  // and nothing read them: navigateCrossTab pops the destination stack to its
  // root, so Back from here landed on the Coach tab root, not the meal plan
  // they were in the middle of building.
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
  const live = buildLiveStyles(t);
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
  const [age,            setAge]            = useState('');
  const [heightFt,       setHeightFt]       = useState('');
  const [heightIn,       setHeightIn]       = useState('');
  const [weight,         setWeight]         = useState('');
  const [bodyFat,        setBodyFat]        = useState('');
  const [bfSource,       setBfSource]       = useState('visual');
  const [activity,       setActivity]       = useState('moderate');
  const [goal,           setGoal]           = useState('lean_gain');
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
  const [expanded,     setExpanded]     = useState(false);
  // L05-NT2 (design audit 2026-07-09): was default-expanded, which forced all
  // four "why" disclosures open on first read and was the single biggest
  // contributor to the ~11-block stacked scroll the finding flagged. Now
  // collapsed by default, matching the "How was this calculated?" disclosure
  // (`expanded`, above) it sits beside. Nothing inside either disclosure
  // changed, still one tap away.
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
  const [mealsPerDay,     setMealsPerDay]     = useState(null);  // null = use recommended
  useEffect(() => {
    AsyncStorage.getItem('@volyume_meals_per_day')
      .then(v => { const n = parseInt(v, 10); if (n >= 3 && n <= 8) setMealsPerDay(n); })
      .catch(() => {});
  }, []);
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
          const fromDb = await getNutritionTargets(user.id).catch(() => null);
          if (fromDb?.targetKcal) {
            const hydrated = await hydrateWithCurrentAuthority(fromDb);
            if (rich && Number(rich.targetKcal) === Number(hydrated.targetKcal)) {
              if (hydrated.goal == null && rich.goal != null) hydrated.goal = rich.goal;
              if (hydrated.proteinApproach == null && rich.proteinApproach != null) hydrated.proteinApproach = rich.proteinApproach;
            }
            await restoreChoice(hydrated);
            setResults(hydrated);
            syncFormFromTargets(hydrated);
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
          setFormCollapsed(true);
        }
      } catch (_) {}
    }
    loadSaved();
    // userProfile?.weightKg is only a fallback for the protein-per-kg ratio;
    // we deliberately do not reload the saved targets when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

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
        if (typeof wkg === 'number' && wkg > 0) setWeight(String(Math.round(wkg * 10) / 10));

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
  const effInputs = savedFloorInputs ?? lastCalcInputs;
  const bounds = useMemo(() => {
    if (!rawResults || !engineBase) return null;
    return strictestBounds({
      targetKcal: engineBase.targetKcal,
      maintenanceKcal: Number(rawResults.maintenanceKcal ?? rawResults.tdee),
    }, [savedFloorInputs, lastCalcInputs]);
  }, [rawResults, engineBase, savedFloorInputs, lastCalcInputs]);
  const chooseActive = !suppressed && !!bounds?.canChoose;
  const committedKcal = engineBase
    ? resolveChosenTarget({ position, suppressed, bounds, targetKcal: engineBase.targetKcal })
    : null;
  const shownKcal = chooseActive && dragKcal != null ? dragKcal : committedKcal;
  const results = useMemo(
    () => (rawResults && engineBase ? applyChoiceToResults(rawResults, engineBase, shownKcal, effInputs, bounds) : rawResults),
    [rawResults, engineBase, shownKcal, effInputs, bounds],
  );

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
    if (!suppressionKnown || !suppressed || !engineBase || !rawResults || !user?.id) return;
    if (Number(rawResults.targetKcal) === Number(engineBase.targetKcal)) return;
    if (revertedRef.current === rawResults.targetKcal) return;
    revertedRef.current = rawResults.targetKcal;
    setResults(applyChoiceToResults(rawResults, engineBase, engineBase.targetKcal, effInputs, null));
    setPosition(0);
    enforceEnergyChoice(user.id).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suppressionKnown, suppressed, engineBase, rawResults]);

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
      const targets = {
        ...calculatedTargets,
        maintenanceAuthority: authority?.resolved ?? null,
      };

      // D226: keep the person's place in the range across a recalculation.
      // The ED-or-calm read is taken fresh here (fail closed); when
      // suppressed the engine's target applies and the saved place is not.
      const engineBaseNow = {
        targetKcal: calculatedTargets.targetKcal,
        proteinG: calculatedTargets.proteinG,
        fatG: calculatedTargets.fatG,
        carbsG: calculatedTargets.carbsG,
        floorApplied: calculatedTargets.floorApplied === true,
      };
      const inputsSnap = { sex, weightKg: weightNum, bodyFatPercent: bfNum, bodyFatSource: baselineBfSource };
      let suppressedNow = true;
      try { suppressedNow = user?.id ? await readEdOrCalmSuppressed(user.id) !== false : true; } catch (_) { suppressedNow = true; }
      const prevRec = await readChoiceRecord();
      const storedPosition = Number.isFinite(prevRec?.position) ? prevRec.position : 0;
      const boundsNow = strictestBounds({
        targetKcal: engineBaseNow.targetKcal,
        maintenanceKcal: Number(calculatedTargets.maintenanceKcal ?? calculatedTargets.tdee),
      }, [savedFloorInputs, inputsSnap]);
      const chosenNow = resolveChosenTarget({
        position: storedPosition, suppressed: suppressedNow, bounds: boundsNow, targetKcal: engineBaseNow.targetKcal,
      });
      const finalTargets = applyChoiceToResults(targets, engineBaseNow, chosenNow, savedFloorInputs ?? inputsSnap, boundsNow);
      const appliedPosition = suppressedNow ? 0 : choicePosition(chosenNow, engineBaseNow.targetKcal);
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

  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Nutrition targets" />
        <View style={{ paddingHorizontal: t.screenPadding }}>
          <CoachingSetupCard surface="targets" variant="nutrition" onPress={() => navigation.navigate('CoachingSetup')} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title="Nutrition targets" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, live.content]}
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
          <Text style={[styles.pageSubtitle, live.pageSubtitle]}>
            Calculate your personalised daily calorie and protein targets.
          </Text>

          {/* Founder device order 2026-08-17: the derivation tooltip (a
              lone glyph hiding an essay that overflowed the screen) is
              replaced by a proper entry row opening the shared explainer
              sheet below. */}
          <TouchableOpacity
            style={[styles.explainerRow, live.explainerRow]}
            onPress={() => { haptics.selection(); setExplainer(EXPLAINERS.calories); }}
            accessibilityRole="button"
            accessibilityLabel="How these numbers are worked out"
          >
            <Ionicons name="calculator-outline" size={16} color={t.colors.textSecondary} />
            <Text style={[styles.explainerRowText, live.explainerRowText]}>How these numbers are worked out</Text>
            <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
          </TouchableOpacity>

          {/* Education entry point, surfaces a 5-min nutrition primer for
              users new to tracking. Doesn't change targets, just teaches. */}
          <Card
            onPress={() => { haptics.selection(); navigation.navigate('NutritionEducation'); }}
            radius="md"
            padding="md"
            style={[styles.eduCard, live.eduCard]}
            accessibilityLabel="New to calories and macros? Open the 5-minute guide"
          >
            <View style={[styles.eduIconWrap, live.eduIconWrap]}>
              <Ionicons name="book-outline" size={18} color={t.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eduTitle, live.eduTitle]}>New to calories and macros?</Text>
              <Text style={[styles.eduBody, live.eduBody]}>5-minute guide to what these numbers mean and how to actually use them.</Text>
            </View>
            <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
          </Card>

          {/* U-C-1: "Set it for me" fast path. Gives a usable daily target from
              the prefilled body stats before the full form. Reuses the single
              handleCalculate path (engine floors + calm-mode goal filtering
              unchanged); the full form is one tap away via "Fine-tune". */}
          {formCollapsed && !results ? (
            <Card style={styles.fastCard}>
              <Text style={[styles.fastTitle, live.fastTitle]}>Set it for me</Text>
              <Text style={[styles.fastSubtitle, live.fastSubtitle]}>
                Answer a few quick questions and your coach will set a starting daily target. You can fine-tune anything afterwards.
              </Text>

              <Text style={[styles.fieldLabel, live.fieldLabel]}>Your goal</Text>
              <View style={styles.goalGrid}>
                {GOALS.filter(g => !(calm && g.key === 'aggressive_cut')).map(g => {
                  const active = goal === g.key;
                  return (
                    <Card
                      key={g.key}
                      onPress={() => { haptics.selection(); setGoal(g.key); }}
                      radius="md"
                      padding="md"
                      style={[styles.goalCard, active && [styles.goalCardActive, live.goalCardActive]]}
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`${g.label}, ${g.detail}`}
                    >
                      {active && (
                        <Ionicons name="checkmark-circle" size={14} color={t.colors.primary} style={styles.goalCheck} />
                      )}
                      <Text style={[styles.goalLabel, live.goalLabel, active && [styles.goalLabelActive, live.goalLabelActive]]}>{g.label}</Text>
                      <Text style={[styles.goalDetail, live.goalDetail, active && [styles.goalDetailActive, live.goalDetailActive]]}>{g.detail}</Text>
                    </Card>
                  );
                })}
              </View>

              {/* U-C-1: the minimum inputs the engine needs (sex, age, height,
                  weight, see formComplete) collected inline so the fast path
                  produces a real target instead of redirecting to the full form.
                  Prefilled from the saved body profile when available; activity,
                  protein approach and body fat % keep their defaults behind
                  "Fine-tune these numbers". */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Sex</Text>
                <PillGroup
                  options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }]}
                  selected={sex}
                  onSelect={(v) => { if (profileLoaded) setSex(v); }}
                />
                <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.sex}</Text>
              </View>
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Age</Text>
                <AgeYearsField value={age} onChangeText={setAge} />
                <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.age}</Text>
              </View>
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Height</Text>
                <HeightFeetInchesField
                  feet={heightFt}
                  onChangeFeet={setHeightFt}
                  inches={heightIn}
                  onChangeInches={setHeightIn}
                />
                <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.height}</Text>
              </View>
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Current weight (kg)</Text>
                {/* D94 (Campaign 3, F5): this field takes kilograms whatever
                    display unit the user set elsewhere; say so rather than
                    silently ignoring the preference. Converting the field
                    itself is safety-adjacent (weight feeds the floor maths)
                    and stays with the founder's FR-1 territory. */}
                <Text style={[styles.fieldHintKg, live.fieldHintKg]}>Entered in kilograms, whatever unit you display elsewhere.</Text>
                <NumericField
                  value={weight}
                  onChangeText={setWeight}
                  placeholder="e.g. 82"
                  keyboardType="decimal-pad"
                  maxLength={5}
                  accessibilityLabel="Current weight in kilograms"
                />
                <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.weight}</Text>
              </View>

              {/* The same GDPR consent the full form requires, bound to the same
                  state, only one of the two ever renders at a time. */}
              <Card style={styles.consentCard}>
                <Ionicons name="lock-closed-outline" size={18} color={t.colors.textSecondary} style={{ marginTop: spacing.xxs }} />
                <View style={styles.consentBody}>
                  <Text style={[styles.consentText, live.consentText]}>
                    Your body data is stored on this device and synced to your Volyume account so your devices stay in step. It is never shared with anyone beyond the secure EU service that stores your Volyume data, and you can delete it at any time.
                  </Text>
                  <ConsentCheckboxRow
                    checked={consent}
                    onPress={() => setConsent(v => !v)}
                    label="I consent to storing this data"
                    accessibilityLabel="I consent to storing this data"
                  />
                </View>
              </Card>

              <Button
                title={calculating ? 'Setting…' : 'Set my targets'}
                icon={calculating ? 'hourglass-outline' : 'calculator-outline'}
                onPress={handleCalculate}
                disabled={!formComplete || calculating}
                variant="primary"
                style={[styles.calcBtn, live.calcBtn, (!formComplete || calculating) && [styles.calcBtnDisabled, live.calcBtnDisabled]]}
                textStyle={[styles.calcBtnText, live.calcBtnText, !formComplete && [styles.calcBtnTextDisabled, live.calcBtnTextDisabled]]}
                accessibilityLabel="Set my targets"
              />

              {/* Founder device report 2026-08-06 (bare text links on the
                  check-in flow): standalone quiet actions render the shared
                  Button outline variant app-wide. */}
              <Button
                title="Fine-tune these numbers"
                variant="outline"
                size="sm"
                icon="options-outline"
                fullWidth={false}
                style={styles.fineTuneLink}
                onPress={() => { haptics.selection(); setFormCollapsed(false); }}
                accessibilityLabel="Fine-tune these numbers"
              />
            </Card>
          ) : null}

          {!formCollapsed ? (
          <>

          {/* ── SECTION 1: ABOUT YOU ───────────────────────────────────────────────────── */}

          <SectionHeading title="About you" />

          {/* Biological sex */}
          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Sex</Text>
            <PillGroup
              options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }]}
              selected={sex}
              onSelect={(v) => { if (profileLoaded) setSex(v); }}
            />
            <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.sex}</Text>
          </View>

          {/* Age */}
          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Age</Text>
            <AgeYearsField value={age} onChangeText={setAge} />
            <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.age}</Text>
          </View>

          {/* Height */}
          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Height</Text>
            <HeightFeetInchesField
              feet={heightFt}
              onChangeFeet={setHeightFt}
              inches={heightIn}
              onChangeInches={setHeightIn}
            />
            <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.height}</Text>
          </View>

          {/* Weight */}
          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Current weight (kg)</Text>
                {/* D94 (Campaign 3, F5): this field takes kilograms whatever
                    display unit the user set elsewhere; say so rather than
                    silently ignoring the preference. Converting the field
                    itself is safety-adjacent (weight feeds the floor maths)
                    and stays with the founder's FR-1 territory. */}
                <Text style={[styles.fieldHintKg, live.fieldHintKg]}>Entered in kilograms, whatever unit you display elsewhere.</Text>
            <NumericField
              value={weight}
              onChangeText={setWeight}
              placeholder="e.g. 82"
              keyboardType="decimal-pad"
              maxLength={5}
              accessibilityLabel="Current weight in kilograms"
            />
            <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.weight}</Text>
          </View>

          {/* Body fat */}
          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Body fat estimate % <Text style={[styles.optional, live.optional]}>(optional)</Text></Text>
            <NumericField
              value={bodyFat}
              onChangeText={setBodyFat}
              placeholder="e.g. 15"
              keyboardType="decimal-pad"
              maxLength={4}
              accessibilityLabel="Body fat estimate percentage"
            />
            <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.sensitiveNote]}>{CALCULATION_ONLY_NOTES.bodyFat}</Text>
          </View>

          {/* BF Source, only shown when BF is entered */}
          {bodyFat.trim() ? (
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, live.fieldLabel]}>Estimate source</Text>
              <PillGroup
                options={BF_SOURCES}
                selected={bfSource}
                onSelect={setBfSource}
              />
            </View>
          ) : null}

          {/* ── SECTION 2: ACTIVITY & TRAINING ────────────────────────────────────────── */}

          <SectionHeading title="Activity & training" />

          <View style={styles.formGroup}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Activity level</Text>
            <PillGroup
              options={ACTIVITY_OPTIONS}
              selected={activity}
              onSelect={setActivity}
            />
          </View>

          {/* D226: private training status. Shown nowhere else, and hidden
              under calm mode or an open ED flag. */}
          {!suppressed ? (
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, live.fieldLabel]}>Training status</Text>
              <PillGroup
                options={[{ key: TRAINING_STATUS.NATURAL, label: 'Natural' }, { key: TRAINING_STATUS.ENHANCED, label: 'Enhanced' }]}
                selected={trainingStatus}
                onSelect={handleTrainingStatus}
              />
              <Text style={[styles.fieldHintKg, live.fieldHintKg, styles.statusHint]}>
                Kept on this phone only. Enhanced lets the weekly coach accept faster weight gain during a building phase.
              </Text>
            </View>
          ) : null}

          {/* ── SECTION 3: GOAL & PHASE ────────────────────────────────────────────────────── */}

          <SectionHeading title="Goal & phase" />

          <View style={styles.goalGrid}>
            {GOALS.filter(g => !(calm && g.key === 'aggressive_cut')).map(g => {
              const active = goal === g.key;
              return (
                <Card
                  key={g.key}
                  onPress={() => { haptics.selection(); setGoal(g.key); }}
                  radius="md"
                  padding="md"
                  style={[styles.goalCard, active && [styles.goalCardActive, live.goalCardActive]]}
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={g.label}
                >
                  {active && (
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color={t.colors.primary}
                      style={styles.goalCheck}
                    />
                  )}
                  <Text style={[styles.goalLabel, live.goalLabel, active && [styles.goalLabelActive, live.goalLabelActive]]}>
                    {g.label}
                  </Text>
                  <Text style={[styles.goalDetail, live.goalDetail, active && [styles.goalDetailActive, live.goalDetailActive]]}>
                    {g.detail}
                  </Text>
                </Card>
              );
            })}
          </View>

          {/* ── SECTION 4: PROTEIN APPROACH ───────────────────────────────────────────────── */}

          <SectionHeading title="Protein target" />

          <View style={styles.approachNote}>
            <TouchableOpacity
              onPress={() => { haptics.selection(); setExplainer(EXPLAINERS.proteinApproaches); }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="About protein target guidelines"
            >
              <Ionicons name="information-circle-outline" size={16} color={t.colors.textSecondary} />
            </TouchableOpacity>
            <Text style={[styles.approachNoteText, live.approachNoteText]}>Different guidelines use different targets. Pick the level you can consistently sustain.</Text>
          </View>

          {['standard', 'optimised', 'advanced', 'custom'].map(key => {
            const ap = PROTEIN_APPROACHES[key];
            const active = proteinApproach === key;
            return (
              <Card
                key={key}
                onPress={() => { haptics.selection(); setProteinApproach(key); }}
                radius="md"
                padding="md"
                style={[styles.approachCard, active && [styles.approachCardActive, live.approachCardActive]]}
                accessibilityState={{ selected: active }}
                accessibilityLabel={ap.label}
              >
                <View style={styles.approachCardHeader}>
                  {active && <Ionicons name="checkmark-circle" size={14} color={t.colors.primary} style={{ marginRight: spacing.xs }} />}
                  <Text style={[styles.approachCardLabel, live.approachCardLabel, active && [styles.approachCardLabelActive, live.approachCardLabelActive]]}>
                    {ap.label}
                  </Text>
                  <Text style={[styles.approachCardRange, live.approachCardRange, active && [styles.approachCardRangeActive, live.approachCardRangeActive]]}>
                    {key !== 'custom' ? ap.range : ''}
                  </Text>
                  {key === 'optimised' && (
                    <View style={[styles.recommendedBadge, live.recommendedBadge]}>
                      <Text style={[styles.recommendedBadgeText, live.recommendedBadgeText]}>Recommended</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.approachCardDesc, live.approachCardDesc, active && [styles.approachCardDescActive, live.approachCardDescActive]]}>
                  {ap.description}
                </Text>
                {active && key === 'custom' && (
                  <View style={styles.customProteinRow}>
                    <Text style={[styles.customProteinLabel, live.customProteinLabel]}>Protein target</Text>
                    <NumericField
                      fieldStyle={styles.customProteinInputField}
                      inputStyle={[styles.customProteinInput, live.customProteinInput]}
                      value={customProteinGPerKg}
                      onChangeText={setCustomProteinGPerKg}
                      placeholder="e.g. 2.0"
                      keyboardType="decimal-pad"
                      maxLength={4}
                      accessibilityLabel="Protein target, grams per kilogram"
                    />
                    <Text style={[styles.customProteinUnit, live.customProteinUnit]}>g / kg</Text>
                  </View>
                )}
              </Card>
            );
          })}

          {/* ── GDPR Consent ───────────────────────────────────────────────────────────────────── */}

          <Card style={styles.consentCard}>
            <Ionicons name="lock-closed-outline" size={18} color={t.colors.textSecondary} style={{ marginTop: spacing.xxs }} />
            <View style={styles.consentBody}>
              <Text style={[styles.consentText, live.consentText]}>
                Your body data is stored on this device and synced to your Volyume account so your devices stay in step. It is never shared with anyone beyond the secure EU service that stores your Volyume data, and you can delete it at any time.
              </Text>
              <ConsentCheckboxRow
                checked={consent}
                onPress={() => setConsent(v => !v)}
                label="I consent to storing this data"
                accessibilityLabel="I consent to storing this data"
              />
            </View>
          </Card>

          </>) : null}

          {formCollapsed && results ? (
            <Card radius="md" padding="md" style={styles.collapsedSummary}>
              <View style={styles.collapsedRow}>
                <Ionicons name="nutrition" size={14} color={t.colors.textMuted} />
                <Text style={[styles.collapsedText, live.collapsedText]} numberOfLines={1}>
                  {age && weight && heightFt
                    ? `${sex === 'male' ? 'Male · ' : sex === 'female' ? 'Female · ' : ''}${age} · ${heightFt} ft${heightIn ? ` ${heightIn} in` : ''} · ${formatBodyWeight(Number(weight), bodyWeightUnits)} · ${results?.phase ?? GOALS.find(g => g.key === goal)?.label ?? goal}`
                    : `${results?.phase ?? GOALS.find(g => g.key === goal)?.label ?? 'Targets set during coaching setup'}`}
                </Text>
              </View>
              <Button
                title="Adjust"
                icon="settings-outline"
                onPress={() => setFormCollapsed(false)}
                variant="outline"
                size="sm"
                fullWidth={false}
                style={[styles.reconfigureBtn, live.reconfigureBtn]}
                textStyle={[styles.reconfigureBtnText, live.reconfigureBtnText]}
                accessibilityLabel="Adjust"
              />
            </Card>
          ) : null}

          {/* ── Calculate button, only shown when form is open ───────────────────────────── */}

          {!formCollapsed && (
            <Button
              title={calculating ? 'Calculating…' : 'Calculate targets'}
              icon={calculating ? 'hourglass-outline' : 'calculator-outline'}
              onPress={handleCalculate}
              disabled={!formComplete || calculating}
              variant="primary"
              style={[styles.calcBtn, live.calcBtn, (!formComplete || calculating) && [styles.calcBtnDisabled, live.calcBtnDisabled]]}
              textStyle={[styles.calcBtnText, live.calcBtnText, !formComplete && [styles.calcBtnTextDisabled, live.calcBtnTextDisabled]]}
              accessibilityLabel="Calculate targets"
            />
          )}

          {/* ── RESULTS ─────────────────────────────────────────────────────────────────────── */}

          {results ? (
            <View style={styles.resultsSection}>
              {/* Hero card. targetKcal is persisted but the ±10% range is
                  not, so a record loaded from the DB has no kcalMin/kcalMax
                 , derive them rather than crash on undefined. */}
              {(() => {
                const tk = Math.round(Number(results.targetKcal) || 0);
                const kMin = Math.round(Number(results.kcalMin) || tk * 0.9);
                const kMax = Math.round(Number(results.kcalMax) || tk * 1.1);
                return (
                  <Card elevated padding="xl" style={styles.heroCard}>
                    <Text style={[styles.heroLabel, live.heroLabel]}>Daily energy target</Text>
                    {t.redesign ? (
                      // LOC-742 Step 7: the hero figure is a wrapping row of
                      // whole pieces ("2,650" and "kcal"), never shrunk or cut:
                      // at 2.0x text on a 360 wide phone the one-line figure ran
                      // past the page edge.
                      <DisplayFigure role="stat" testID="hero-kcal">{`${formatEnergy(tk, energyUnit)} ${energyUnitLabel(energyUnit)}`}</DisplayFigure>
                    ) : (
                    <Text style={[styles.heroKcal, live.heroKcal]}>
                      {formatEnergy(tk, energyUnit)} {energyUnitLabel(energyUnit)}
                    </Text>
                    )}
                    <Text style={[styles.heroRange, live.heroRange]}>
                      Estimated range: {formatEnergy(kMin, energyUnit)} to {formatEnergy(kMax, energyUnit)} {energyUnitLabel(energyUnit)}
                    </Text>
                    {/* D226: the slider, inside the estimated range. Hidden
                        under calm mode or an open ED flag (chooseActive). */}
                    {chooseActive ? (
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
                          <Text style={[styles.heroRange, live.heroRange]}>{formatEnergy(bounds.min, energyUnit)}</Text>
                          <Text style={[styles.heroRange, live.heroRange]}>{formatEnergy(bounds.max, energyUnit)}</Text>
                        </View>
                        {bounds.heldBy ? (
                          <Text style={[styles.heroRange, live.heroRange, styles.energyChoiceNote]}>
                            The lowest you can choose is set by the minimum your body needs.
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                    {/* NU-7: make the floor's action legible. floorApplied is the
                        engine's structured signal that a safety system raised
                        this target (sex floor or the 1.5% rate gate). Valence
                        mapping preserved: floorApplied always reads as the
                        success/protective colour (colors.success -> t.colors.success),
                        never warning/error, exactly as before. */}
                    {results.floorApplied ? (
                      <View style={styles.heroFloorRow}>
                        <Ionicons name="shield-checkmark-outline" size={14} color={t.colors.success} />
                        <Text style={[styles.heroFloorText, live.heroFloorText]}>Held at your safe minimum</Text>
                      </View>
                    ) : null}
                    {/* C5-P21-01 (D96): provenance, stated where the number
                        is. The full derivation exists in the tooltip at the
                        top of this screen, but the figure itself carried no
                        statement of where it came from. Both halves, in the
                        register the audit asks for: profile plus research
                        now, learned from your own data over time. It claims
                        no learned history, so it is honest on day 0. */}
                    {/* C6 closeout B4: two variants of the same sentence,
                        selected on whether a calorie change has ever been
                        APPLIED. Day-0 wording unchanged; the calibrated
                        variant claims only what is true - the target has
                        been adjusted from the user's own evidence - with
                        no counts, no percentages, no precision claims. */}
                    <Text style={[styles.heroProvenance, live.heroProvenance]}>
                      {calorieEverApplied
                        ? 'Started from your profile and the research; this target has since been adjusted from your own weigh-ins and logging.'
                        : 'Worked out from your profile and the research, then adjusted as your weigh-ins and food logging build up.'}
                    </Text>
                  </Card>
                );
              })()}

              {/* Macro cards. The %-of-kcal subline is descriptive: each macro's
                  grams × its Atwater factor (P/C 4, F 9) ÷ the target kcal. */}
              {(() => {
                const tk = Math.round(Number(results.targetKcal) || 0);
                const pct = (grams, factor) =>
                  tk > 0 && grams > 0 ? Math.round(((grams * factor) / tk) * 100) : null;
                return (
                  <View style={styles.macroRow}>
                    <MacroCard
                      label="Protein"
                      grams={results.proteinG}
                      perKg={results.proteinGPerKg}
                      perKgLbm={results.proteinGPerKgLbm}
                      basis={results.proteinBasis}
                      kcalPercent={pct(results.proteinG, 4)}
                      barColor={t.colors.macroProtein}
                      energyUnit={energyUnit}
                    />
                    <MacroCard label="Carbs" grams={results.carbsG} kcalPercent={pct(results.carbsG, 4)} barColor={t.colors.macroCarb} energyUnit={energyUnit} />
                    <MacroCard label="Fat"   grams={results.fatG}   kcalPercent={pct(results.fatG, 9)}   barColor={t.colors.macroFat} energyUnit={energyUnit} />
                  </View>
                );
              })()}

              {/* ── Per-meal protein distribution ───────────────────
                  Guidance only, daily total unchanged. Splits the
                  prescribed daily protein across 3 to 6 meals, with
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
                const perMeal = Math.round(results.proteinG / effectiveMeals);
                const perMealPerKg = weightKg ? perMeal / weightKg : null;

                // Window hint: only surface if user has manually picked a sub-optimal count
                let windowHint = null;
                if (mealsPerDay !== null && weightKg) {
                  if (perMealPerKg > 0.55) {
                    windowHint = `${perMeal}g is over the per-meal sweet spot. ${recommended} meals (${Math.round(results.proteinG / recommended)}g each) hits it better.`;
                  } else if (perMealPerKg < 0.4 && results.proteinG / Math.max(3, effectiveMeals - 1) <= weightKg * 0.55) {
                    windowHint = `${perMeal}g is below the per-meal threshold that maximises growth. Try fewer meals.`;
                  }
                }

                return (
                  // L05-NT2: padding="md" (was the Card default "lg") so this
                  // secondary detail card sits visually below the heroCard's
                  // padding="xl", tightening the results stack without
                  // changing any of its content.
                  <Card padding="md" style={styles.perMealCard}>
                    <View style={styles.perMealHeader}>
                      <Text style={[styles.perMealHeading, live.perMealHeading]}>PER MEAL</Text>
                      <TouchableOpacity
                        onPress={() => { haptics.selection(); setExplainer(EXPLAINERS.perMeal); }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityRole="button"
                        accessibilityLabel="About splitting protein across the day"
                      >
                        <Ionicons name="information-circle-outline" size={14} color={t.colors.textSecondary} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.perMealCenter}>
                      <Text style={[styles.perMealValue, live.perMealValue]}>{gramText(`${perMeal}g`, !!t.redesign)}</Text>
                      <Text style={[styles.perMealUnit, live.perMealUnit]}>protein per meal</Text>
                    </View>

                    <View style={styles.mealDotsRow}>
                      {Array.from({ length: effectiveMeals }).map((_, i) => (
                        <View key={i} style={[styles.mealDot, live.mealDot]} />
                      ))}
                    </View>

                    {/* Campaign 3 discoverability audit, finding #4 (docs/
                        discoverability-audit-2026-08-10/SETTINGS-INVENTORY.md
                        §4 #4): this control and MealPlanScreen's "Meals per
                        day" row used to share an identical label while
                        writing different keys with different effects, so a
                        user who set one and checked the other saw an
                        unexplained mismatch. Traced every reader of
                        @volyume_meals_per_day: it is not display-only here.
                        DiaryScreen.js reads it to size the diary's numbered
                        meal-slot ladder and FoodSearchScreen.js reads it to
                        split what is left today across the Suggested tab
                        (the MealNames screen, a third reader, was deleted
                        under D228 item 6). MealPlanScreen's
                        mealPlanMealsPerDay only sizes the separate
                        auto-generated Meal Plan and is untouched by this
                        fix. Label and sub below name the true, wider
                        consequence instead of promising only the protein
                        split shown on this card. */}
                    <Text style={[styles.mealCountSectionLabel, live.mealCountSectionLabel]}>Diary meals per day</Text>
                    <Text style={[styles.mealCountSectionSub, live.mealCountSectionSub]}>Sets how many meal slots your diary shows and how suggestions split what is left today. Also splits the protein target above.</Text>
                    <View style={styles.mealCountRow}>
                      <Text style={[styles.mealCountLabel, live.mealCountLabel]}>Across</Text>
                      <View style={styles.mealCountChips}>
                        {[3, 4, 5, 6, 7, 8].map(n => {
                          const active = effectiveMeals === n;
                          const isRecommended = recommended === n;
                          return (
                            <TouchableOpacity
                              key={n}
                              style={[styles.mealCountChip, live.mealCountChip, active && [styles.mealCountChipActive, live.mealCountChipActive]]}
                              onPress={() => { haptics.selection(); changeMealsPerDay(n); }}
                              accessibilityRole="button"
                              accessibilityLabel={`${n} meals per day${isRecommended ? ', recommended' : ''}`}
                              accessibilityState={{ selected: active }}
                            >
                              <Text style={[styles.mealCountChipText, live.mealCountChipText, active && [styles.mealCountChipTextActive, live.mealCountChipTextActive]]}>
                                {n}
                              </Text>
                              {isRecommended && (
                                <View style={[styles.mealCountRecDot, live.mealCountRecDot]} />
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <Text style={[styles.mealCountLabel, live.mealCountLabel]}>meals per day</Text>
                    </View>

                    <Text style={[styles.mealCountRecCaption, live.mealCountRecCaption]}>
                      <Text style={[styles.mealCountRecCaptionDot, live.mealCountRecCaptionDot]}>●</Text>
                      {` Recommended: ${recommended} meals per day for this protein target`}
                    </Text>

                    {mealsPerDay !== null && mealsPerDay !== recommended && (
                      <Button
                        title="Use recommended"
                        icon="checkmark-circle-outline"
                        onPress={() => changeMealsPerDay(recommended)}
                        variant="outline"
                        size="sm"
                        fullWidth={false}
                        style={[styles.mealCountRecButton, live.mealCountRecButton]}
                        textStyle={[styles.mealCountRecButtonText, live.mealCountRecButtonText]}
                        accessibilityLabel={`Use Volyume's recommended ${recommended} meals per day`}
                      />
                    )}

                    {windowHint && (
                      <View style={[styles.perMealHint, live.perMealHint]}>
                        <Ionicons name="information-circle-outline" size={13} color={t.colors.warning} />
                        <Text style={[styles.perMealHintText, live.perMealHintText]}>{gramText(windowHint, !!t.redesign)}</Text>
                      </View>
                    )}
                  </Card>
                );
              })()}

              {/* ── How we got here (D3, design audit 03): the rationale,
                  phase and confidence merged into ONE card instead of three
                  same-shape siblings. Every element is unchanged; only the
                  grouping and header treatment moved. ── */}
              {/* L05-NT2: padding="md" (was Card default "lg"), same density
                  rationale as perMealCard above. */}
              <Card padding="md" style={styles.howCard}>
              <Text style={[styles.howCardTitle, live.howCardTitle]}>Why these targets</Text>

              {/* Phase, may be absent when loaded from DB */}
              {(results.goal || results.phase) ? (
                <View style={styles.howPhaseBlock}>
                  <Text style={[styles.phaseTitle, live.phaseTitle]}>
                    {results.phase || GOALS.find(g => g.key === results.goal)?.label || ''}
                  </Text>
                  <Text style={[styles.phaseDesc, live.phaseDesc]}>
                    {PHASE_DESCRIPTIONS[results.goal] ?? ''}
                  </Text>
                </View>
              ) : null}

              {/* ── Why these numbers for you? ─────────────────────── */}
              {(() => {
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
                const isGain     = ['lean_gain', 'build'].includes(results.goal);
                const isCut      = ['mild_cut', 'aggressive_cut'].includes(results.goal);
                const isRecomp   = results.goal === 'recomp';
                const isMaintain = results.goal === 'maintain';

                const calorieWhy = maintenanceKcal == null
                  ? 'Your saved target is available, but maintenance cannot be verified from the current profile and logging history. Recalculate after checking your profile details; a maintenance number will not be invented from the target.'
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
                      const lbmLine = `You have ${estimatedLabel} ${lbmKg} kg of muscle and bone. At ${results.proteinGPerKgLbm} g per kg of that muscle mass, ${results.proteinG}g is based on ${approachLabel}. `;
                      const scalingLine = results.confidence === 'low'
                        ? `Because this uses a best estimate, treat it as a sensible starting point rather than an exact measurement. `
                        : `Your coach scales to muscle mass rather than total weight because fat tissue does not need protein to maintain itself. This gives a more precise target regardless of your body fat level. `;
                      const purposeLine = isGain
                        ? `Protein is the raw material your muscles rebuild with after every session. Your target is above the threshold where muscle repair and growth is fully supported.`
                        : isRecomp
                        ? `High protein does two things: it gives your muscles what they need to rebuild after training, and it signals your body to hold on to muscle even as the slight calorie gap burns fat. That combination is what separates losing weight from actually improving how you look.`
                        : isMaintain
                        ? `Even at maintenance, protein is the raw material your muscles rebuild with after every session. Hitting this target consistently is what lets you add muscle slowly even on a stable bodyweight.`
                        : `In a deficit, the body can start breaking down muscle for fuel. High protein is the main way to prevent that. Your target keeps you well above the amount needed to preserve muscle.`;
                      return lbmLine + scalingLine + purposeLine;
                    })()
                  : (() => {
                      const bwLine = safeProteinGPerKg != null
                        ? `At ${safeProteinGPerKg} g/kg bodyweight (${results.proteinG}g), your target is based on ${approachLabel}. `
                        : `Your target of ${results.proteinG}g is based on ${approachLabel}. `;
                      const tipLine = `Tip: entering a body-fat estimate or measured figure lets your coach scale closer to your lean mass instead of total weight. A measured source is stronger, but even a good estimate can improve the starting point. `;
                      const purposeLine = isGain
                        ? `Protein is the raw material muscles rebuild with after every session. At this target you are above the threshold where muscle repair and growth is fully supported.`
                        : isRecomp
                        ? `When you are trying to hold muscle while losing fat, high protein provides the amino acids needed for muscle repair while telling your body to use fat as fuel instead.`
                        : isMaintain
                        ? `At maintenance, protein supplies the amino acids your muscles need to rebuild after each session. Hitting this target consistently is what lets you add muscle slowly on a stable bodyweight.`
                        : `In a calorie deficit, muscle tissue can become a fuel source if protein is too low. This target keeps you well above that threshold, and protein keeps you fuller, which makes it easier to stick to your calories.`;
                      return bwLine + tipLine + purposeLine;
                    })();

                const fatWhy = `Fat does two essential jobs: it supports hormone production, and lets your body absorb vitamins A, D, E, and K. Your ${results.fatG}g target is set by your phase rather than a fixed percentage of calories. ${isGain ? 'In a surplus fat is kept moderate so carbs can take the lion\'s share and fuel hard training.' : isCut ? 'In a deficit fat holds reasonably steady while carbs come down first, since carbs are easier to reduce without affecting hormonal recovery.' : isMaintain ? 'At maintenance fat sits at a comfortable middle, leaving carbs as your main training fuel.' : 'Fat is held moderate so carbs can cover most of your training fuel needs.'} The hard floor is ${fatFloorG}g. Sustained drops below that can disrupt hormonal recovery.`;

                const carbWhy = isGain
                  ? `Carbs are your main training fuel. Glycogen (the carbohydrate stored in muscle) powers you through your sets. By the fourth or fifth set it is almost exclusively glycogen being used. Your ${results.carbsG}g gives you plenty to top up between sessions and arrive at every workout ready to push hard. Better-fuelled sessions mean better training, which means more muscle growth.`
                  : isCut
                  ? `After protein and fat are set, carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)}. They get reduced in a deficit because, unlike protein and fat, they do not have critical structural roles in the body. Your ${results.carbsG}g still provides meaningful glycogen for training. If performance drops significantly late in your cut, that is a sign to bring calories up slightly. Timing carbs around your sessions (before and after training) will give you the most out of each gram.`
                  : isMaintain
                  ? `Carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)} after protein and fat are set. At maintenance there is no need to restrict them. Your ${results.carbsG}g keeps glycogen full so every session has the fuel to push hard. Timing the bulk of them around training is the only nuance worth bothering with.`
                  : `Carbs fill the remaining ${formatEnergy(carbKcal, energyUnit)} ${energyUnitLabel(energyUnit)} after protein and fat are set. When holding muscle while losing fat, carbs are kept moderate: enough to fuel your sessions and top up your energy stores, but not so many that they cancel the small deficit needed for fat loss. Eat most of your carbs around your training sessions. The rest of the day can be lower-carb without affecting performance.`;

                return (
                  <View style={[styles.whyGroup, live.whyGroup]}>
                    <TouchableOpacity
                      style={styles.whyHeader}
                      onPress={() => { haptics.selection(); setWhyExpanded(v => !v); }}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: whyExpanded }}
                      accessibilityLabel="Open the full target calculation"
                    >
                      <View style={styles.whyHeaderLeft}>
                        <Ionicons name="school-outline" size={18} color={t.colors.textSecondary} />
                        <Text style={[styles.whyHeaderLabel, live.whyHeaderLabel]}>Open the full calculation</Text>
                      </View>
                      <Ionicons name={whyExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={t.colors.textMuted} />
                    </TouchableOpacity>
                    {whyExpanded && (
                      <View style={styles.whyBody}>
                        {/* CP-10 batch E: each WhySection's `color` prop is the
                            same per-topic icon identity as before (calories =
                            warning, protein/carbs = primary, fat = success),
                            just resolved live via t.colors instead of the
                            frozen import -- not an ED-gated valence mapping,
                            see WhySection's own header comment above. */}
                        <WhySection icon="flame-outline" color={t.colors.warning} title={`Calories: ${formatEnergy(results.targetKcal ?? 0, energyUnit)} ${energyUnitLabel(energyUnit)}`} body={calorieWhy} />
                        <WhySection icon="barbell-outline" color={t.colors.primary} title={`Protein: ${results.proteinG}g`} body={proteinWhy} />
                        <WhySection icon="water-outline" color={t.colors.success} title={`Fat: ${results.fatG}g`} body={fatWhy} />
                        <WhySection icon="leaf-outline" color={t.colors.primary} title={`Carbs: ${results.carbsG}g`} body={carbWhy} />
                      </View>
                    )}
                  </View>
                );
              })()}

              {/* Confidence, only shown when available. Keeps its status icon
                  colour; the per-confidence tinted border retired with the
                  card merge (D3). */}
              {results.confidence ? (
                <View style={[styles.confidenceRow, live.confidenceRow]}>
                  <Ionicons
                    name={CONFIDENCE_ICONS[results.confidence] ?? 'information-circle'}
                    size={20}
                    color={buildConfidenceColors(t)[results.confidence] ?? t.colors.textMuted}
                  />
                  <Text style={[styles.confidenceText, live.confidenceText]}>
                    {CONFIDENCE_LABELS[results.confidence]}
                  </Text>
                </View>
              ) : null}

              </Card>

              {/* Warnings. NU-7: when a floor raised the target, the technical
                  floor lines collapse into one plain-register explanation (the
                  phrase checks below are DISPLAY-ONLY routing; every structural
                  decision still gates on results.floorApplied, the engine's
                  contract). Remaining warnings de-duplicate before stacking.
                  Valence mapping preserved exactly: floorApplied always reads
                  success/protective (floorBanner/heroFloorText), every other
                  warning always reads warning/caution (warningBanner/warningText) --
                  only the colour SOURCE moved from the frozen `colors` import
                  to the live `t.colors` equivalent at the same property path. */}
              {(() => {
                const all = [...new Set(results.warnings ?? [])];
                const isFloorLine = (w) =>
                  w.includes('Raising to floor') || w.includes('hard gate');
                const rest = results.floorApplied ? all.filter(w => !isFloorLine(w)) : all;
                return (
                  <>
                    {results.floorApplied ? (
                      <View style={[styles.floorBanner, live.floorBanner]}>
                        <Ionicons name="shield-checkmark-outline" size={16} color={t.colors.success} />
                        <Text style={[styles.floorBannerText, live.floorBannerText]}>
                          Your numbers came out below the safe minimum, so they were raised
                          to it. The target above is your safe minimum. Eating below it
                          would work against your training, recovery and health.
                        </Text>
                      </View>
                    ) : null}
                    {rest.map((w, i) => (
                      <View key={i} style={[styles.warningBanner, live.warningBanner]}>
                        <Ionicons name="warning-outline" size={16} color={t.colors.warning} />
                        <Text style={[styles.warningText, live.warningText]}>{w}</Text>
                      </View>
                    ))}
                  </>
                );
              })()}

              {/* U3: one-tap nudge to ease the deficit when energy availability is
                  low. Steps the goal down one notch and recalculates. Only ever
                  RAISES calories; the hard floors are unchanged either way. */}
              {results.eaCaution?.suggestedKcal ? (() => {
                const easedGoal = { aggressive_cut: 'mild_cut', mild_cut: 'recomp', recomp: 'maintain' }[results.goal];
                if (!easedGoal) return null;
                return (
                  // Haptics completion pass (2026-07-10): this is the
                  // energy-availability-caution "ease this cut" nudge --
                  // ED-safety-adjacent (wellbeing.js/nutritionEngine.js
                  // territory) -- left without an added haptic.
                  <TouchableOpacity
                    style={[styles.easeNudge, live.easeNudge]}
                    onPress={() => { setGoal(easedGoal); handleCalculate(easedGoal); }}
                    accessibilityRole="button"
                    accessibilityLabel={`Ease this cut to about ${formatEnergy(results.eaCaution.suggestedKcal, energyUnit)} ${energyUnit === 'kj' ? 'kilojoules' : 'kilocalories'}`}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="trending-up-outline" size={16} color={t.colors.primary} />
                    <Text style={[styles.easeNudgeText, live.easeNudgeText]}>Ease this cut to about {formatEnergy(results.eaCaution.suggestedKcal, energyUnit)} {energyUnitLabel(energyUnit)}</Text>
                  </TouchableOpacity>
                );
              })() : null}

              {/* U6: iron / micronutrient awareness for female athletes.
                  Awareness only (no tracking, no schema); female-only via the
                  helper, which returns null for everyone else. */}
              {(() => {
                const awareness = femaleNutritionAwareness(sex);
                if (!awareness) return null;
                return (
                  <Card radius="md" padding="md" style={styles.awarenessCard}>
                    <View style={styles.awarenessHeader}>
                      <Ionicons name="nutrition-outline" size={16} color={t.colors.primary} />
                      <Text style={[styles.awarenessTitle, live.awarenessTitle]}>{awareness.title}</Text>
                    </View>
                    <Text style={[styles.awarenessIntro, live.awarenessIntro]}>{awareness.intro}</Text>
                    {awareness.nutrients.map(n => (
                      <View key={n.key} style={styles.awarenessNutrient}>
                        <Text style={[styles.awarenessNutrientName, live.awarenessNutrientName]}>{n.name}</Text>
                        <Text style={[styles.awarenessNutrientBody, live.awarenessNutrientBody]}>{n.why}</Text>
                        <Text style={[styles.awarenessNutrientFoods, live.awarenessNutrientFoods]}>{n.foods}</Text>
                      </View>
                    ))}
                    <Text style={[styles.awarenessFootnote, live.awarenessFootnote]}>{awareness.footnote}</Text>
                  </Card>
                );
              })()}

              {/* How calculated (expandable) */}
              <Card
                onPress={() => { haptics.selection(); setExpanded(v => !v); }}
                radius="md"
                padding="md"
                style={styles.expandHeader}
                accessibilityLabel="How was this calculated?"
              >
                <Text style={[styles.expandTitle, live.expandTitle]}>How was this calculated?</Text>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={t.colors.textSecondary}
                />
              </Card>

              {expanded && (
                <Card radius="md" padding="md" style={styles.expandBody}>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Formula</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>{results.bmrFormula}</Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Resting calorie burn</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>{formatEnergy(results.bmrKcal, energyUnit)} {energyUnitLabel(energyUnit)}</Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Maintenance calories</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>
                      {Number(results.maintenanceKcal) > 0
                        ? `${formatEnergy(results.maintenanceKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`
                        : 'Not worked out yet'}
                    </Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Maintenance source</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>
                      {!(Number(results.maintenanceKcal) > 0)
                        ? 'Finish your profile and this will be worked out for you'
                        : results.maintenanceAuthority?.source === 'athlete_history'
                        ? 'Your logged intake and weight trend'
                        : results.maintenanceAuthority?.source === 'held_athlete_history'
                          ? 'Earlier logged history, being rechecked'
                          : 'Formula estimate, building your history'}
                    </Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Phase adjustment</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>{results.phase}</Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Projected weekly change</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>
                      {results.targetRateKgPerWeek != null && results.targetRateKgPerWeek !== ''
                        && Number.isFinite(Number(results.targetRateKgPerWeek))
                        ? formatBodyWeightRate(results.targetRateKgPerWeek, bodyWeightUnits)
                        : 'Not worked out yet'}
                    </Text>
                  </View>
                  <View style={[styles.calcRow, { marginTop: spacing.xs, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: t.colors.border }]}>
                    <Text style={[styles.calcKey, live.calcKey, { fontFamily: fontFamily.bold, fontWeight: fontWeight.bold }]}>Macro method</Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Protein basis</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>
                      {results.proteinBasis === 'lbm'
                        ? `${results.proteinGPerKgLbm ?? 'n/a'} g/kg muscle mass`
                        : `${results.proteinGPerKg ?? 'n/a'} g/kg bodyweight`}
                    </Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Fat</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>Depends on your phase: 0.7 to 1.0 g per kg of body weight, never below 0.5 g</Text>
                  </View>
                  <View style={styles.calcRow}>
                    <Text style={[styles.calcKey, live.calcKey]}>Carbs</Text>
                    <Text style={[styles.calcValue, live.calcValue]}>Remaining calories</Text>
                  </View>
                  <Text style={[styles.disclaimer, live.disclaimer]}>
                    These targets are estimates, not medical advice. Consult a qualified professional before making significant dietary changes.
                  </Text>
                </Card>
              )}

              {/* Recalculate */}
              <Button
                title="Recalculate"
                icon="refresh-outline"
                onPress={handleCalculate}
                disabled={!formComplete || calculating}
                variant="outline"
                style={[styles.recalcBtn, live.recalcBtn]}
                textStyle={[styles.recalcBtnText, live.recalcBtnText]}
                accessibilityLabel="Recalculate"
              />
            </View>
          ) : null}

          <View style={{ height: spacing.xxl }} />
        </ScrollView>
      </KeyboardAvoidingView>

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
          <View style={styles.planReviewSheet}>
            <Text style={[styles.planReviewTitle, live.planReviewTitle]}>Your meals and your new target</Text>
            {planReview.action === CONTINUITY_ACTION.REBUILD ? (
              <Text style={[styles.planReviewLine, live.planReviewLine]}>
                {REBUILD_COPY[planReview.reason] ?? REBUILD_COPY[REBUILD_REASON.USER_REQUESTED]}
              </Text>
            ) : (
              (planReviewReceipt?.lines ?? []).map((line, i) => (
                <Text key={`receipt-${i}`} style={[styles.planReviewLine, live.planReviewLine]}>{line}</Text>
              ))
            )}
            <Button
              title={planReview.action === CONTINUITY_ACTION.REBUILD ? 'Build a new plan' : 'Update my meals'}
              onPress={handleConfirmPlanReview}
              disabled={planUpdating}
              style={styles.planReviewCta}
              accessibilityLabel={planReview.action === CONTINUITY_ACTION.REBUILD
                ? 'Build a new meal plan around your new target'
                : 'Update your meals to match your new target'}
            />
            {/* Founder order 2026-09-26 (D206): "ghost" is not a Button
                variant, so "Not now" rendered as a second primary beside
                the action it declines. It is the quieter sibling. */}
            <Button
              title="Not now"
              variant="secondary"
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
          <View style={styles.explainerSheet}>
            <Text style={[styles.explainerTitle, live.explainerTitle]}>{explainer.title}</Text>
            {explainer.sections.map((section) => (
              <View key={section.heading} style={styles.explainerSection}>
                <Text style={[styles.explainerHeading, live.explainerHeading]}>{section.heading}</Text>
                {section.lines.map((line, i) => (
                  <Text key={`${section.heading}-${i}`} style={[styles.explainerBody, live.explainerBody]}>{line}</Text>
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

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // Founder device order 2026-08-17: the explainer entry row + shared sheet.
  explainerRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md, minHeight: touchTarget.minimum,
  },
  explainerRowText: { flex: 1, minWidth: 0, ...type.bodySm, color: colors.textPrimary },
  explainerSheet: { gap: spacing.md },
  explainerTitle: {
    fontSize: fontSize.lg, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary,
  },
  explainerSection: { gap: spacing.xxs },
  explainerHeading: { ...type.overline, color: colors.textMuted },
  explainerBody: { ...type.bodySm, color: colors.textSecondary },
  // Campaign 17A job 5: the target-change receipt sheet.
  planReviewSheet: { gap: spacing.sm },
  planReviewTitle: {
    fontSize: fontSize.lg,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  planReviewLine: { ...type.body, color: colors.textSecondary },
  planReviewCta: { marginTop: spacing.md },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  // D3: neutral edge, a static education row does not spend the amber.
  eduCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderLeftWidth: 3, borderLeftColor: colors.border, marginTop: spacing.sm },
  // U-C-1: "Set it for me" fast-path card.
  fastCard: { marginTop: spacing.md, gap: spacing.md },
  fastTitle: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary },
  fastSubtitle: { ...type.bodySm, color: colors.textSecondary },
  fineTuneLink: { alignSelf: 'center', marginTop: spacing.xs },
  eduIconWrap: { width: 32, height: 32, borderRadius: circle(32), backgroundColor: colors.primaryBg, alignItems: 'center', justifyContent: 'center' },
  eduTitle: { ...type.label, color: colors.textPrimary },
  eduBody: { ...type.captionTight, color: colors.textSecondary, marginTop: spacing.xxs },
  pageSubtitle: {
    ...type.bodySm,
    color: colors.textMuted,
    marginTop: -spacing.sm,
  },

  // ── Section heading ───────────────────────────────────────────────────────────────────

  // D3: real section headers (design audit 03 rule 3), using the shared
  // SectionLabel title variant so heading scale stays centralized.
  sectionHeading: {
    marginTop: spacing.sm,
  },

  // ── Form groups ────────────────────────────────────────────────────────────────────

  formGroup: {
    gap: spacing.sm,
  },
  fieldLabel: {
    ...type.label,
    color: colors.textSecondary,
  },
  fieldHintKg: { ...type.caption, color: colors.textMuted, marginBottom: spacing.xs },
  // Item 4: the "who can see this" line under a sensitive field.
  sensitiveNote: { marginTop: spacing.xs, marginBottom: 0 },
  optional: {
    fontFamily: fontFamily.regular, fontWeight: fontWeight.regular,
    color: colors.textMuted,
  },
  numInputField: {
    borderRadius: radius.md,
    alignSelf: 'flex-start',
    minWidth: 120,
  },
  numInput: {
    ...type.body,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  // ── Pills ────────────────────────────────────────────────────────────────────────

  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },

  // ── Goal grid ────────────────────────────────────────────────────────────────────

  goalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  goalCard: {
    width: '47%',
    gap: spacing.xxs,
  },
  goalCardActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primary,
  },
  goalCheck: {
    marginBottom: spacing.xxs,
  },
  goalLabel: {
    ...type.label,
    color: colors.textPrimary,
  },
  goalLabelActive: {
    color: colors.primary,
  },
  goalDetail: {
    ...type.caption,
    color: colors.textMuted,
  },
  goalDetailActive: {
    color: colors.primaryDim,
  },

  // ── Consent ───────────────────────────────────────────────────────────────────────

  consentCard: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  consentBody: {
    flex: 1,
    gap: spacing.md,
  },
  consentText: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  // ── Calculate button ──────────────────────────────────────────────────────────────────

  calcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryFill,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
  },
  calcBtnDisabled: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  calcBtnText: {
    ...type.title,
    color: colors.onPrimary,
  },
  calcBtnTextDisabled: {
    color: colors.textDisabled,
  },

  // ── Results section ──────────────────────────────────────────────────────────────────

  // L05-NT2: tightened from spacing.md so the ~8-block results stack reads
  // as one dense scannable column rather than loosely separated cards. No
  // block was removed; this only reduces the whitespace between them.
  resultsSection: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },

  // D3: surfaceElevated ranks the hero (design audit 03 rule 4); the amber
  // lives in the kcal numeral itself, so the border is neutral.
  heroCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroLabel: {
    ...type.label,
    color: colors.textSecondary,
  },
  heroKcal: {
    ...type.num('display'),
    color: colors.textPrimary,
  },
  heroRange: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  energyChoice: { alignSelf: 'stretch', gap: spacing.xs },
  energyChoiceEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  energyChoiceNote: { textAlign: 'center' },
  statusHint: { marginTop: spacing.xs },

  macroRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  macroCard: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
  },
  macroGrams: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    color: colors.textPrimary,
  },
  macroLabel: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  macroPerKg: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: spacing.xxs,
  },
  macroPercent: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: spacing.xxs,
  },
  // D3: thin proportional bar in the macro's category hue (identity, never
  // adherence), sized by the macro's share of the day's calories.
  macroBarTrack: {
    alignSelf: 'stretch',
    height: 4,
    borderRadius: radius.hair,
    backgroundColor: colors.surface3,
    marginTop: spacing.xs,
    overflow: 'hidden',
  },
  macroBarFill: {
    height: '100%',
    borderRadius: radius.hair,
  },

  // Per-meal protein card, distribution guidance, daily total unchanged
  perMealCard: {
    gap: spacing.md,
  },
  perMealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  perMealHeading: {
    flexShrink: 1,
    fontSize: fontSize.xs,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    color: colors.textMuted,
  },
  perMealCenter: {
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  perMealValue: {
    fontSize: fontSize.xxxl,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    // D3: neutral, the daily kcal numeral is this screen's one amber
    // object; a second amber hero numeral competed with it.
    color: colors.textPrimary,
    lineHeight: 38,
  },
  perMealUnit: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  mealDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  mealDot: {
    width: 8,
    height: 8,
    borderRadius: circle(8),
    backgroundColor: colors.primaryFill,
    opacity: 0.7,
  },
  // Campaign 3 discoverability audit finding #4: honest, distinct label +
  // one-line consequence sub for this control (see the JSX comment above
  // where it renders).
  mealCountSectionLabel: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    color: colors.textMuted,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  mealCountSectionSub: {
    ...type.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  mealCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  mealCountLabel: {
    ...type.caption,
    color: colors.textMuted,
  },
  mealCountChips: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  mealCountChip: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    borderRadius: circle(touchTarget.minimum),
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mealCountChipActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primary,
  },
  mealCountChipText: {
    ...type.num('bodyStrong'),
    color: colors.textSecondary,
  },
  mealCountChipTextActive: {
    color: colors.primary,
  },
  mealCountRecDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: circle(6),
    backgroundColor: colors.primaryFill,
  },
  mealCountRecCaption: {
    ...type.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  mealCountRecCaptionDot: {
    color: colors.primary,
    fontSize: fontSize.micro,
  },
  mealCountRecButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.mid),
    backgroundColor: colors.surface2,
  },
  mealCountRecButtonText: {
    ...type.caption,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
  },
  perMealHint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: withAlpha(colors.warning, alpha.edge),
  },
  perMealHintText: {
    ...type.captionTight,
    flex: 1,
    color: colors.textSecondary,
  },

  phaseTitle: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  phaseDesc: {
    ...type.bodySm,
    color: colors.textSecondary,
  },

  confidenceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  confidenceText: {
    ...type.bodySm,
    flex: 1,
    color: colors.textSecondary,
  },

  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.warning, alpha.edge),
  },
  warningText: {
    ...type.bodySm,
    flex: 1,
    color: colors.warning,
  },
  // NU-7: the floor explanation reads as protection, not alarm.
  floorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.successBg,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.success, alpha.edge),
  },
  floorBannerText: {
    ...type.bodySm,
    flex: 1,
    color: colors.textSecondary,
  },
  heroFloorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    marginTop: spacing.xs,
  },
  heroFloorText: {
    flexShrink: 1,
    ...type.bodySm,
    color: colors.success,
  },
  heroProvenance: {
    ...type.captionTight,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },

  easeNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.strong),
    backgroundColor: colors.primaryBg,
  },
  easeNudgeText: {
    flexShrink: 1,
    fontSize: fontSize.sm,
    color: colors.primary,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },

  // U6: female iron/micronutrient awareness card. D3: neutral surface,
  // only warnings and the EA ease-nudge keep tint (design audit 03).
  awarenessCard: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  awarenessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  awarenessTitle: {
    flexShrink: 1,
    fontSize: fontSize.md,
    color: colors.textPrimary,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },
  awarenessIntro: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  awarenessNutrient: {
    gap: 2,
    marginTop: spacing.xs,
  },
  awarenessNutrientName: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },
  awarenessNutrientBody: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  awarenessNutrientFoods: {
    ...type.bodySm,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  awarenessFootnote: {
    ...type.captionTight,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },

  expandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandTitle: {
    flexShrink: 1,
    ...type.label,
    color: colors.textSecondary,
  },
  expandBody: {
    gap: spacing.sm,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcKey: {
    flexShrink: 1,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  calcValue: {
    flexShrink: 1,
    ...type.label,
    color: colors.textPrimary,
  },
  disclaimer: {
    ...type.captionTight,
    color: colors.textMuted,
    fontStyle: 'italic',
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },

  recalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.mid),
  },
  recalcBtnText: {
    ...type.label,
    color: colors.primary,
  },

  // ── Collapsed form summary ────────────────────────────────────────────────────────

  collapsedSummary: {
    gap: spacing.sm,
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  collapsedText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  reconfigureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.mid),
  },
  reconfigureBtnText: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.primary,
  },

  // ── Protein approach ─────────────────────────────────────────────────────────

  approachNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  approachNoteText: {
    ...type.captionTight,
    flex: 1,
    color: colors.textMuted,
  },
  approachCard: {
    gap: spacing.xs,
  },
  approachCardActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primary,
  },
  approachCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  approachCardLabel: {
    fontSize: fontSize.sm,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    flex: 1,
  },
  approachCardLabelActive: { color: colors.primary },
  approachCardRange: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
  },
  approachCardRangeActive: { color: colors.primaryDim },
  approachCardDesc: {
    ...type.captionTight,
    color: colors.textSecondary,
  },
  approachCardDescActive: { color: colors.primaryDim },
  recommendedBadge: {
    backgroundColor: withAlpha(colors.primary, alpha.tint),
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  recommendedBadgeText: {
    fontSize: fontSize.micro,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.primary,
  },
  customProteinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  customProteinLabel: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  customProteinInputField: {
    width: 90,
    minWidth: 90,
    borderRadius: radius.md,
  },
  customProteinInput: {
    ...type.body,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlign: 'center',
  },
  customProteinUnit: {
    ...type.label,
    color: colors.textSecondary,
  },

  // ── How we got here (D3: whys + phase + confidence in one card) ─────────────

  howCard: {
    gap: spacing.md,
  },
  howCardTitle: {
    ...type.title,
    color: colors.textPrimary,
  },
  howPhaseBlock: {
    gap: spacing.xs,
  },
  whyGroup: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  whyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  whyHeaderLeft: {
    flexShrink: 1, minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  whyHeaderLabel: {
    flexShrink: 1,
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  whyBody: {
    paddingTop: spacing.xs,
    gap: spacing.sm,
  },
  whySection: {
    gap: spacing.sm,
  },
  whySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  whySectionIcon: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whySectionTitle: {
    flex: 1,
    fontSize: fontSize.sm,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  whySectionBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 21,
    paddingLeft: spacing.xxl,
  },
});

// CP-10 batch E (2026-07-10): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this file's four function-component scopes (NutritionTargetsScreen,
// NumericField, MacroCard, WhySection) so they can never drift out of step
// with each other or the frozen block. Pure layout keys (flex/gap/padding/
// width, no token) are correctly omitted -- there is nothing to unfreeze for
// them. Same pattern as AddCustomFoodScreen.js's buildLiveStyles (batch D).
//
// Every valence mapping here is preserved in MEANING, not just mechanically
// converted: floorBanner/heroFloorText/floor icon always read the
// success/protective token (never warning/error); warningBanner/warningText/
// perMealHint always read the warning/caution token; confidence keeps its
// existing high=success/medium=warning/low=error assignment via
// buildConfidenceColors(t) (module scope — lead ruling at the batch E
// review, buildMarkStyle precedent). macroBarFill's category hue (protein/carb/
// fat) and the WhySection per-topic icon colours are theme-neutral identity,
// not adherence or ED-gated valence (D3 comments in-file), so they convert
// mechanically like any other colour token, same as FoodInsightsScreen's
// colors.success target-met bar fill (batch E part 1).
function buildLiveStyles(t) {
  return {
    content: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    planReviewTitle: { fontSize: t.fontSize.lg, color: t.colors.textPrimary },
    planReviewLine: { ...t.type.body, color: t.colors.textSecondary },
    explainerRow: { borderColor: t.colors.border, backgroundColor: t.colors.surface },
    explainerRowText: { ...t.type.bodySm, color: t.colors.textPrimary },
    explainerTitle: { fontSize: t.fontSize.lg, color: t.colors.textPrimary },
    explainerHeading: { ...t.type.overline, color: t.colors.textMuted },
    explainerBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    eduCard: { borderLeftColor: t.colors.border },
    fastTitle: { fontSize: t.fontSize.lg, color: t.colors.textPrimary },
    fastSubtitle: { ...t.type.bodySm, color: t.colors.textSecondary },
    eduIconWrap: { backgroundColor: t.colors.primaryBg },
    eduTitle: { ...t.type.label, color: t.colors.textPrimary },
    eduBody: { ...t.type.captionTight, color: t.colors.textSecondary },
    pageSubtitle: { ...t.type.bodySm, color: t.colors.textMuted },
    fieldLabel: { ...t.type.label, color: t.colors.textSecondary },
    fieldHintKg: { ...t.type.caption, color: t.colors.textMuted },
    optional: { color: t.colors.textMuted },
    numInput: { ...t.type.body },
    goalCardActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    goalLabel: { ...t.type.label, color: t.colors.textPrimary },
    goalLabelActive: { color: t.colors.primary },
    goalDetail: { ...t.type.caption, color: t.colors.textMuted },
    goalDetailActive: { color: t.colors.primaryDim },
    consentText: { ...t.type.bodySm, color: t.colors.textSecondary },
    calcBtn: { backgroundColor: t.colors.primaryFill },
    calcBtnDisabled: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    calcBtnText: { ...t.type.title, color: t.colors.onPrimary },
    calcBtnTextDisabled: { color: t.colors.textDisabled },
    heroLabel: { ...t.type.label, color: t.colors.textSecondary },
    heroKcal: { ...t.type.num('display'), color: t.colors.textPrimary },
    heroRange: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    macroGrams: { fontSize: t.fontSize.xl, color: t.colors.textPrimary },
    macroLabel: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    macroPerKg: { ...t.type.caption, color: t.colors.textMuted },
    macroPercent: { ...t.type.caption, color: t.colors.textMuted },
    macroBarTrack: { backgroundColor: t.colors.surface3 },
    perMealHeading: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    perMealValue: { color: t.colors.textPrimary },
    perMealUnit: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    mealDot: { backgroundColor: t.colors.primaryFill },
    mealCountLabel: { ...t.type.caption, color: t.colors.textMuted },
    mealCountSectionLabel: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    mealCountSectionSub: { ...t.type.caption, color: t.colors.textMuted },
    mealCountChip: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    mealCountChipActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    mealCountChipText: { ...t.type.num('bodyStrong'), color: t.colors.textSecondary },
    mealCountChipTextActive: { color: t.colors.primary },
    mealCountRecDot: { backgroundColor: t.colors.primaryFill },
    mealCountRecCaption: { ...t.type.caption, color: t.colors.textMuted },
    mealCountRecCaptionDot: { color: t.colors.primary },
    mealCountRecButton: { borderColor: withAlpha(t.colors.primary, alpha.mid), backgroundColor: t.colors.surface2 },
    mealCountRecButtonText: { ...t.type.caption, color: t.colors.primary },
    perMealHint: { backgroundColor: t.colors.warningBg, borderColor: withAlpha(t.colors.warning, alpha.edge) },
    perMealHintText: { ...t.type.captionTight, color: t.colors.textSecondary },
    phaseTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    phaseDesc: { ...t.type.bodySm, color: t.colors.textSecondary },
    confidenceRow: { borderTopColor: t.colors.borderSubtle },
    confidenceText: { ...t.type.bodySm, color: t.colors.textSecondary },
    warningBanner: { backgroundColor: t.colors.warningBg, borderColor: withAlpha(t.colors.warning, alpha.edge) },
    warningText: { ...t.type.bodySm, color: t.colors.warning },
    floorBanner: { backgroundColor: t.colors.successBg, borderColor: withAlpha(t.colors.success, alpha.edge) },
    floorBannerText: { ...t.type.bodySm, color: t.colors.textSecondary },
    heroFloorText: { ...t.type.bodySm, color: t.colors.success },
    heroProvenance: { ...t.type.captionTight, color: t.colors.textMuted },
    easeNudge: { borderColor: withAlpha(t.colors.primary, alpha.strong), backgroundColor: t.colors.primaryBg },
    easeNudgeText: { fontSize: t.fontSize.sm, color: t.colors.primary },
    awarenessTitle: { fontSize: t.fontSize.md, color: t.colors.textPrimary },
    awarenessIntro: { ...t.type.bodySm, color: t.colors.textSecondary },
    awarenessNutrientName: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    awarenessNutrientBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    awarenessNutrientFoods: { ...t.type.bodySm, color: t.colors.textSecondary },
    awarenessFootnote: { ...t.type.captionTight, color: t.colors.textMuted },
    expandTitle: { ...t.type.label, color: t.colors.textSecondary },
    calcKey: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    calcValue: { ...t.type.label, color: t.colors.textPrimary },
    disclaimer: { ...t.type.captionTight, color: t.colors.textMuted, borderTopColor: t.colors.border },
    recalcBtn: { borderColor: withAlpha(t.colors.primary, alpha.mid) },
    recalcBtnText: { ...t.type.label, color: t.colors.primary },
    collapsedText: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    reconfigureBtn: { borderColor: withAlpha(t.colors.primary, alpha.mid) },
    reconfigureBtnText: { fontSize: t.fontSize.xs, color: t.colors.primary },
    approachNoteText: { ...t.type.captionTight, color: t.colors.textMuted },
    approachCardActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    approachCardLabel: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    approachCardLabelActive: { color: t.colors.primary },
    approachCardRange: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    approachCardRangeActive: { color: t.colors.primaryDim },
    recommendedBadge: { backgroundColor: withAlpha(t.colors.primary, alpha.tint) },
    recommendedBadgeText: { fontSize: t.fontSize.micro, color: t.colors.primary },
    customProteinLabel: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    customProteinInput: { ...t.type.body },
    customProteinUnit: { ...t.type.label, color: t.colors.textSecondary },
    howCardTitle: { ...t.type.title, color: t.colors.textPrimary },
    whyGroup: { borderTopColor: t.colors.borderSubtle },
    whyHeaderLabel: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    whySectionTitle: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    whySectionBody: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
  };
}
