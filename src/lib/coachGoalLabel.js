/**
 * coachGoalLabel.js: one name for one goal on the Coach screens (LOC-742
 * Step 8, review item 47; note 2 of the design review).
 *
 * The weekly engine prints its own phase label in the decision's week line
 * ("Week 3 · Lean bulk", weeklyCoach.js PHASE_CONFIG). The person picked that
 * same goal under another name on Goal and phase and in onboarding
 * ("Build muscle (lean gain)", coachingGoals.js TRAINING_PHASES). The screen
 * maps the engine's word to the person's own at DISPLAY; the engine, its
 * output and its tests are untouched. Pure, no I/O.
 *
 * The map only applies when the engine's label is the one the person's
 * CURRENT phase produces. An older decision made under another phase keeps
 * the engine's word, which is true of that week, so nothing is ever renamed
 * to a goal the decision was not about.
 */
import { TRAINING_PHASES } from './coachingGoals';

// The label weeklyCoach.js PHASE_CONFIG gives each coaching phase key. A
// source guard (coachGoalLabel.test.js) reads weeklyCoach.js and fails if one
// of these drifts from the engine's own table.
export const ENGINE_PHASE_LABELS = Object.freeze({
  mild_cut: 'Mild cut',
  recomp: 'Hold muscle, lose fat',
  maint: 'Maintenance',
  mild_bulk: 'Lean bulk',
  mod_bulk: 'Lean bulk',
  // 'bulk' is the alias weeklyCoach.js PHASE_ALIASES maps onto mod_bulk.
  bulk: 'Lean bulk',
});

const SEP = ' · ';

/**
 * The person's own name for the goal the engine labelled `engineLabel`, or
 * `engineLabel` unchanged when the current phase does not produce that label.
 * @param {string} engineLabel the engine's phase label ("Lean bulk")
 * @param {string|null|undefined} trainingPhase userProfile.trainingPhase
 * @returns {string}
 */
export function goalLabelForEngineLabel(engineLabel, trainingPhase) {
  const phase = TRAINING_PHASES.find((p) => p.value === trainingPhase);
  if (!phase || !engineLabel) return engineLabel;
  return ENGINE_PHASE_LABELS[phase.coachingPhaseKey] === engineLabel ? phase.label : engineLabel;
}

/**
 * The engine's week line ("Week 3 · Lean bulk") with its goal part mapped.
 * Anything not in that shape is returned as it came.
 * @param {string} weekLabel
 * @param {string|null|undefined} trainingPhase
 * @returns {string}
 */
export function displayWeekLabel(weekLabel, trainingPhase) {
  if (typeof weekLabel !== 'string') return weekLabel;
  const at = weekLabel.lastIndexOf(SEP);
  if (at < 0) return weekLabel;
  const head = weekLabel.slice(0, at);
  const goal = weekLabel.slice(at + SEP.length);
  return `${head}${SEP}${goalLabelForEngineLabel(goal, trainingPhase)}`;
}

/**
 * Display name for a training phase value in a change summary. A stored value
 * with no entry in the phase table (an old "maintenance") reads as plain
 * words, never the raw key.
 * @param {string|null|undefined} phase
 * @param {Record<string,string>} labels PHASE_LABELS
 */
export function phaseDisplayName(phase, labels) {
  if (phase == null || phase === '') return '';
  if (labels && labels[phase]) return labels[phase];
  if (phase === 'maintenance') return labels?.maintain ?? 'Maintain';
  const words = String(phase).replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
