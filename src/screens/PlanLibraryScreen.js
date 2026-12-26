import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import usePendingDeleteIds from '../hooks/usePendingDeleteIds';
import useReturnToTab from '../hooks/useReturnToTab';
import { View, StyleSheet, RefreshControl, useWindowDimensions } from 'react-native';
import Text from '../components/Text';
// E8 perf: the vertical plans list recycles via FlashList.
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import Press from '../components/Press';
import Type from '../components/Type';
import { Divider, PageHeader } from '../components/Page';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import { useFocusEffect } from '@react-navigation/native';

import { colors, spacing, type, circle, redesignTokens, panelSlice } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { getLibraryPlans, getPlanWorkoutCounts, getLibraryPlanExerciseRows, getActivePlan, getAllPlansForUser } from '../lib/database';
import { estimateWorkoutMinutes } from '../lib/planEngine';
import { styleKeyFromTags, styleLabelFor } from '../lib/exercise/stylePools';
import { seedRoutinesIfNeeded } from '../lib/seedRoutines';
import { planHeadingName, planEquipmentLabel } from '../lib/planDisplay';
import { planUnfitReason } from '../lib/planSchedule';
import {
  NO_FILTERS, LEVEL_OPTIONS, EQUIPMENT_FILTER_OPTIONS, dayOptions, matchesPlanFilters, filterToDrop, planSuitsParts,
} from '../lib/planLibraryFilters';
import ChipRow from '../components/ChipRow';
import { getPlanDays, planEquipmentAllows, scorePlanRecommendation } from '../lib/onboarding/freeStarter';
import { SkeletonCard } from '../components/Skeleton';
import SearchBar from '../components/SearchBar';
import Card from '../components/Card';
import { NavRow, NavGroup } from '../components/NavRow';
import ChoiceSheet from '../components/ChoiceSheet';
import SectionHeader from '../components/SectionHeader';
import EmptyState from '../components/EmptyState';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import BottomSheet from '../components/BottomSheet';

// ─── Collections ─────────────────────────────────────────────────────────────

// EL-12 (docs/exercise-library-expansion-2026-09-05/09-STYLE-PLANS.md
// section 4): order is meaningful here - All, Fits your limitations (when
// active), Featured, Kettlebell, Circuits, Minimal equipment, Dumbbells
// only, Bodyweight, Bands, Short sessions, Beginner, For women, For men,
// Bodybuilding divisions.
const COLLECTIONS = [
  { key: 'all',       label: 'All plans' },
  // CC28 (Amendment section 13): a COMPUTED collection - plans whose
  // contents pass the user's capability state. Only rendered while the
  // user actually has active constraints (see collectionsForUser below);
  // families appear in normal browse alongside everything else, never a
  // segregated shelf.
  { key: 'compatible', label: 'Fits your limitations' },
  { key: 'featured',   label: 'Featured' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'circuit',    label: 'Circuits' },
  { key: 'minimal',    label: 'Minimal equipment' },
  { key: 'dumbbell',   label: 'Dumbbells only' },
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'band',       label: 'Bands' },
  { key: 'short',      label: 'Short workouts' },
  { key: 'beginner',   label: 'Beginner' },
  { key: 'women',      label: 'For women' },
  { key: 'men',        label: 'For men' },
  { key: 'division',   label: 'Bodybuilding divisions' },
];

// ─── Divisions ────────────────────────────────────────────────────────────────

const DIVISIONS_MEN = [
  {
    key: 'mens_physique',
    label: "Men's Physique",
    desc: "Wide shoulders, lean midsection, board shorts. Upper-body focused.",
  },
  {
    key: 'classic_physique',
    label: 'Classic Physique',
    desc: "Balanced, old-school build: well-developed shoulders, full chest, and legs.",
  },
  {
    key: 'mens_bodybuilding',
    label: "Men's Bodybuilding",
    desc: "Maximum muscular development across every muscle group. Lots of sets each week.",
  },
];

const DIVISIONS_WOMEN = [
  {
    key: 'bikini',
    label: 'Bikini',
    desc: "Lean and athletic with rounded glutes. The division that focuses most on the glutes.",
  },
  {
    key: 'wellness',
    label: 'Wellness',
    desc: "Developed lower body, proportionally smaller upper body.",
  },
  {
    key: 'figure',
    label: 'Figure',
    desc: "Athletic and muscular: strong shoulders and back with proportional legs.",
  },
  {
    key: 'womens_physique',
    label: "Women's Physique",
    desc: "More muscle across every muscle group. Visible arms, back, and full legs.",
  },
  {
    key: 'womens_bodybuilding',
    label: "Women's Bodybuilding",
    desc: "Maximum female muscular development across every muscle group.",
  },
];

const ALL_DIVISIONS = [...DIVISIONS_MEN, ...DIVISIONS_WOMEN];

// ─── Quiz ─────────────────────────────────────────────────────────────────────

const QUIZ_STEPS = [
  {
    key: 'goal',
    question: 'What is your main goal?',
    options: [
      { key: 'build_muscle', label: 'Build muscle',         icon: 'barbell-outline' },
      { key: 'get_stronger', label: 'Get stronger',         icon: 'trending-up-outline' },
      { key: 'conditioning', label: 'Improve conditioning', icon: 'heart-outline' },
      { key: 'stage_prep',   label: 'Get on stage',         icon: 'trophy-outline' },
    ],
  },
  {
    key: 'equipment',
    question: 'What equipment do you have access to?',
    options: [
      { key: 'full_gym',   label: 'Full gym',              icon: 'fitness-outline' },
      { key: 'dumbbell',   label: 'Dumbbells only',        icon: 'barbell-outline' },
      // EL-12: mapped onto planEquipmentAllows' equipment:kettlebell /
      // equipment:band tags (09-STYLE-PLANS.md section 4), the same
      // shared filter every plan-recommendation quiz reads.
      { key: 'kettlebell', label: 'Kettlebells',           icon: 'barbell-outline' },
      { key: 'band',       label: 'Bands',                 icon: 'body-outline' },
      { key: 'bodyweight', label: 'Home / no equipment',   icon: 'home-outline' },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hasTag(plan, tag) {
  return plan.tags ? plan.tags.toLowerCase().includes(tag.toLowerCase()) : false;
}

// EL-12: session minutes and the implements a plan needs, both derived
// from the plan's own exercise rows (not tags) via the engine's own
// estimator (planEngine.estimateWorkoutMinutes), so the figure is honest
// about the plan's actual sets/rest rather than a guess from its name.
const EQUIPMENT_IMPLEMENT_LABELS = Object.freeze({
  barbell: 'Barbell', dumbbell: 'Dumbbells', cable: 'Cables', machine: 'Machines',
  smith: 'Smith machine', bodyweight: 'Bodyweight', band: 'Bands',
  suspension: 'Suspension trainer', kettlebell: 'Kettlebell', landmine: 'Landmine',
  carries: 'Carries', power: 'Platform', specialty: 'Specialty kit',
  medicine_ball: 'Medicine ball', sled: 'Sled', sandbag: 'Sandbag',
});

function computeLibraryPlanStats(rows) {
  const byPlan = new Map();
  for (const r of rows ?? []) {
    if (!r?.programmeId) continue;
    if (!byPlan.has(r.programmeId)) byPlan.set(r.programmeId, { byRoutine: new Map(), equipment: new Set() });
    const entry = byPlan.get(r.programmeId);
    if (!entry.byRoutine.has(r.routineId)) entry.byRoutine.set(r.routineId, []);
    entry.byRoutine.get(r.routineId).push({ sets: r.recommendedSets ?? 3, restSec: r.restSeconds ?? 90 });
    if (r.equipment) entry.equipment.add(r.equipment);
  }
  const out = new Map();
  for (const [planId, { byRoutine, equipment }] of byPlan) {
    const perRoutine = [...byRoutine.values()].map((exs) => estimateWorkoutMinutes(exs));
    const minutes = perRoutine.length
      ? Math.round(perRoutine.reduce((a, b) => a + b, 0) / perRoutine.length)
      : null;
    const implementsList = [...equipment].map((e) => EQUIPMENT_IMPLEMENT_LABELS[e] ?? null).filter(Boolean);
    out.set(planId, { minutes, implements: [...new Set(implementsList)], equipment: [...equipment] });
  }
  return out;
}

function matchesCollection(plan, key) {
  if (key === 'all') return true;
  if (key === 'featured') return hasTag(plan, 'featured');
  if (key === 'women') return hasTag(plan, 'gender:women');
  if (key === 'men') return hasTag(plan, 'gender:men');
  if (key === 'beginner') return plan.difficulty === 0 || hasTag(plan, 'beginner') || hasTag(plan, 'audience:beginner');
  if (key === 'dumbbell') return hasTag(plan, 'equipment:dumbbell');
  if (key === 'short') return hasTag(plan, 'short');
  if (key === 'division') return hasTag(plan, 'category:division');
  // EL-12: the style collections.
  if (key === 'kettlebell') return hasTag(plan, 'equipment:kettlebell');
  if (key === 'circuit') return hasTag(plan, 'circuit');
  if (key === 'bodyweight') return hasTag(plan, 'equipment:bodyweight');
  if (key === 'band') return hasTag(plan, 'equipment:band');
  // 09 section 4: any plan tagged home, or built for dumbbell / band /
  // suspension / kettlebell / bodyweight equipment.
  if (key === 'minimal') {
    return hasTag(plan, 'home')
      || hasTag(plan, 'equipment:dumbbell')
      || hasTag(plan, 'equipment:band')
      || hasTag(plan, 'equipment:suspension')
      || hasTag(plan, 'equipment:kettlebell')
      || hasTag(plan, 'equipment:bodyweight');
  }
  return false;
}

// T5: stable beginner-first partition for the default (non-quiz) plan list.
// Reuses the exact predicate the "Beginner" collection chip already matches
// on (difficulty 0, or a beginner/audience:beginner tag) so there is one
// definition of "beginner-appropriate" in this file, rather than a second,
// possibly-diverging one. Array.prototype.sort is required to be stable
// (ES2019+), so plans within each half keep their existing relative order
// (created_at ASC from getLibraryPlans).
function sortBeginnerFirst(list) {
  return [...list].sort((a, b) => {
    const aBeginner = matchesCollection(a, 'beginner') ? 0 : 1;
    const bBeginner = matchesCollection(b, 'beginner') ? 0 : 1;
    return aBeginner - bBeginner;
  });
}

// C5-P10-03 (D96): equipment is a hard FILTER, not a score bump.
//
// The scorer used to give a matching equipment tag +4, which a division
// plan cleared on goal alone (+5 for stage_prep), so a "Home / no
// equipment" user answering "Get on stage" was handed a five-day advanced
// full-gym division plan under the heading "Here's our suggestion". An
// emptied pool falls through to the screen's existing "No exact match
// found" branch.
//
// Campaign 24 Wave A (WAVE-A-FINDINGS.md DUPLICATION): the equipment filter
// and the goal/equipment scoring core used to be re-implemented by hand
// here (quizEquipmentAllows + an inline scorer), independently of the
// identically-shaped rules in freeStarter.js's starter quiz -- the same
// user answering equivalent questions in the starter flow and this quiz in
// the same session could get two different plans, and a future rule change
// was not guaranteed to reach both. Both quizzes now share
// freeStarter.planEquipmentAllows / scorePlanRecommendation; this quiz's
// only addition on top is `includeDivisions: true`, since unlike the
// starter quiz it weighs stage_prep/division plans.
//
// Exported for the C5-P10-03 pin: the equipment filter is a behavioural
// rule, not a copy one, so it is asserted against the real scorer (the same
// pattern YearOfLiftsScreen's card builders already use).
export function getQuizRecommendation(answers, plans) {
  const { equipment } = answers;
  if (!plans.length) return null;
  const performable = plans.filter(p => planEquipmentAllows(p, equipment));
  if (!performable.length) return null;

  const scored = performable.map(p => ({
    plan: p,
    score: scorePlanRecommendation(p, answers, { includeDivisions: true }),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.plan ?? null;
}

function getDivisionForPlan(plan) {
  for (const d of ALL_DIVISIONS) {
    if (hasTag(plan, `division:${d.key}`)) return d;
  }
  return null;
}

const DIFFICULTY_LABELS = ['Beginner', 'Intermediate', 'Advanced'];

// ─── Sub-components ───────────────────────────────────────────────────────────

// CP-10 batch G (2026-07-11): sibling function-component scope (not
// prop-drilled `live`/`t` from PlanLibraryScreen), so its own useTheme() call
// is cleaner than threading two extra props through. Same shared
// buildLiveStyles(t) as the parent screen.

// ─── Main Screen ──────────────────────────────────────────────────────────────

// F-16 REVISED point 3 (docs/final-certification-2026-09-05/07-FINDINGS.md):
// the collection keys another screen may open this library on. Validated
// against COLLECTIONS so a stale or mistyped param can never leave the
// browse showing an empty, unnamed filter.
const COLLECTION_KEYS = new Set(COLLECTIONS.map(c => c.key));

export default function PlanLibraryScreen({ navigation, route }) {
  // C9: opened across tabs (Consistency), Back returns to the tab the person came from.
  useReturnToTab(navigation, route);
  const narrowRow = useWindowDimensions().width < 400;
  // Round 3 (N-009): at large text a plan's name and its muted line wrap whole instead of ending in an ellipsis.
  const largeText = useStackAtLargeText();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
  })));
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // because this screen renders a plan list (FlashList) and a chip list
  // (FlatList).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  const [plans, setPlans] = useState([]);
  // CC28: { state, byPlan: Map<planId, verdict> } or null (no constraints /
  // read unavailable - browse is untouched then).
  const [compatibility, setCompatibility] = useState(null);
  // C9 closeout item 3: a copied published plan may contain exercises the
  // user has set aside. Both facts stand, so they choose.
  const [workoutCounts, setWorkoutCounts] = useState({});
  // EL-12 (09-STYLE-PLANS.md section 4): planId -> { minutes, implements }.
  // Best-effort - a read failure just leaves cards without this line,
  // same treatment as compatibility above.
  const [planStats, setPlanStats] = useState(new Map());
  const [query, setQuery] = useState('');
  // F-16 REVISED: `initialCollection` is the smallest additive route param
  // that lets Adjust training send someone straight to the style they are
  // already on ('kettlebell' | 'circuit' | 'band'). Anything unrecognised
  // falls back to the ordinary 'All plans' browse.
  const initialCollection = COLLECTION_KEYS.has(route?.params?.initialCollection)
    ? route.params.initialCollection
    : 'all';
  const [activeCollection, setActiveCollection] = useState(initialCollection);
  const [selectedDivision, setSelectedDivision] = useState(null);
  // LOC-1117 (ruling a, b): the collection and the division are each one plain row that opens a picker.
  const [collectionSheet, setCollectionSheet] = useState(false);
  const [divisionSheet, setDivisionSheet] = useState(false);
  // Days, level and equipment narrow whatever the collection or search shows; `filterSheet` is the one being chosen.
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filterSheet, setFilterSheet] = useState(null);
  // The frame's "Your plans": the active plan, then the plans used before.
  const [yourPlansRaw, setYourPlans] = useState({ active: null, previous: [] });
  // A plan archived from its page leaves this list at once (its Undo window is still open) and returns on Undo.
  const pendingIds = usePendingDeleteIds();
  const yourPlans = useMemo(() => ({ active: yourPlansRaw.active, previous: yourPlansRaw.previous.filter(p => !pendingIds.has(p.id)) }), [yourPlansRaw, pendingIds]);
  const pendingSeen = useRef(pendingIds);
  useEffect(() => {
    if (pendingSeen.current === pendingIds) return;
    pendingSeen.current = pendingIds;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIds]);
  const listRef = useRef(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // FF-004: distinguish a real load/init failure from a genuinely empty library
  // so the list can offer a retry instead of a misleading "No plans found".
  const [loadError, setLoadError] = useState(false);

  // Quiz state
  const [quizVisible, setQuizVisible] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  useFocusEffect(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCallback(() => { loadData(); }, []),
  );

  // Re-load when user.id becomes available, handles the case where the user
  // reaches this screen before the profile is ready, so seedRoutinesIfNeeded
  // was skipped on first mount.
  useEffect(() => {
    if (user?.id) loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function loadData() {
    try {
      if (user?.id) await seedRoutinesIfNeeded(user.id);
      const [lib, pwc] = await Promise.all([getLibraryPlans(), getPlanWorkoutCounts()]);
      setPlans(lib);
      setWorkoutCounts(pwc);
      if (user?.id) {
        try {
          const [active, all] = await Promise.all([getActivePlan(user.id), getAllPlansForUser(user.id)]);
          setYourPlans({ active: active || null, previous: (all || []).filter(p => !active || p.id !== active.id) });
        } catch (_) { setYourPlans({ active: null, previous: [] }); }
      }
      // CC28 (section 9.2.5): capability-computed compatibility for the
      // whole library in one read. Best-effort - without it the browse
      // renders exactly as before, no chips, no filter.
      try {
        // eslint-disable-next-line global-require
        const { loadCapabilityResolveState } = require('../lib/capability/resolve');
        // eslint-disable-next-line global-require
        const { computeLibraryCompatibility } = require('../lib/capability/planCompat');
        const capState = user?.id ? await loadCapabilityResolveState(user.id, {}) : null;
        if (capState && !capState.empty && !capState.unavailable) {
          setCompatibility({ state: capState, byPlan: await computeLibraryCompatibility(capState) });
        } else {
          setCompatibility(null);
        }
      } catch (_) { setCompatibility(null); }
      // EL-12: session minutes + implements, best-effort - a read failure
      // just leaves the card without this line, browse is unaffected.
      try {
        const rows = await getLibraryPlanExerciseRows();
        setPlanStats(computeLibraryPlanStats(rows));
      } catch (_) { setPlanStats(new Map()); }
      setLoadError(false);
    } catch (e) {
      // FF-004: a real init/storage failure must not masquerade as an empty
      // library. Flag it so the list renders a retryable failure surface.
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logWarn('PlanLibrary.load', e?.message ?? 'unknown'); } catch (_) {}
      setLoadError(true);
    } finally {
      setLoaded(true);
    }
  }

  // FF-004: retry a failed load.
  const handleRetry = useCallback(() => {
    setLoaded(false);
    setLoadError(false);
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // Quiz handlers
  function openQuiz() {
    setQuizStep(0);
    setQuizAnswers({});
    setQuizResult(null);
    setQuizVisible(true);
  }

  function handleQuizOption(stepKey, optionKey) {
    const newAnswers = { ...quizAnswers, [stepKey]: optionKey };
    setQuizAnswers(newAnswers);
    if (quizStep < QUIZ_STEPS.length - 1) {
      setQuizStep(s => s + 1);
    } else {
      const result = getQuizRecommendation(newAnswers, plans);
      setQuizResult(result);
      setQuizStep(QUIZ_STEPS.length);
    }
  }

  function dismissQuiz() {
    setQuizVisible(false);
    setQuizStep(0);
    setQuizAnswers({});
    setQuizResult(null);
  }

  // F-148: the quiz suggests, the preview decides. One commit path lives in the plan preview.
  function handleQuizOpenPlan() {
    setQuizVisible(false);
    if (quizResult) navigation.navigate('PlanDetail', { planId: quizResult.id, isLibrary: true });
  }

  function handleQuizBrowse() {
    setQuizVisible(false);
    setActiveCollection('all');
  }

  // Filter logic
  const queryLower = query.toLowerCase().trim();

  const shownPlans = plans.filter(p => {
    if (queryLower) {
      return [p.name, p.description, p.tags].filter(Boolean).join(' ').toLowerCase().includes(queryLower);
    }
    if (activeCollection === 'division' && selectedDivision) {
      return hasTag(p, `division:${selectedDivision}`);
    }
    // CC28: computed, never tagged - a plan is in "Fits your limitations"
    // exactly when every one of its exercises passes the user's live
    // capability state (section 9.2.5).
    if (activeCollection === 'compatible') {
      return compatibility?.byPlan?.get(p.id)?.fullyCompatible === true;
    }
    return matchesCollection(p, activeCollection);
  });

  const filteredPlans = shownPlans.filter(p => matchesPlanFilters(p, filters));
  const drop = filteredPlans.length === 0 ? filterToDrop(shownPlans, filters) : null;
  const filtering = Object.values(filters).some((v) => v != null);
  const dropHint = drop
    ? `Remove the ${drop.name} filter to see ${drop.count} ${drop.count === 1 ? 'plan' : 'plans'}.`
    : filtering && filteredPlans.length === 0 ? 'No plans match these filters together.' : null;
  const filterChips = [
    { key: 'days', label: 'Days', options: dayOptions(plans) },
    { key: 'level', label: 'Level', options: LEVEL_OPTIONS },
    { key: 'equipment', label: 'Equipment', options: EQUIPMENT_FILTER_OPTIONS },
  ];
  const openFilter = filterChips.find((f) => f.key === filterSheet) ?? null;

  // The computed collection only exists while there is a state to compute
  // against; everyone else sees the browse exactly as before.
  const visibleCollections = compatibility
    ? COLLECTIONS
    : COLLECTIONS.filter(c => c.key !== 'compatible');

  // T5: default to beginner-appropriate plans first, outside the quiz path
  // only. `quizResult` is the same "quiz answered this session" signal
  // showQuizBanner already keys off below; once it is set, the quiz has
  // given its own specific pick, so we leave the list in the order the
  // filters above produced rather than layering a generic reorder on top of
  // a targeted recommendation. Existing filters/collections are untouched,
  // this only reorders whatever they already produced.
  const filtered = quizResult ? filteredPlans : sortBeginnerFirst(filteredPlans);
  // Design round 4 (2026-12-20, Z-018): the seed names differ only by their "3×/Week" suffix, which the heading strips, so two
  // rows read "Push Pull Legs". A name that repeats in the list gets its days in brackets; a unique name is untouched.
  const repeatedNames = new Set();
  {
    const seen = new Set();
    for (const p of filtered) {
      const n = planHeadingName(p.name);
      if (seen.has(n)) repeatedNames.add(n);
      seen.add(n);
    }
  }
  const rowName = (p) => {
    const n = planHeadingName(p.name);
    const d = repeatedNames.has(n) ? getPlanDays(p) : null;
    return d != null ? `${n} (${d} days)` : n;
  };

  const showQuizBanner = !queryLower && activeCollection === 'all' && !quizResult;
  const showDivisionRow = !queryLower && activeCollection === 'division';
  const showYourPlans = !queryLower && activeCollection === 'all' && (yourPlans.active || yourPlans.previous.length > 0);
  const activeCollectionLabel = COLLECTIONS.find(c => c.key === activeCollection)?.label ?? 'All plans';
  const selectedDivisionLabel = ALL_DIVISIONS.find(d => d.key === selectedDivision)?.label ?? 'All divisions';

  // ─── Render ──────────────────────────────────────────────────────────────────


  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Plan library" /></PageHeader>

      <View style={[styles.filterPanel, live.filterPanel]}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search plans"
          hairline
          style={styles.searchRow}
        />
        {/* Design audit 2026-12-19 (#48): the filter rows sit in one panel inside the gutter; the old rule under them
            ran from the screen's edge. */}
        <NavGroup>
        <NavRow
          first
          label="Collections"
          sub={activeCollectionLabel}
          onPress={() => setCollectionSheet(true)}
          accessibilityLabel={`Collections: ${activeCollectionLabel}. Opens the list of collections`}
        />
        {showDivisionRow ? (
          <NavRow
            label="Division"
            sub={selectedDivisionLabel}
            onPress={() => setDivisionSheet(true)}
            accessibilityLabel={`Division: ${selectedDivisionLabel}. Opens the list of divisions`}
          />
        ) : null}
        </NavGroup>
        <ChipRow
          multi
          accessibilityLabel="Plan filters"
          options={filterChips.map((f) => {
            const chosen = f.options.find((o) => o.key === filters[f.key]);
            return {
              value: f.key,
              label: chosen ? chosen.label : f.label,
              accessibilityLabel: `${f.label} filter: ${chosen ? chosen.label : 'any'}. Opens the choices`,
            };
          })}
          value={Object.keys(filters).filter((k) => filters[k] != null)}
          onChange={setFilterSheet}
        />
      </View>

      <View style={[styles.listBand, live.listBand]}>
        {/* Plans list */}
        <FlashList
        ref={listRef}
        // Dragging the results puts the keyboard away (owner report 22 Dec 2026: a search keyboard never left the screen).
        keyboardDismissMode="on-drag"
        data={filtered}
        keyExtractor={p => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />}
        contentContainerStyle={[styles.listContent, live.listContent]}
        ListHeaderComponent={
          <>
            {/* The approved plain row (LOC-1117, R228/R233): no card, no icon disc; the whole row opens the quiz. */}
            {showQuizBanner ? (
            <NavGroup>
              <NavRow
                first
                label="Not sure where to start?"
                sub="Answer two quick questions and your coach will point you to the right plan."
                onPress={openQuiz}
                accessibilityLabel="Not sure where to start? Answer two quick questions for a plan suggestion"
              />
            </NavGroup>
            ) : null}
            {showYourPlans ? (
              <>
                <SectionHeader title="Your plans" style={styles.sectionGap} />
                <NavGroup style={styles.panelUnderHead}>
                  {[yourPlans.active, ...yourPlans.previous].filter(Boolean).map((p, i) => (
                    <NavRow
                      key={`mine-${p.id}`}
                      first={i === 0}
                      label={planHeadingName(p.name)}
                      sub={yourPlans.active && p.id === yourPlans.active.id ? 'Active' : 'Previous'}
                      onPress={() => navigation.navigate('PlanDetail', { planId: p.id, isLibrary: false })}
                    />
                  ))}
                </NavGroup>
                {/* Design pass round 3: 12 dp from the heading to its panel, as under "Your plans" (it sat on the panel). */}
                <SectionHeader title="Library" style={[styles.sectionGap, styles.headingOverPanel]} />
              </>
            ) : null}
          </>
        }
        ListEmptyComponent={
          loadError ? (
            <View style={styles.listEmptyWrap}>
              <EmptyState
                icon="cloud-offline-outline"
                title="Could not load plans"
                text="Could not load the plan library."
                actionLabel="Try again"
                onAction={handleRetry}
              />
            </View>
          ) : !loaded ? (
            <View style={styles.skeletonWrap}>
              <SkeletonCard height={96} />
              <SkeletonCard height={96} />
              <SkeletonCard height={96} />
            </View>
          ) : (
            <View style={styles.listEmptyWrap}>
              <EmptyState
                icon="library-outline"
                title="No plans found"
                text={queryLower && !dropHint
                  ? 'Try a different search term.'
                  : dropHint ?? (activeCollection === 'division' && selectedDivision
                    ? 'No plans for this division yet.'
                    : 'No plans match this filter yet.')}
                actionLabel={drop ? `Remove ${drop.name} filter` : filtering ? 'Remove all filters' : undefined}
                onAction={drop ? () => setFilters((f) => ({ ...f, [drop.key]: null }))
                  : filtering ? () => setFilters(NO_FILTERS) : undefined}
              />
            </View>
          )
        }
        renderItem={({ item: plan, index }) => {
          const division = getDivisionForPlan(plan);
          const isWomen = hasTag(plan, 'gender:women');
          const isMen = hasTag(plan, 'gender:men');
          const wc = workoutCounts[plan.id];
          // C5-P10-02 (D96): days per week was never stated in the library.
          // The card's meta line is a workout count, and planHeadingName
          // strips the "3×/Week" suffix the seed name carries, so the one
          // place the frequency appeared was removed for display. The
          // days:N tag and getPlanDays() already exist; this renders them
          // in the wording FreeStarter already ships.
          const days = getPlanDays(plan);
          const equipmentLabel = planEquipmentLabel(plan);
          // EL-12: the style badge (Kettlebell/Circuit) and the honest,
          // exercise-derived session length. equipmentLabel above (tag-
          // derived) already names the implements a style plan needs -
          // every kettlebell/circuit template's equipment:* tag matches
          // its content exactly, so a second "implements" line would only
          // repeat it.
          const styleKey = styleKeyFromTags(plan.tags);
          const styleLabel = styleKey ? styleLabelFor(styleKey) : null;
          const sessionMinutes = planStats.get(plan.id)?.minutes ?? null;
          // A plan beyond the person's chosen days or kit stays listed and openable, greyed, with the reason.
          const unfit = planUnfitReason(plan, planStats.get(plan.id)?.equipment, userProfile);

          return (
            // LOC-918 piece 7b: the list is ONE grey panel with hairline-divided rows (the approved Train form),
            // not a card per plan. The list is virtualised, so each row draws its own slice of the panel: the
            // first rounds the top, the last the bottom, and a hairline sits between neighbours.
            <View
              style={[
                styles.planRow,
                { backgroundColor: t.colors.surface },
                index === 0 && styles.planRowFirst,
                index === filtered.length - 1 && styles.planRowLast,
              ]}
            >
              {index > 0 ? <Divider /> : null}
              <Press
                style={styles.planCardMain}
                onPress={() => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: true })}
                label={[
                  rowName(plan),
                  unfit,
                  styleLabel ? `${styleLabel} style` : null,
                  plan.difficulty != null ? (DIFFICULTY_LABELS[plan.difficulty] ?? 'Intermediate') : null,
                  equipmentLabel,
                  days != null ? `${days} days a week` : null,
                  wc ? `${wc} workout${wc !== 1 ? 's' : ''}` : null,
                  sessionMinutes != null ? `around ${sessionMinutes} minutes a workout` : null,
                ].filter(Boolean).join(', ')}
                accessibilityHint="Opens plan preview"
              >
                {/* Design round 2 (2026-12-19, W-012/R7): the row is the name, ONE muted line and the chevron. The line leads
                    with CC28's compatibility fact when there is one, then days, minutes, difficulty and the plan's kind. */}
                <View style={styles.planRowBody}>
                  <View style={styles.planRowText}>
                    <Type role="label" tone={unfit ? 'muted' : undefined} numberOfLines={largeText ? undefined : 2}>{rowName(plan)}</Type>
                    {unfit ? <Type role="detail" tone="muted" testID="plan-unfit-reason">{unfit}</Type> : (() => {
                      const fit = compatibility?.byPlan?.get(plan.id);
                      // Design round 3 (2026-12-20, X-007): ONE sub line. The plan's kind (division, style, "For men")
                      // is dropped when the name already says it ("Bikini" under "Bikini Competition"), and the line
                      // sheds its last parts rather than wrapping to a third line on a narrow phone; the spoken label
                      // above still names everything.
                      const nameWords = planHeadingName(plan.name).toLowerCase();
                      const kind = styleLabel
                        ? styleLabel.charAt(0).toUpperCase() + styleLabel.slice(1)
                        : (division ? division.label : (isWomen ? 'For women' : (isMen ? 'For men' : null)));
                      const kindRepeats = !!kind && kind.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && w !== 'for')
                        .some((w) => nameWords.includes(w));
                      const parts = [
                        fit?.fullyCompatible === true ? 'Fits your limitations' : null,
                        fit && !fit.fullyCompatible ? `${fit.conflicts.length + fit.unknowns.length} to swap` : null,
                        // Who it suits, from the plan's own level, days, length and kit.
                        ...planSuitsParts(plan, { minutes: sessionMinutes, short: narrowRow }),
                        // The kind is one unbreakable phrase, so a wrap never leaves "For" at the line's end and "women" alone under it.
                        kind && !kindRepeats ? kind.replace(/ /g, '\u00a0') : null,
                      ].filter(Boolean);
                      // Round 8 (V8-006, 2026-12-20): the line keeps every part, the plan's kind included, and wraps to a second line when it must,
                      // rather than cutting the kind with an ellipsis (412) or dropping it (360).
                      return parts.length ? <Type role="detail" tone="muted" numberOfLines={largeText ? undefined : 2}>{parts.join(' · ')}</Type> : null;
                    })()}
                  </View>
                  <Icon name="chevron" role="inline" color={t.colors.textMuted} />
                </View>
              </Press>
            </View>
          );
        }}
        />
      </View>

      <ChoiceSheet
        visible={collectionSheet}
        onClose={() => setCollectionSheet(false)}
        title="Collections"
        options={visibleCollections}
        selectedKey={activeCollection}
        onSelect={(key) => {
          setActiveCollection(key);
          if (key !== 'division') setSelectedDivision(null);
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
          setCollectionSheet(false);
        }}
      />
      <ChoiceSheet
        visible={openFilter != null}
        onClose={() => setFilterSheet(null)}
        title={openFilter?.label ?? 'Filter'}
        options={openFilter ? [{ key: 'any', label: 'Any' }, ...openFilter.options] : []}
        selectedKey={openFilter ? filters[openFilter.key] ?? 'any' : null}
        onSelect={(key) => {
          setFilters((f) => ({ ...f, [filterSheet]: key === 'any' ? null : key }));
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
          setFilterSheet(null);
        }}
      />
      <ChoiceSheet
        visible={divisionSheet}
        onClose={() => setDivisionSheet(false)}
        title="Divisions"
        options={[{ key: 'all', label: 'All divisions' }, ...DIVISIONS_MEN.map(d => ({ key: d.key, label: d.label, group: "Men's divisions" })), ...DIVISIONS_WOMEN.map(d => ({ key: d.key, label: d.label, group: "Women's divisions" }))]}
        selectedKey={selectedDivision || 'all'}
        onSelect={(key) => { setSelectedDivision(key === 'all' ? null : key); setDivisionSheet(false); }}
      />

      {/* Quiz modal.
          D36a (item 17 modal tails, 2026-07-10): migrated off a hand-rolled
          Modal onto the shared BottomSheet chrome. Fixes a genuine inset bug
          (quizSheet's paddingBottom was a fixed token with no safe-area
          inset) alongside the migration; BottomSheet now owns the backdrop,
          drag handle and bottom-inset padding. */}
      <BottomSheet visible={quizVisible} onClose={dismissQuiz} accessibilityLabel="Plan quiz">
            {quizStep < QUIZ_STEPS.length ? (
              // Question step
              <>
                <View
                  style={styles.quizProgress}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  {QUIZ_STEPS.map((_, i) => (
                    <View
                      key={i}
                      style={[styles.quizDot, live.quizDot, i <= quizStep && [styles.quizDotActive, live.quizDotActive]]}
                    />
                  ))}
                </View>
                <Type role="section" style={styles.quizQuestion}>{QUIZ_STEPS[quizStep].question}</Type>
                <View style={styles.quizOptions}>
                  {QUIZ_STEPS[quizStep].options.map(opt => (
                    <Card
                      key={opt.key}
                      surface="surface2"
                      radius="md"
                      padding="md"
                      style={styles.quizOption}
                      onPress={() => handleQuizOption(QUIZ_STEPS[quizStep].key, opt.key)}
                      accessibilityLabel={opt.label}
                    >
                      {opt.icon && (
                        <View style={styles.quizOptionIcon}>
                          <Icon name={opt.icon} role="row" color={t.colors.primary} />
                        </View>
                      )}
                      <Type role="label" style={styles.quizOptionText}>{opt.label}</Type>
                      <Icon name="chevron-forward" role="inline" color={t.colors.textMuted} />
                    </Card>
                  ))}
                </View>
                <Press style={styles.quizSkip} onPress={dismissQuiz} label="Skip and browse all plans">
                  <Type role="detail" tone="muted">Skip and browse all plans</Type>
                </Press>
              </>
            ) : quizResult ? (
              // Result step
              <>
                <View style={styles.quizResultIcon}>
                  <Icon name="checkmark-circle" role="feature" color={t.colors.primary} />
                </View>
                <Type role="section" style={styles.quizResultTitle}>Here is your coach's suggestion</Type>
                <Card surface="surface2" style={styles.quizResultCard}>
                  <Text style={[styles.quizResultName, live.quizResultName]}>{quizResult.name}</Text>
                  {quizResult.description ? (
                    <Text style={[styles.quizResultDesc, live.quizResultDesc]} numberOfLines={3}>{quizResult.description}</Text>
                  ) : null}
                  {/* C5-P10-02/04 (D96): the suggestion states what it asks
                      of you (equipment, days a week) before it is added. */}
                  <Type role="detail" tone="muted">
                    {[
                      quizResult.difficulty != null
                        ? (DIFFICULTY_LABELS[quizResult.difficulty] ?? 'Intermediate')
                        : null,
                      planEquipmentLabel(quizResult),
                      getPlanDays(quizResult) != null ? `${getPlanDays(quizResult)} days a week` : null,
                      workoutCounts[quizResult.id] ? `${workoutCounts[quizResult.id]} workouts` : null,
                    ].filter(Boolean).join(' · ')}
                  </Type>
                </Card>
                <Button
                  title="See this plan"
                  onPress={handleQuizOpenPlan}
                  accessibilityLabel={`See ${quizResult.name}`}
                />
                <View style={styles.quizSkip}>
                  <Button
                    variant="tertiary"
                    size="sm"
                    fullWidth={false}
                    trailingIcon="chevron-forward"
                    title="Browse all plans instead"
                    onPress={handleQuizBrowse}
                    accessibilityLabel="Browse all plans instead"
                  />
                </View>
              </>
            ) : (
              // No result
              <>
                <Type role="section" style={styles.quizResultTitle}>No exact match found</Type>
                <Text style={[styles.quizResultDesc, live.quizResultDesc]}>Browse all the plans below to find one that suits you.</Text>
                <Button
                  title="Browse all plans"
                  variant="secondary"
                  onPress={handleQuizBrowse}
                />
              </>
            )}
      </BottomSheet>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },

  filterPanel: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  searchRow: {
    margin: 0,
  },

  // Plan list
  listBand: { flex: 1, backgroundColor: colors.background },
  listContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  // The section gap Train draws between its sections (PlansScreen content gap): spacing.lg above each heading.
  // The full section gap (redesign space.xl) above "Your plans" and "Library".
  sectionGap: { marginTop: redesignTokens.space.xl },
  panelUnderHead: { marginTop: redesignTokens.space.headingGap },
  // The Library heading ends the list header, so its gap to the panel (the list's first row) is its own bottom margin.
  headingOverPanel: { marginBottom: redesignTokens.space.headingGap },
  listEmptyWrap: {
    minHeight: 340,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },

  // Quiz banner. Card owns background/radius/padding/border here.

  // Plan card. Card owns background/radius/border; overflow clips the
  // footer's top border to the rounded corner.
  // Design audit 2026-12-19 (#49, #50): the rows draw the one filled panel the comment above promises (r12, 16 inset).
  planRow: { ...panelSlice.side, paddingHorizontal: redesignTokens.space.lg },
  planRowFirst: { ...panelSlice.first, borderTopLeftRadius: redesignTokens.round.panel, borderTopRightRadius: redesignTokens.round.panel },
  planRowLast: { ...panelSlice.last, borderBottomLeftRadius: redesignTokens.round.panel, borderBottomRightRadius: redesignTokens.round.panel },
  planCardMain: { paddingVertical: spacing.md },
  planRowBody: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planRowText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  planCardTopRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },

  skeletonWrap: { gap: spacing.md },

  // Quiz modal. BottomSheet supplies the backdrop, panel chrome and drag
  // handle now (D36a migration) -- only the content-level styles remain.
  quizProgress: {
    flexDirection: 'row', gap: spacing.sm, alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  quizDot: {
    width: 8, height: 8, borderRadius: circle(8),
    backgroundColor: colors.border,
  },
  quizDotActive: { backgroundColor: colors.primary },
  quizQuestion: {
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  quizOptions: { gap: spacing.sm },
  // Card owns background/radius/padding/border here.
  quizOption: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  quizOptionIcon: { marginRight: spacing.md },
  quizOptionText: { flex: 1 },
  quizSkip: { alignSelf: 'center', paddingVertical: spacing.sm },

  // Quiz result
  quizResultIcon: { alignSelf: 'center', marginBottom: spacing.xs },
  quizResultTitle: {
    textAlign: 'center',
  },
  // Card owns background/radius/padding/border here.
  quizResultCard: {
    gap: spacing.sm,
  },
  quizResultName: { ...type.bodyStrong, color: colors.textPrimary },
  quizResultDesc: { ...type.bodySm, color: colors.textSecondary },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen (and its sibling PlanBadge/DivisionGrid components) carries no
// static island under a live theme toggle. Pure layout keys (flex/gap/
// padding/width/borderWidth, no token) are correctly omitted -- there is
// nothing to unfreeze for them. Same pattern as WorkoutSummaryScreen.js's
// buildLiveStyles.
function buildLiveStyles(t) {
  return {
    listContent: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    filterPanel: { paddingHorizontal: t.screenPadding, backgroundColor: t.colors.background },
    listBand: { backgroundColor: t.colors.background },
    quizDot: { backgroundColor: t.colors.border },
    quizDotActive: { backgroundColor: t.colors.primary },
    quizResultName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    quizResultDesc: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
