/**
 * useWeightTrend — the single read surface for COMP-004's "Your trend" card.
 *
 * Reads the last 90 morning weights, smooths them (the same EWMA the burn
 * card uses), derives the weekly rate and the adaptive maintenance estimate
 * from the existing nutritionEngine functions, checks for an open ED flag,
 * and hands the lot to the pure deriveWeightTrend view-model builder.
 *
 * Offline-first: every read is local SQLite. No new DB function — it uses the
 * existing getMorningWeights(userId, 90), which is the 90-day window the
 * adaptive-TDEE path needs (the production 14-day window caps confidence at
 * 'low'; this hook intentionally takes the wider window so the maintenance
 * estimate can firm up as COMP-026's prerequisite lands).
 */
import { useState, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import {
  getMorningWeights, getNutritionTargets, getOpenEdPatternFlag, getLatestCoachOutput,
  getUserBodyProfile, getLatestBodyComposition,
} from '../lib/database';
import { getRecentIntakeSummary } from '../lib/food/db';
import { coachingIntake } from '../lib/food/fullDays';
import { computeEWMA, computeWeeklyWeightChange } from '../lib/nutritionEngine';
import { resolveEffectiveMaintenanceForUser } from '../lib/effectiveMaintenanceService';
import { deriveWeightTrend } from '../lib/weightTrend';
import { hydrateLoadedTargets } from '../lib/nutritionTargetsView';
import { numbersHiddenIn } from '../lib/hideNumbers';
import { goalNamed, profileHoldReason } from '../lib/deficitHold';
import { pregnancyIn } from '../lib/bodyAnswers';
import { ageFromDateOfBirth } from '../lib/ageFromDateOfBirth';
import { deriveSafetyState } from '../lib/safetyState';
import useRaisedSafety from './useRaisedSafety';
import { isWeighInDeleteHeld } from '../lib/heldWeighInDeletes';
import { trendWindowRows } from '../lib/bodyMetricsHistoryMerge';
import { buildMaintenanceInputs, latestWeighIn } from '../lib/maintenanceInputs';

const EMPTY = { render: false, state: 0, ewmaData: [], rawData: [], loading: true };

export default function useWeightTrend(userId) {
  const [result, setResult] = useState(EMPTY);
  const [inputs, setInputs] = useState(null);
  const raised = useRaisedSafety(userId);

  const load = useCallback(async () => {
    if (!userId) {
      setInputs(null);
      setResult({ ...EMPTY, loading: false });
      return;
    }
    try {
      const [weights, targets, recentIntake, edFlag, lastCoach, profile, composition, wellbeingMode] = await Promise.all([
        getMorningWeights(userId, 90),
        getNutritionTargets(userId).catch(() => null),
        getRecentIntakeSummary(userId).catch(() => null),
        // ED-safety, fail CLOSED: a transient flag read maps to the truthy
        // 'read_failed' sentinel (edFlagOpen: !!edFlag below), so the rate /
        // maintenance / step-trend suppression holds on a read error.
        getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
        getLatestCoachOutput(userId).catch(() => null),
        getUserBodyProfile(userId).catch(() => null),
        getLatestBodyComposition(userId).catch(() => null),
        // Calm mode (S6-1, progress-tab audit 2026-09-24): the RAW wellbeing
        // key, never the failure-swallowing wellbeing-mode helper (which maps
        // a read error to 'unspecified' and would fail OPEN); a genuine failure
        // becomes the 'read_failed' sentinel, which reads as calm below. The
        // same fail-closed read usePhotoSuppression performs.
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
      ]);
      // F-104 (owner answer 11 Dec 2026): the Bodyweight figure follows the
      // wider chain, so a positive SCOFF score withholds it as calm does (the
      // calm branch: no figure, no rate, a line that names no reason). An open
      // flag keeps its own branch and line. The score is the higher of the
      // body profile's and the store's.
      // eslint-disable-next-line global-require
      const storeScoff = require('../store/useAppStore').default.getState()?.userProfile?.scoffScore;
      const safety = deriveSafetyState({
        mode: wellbeingMode,
        edFlag,
        scoffScore: Math.max(...[profile?.scoffScore, storeScoff].filter(Number.isFinite)),
      });
      const calm = isCalm(wellbeingMode) || wellbeingMode === 'read_failed' || (safety.scoffPositive && !edFlag)
        // Pregnant or postnatal: the weight read is off, in the same words that name no reason.
        || (!!pregnancyIn(require('../store/useAppStore').default.getState()) && !edFlag); // eslint-disable-line global-require
      const nowMs = Date.now();
      // A weigh-in deleted on Body metrics is already gone from what is DRAWN here while its Undo is still open. The
      // maintenance estimate and the age and BMI hold below still read the stored rows: the delete can yet be undone.
      const drawnRows = (weights || []).filter((w) => !isWeighInDeleteHeld(w.id));
      // D214 addendum 4 (BM-3): the newest weigh-in of ANY age, read before
      // the windows below empty the series, so a trend that lapsed reads as
      // lapsed ("the last was 3 weeks ago"), never as no weigh-ins.
      const lastWeighInMs = drawnRows.reduce((m, w) => {
        const at = Number(w?.loggedAt);
        return Number.isFinite(at) && at > m ? at : m;
      }, 0) || null;

      // C6 R-2 (D97-22): getMorningWeights(90) is ninety ROWS of any age,
      // not ninety days, so after a long absence the card rendered a
      // months-old trend as current ("-0.42 kg/week ... From 8 weeks of
      // data") while the coach - clock-anchored since R-1 - held for lack
      // of recent data. The display surface now shares the decision
      // surface's truth: only weigh-ins from the real trailing 90 days
      // count, so a returning user's card drops to the honest sparse or
      // building state instead of narrating the gap as a live trend.
      const windowStart = Date.now() - 90 * 86400000;
      let windowed = drawnRows.filter(
        (w) => Number.isFinite(Number(w?.loggedAt)) && Number(w.loggedAt) >= windowStart,
      );
      // C6 RB6-1 (D97-25): the 90-day window alone still rendered a full
      // present-tense trend at a 2-week or 1-month return (pre-gap rows
      // are inside the window), while the coach on the SAME rows said
      // "Log morning weight" - the exact divergence R-2 was ruled to
      // remove. The card now also requires a reading inside the 14-day
      // detraining boundary; without one it drops to its honest early
      // state until the user weighs in again.
      const newestMs = windowed.reduce((m, w) => Math.max(m, Number(w.loggedAt)), 0);
      if (!(newestMs >= Date.now() - 14 * 86400000)) windowed = [];
      const ewmaData = computeEWMA(windowed);
      const weeklyChange = computeWeeklyWeightChange(ewmaData);

      const storedWindow = drawnRows.length === (weights || []).length ? windowed : trendWindowRows(weights);

      // D214 addendum 4 (BM-14): the resolver's inputs come from the ONE
      // mapping every surface uses (maintenanceInputs.js), so this hook, Body
      // metrics and the coach build the same formula context from the same
      // reads. The in-memory profile is the fallback the other surfaces use.
      let userProfile = null;
      try {
        // eslint-disable-next-line global-require
        userProfile = require('../store/useAppStore').default.getState().userProfile ?? null;
      } catch (_) { userProfile = null; }
      const authority = await resolveEffectiveMaintenanceForUser(userId, buildMaintenanceInputs({
        profile, userProfile, targets, latestWeight: latestWeighIn(storedWindow), composition,
      }), { weights: storedWindow, intake: recentIntake });
      const resolved = authority.resolved;
      // The card consumes the canonical memo. It never recomputes a transient
      // adaptive estimate or substitutes the calorie prescription.
      const adaptiveBurn = resolved?.source !== 'formula_prior'
        ? {
          adjustedTDEE: resolved.effectiveMaintenanceKcal,
          confidence: resolved.status === 'current' ? 'high' : 'low',
          source: resolved.source,
          status: resolved.status,
        }
        : null;

      // COMP-026 (B): surface the step-trend line only in a week the latest
      // coach run actually sized the calorie change with the modifier. The
      // pure builder suppresses it under an open ED flag.
      const stepTrend = lastCoach?.stepTrendApplied
        ? { applied: true, direction: lastCoach?.stepModifier?.direction ?? 0 }
        : null;

      // D214 (PR-4): the stored coaching output's own verdict on the weight
      // trend. `shortfall` is the negated sign of actual minus goal (see
      // weeklyCoach.js), so the direction here is sign(actual - goal).
      const weekStartRaw = lastCoach?.weekStart ?? lastCoach?.week_start ?? null;
      const weekStartMs = typeof weekStartRaw === 'number'
        ? weekStartRaw
        : (typeof weekStartRaw === 'string' ? Date.parse(weekStartRaw) : NaN);
      // Under 18 or a low BMI there is no planned loss to judge the trend against, so the verdict is left out.
      const now = buildMaintenanceInputs({ profile, userProfile, latestWeight: latestWeighIn(weights) });
      const heldNow = profileHoldReason({ ...now, ageYears: now.ageYears ?? ageFromDateOfBirth(now.dateOfBirth, nowMs) });
      const coachVerdict = goalNamed(lastCoach?.weight?.goalPhase, heldNow)
        ? {
          onTarget: typeof lastCoach.weight.onTarget === 'boolean' ? lastCoach.weight.onTarget : null,
          direction: Number.isFinite(Number(lastCoach.weight.shortfall)) ? -Number(lastCoach.weight.shortfall) : 0,
          goalPhase: lastCoach.weight.goalPhase ?? null,
          at: Number.isFinite(weekStartMs) ? weekStartMs : null,
        }
        : null;

      // The saved plan's pace, for a week with no coach verdict: none under 18, at a low BMI or with numbers hidden.
      // eslint-disable-next-line global-require
      const hidden = numbersHiddenIn(require('../store/useAppStore').default.getState());
      // The phone's mirror stands in where the database holds no target, as Body metrics reads it, so both say the
      // same verdict. Only this display pace reads it; the maintenance inputs above are unchanged.
      const paced = targets ?? await AsyncStorage.getItem('@volyume_nutrition_targets').then((raw) => (raw ? JSON.parse(raw) : null)).catch(() => null);
      const plannedRate = heldNow || hidden || !paced ? null : hydrateLoadedTargets(paced)?.targetRateKgPerWeek ?? null;

      const vm = deriveWeightTrend({
        plannedRate,
        ewmaData,
        weeklyChange,
        adaptiveBurn,
        coachVerdict,
        edFlagOpen: !!edFlag,
        // S6-1: calm mode withholds every figure in the shared derivation.
        calm,
        stepTrend,
        // C6 RD6-8 (D97-25): the label needs to know whether logged
        // food informed the estimate or intake was assumed at target.
        intakeDaysLogged: coachingIntake(recentIntake)?.daysLogged ?? 0,
        lastWeighInMs,
        nowMs,
      });

      setResult({ ...vm, ewmaData, rawData: drawnRows, loading: false });
      setInputs({
        ewmaData, weeklyChange, adaptiveBurn, coachVerdict, edFlagOpen: !!edFlag, calm, stepTrend, plannedRate,
        intakeDaysLogged: coachingIntake(recentIntake)?.daysLogged ?? 0, lastWeighInMs, nowMs,
      });
    } catch (_e) {
      // D255: a read that failed is not an account with no weigh-ins; the surfaces draw nothing for it.
      setResult({ ...EMPTY, loading: false, readFailed: true });
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Item 42: a score or a flag raised since that read withholds on this render, through the same derivation.
  return useMemo(() => {
    if (!inputs || result.loading || result.readFailed) return result;
    const edFlagOpen = inputs.edFlagOpen || raised.edFlag;
    const calm = inputs.calm || (raised.scoff && !edFlagOpen);
    if (edFlagOpen === inputs.edFlagOpen && calm === inputs.calm) return result;
    return { ...deriveWeightTrend({ ...inputs, edFlagOpen, calm }), ewmaData: result.ewmaData, rawData: result.rawData, loading: false };
  }, [result, inputs, raised]);
}
