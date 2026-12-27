/**
 * coachReport — the exportable coach handover report (B5, audit 05 §B5).
 *
 * A PDF of training history, weight trend, current targets and the
 * coaching decisions with their persisted written reasons over a period,
 * for the user to hand to a human coach, physio or GP.
 *
 * Artefact class (important distinction): share cards are public, outbound
 * social artefacts and are data-minimised by rule — never name, bodyweight,
 * measurements or private notes (CLAUDE.md; enforced in shareCard/greatWeek
 * and locked by its tests). This report is the opposite class: the user's
 * OWN complete data, generated on-device, and it leaves the device only
 * through the user's explicit share action — the same "your data is always
 * yours" guarantee as the CSV export and the diary PDF, whose plumbing this
 * module mirrors (src/lib/food/csvExport.js exportDiaryPdf).
 *
 * ED-safety (audit constraint: "ED-flagged users get the neutral variant —
 * no rate/weight emphasis"): under an open ED-pattern flag, a positive
 * SCOFF screen (score >= 2, the same trio the streak and
 * contest-countdown surfaces suppress on), calm mode, or a FAILED read of
 * the flag or body profile, the report is the neutral variant: the
 * weight-trend section, calorie-change rows, phase line and ALL persisted
 * prose are dropped, and bodyweight rows are never even read. (The
 * wellbeing read is done raw (AsyncStorage), so a genuine failure returns a
 * fail-closed sentinel too. getWellbeingMode would swallow it to 'unspecified'
 * the way it does on every other surface, which is why the raw read is used.)
 *
 * DISCLOSURE RULE, both variants: the artefact is handed to another
 * person, so it must never reveal what the app inferred about the user's
 * eating patterns, wellbeing screening, cycle or safety holds. The engine's
 * persisted prose legitimately contains such sentences (SCOFF holds, ED
 * lockout/clearance, cycle overrides, safety-floor holds), so the FULL
 * variant filters every rendered prose string through DISCLOSURE_PROSE and
 * drops the safety-hold decision types entirely; redaction removes the
 * prose, never invents copy. A source-pinned test cross-checks the filter
 * against the engine's actual reason strings so a rewording there forces
 * re-verification here.
 *
 * "Injuries and limitations" (coachReportLimitations.js) is the full
 * variant's alone: the neutral variant is unchanged, and those records are
 * not read for it.
 *
 * The decisions rendered are the output_json written by the deterministic
 * engine at coach-run time — nothing is recomputed, so the report shows
 * what the user was actually told, week by week.
 */
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import {
  getRecapData,
  getCoachOutputHistory,
  getMorningWeights,
  getNutritionTargets,
  getOpenEdPatternFlag,
  getUserBodyProfile,
} from './database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WELLBEING_KEY } from './wellbeing';
import { robustEwma } from './robustTrend';
import { kg } from './format';
import { ENGINE_PHASE_LABELS, goalNameForPhaseKey, goalNameForNutritionKey } from './coachGoalLabel';
import { plural } from './displayFormat';
import { reportPageSize } from './reportPageSize';
import { gymUnitOfProfile, unitWord } from './gymLoad';
import { formatBodyWeight, kgToLbs } from './units';
import { localDayKey } from './dayKey';
import { deriveSafetyState, higherScoffScore } from './safetyState';
import { limitationsHtml, readLimitations } from './coachReportLimitations';
import { readPregnancy } from './bodyAnswersRead';
import { SAFE_MINIMUM_LINE } from './nutritionEngine';
import { goalNamed, readDeficitHold, reviewShown, storeProfileFor } from './deficitHold';

const DAY_MS = 24 * 60 * 60 * 1000;

// Persisted engine prose that would disclose screening, safety-hold or
// cycle state to a third party. \bcycle\b deliberately does not match
// "cycling" (cardio) — but does match "carb cycle", an accepted
// over-redaction (the decision fact still renders, only the prose drops).
export const DISCLOSURE_PROSE =
  /wellbeing|restriction|\bcycle\b|safety signal|safety floor|energy check|lean mass needs|hold lifted|lockout|eating|scoff|held-decision/i;

// Safety-hold decision types whose whole row is the disclosure.
const REDACTED_HELD_TYPES = new Set(['ed_pattern_lockout', 'ed_pattern_cleared', 'ffm_floor']);

// What a review says when it did not read the weight, or held a deficit (weeklyCoach.js): a third party is told nothing of
// either, so these go without a word, whatever the person's answer is on the day of the report.
const HOLD_PROSE = /not reading your weight|safe minimum|based on your training and your recovery/i;
const isHeldBack = (d) => REDACTED_HELD_TYPES.has(d.type) || d.code === 'weight_read_off' || d.reason === SAFE_MINIMUM_LINE;

function printableProse(s) {
  return typeof s === 'string' && s.trim() && !DISCLOSURE_PROSE.test(s) && !HOLD_PROSE.test(s) ? s : null;
}

function htmlEscape(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(ms) {
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * A week's phase for its heading, by the name the weekly review and the targets below use, or null. The engine saves 'maint' on a week it did not judge, whatever the goal, while
 * that week's own label keeps the real one. When the two disagree no phase is written: "Maintenance" would be untrue,
 * and the label's goal may be one this person must not be shown (deficitHold.js reviewShown masks by goalPhase).
 */
function weekPhase(w, trainingPhase) {
  if (!w.goalPhase) return null;
  const said = typeof w.weekLabel === 'string' ? w.weekLabel.split(' \u00b7 ')[1] : null;
  return w.goalPhase === 'maint' && said && said !== ENGINE_PHASE_LABELS.maint ? null : goalNameForPhaseKey(w.goalPhase, trainingPhase);
}

const fmtInt = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-GB') : '');

// The engine's complete training-signal vocabulary ('reduce' | 'hold' |
// 'push', see weeklyCoach) — decision FACTS that render in both variants.
const TRAINING_SIGNAL_LABELS = {
  push: 'More work added',
  reduce: 'Volume pulled back',
  hold: 'Held steady',
};

/**
 * Pure HTML builder — everything interpolated is escaped; no I/O, no Date.now.
 * Kept separate from the export wrapper so the variants are unit-testable
 * (same split as buildDiaryHtml / exportDiaryPdf).
 */
export function buildCoachReportHtml({ startMs, endMs, generatedAt, neutral, recap, trend, targets, weeks, limitations = null, gymUnit = 'kg', bodyWeightUnits = 'kg', trainingPhase = null }) {
  // R-2: gym weights are stored in kilograms and written in the gym unit (display only).
  const gu = unitWord(gymUnit);
  const sections = [];

  // Prose reaches the page only through this helper: full variant only,
  // and only when the disclosure filter passes.
  const prose = (s) => (!neutral ? printableProse(s) : null);

  // ── Training ──────────────────────────────────────────────────────────
  if (recap && recap.totalSessions > 0) {
    const lines = [
      `<tr><td>Workouts completed</td><td class="n">${fmtInt(recap.totalSessions)}</td></tr>`,
      `<tr><td>Average workouts per week</td><td class="n">${htmlEscape(recap.avgSessionsPerWeek ?? '')}</td></tr>`,
      `<tr><td>Working sets</td><td class="n">${fmtInt(recap.totalSets)}</td></tr>`,
      `<tr><td>Total lifted</td><td class="n">${kg(recap.tonnage, { maxDp: 0, units: gu })}</td></tr>`,
      `<tr><td>Different exercises trained</td><td class="n">${fmtInt(recap.uniqueExercises)}</td></tr>`,
    ].join('');
    const top = (recap.topExercises ?? [])
      .map((t) => `<li>${htmlEscape(t.name)} (${fmtInt(t.sets)} ${plural(t.sets, 'set')})</li>`)
      .join('');
    // `value` is the estimated max, not the weight on the bar, so it is never written as "weight x reps".
    const prs = neutral ? '' : (recap.topPRs ?? [])
      .map((p) => `<li>${htmlEscape(p.exerciseName)}: ${htmlEscape(kg(p.value, { units: gu }))}${p.reps > 1 ? ` (from a set of ${fmtInt(p.reps)})` : ''}</li>`)
      .join('');
    sections.push(
      `<h2>Training</h2><table>${lines}</table>`
      + (top ? `<h3>Most trained</h3><ul>${top}</ul>` : '')
      + (prs ? `<h3>Best lifts (estimated one-rep max)</h3><ul>${prs}</ul>` : '')
    );
  } else {
    sections.push('<h2>Training</h2><p>No completed workouts in this period.</p>');
  }

  // ── Weight trend — full variant only ─────────────────────────────────
  if (!neutral && Array.isArray(trend) && trend.length >= 2) {
    const first = trend[0];
    const last = trend[trend.length - 1];
    const spanMs = last.loggedAt - first.loggedAt;
    const spanWeeks = Math.max(1, spanMs / (7 * DAY_MS));
    const change = Math.round((last.ewmaKg - first.ewmaKg) * 10) / 10;
    const weekly = Math.round(((last.ewmaKg - first.ewmaKg) / spanWeeks) * 100) / 100;
    const sign = (n) => (n > 0 ? `+${n}` : `${n}`);
    // The weekly-rate row needs a real span behind it: the engine's own
    // trend helpers null sub-fortnight rates, so the report does too.
    // Body weight is written in the person's own body-weight unit (never the gym unit).
    const bw = (kg) => htmlEscape(formatBodyWeight(kg, bodyWeightUnits));
    const inPounds = bodyWeightUnits === 'st' || bodyWeightUnits === 'lbs';
    const rate = inPounds ? Math.round(kgToLbs(weekly) * 100) / 100 : weekly;
    const rateRow = spanMs >= 14 * DAY_MS
      ? `<tr><td>Average weekly change</td><td class="n">${htmlEscape(sign(rate))} ${inPounds ? 'lb' : 'kg'}/week</td></tr>`
      : '';
    sections.push(
      '<h2>Weight trend</h2><table>'
      + `<tr><td>Trend weight at start (${htmlEscape(fmtDate(first.loggedAt))})</td><td class="n">${bw(first.ewmaKg)}</td></tr>`
      + `<tr><td>Trend weight latest (${htmlEscape(fmtDate(last.loggedAt))})</td><td class="n">${bw(last.ewmaKg)}</td></tr>`
      + `<tr><td>Change over the period</td><td class="n">${htmlEscape(sign(inPounds ? Math.round(kgToLbs(change) * 10) / 10 : change))} ${inPounds ? 'lb' : 'kg'}</td></tr>`
      + rateRow
      + `<tr><td>Weigh-ins recorded</td><td class="n">${fmtInt(trend.length)}</td></tr>`
      + '</table><p class="note">Trend weight is a smoothed average of morning weigh-ins, so single days matter less.</p>'
    );
  }

  // ── Injuries and limitations: full variant only ──────────────────────
  if (!neutral && limitations) {
    sections.push(limitationsHtml(limitations, { esc: htmlEscape, date: fmtDate, prose }));
  }

  // ── Current targets ───────────────────────────────────────────────────
  if (targets && (targets.targetKcal || targets.proteinG)) {
    const rows = [
      targets.targetKcal ? `<tr><td>Daily energy target</td><td class="n">${fmtInt(targets.targetKcal)} kcal</td></tr>` : '',
      targets.proteinG ? `<tr><td>Protein</td><td class="n">${fmtInt(targets.proteinG)} g</td></tr>` : '',
      targets.carbsG ? `<tr><td>Carbohydrate</td><td class="n">${fmtInt(targets.carbsG)} g</td></tr>` : '',
      targets.fatG ? `<tr><td>Fat</td><td class="n">${fmtInt(targets.fatG)} g</td></tr>` : '',
      // The phase line frames the targets around weight movement, so the
      // neutral variant leaves it out.
      !neutral && targets.phase ? `<tr><td>Phase</td><td class="n">${htmlEscape(targets.phase)}</td></tr>` : '',
    ].join('');
    sections.push(`<h2>Current nutrition targets</h2><table>${rows}</table>`);
  }

  // ── Weekly coaching decisions ─────────────────────────────────────────
  const weekBlocks = (weeks ?? []).map((w) => {
    const adj = w.adjustments ?? {};
    const rows = [];
    // Decision fact first; the persisted written reason (full variant,
    // disclosure-filtered) follows as its own sentence — the voice rule
    // bans the em dash, so no dash joins.
    const withProse = (fact, note) => {
      const p = prose(note);
      return p ? `${fact}. ${p}` : fact;
    };

    const signalLabel = TRAINING_SIGNAL_LABELS[adj.training?.signal] ?? null;
    if (signalLabel) {
      rows.push(`<tr><td>Training volume</td><td>${htmlEscape(withProse(signalLabel, adj.training?.note))}</td></tr>`);
    }
    if (!neutral && Number.isFinite(adj.calories?.change) && adj.calories.change !== 0) {
      const amt = Math.abs(adj.calories.change);
      const dir = adj.calories.change > 0 ? `up +${fmtInt(amt)}` : `down ${fmtInt(amt)}`;
      rows.push(`<tr><td>Calories</td><td>${htmlEscape(withProse(`Adjusted ${dir} kcal/day`, adj.calories.note))}</td></tr>`);
    }
    if (!neutral && w.deloadSuggested && prose(w.deloadNote)) {
      rows.push(`<tr><td>Recovery week</td><td>${htmlEscape(prose(w.deloadNote))}</td></tr>`);
    }
    if (!neutral && w.dietBreakSuggested && prose(w.dietBreakNote)) {
      rows.push(`<tr><td>Diet break</td><td>${htmlEscape(prose(w.dietBreakNote))}</td></tr>`);
    }
    if (Number.isFinite(w.sessionsCompleted) && Number.isFinite(w.sessionsPlanned)) {
      rows.push(`<tr><td>Workouts</td><td>${fmtInt(w.sessionsCompleted)} of ${fmtInt(w.sessionsPlanned)} planned</td></tr>`);
    }
    // Held decisions: the reason IS the row, so a redacted reason (or a
    // safety-hold type) drops the row rather than rendering a blank.
    const held = !neutral
      ? (w.heldDecisions ?? [])
        .filter((d) => d && !isHeldBack(d))
        .map((d) => printableProse(d.reason))
        .filter(Boolean)
        .map((reason) => `<li>${htmlEscape(reason)}</li>`)
        .join('')
      : '';
    const why = prose(w.whyThisWeek) ? `<p class="why">${htmlEscape(prose(w.whyThisWeek))}</p>` : '';
    if (!rows.length && !held && !why) return '';
    return (
      `<h3>Week commencing ${htmlEscape(fmtDate(w.weekStart))}${!neutral && weekPhase(w, trainingPhase) ? ` · ${htmlEscape(weekPhase(w, trainingPhase))}` : ''}</h3>`
      + (rows.length ? `<table>${rows.join('')}</table>` : '')
      + why
      + (held ? `<p class="heldLabel">Changes held back this week, with the reason for each:</p><ul>${held}</ul>` : '')
    );
  }).filter(Boolean).join('');
  if (weekBlocks) {
    sections.push(`<h2>Coaching decisions, week by week</h2>${weekBlocks}`);
  }

  const range = `${htmlEscape(fmtDate(startMs))} to ${htmlEscape(fmtDate(endMs))}`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>`
    + 'body{font-family:-apple-system,Roboto,sans-serif;color:#1a1a18;margin:0;padding:0;}'
    // The margin belongs to the page, not the body, so every page has one and not only the first.
    + '@page{margin:24px;} h2,h3{break-after:avoid;} tr,li{break-inside:avoid;}'
    + 'h1{font-size:20px;margin:0 0 2px;} .range{color:#555;font-size:12px;margin-bottom:16px;}'
    + 'h2{font-size:15px;margin:20px 0 6px;border-bottom:1px solid #999;padding-bottom:3px;}'
    + 'h3{font-size:12px;margin:12px 0 4px;} table{width:100%;border-collapse:collapse;font-size:11px;}'
    + 'td{text-align:left;padding:3px 6px;border-bottom:1px solid #e4e4df;} td.n{text-align:right;}'
    + 'ul{margin:4px 0;padding-left:18px;font-size:11px;} li{margin-bottom:2px;}'
    + '.why{font-size:11px;color:#333;margin:4px 0;} .heldLabel{font-size:11px;margin:6px 0 0;}'
    + '.note{font-size:10px;color:#777;} .foot{margin-top:20px;color:#999;font-size:10px;}'
    + '</style></head><body><h1>Coach handover report</h1>'
    + `<div class="range">${range} · generated ${htmlEscape(fmtDate(generatedAt))}</div>`
    + sections.join('')
    + '<div class="foot">Prepared on this device by Volyume from the account holder\'s own data. '
    + 'Nothing was uploaded to produce it; it is shared only by the account holder.</div></body></html>';
}

/**
 * Gather everything the report needs (read-only). The neutral decision is
 * fail-closed on the database reads: an open ED flag, a positive SCOFF
 * screen, calm mode, or a FAILED read of the flag or body profile makes the
 * report neutral — a transient read failure must never produce the fuller
 * variant. On the neutral path bodyweight rows are never read.
 */
export async function gatherCoachReportData(userId, { weeks = 12, nowMs = Date.now() } = {}) {
  const endMs = nowMs;
  const startMs = endMs - weeks * 7 * DAY_MS;

  const [edFlag, wellbeing, bodyProfile] = await Promise.all([
    getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
    // Read wellbeing raw so a genuine failure fails closed too (getWellbeingMode
    // swallows storage errors to 'unspecified', which would fail open here).
    AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
    getUserBodyProfile(userId).catch(() => 'read_failed'),
  ]);
  const scoffPositive =
    bodyProfile === 'read_failed' ||
    (Number.isFinite(bodyProfile?.scoffScore) && bodyProfile.scoffScore >= 2) ||
    deriveSafetyState({ scoffScore: higherScoffScore(userId) }).scoffPositive; // the profile's own copy
  // D228 item 2: the calm/flag/failed-read OR through the one composition;
  // the SCOFF arm keeps its own fail-closed read above (a failed profile
  // read is positive here, stricter than the helper's carried flag).
  const neutral = deriveSafetyState({ mode: wellbeing, edFlag }).suppressed || scoffPositive;

  const [recap, history, weights, targets, limitations] = await Promise.all([
    getRecapData(userId, { startMs, endMs }).catch(() => null),
    getCoachOutputHistory(userId, weeks + 1).catch(() => []),
    neutral ? Promise.resolve([]) : getMorningWeights(userId, 120).catch(() => []),
    getNutritionTargets(userId).catch(() => null),
    // A failed read leaves the section out; the report never says there is nothing recorded because of one.
    neutral ? Promise.resolve(null) : readLimitations(userId, { startMs, endMs }).catch(() => null),
  ]);

  const weeksInRange = (history ?? [])
    .filter((w) => Number.isFinite(w.weekStart) && w.weekStart >= startMs && w.weekStart <= endMs)
    .sort((a, b) => b.weekStart - a.weekStart);
  // Pregnant or postnatal (bodyAnswers.js): the weight read is off, so the report carries no weights.
  const weightsInRange = ((await readPregnancy(userId)) ? [] : weights ?? []).filter(
    (w) => Number.isFinite(w?.loggedAt) && w.loggedAt >= startMs && w.loggedAt <= endMs
  );

  const { reason: held } = await readDeficitHold(userId, { targets });
  const trainingPhase = storeProfileFor(userId)?.trainingPhase ?? null;
  const namedTargets = targets && { ...targets, phase: goalNameForNutritionKey(targets.goal, trainingPhase, targets.phase) };

  let bodyWeightUnits = 'kg';
  // The gym unit is kept in the app's profile, not in the body-profile row read above, which has no such column.
  let storedGymUnits = null;
  try {
    const st = require('../store/useAppStore').default.getState();
    bodyWeightUnits = st.bodyWeightUnits || 'kg';
    storedGymUnits = st.gymUnits ?? null;
  } catch (_) { /* kilograms */ }

  return {
    bodyWeightUnits,
    startMs,
    endMs,
    generatedAt: nowMs,
    neutral,
    recap,
    trend: robustEwma(weightsInRange),
    // The gym unit is its own setting (never the body-weight unit); unreadable falls back to kilograms.
    gymUnit: gymUnitOfProfile({ gymUnits: storedGymUnits }),
    // Under 18 or a low BMI the report names no deficit goal and prints no verdict on its rate, as the weekly review does.
    targets: held && targets && !goalNamed(targets.goal, held) ? { ...targets, phase: null }
      : namedTargets,
    weeks: weeksInRange.map((w) => reviewShown(w, held)),
    trainingPhase,
    limitations,
  };
}

/** The PDF under a name a person can recognise in a message or a folder. The printed file stands when it cannot be renamed. */
async function namedPdf(uri, atMs) {
  try {
    // eslint-disable-next-line global-require
    const FileSystem = require('expo-file-system/legacy');
    const to = `${FileSystem.cacheDirectory}volyume_coach_report_${localDayKey(atMs)}.pdf`;
    // Only the newest report is ever kept: an earlier one goes before this one takes its place.
    const old = (await FileSystem.readDirectoryAsync(FileSystem.cacheDirectory).catch(() => []))
      .filter((n) => /^volyume_coach_report_[\d-]+\.pdf$/.test(n));
    for (const n of old) await FileSystem.deleteAsync(`${FileSystem.cacheDirectory}${n}`, { idempotent: true });
    await FileSystem.moveAsync({ from: uri, to });
    return to;
  } catch (_) {
    return uri;
  }
}

/**
 * Deletes the report once the share sheet has closed, on iOS only: its share call answers when the chosen app has
 * finished with the file. Android answers when the chooser closes, while that app may still be reading (a mail draft
 * attaches on send), so there the file stays until the next report or sign-out (fullExport.js clearExportedFiles).
 */
async function removeSharedReport(uri) {
  if (Platform.OS !== 'ios') return;
  try {
    // eslint-disable-next-line global-require
    await require('expo-file-system/legacy').deleteAsync(uri, { idempotent: true });
  } catch (_) { /* sign-out clears it */ }
}

/**
 * One-shot: gather, build the HTML, render to PDF via expo-print and hand it
 * to the native share sheet. Returns { fileUri, shared }, or { empty: true }
 * when there is nothing at all to report, or { unavailable: true } when
 * expo-print is not present in the build (same contract as exportDiaryPdf,
 * plus the shared flag so the caller can tell the user when the sheet could
 * not open).
 */
export async function exportCoachReportPdf({ userId, weeks = 12 } = {}) {
  const data = await gatherCoachReportData(userId, { weeks });
  const nothing =
    (!data.recap || !data.recap.totalSessions) && !data.weeks.length && !data.targets && !data.limitations;
  if (nothing) return { empty: true };

  const html = buildCoachReportHtml(data);
  // eslint-disable-next-line global-require
  let Print; try { Print = require('expo-print'); } catch (_) { Print = null; }
  if (!Print?.printToFileAsync) return { unavailable: true };
  // An earlier export that was interrupted left its file in the printer's folder.
  // eslint-disable-next-line global-require
  await require('./fullExport').clearPrintedFiles();
  const { uri: printed } = await Print.printToFileAsync({ html, ...reportPageSize() });
  const uri = await namedPdf(printed, data.generatedAt);
  let shared = false;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Coach handover report',
      UTI: 'com.adobe.pdf',
    });
    shared = true;
    await removeSharedReport(uri);
  }
  return { fileUri: uri, shared };
}
