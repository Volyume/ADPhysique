/**
 * goalPhaseSave.js -- the ONE producer of "the person changed their phase":
 * the profile's phase fields, the phase clock, the deficit start date and the
 * recalculated calorie and protein targets.
 *
 * F-141 (owner decision 11 Dec 2026, LOC-1206): "switch to 5 days and cut" is
 * one flow. The phase is saved from Adjust training plan (after the plan
 * rebuild succeeds) AND from "Update goal and phase" on the Coach tab, so the
 * save was lifted out of ProGoalSetupScreen.runSave, unchanged, and both
 * screens call it. Nothing in the calculation moved: it still goes through
 * buildNutritionEngineInputs, resolveEffectiveMaintenanceForUser and
 * calculateNutritionTargets, so every calorie floor, the FFM floor and the
 * rapid-loss gate in nutritionEngine apply exactly as before, on both paths.
 *
 * `notify(message, opts)` shows the screen's own toast. `saveLocalProfile` is
 * the store's writer. Returns what the Coach screen's change summary needs.
 *
 * @returns {Promise<{updatedProfile: object, previousProfile: object, previousTargets: object|null, nextTargets: object|null}>}
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { phaseToCoachingKey, phaseToNutritionKey, buildNutritionEngineInputs } from './coachingGoals';
import { calculateNutritionTargets, PROTEIN_APPROACHES, ADVANCED_PROTEIN_GOALS } from './nutritionEngine';
import { resolveEffectiveMaintenanceForUser } from './effectiveMaintenanceService';
import {
  saveNutritionTargets, getNutritionTargets, getMorningWeightsLast14Days,
  getLatestBodyComposition, getUserBodyProfile,
} from './database';
import { ageYearsFromDateOfBirth } from './profileAge';
import { computeEWMA } from './weeklyCoach';
import { isCoachingSetUp } from './coachingSetup';

const NUTRITION_KEY = '@volyume_nutrition_targets';

// Phases that represent a calorie deficit, used to track when the deficit began.
const DEFICIT_PHASES = ['cut'];

// Lazy, per the convention for lib modules that need the store (import cycles).
function getStoreState() {
  // eslint-disable-next-line global-require
  return require('../store/useAppStore').default.getState();
}

/**
 * The protein approach the person has now, for a caller that changes only the phase.
 * The saved nutrition_targets row is the live truth every consumer reads (D94), then
 * the profile's mirror, then the default for the category (the Coach form's own order).
 */
export async function currentProteinApproach(userId, profile) {
  try {
    const t = userId ? await getNutritionTargets(userId) : null;
    const saved = t?.proteinApproach ?? t?.protein_approach;
    if (saved && PROTEIN_APPROACHES[saved]) return saved;
  } catch (_) { /* the profile's value stands */ }
  return profile?.proteinApproach
    ?? (ADVANCED_PROTEIN_GOALS.includes(profile?.trainingGoal) ? 'advanced' : 'optimised');
}

/**
 * The route params of the "What changed" summary after a phase save. One builder for both
 * surfaces (Update goal and phase, and Adjust training plan's goal-only save), so the summary
 * a person sees cannot differ by where they changed the goal.
 */
export function goalChangeSummaryParams({ previousProfile, previousTargets, nextTargets, selectedPhase, proteinApproach }) {
  return {
    previous: {
      goal: previousProfile.goal,
      phase: previousProfile.phase,
      approach: previousProfile.approach,
      kcal: previousTargets?.targetKcal ?? null,
      protein: previousTargets?.proteinG ?? null,
      carbs: previousTargets?.carbsG ?? null,
      fat: previousTargets?.fatG ?? null,
    },
    next: {
      goal: previousProfile.goal,
      phase: selectedPhase,
      approach: proteinApproach,
      kcal: nextTargets?.targetKcal ?? null,
      protein: nextTargets?.proteinG ?? null,
      carbs: nextTargets?.carbsG ?? null,
      fat: nextTargets?.fatG ?? null,
    },
    planRerolled: false,
    planKeptReason: 'training_on_train',
  };
}

export async function saveGoalPhase({
  user, userProfile, selectedPhase, proteinApproach, saveLocalProfile, notify,
}) {
    // A person whose coaching is not set up (quick start) has no required baseline, and goal and
    // phase write nutrition targets (coachingSetup.js: targets stay closed while deferred). The
    // screens close the field, and this is the producer, so no caller can write targets past it.
    if (!isCoachingSetUp(userProfile) || !isCoachingSetUp(getStoreState().userProfile)) {
      throw Object.assign(new Error('coaching not set up'), { code: 'coaching_deferred' });
    }
    const goalPhase = phaseToCoachingKey(selectedPhase);

    // Capture the previous state for the change-summary screen.
    // Review B finding 4: the picker seeds from the saved targets row
    // (the live truth every consumer reads), so the change summary's
    // "previous" must read the same source or it reports a protein
    // change the user never made. Profile mirror stays the fallback.
    let previousApproach = userProfile?.proteinApproach ?? null;
    try {
      const prevTargets = await getNutritionTargets(user?.id);
      const savedApproach = prevTargets?.proteinApproach ?? prevTargets?.protein_approach;
      if (savedApproach && PROTEIN_APPROACHES[savedApproach]) previousApproach = savedApproach;
    } catch (_) { /* profile fallback stands */ }
    const previousProfile = {
      goal: userProfile?.trainingGoal ?? null,
      phase: userProfile?.trainingPhase ?? null,
      approach: previousApproach,
    };
    let previousTargets = null;
    try {
      const raw = await AsyncStorage.getItem(NUTRITION_KEY);
      if (raw) previousTargets = JSON.parse(raw);
    } catch (_) {}

    // Determine whether we're entering, staying in, or leaving a deficit phase.
    const wasInDeficit = DEFICIT_PHASES.includes(userProfile?.trainingPhase);
    const isNowInDeficit = DEFICIT_PHASES.includes(selectedPhase);

    let goalStartDate = userProfile?.goalStartDate ?? null;
    if (isNowInDeficit && !wasInDeficit) {
      // Entering a deficit phase, record the start date.
      goalStartDate = new Date().toISOString();
    } else if (!isNowInDeficit) {
      // Leaving a deficit phase (bulk, maintain, recomp), clear the date.
      goalStartDate = null;
    }
    // If staying in a deficit phase, preserve the existing start date.

    // Proposal 10 (F1, F2): built on the LATEST saved profile, not the render's
    // copy, and carrying only the fields this screen owns (phase, protein,
    // start date). Training fields belong to Adjust training plan, so a form
    // left open can never write an older days or equipment value back.
    const updatedProfile = {
      ...(getStoreState().userProfile || userProfile || {}),
      trainingPhase: selectedPhase,
      goalPhase,
      // nutrition goal key, kept in step with the phase so surfaces reading
      // userProfile.goal (Nutrition Targets summary) match the saved calories.
      goal: phaseToNutritionKey(selectedPhase),
      // C6 Phase 1 seam 4 (D97): the phase clock. Reset ONLY when the phase
      // genuinely changes, so a protein or show-date save never touches it.
      ...(selectedPhase !== userProfile?.trainingPhase
        ? { phaseStartedAt: Date.now() }
        : {}),
      proteinApproach,
      goalStartDate,
    };

    // Recalculate nutrition. Pulls userProfile from the store to make sure we
    // pick up any changes (e.g. weight logged from BodyMetrics) since this
    // screen mounted. Uses sensible fallbacks for any missing field so a
    // partially-set profile still gets its kcal / protein targets refreshed
    // on goal change, the previous behaviour silently skipped recalc when
    // any of weightKg/heightCm/age/sex was missing, which left the
    // Nutrition widget on Athlete Hub showing stale values.
    const { userProfile: latestProfile } = getStoreState();
    const wp = latestProfile || userProfile || {};
    const canonicalBodyProfile = user?.id
      ? await getUserBodyProfile(user.id).catch(() => null)
      : null;

    // The profile's weightKg is the enrolment-day reading and never
    // updates as the user logs morning weights. For nutrition target
    // recalculation we want the LATEST reading (or the smoothed
    // 7-day trend) so the calorie / protein targets track the user's
    // actual current body weight. Fall back to the profile value if
    // there's no morning-weight history.
    let latestWeightKg = wp.weightKg;
    try {
      if (user?.id) {
        const weights = await getMorningWeightsLast14Days(user.id);
        if (weights?.length) {
          const ewma = computeEWMA(weights);
          latestWeightKg = ewma[ewma.length - 1]?.ewmaKg ?? weights[weights.length - 1]?.weightKg ?? wp.weightKg;
        }
      }
    } catch (_) {}

    // C5-P5-02 (D96): no invented biology. This block used to substitute
    // 80kg / 175cm / 28y and default a missing sex to MALE, which computed
    // and PERSISTED nutrition targets from a fabricated body - and hid the
    // exact enforcement gap buildNutritionEngineInputs' sexMissing guard
    // exists to catch (sex is a REQUIRED blocking field, founder
    // 2026-07-01, and drives the sacred calorie floor). When any required
    // field is missing the recalculation is SKIPPED - the stored targets
    // stay (stale-but-real beats fabricated) - and the user is told where
    // to complete the profile instead of being silently defaulted.
    const hasWeight = typeof latestWeightKg === 'number' && latestWeightKg > 0;
    const currentAge = canonicalBodyProfile?.dateOfBirth
      ? ageYearsFromDateOfBirth(canonicalBodyProfile.dateOfBirth)
      : wp.age;
    const currentHeight = canonicalBodyProfile?.heightCm ?? wp.heightCm;
    const currentSex = canonicalBodyProfile?.sex ?? wp.sex;
    const hasHeight = typeof currentHeight === 'number' && currentHeight > 0;
    const hasAge    = typeof currentAge === 'number' && currentAge > 0;
    const hasSex    = currentSex === 'male' || currentSex === 'female';
    const biologyComplete = hasWeight && hasHeight && hasAge && hasSex;
    const safeWeightKg = latestWeightKg;
    const safeHeightCm = currentHeight;
    const safeAge      = currentAge;
    const safeSex      = currentSex;

    // Body composition for the BMR formula. Prefer the profile (what onboarding
    // stored), and for users who onboarded before the profile carried body fat,
    // fall back to the most recent logged reading. Passing both the percentage
    // AND the source is what keeps this calc on the Katch-McArdle path that
    // onboarding used, instead of silently dropping to Mifflin.
    let bodyFatPct    = (typeof wp.bodyFatPct === 'number' && wp.bodyFatPct > 0) ? wp.bodyFatPct : null;
    let bodyFatSource = wp.bodyFatSource ?? null;
    if (bodyFatPct == null && user?.id) {
      try {
        const comp = await getLatestBodyComposition(user.id);
        if (comp && typeof comp.bodyFatPercent === 'number') {
          bodyFatPct    = comp.bodyFatPercent;
          bodyFatSource = comp.bodyFatSource ?? null;
        }
      } catch (_) {}
    }

    // Also persist the latest weight back into the profile so other
    // surfaces that read userProfile.weightKg (BodyMetrics summary,
    // BMR readout, etc) see the current value instead of the stale
    // enrolment-day reading.
    if (latestWeightKg && latestWeightKg !== wp.weightKg) {
      try {
        if (user?.id && typeof saveLocalProfile === 'function') {
          await saveLocalProfile(user.id, { ...wp, weightKg: latestWeightKg });
        }
      } catch (_) {}
    }

    let nextTargets = null;
    try {
      if (!biologyComplete) {
        // Stale-but-real beats fabricated: the stored targets stay and the
        // user is told where to complete the profile. The goal save itself
        // proceeds; only the nutrition recalculation is withheld.
        notify('Goal saved, but calorie targets were not updated. Complete sex, age and height in your profile, then open Nutrition targets to refresh', { variant: 'warning', duration: 5000 });
        throw Object.assign(new Error('profile biology incomplete'), { _handled: true });
      }
      const engineInputs = buildNutritionEngineInputs({
        sex: safeSex,
        age: safeAge,
        heightCm: safeHeightCm,
        weightKg: safeWeightKg,
        bodyFatPct,
        bodyFatSource,
        // Days and experience are set on Adjust training plan; this save is
        // where the targets pick up whatever was saved there.
        daysPerWeek: wp.daysPerWeek ?? 4,
        trainingPhase: selectedPhase,
        trainingGoal: wp.trainingGoal ?? null,
        proteinApproach,
        experience: wp.experience ?? 'intermediate',
      });
      const authority = await resolveEffectiveMaintenanceForUser(user.id, {
        ...engineInputs,
        dateOfBirth: canonicalBodyProfile?.dateOfBirth ?? null,
      });
      const calculatedTargets = calculateNutritionTargets({
        ...engineInputs,
        effectiveMaintenanceResidualKcal: authority.resolved.appliedResidualKcal,
      });
      nextTargets = { ...calculatedTargets, maintenanceAuthority: authority.resolved };
      await AsyncStorage.setItem(NUTRITION_KEY, JSON.stringify(nextTargets));
      if (user?.id) {
        await saveNutritionTargets(user.id, nextTargets);
      }
    } catch (_e) {
      // Don't block the goal save if the recalc fails. Surface to the user
      // so they know targets weren't updated this time. The incomplete-
      // biology skip above already showed its own specific message.
      if (!_e?._handled) {
        notify("Goal saved, but targets did not recalculate. Open Nutrition targets to refresh them.", { variant: 'warning', duration: 5000 });
      }
    }

    // Persist the body composition we calculated from, so a value recovered
    // from the body-metric log gets cached on the profile and the next recalc
    // reads it directly.
    if (bodyFatPct != null) {
      updatedProfile.bodyFatPct = bodyFatPct;
      updatedProfile.bodyFatSource = bodyFatSource;
    }

    // F2: the latest weigh-in was written back above; the profile saved here
    // must carry that weigh-in too or this write puts the enrolment weight back.
    if (latestWeightKg && latestWeightKg !== updatedProfile.weightKg) {
      updatedProfile.weightKg = latestWeightKg;
    }
    await saveLocalProfile(user.id, updatedProfile);
  return { updatedProfile, previousProfile, previousTargets, nextTargets };
}
