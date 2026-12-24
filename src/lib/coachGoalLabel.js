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
 * An older decision made under another phase is named by the phase it was
 * made under (its stored key), never by the current one, so nothing is ever
 * renamed to a goal the decision was not about.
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

// 'mod_bulk' is what the engine calls the 'bulk' key a phase stores.
const phasesOfKey = (key) => TRAINING_PHASES.filter((p) => p.coachingPhaseKey === (key === 'mod_bulk' ? 'bulk' : key));

/**
 * The name of a stored coaching phase key ("mild_cut"), in the words the person picks a goal by. Two phases can share a
 * key (lean gain and bringing up a weak point): the person's current one when it is one of them, else the plain one.
 * A key no phase has reads as plain words, never raw.
 * @param {string|null|undefined} key
 * @param {string|null} [trainingPhase]
 * @returns {string|null}
 */
export function goalNameForPhaseKey(key, trainingPhase = null) {
  if (!key) return null;
  const phases = phasesOfKey(key);
  return (phases.find((p) => p.value === trainingPhase) ?? phases[0])?.label ?? phaseDisplayName(key, null);
}

/**
 * The same name for a nutrition goal key ("mild_cut", "aggressive_cut"), by the rule Today uses: the training phase's
 * label, or `fallback` for a goal no phase has (the fast cut keeps "Lose weight (fast)").
 */
export function goalNameForNutritionKey(goal, trainingPhase = null, fallback = null) {
  const phases = TRAINING_PHASES.filter((p) => p.nutritionKey === goal);
  return (phases.find((p) => p.value === trainingPhase) ?? phases[0])?.label ?? fallback;
}

/**
 * The person's own name for the goal the engine labelled `engineLabel`, or
 * the name of the phase the decision was made under when that is not the current one (lead ruling 2026-12-24: the
 * engine's own word is never printed). A label the engine does not use is returned unchanged.
 * @param {string} engineLabel the engine's phase label ("Lean bulk")
 * @param {string|null|undefined} trainingPhase userProfile.trainingPhase
 * @param {string|null} [phaseKey] the decision's stored phase key
 * @returns {string}
 */
export function goalLabelForEngineLabel(engineLabel, trainingPhase, phaseKey = null) {
  if (!engineLabel) return engineLabel;
  // The stored key names the decision's own phase. A week the engine did not judge stores 'maint' whatever the goal, so
  // the key counts only when it agrees with the label.
  if (phaseKey && ENGINE_PHASE_LABELS[phaseKey] === engineLabel) return goalNameForPhaseKey(phaseKey, trainingPhase);
  const phase = TRAINING_PHASES.find((p) => p.value === trainingPhase);
  if (phase && ENGINE_PHASE_LABELS[phase.coachingPhaseKey] === engineLabel) return phase.label;
  const names = [...new Set(TRAINING_PHASES.filter((p) => ENGINE_PHASE_LABELS[p.coachingPhaseKey] === engineLabel).map((p) => p.label))];
  if (!names.length) return engineLabel;
  // "Lean bulk" is the engine's word for both the slow and the fast gain, so without the key only what they share is said.
  return names.length === 1 ? names[0] : 'Build muscle';
}

/**
 * The engine's week line ("Week 3 · Lean bulk") with its goal part mapped.
 * Anything not in that shape is returned as it came.
 * @param {string} weekLabel
 * @param {string|null|undefined} trainingPhase
 * @returns {string}
 */
export function displayWeekLabel(weekLabel, trainingPhase, phaseKey = null) {
  if (typeof weekLabel !== 'string') return weekLabel;
  const at = weekLabel.lastIndexOf(SEP);
  if (at < 0) return weekLabel;
  const head = weekLabel.slice(0, at);
  const goal = weekLabel.slice(at + SEP.length);
  return `${head}${SEP}${goalLabelForEngineLabel(goal, trainingPhase, phaseKey)}`;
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
