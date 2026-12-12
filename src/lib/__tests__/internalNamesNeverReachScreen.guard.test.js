/**
 * internalNamesNeverReachScreen.guard: an internal name (a stored value, a
 * muscle key, a goal key, a phase key) must never be what a person reads
 * (LOC-872, register F-354, the pattern piece 5 started with the check-in chips).
 *
 * The register's complaint: stored keys leaked to the screen ("aggressive_cut",
 * "front_delts") and nothing failed the build when they did. This suite pins
 * three things:
 *
 *   1. Completeness. Every stored key a screen can print has a person-facing
 *      label in its table, and no label is the key itself or carries a
 *      snake_case token. A new key added without a label fails here.
 *   2. One producer for muscle names. `muscleDisplayName` (algorithms.js) is
 *      the only place a muscle key becomes words; it humanises an unknown key
 *      and never prints it raw. No file writes its own `MUSCLE_DISPLAY_NAMES[m]
 *      || m` fallback any more, which is the leak the register named.
 *   3. A ratchet on every other "table[key] ?? key" fallback. Those fall back to
 *      the raw key only for a key the table does not hold; the count may fall
 *      and may not rise, so a new raw-key fallback is a deliberate decision.
 */
const fs = require('fs');
const path = require('path');

const { GOAL_LABELS, PHASE_LABELS, TRAINING_PHASES, phaseToNutritionKey } = require('../coachingGoals');
const { nutritionPhaseLabel } = require('../nutritionEngine');
const { MUSCLE_DISPLAY_NAMES, VOLUME_LANDMARKS, muscleDisplayName } = require('../algorithms');
const { ARCHETYPE_OPTIONS } = require('../trainingArchetypes');
const { ARCHETYPES } = require('../structure/rulebook');
const { CALORIE_ANSWER_WORDS, calorieAnswerWord } = require('../coachOutput/checkinVocabulary');

const SRC = path.join(__dirname, '..', '..');

/** A person-facing label: not empty, not a snake_case token, not a camelCase key. */
function looksLikeAKey(label) {
  return typeof label !== 'string'
    || label.trim() === ''
    || /(^|[\s(])[a-z]+(_[a-z0-9]+)+($|[\s).,])/.test(label)
    || /^[a-z]+[A-Z][A-Za-z]*$/.test(label);
}

describe('completeness: every stored key has a person-facing label', () => {
  test('every goal key has a label that is not the key', () => {
    const keys = Object.keys(GOAL_LABELS);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(looksLikeAKey(GOAL_LABELS[key])).toBe(false);
      expect(GOAL_LABELS[key]).not.toBe(key);
    }
  });

  test('every training phase has a label, and its nutrition key has a plain name', () => {
    expect(TRAINING_PHASES.length).toBeGreaterThan(0);
    for (const { value } of TRAINING_PHASES) {
      expect(looksLikeAKey(PHASE_LABELS[value])).toBe(false);
      const nutritionKey = phaseToNutritionKey(value);
      const plain = nutritionPhaseLabel(nutritionKey);
      expect(plain).not.toBeNull();
      expect(looksLikeAKey(plain)).toBe(false);
      expect(plain).not.toBe(nutritionKey);
    }
  });

  test('a nutrition key the label table does not know gives null, never the key', () => {
    expect(nutritionPhaseLabel('aggressive_cut')).toBe('Lose weight (fast)');
    expect(nutritionPhaseLabel('not_a_phase')).toBeNull();
    expect(nutritionPhaseLabel(undefined)).toBeNull();
  });

  test('every muscle the plan can count has a label, and an unknown key is humanised', () => {
    for (const key of Object.keys(VOLUME_LANDMARKS)) {
      const name = muscleDisplayName(key);
      expect(looksLikeAKey(name)).toBe(false);
      expect(name).not.toBe(key);
    }
    for (const key of Object.keys(MUSCLE_DISPLAY_NAMES)) {
      expect(MUSCLE_DISPLAY_NAMES[key]).not.toMatch(/_/);
    }
    // Keys the engine and the exercise library use that the table does not hold.
    for (const key of ['shoulders', 'upper_back', 'lats', 'glute_max', 'hip_flexors', 'custom_muscle_group']) {
      const name = muscleDisplayName(key);
      expect(name).not.toMatch(/_/);
      expect(name[0]).toBe(name[0].toUpperCase());
    }
    expect(muscleDisplayName('front_delts')).toBe('Front delts');
    expect(muscleDisplayName(undefined)).toBe('Muscle');
  });

  test('every training style has a plain label that is not the key', () => {
    const labelled = ARCHETYPE_OPTIONS.map((o) => o.value).sort();
    expect(labelled).toEqual(Object.keys(ARCHETYPES).sort());
    for (const { value, label } of ARCHETYPE_OPTIONS) {
      expect(looksLikeAKey(label)).toBe(false);
      expect(label).not.toBe(value);
    }
  });

  test('every stored calorie answer has the words the check-in draws', () => {
    for (const stored of ['yes', 'no', 'under', 'over', 'untracked']) {
      expect(looksLikeAKey(calorieAnswerWord(stored))).toBe(false);
      expect(calorieAnswerWord(stored)).toBe(CALORIE_ANSWER_WORDS[stored]);
    }
    expect(calorieAnswerWord('hit_it')).toBeNull();
  });

  test('the detector itself catches a raw key', () => {
    expect(looksLikeAKey('aggressive_cut')).toBe(true);
    expect(looksLikeAKey('Lose weight (fast)')).toBe(false);
    expect(looksLikeAKey('front_delts')).toBe(true);
    expect(looksLikeAKey('coachingPhaseKey')).toBe(true);
    expect(looksLikeAKey('')).toBe(true);
  });
});

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

const SOURCES = walk(SRC).map((file) => ({ file: path.relative(SRC, file), text: fs.readFileSync(file, 'utf8') }));

// `LABELS[key] ?? key` and `NAMES[key] || key`: the table's answer, else the key itself.
const RAW_KEY_FALLBACK = /\b[A-Za-z_]*(?:LABELS|NAMES|LABEL|WORDS)\[\s*([A-Za-z_][\w.?]*)\s*\]\s*(?:\?\?|\|\|)\s*\1(?![\w.])/g;

describe('one producer for muscle names', () => {
  test('no file writes its own raw-muscle fallback (MUSCLE_DISPLAY_NAMES[m] || m)', () => {
    const offenders = [];
    for (const { file, text } of SOURCES) {
      // The dev-only engine log keeps the key it is showing a developer.
      if (file.endsWith(path.join('components', 'EngineLog.js'))) continue;
      for (const m of text.matchAll(RAW_KEY_FALLBACK)) {
        if (/MUSCLE_DISPLAY_NAMES/.test(m[0])) offenders.push(`${file}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test('no screen or component hand-copies the humaniser (charAt(0).toUpperCase ... replace(/_/g))', () => {
    const offenders = [];
    const HAND_COPY = /primaryMuscle\s*\|\|\s*''\)\.charAt\(0\)\.toUpperCase\(\)/;
    for (const { file, text } of SOURCES) {
      if (!/^(screens|components)[\\/]/.test(file)) continue;
      if (HAND_COPY.test(text)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

describe('ratchet: every other table[key] ?? key fallback', () => {
  // Counted on 5 Dec 2026 after the muscle sites moved to muscleDisplayName.
  // These tables are closed sets (goal, split, equipment, record type, pose and
  // moderation action keys), so the fallback only fires for a key the table has
  // never held. Lower the number when one is removed; raise it only with a
  // reason written here.
  const CEILING = 30;

  test('the count of raw-key fallbacks does not rise', () => {
    let count = 0;
    for (const { text } of SOURCES) {
      for (const m of text.matchAll(RAW_KEY_FALLBACK)) {
        if (!/MUSCLE_DISPLAY_NAMES/.test(m[0])) count += 1;
      }
    }
    expect(count).toBeLessThanOrEqual(CEILING);
  });
});
