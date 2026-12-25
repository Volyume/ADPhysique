/**
 * coachingGoals.js
 * Single source of truth for physique categories, training phases,
 * volume overlays, and nutrition constants used across the entire app.
 *
 * Pure data + pure functions, no side effects, no imports, no React.
 *
 * Conceptual model (post-merge):
 *   - PHYSIQUE_GOALS  → "Which body are you building?"  (volume distribution)
 *     This is the optional, secondary question, most users default to
 *     'general'. Competitive lifters pick their division.
 *   - TRAINING_PHASES → "What are you focused on right now?"  (calories +
 *     plan tuning + emphasis). This is the primary, prominent question.
 *
 * Previous shape had these two concepts mixed: PHYSIQUE_GOALS used to
 * include 'general_hypertrophy' / 'strength_hypertrophy' / 'weak_point_spec'
 * which weren't physique categories at all. Those moved into TRAINING_PHASES
 * (strength_size, weak_point) and a 'general' default replaces them in
 * PHYSIQUE_GOALS. migrateProfileGoals() handles the data migration.
 */

// ─── Physique categories ────────────────────────────────────────────────────

export const PHYSIQUE_GOAL_GROUPS = ['General', 'Male', 'Female'];

export const PHYSIQUE_GOALS = [
  // ── Default: not competing ──
  {
    value: 'general',
    label: 'Not competing',
    group: 'General',
    icon: 'body-outline',
    subtitle: 'Balanced volume across all muscle groups. Default for everyone not training for a specific category.',
    weakPointsEnabled: true,
  },

  // ── Male physique categories ──
  {
    value: 'mens_physique',
    label: "Men's Physique",
    group: 'Male',
    icon: 'body-outline',
    subtitle: "Upper-body width and a sharp V-shape. Shoulder and upper-back (lat) development are the priority.",
    weakPointsEnabled: true,
    coachingNote: "This category is judged on upper body shape and conditioning. Shoulder width and back development drive the look.",
  },
  {
    value: 'classic_physique',
    label: 'Classic Physique',
    group: 'Male',
    icon: 'star-outline',
    subtitle: 'Symmetry, good proportions and balanced muscle size. Calves, shoulders and waist definition are all judged.',
    weakPointsEnabled: true,
    coachingNote: "Judged on proportion, symmetry and conditioning. Calves are specifically highlighted and waist control matters.",
  },
  {
    value: 'bodybuilding',
    label: 'Bodybuilding',
    group: 'Male',
    icon: 'barbell-outline',
    subtitle: 'Maximum muscle development across every muscle group, with high training volume for the whole body.',
    weakPointsEnabled: true,
    coachingNote: "Everything is judged. Volume is pushed across all muscle groups with nothing de-prioritised.",
  },

  // ── Female physique categories ──
  {
    value: 'bikini',
    label: 'Bikini',
    group: 'Female',
    icon: 'sunny-outline',
    subtitle: 'Glutes and hamstrings are the priority. Lean, athletic upper body with a small waist.',
    weakPointsEnabled: true,
    coachingNote: "Judged on glute shape, hamstring development, conditioning and overall flow. Upper body stays lean and capped.",
  },
  {
    value: 'wellness',
    label: 'Wellness',
    group: 'Female',
    icon: 'leaf-outline',
    subtitle: 'Developed glutes, quads and legs with a balanced upper body. More muscular lower body than Bikini.',
    weakPointsEnabled: true,
    coachingNote: "Thicker lower body than Bikini. Glutes, quads and hamstrings all developed. Upper body proportional.",
  },
  {
    value: 'figure',
    label: 'Figure',
    group: 'Female',
    icon: 'diamond-outline',
    subtitle: 'Athletic symmetry across the whole body. Well-developed shoulders, back and glutes.',
    weakPointsEnabled: true,
    coachingNote: "Judged on symmetry, conditioning and athletic lines. Shoulder width, back detail and glute development all matter.",
  },
  {
    value: 'womens_physique',
    label: "Women's Physique",
    group: 'Female',
    icon: 'ribbon-outline',
    subtitle: 'Balanced muscle development with feminine lines. More muscular than Figure.',
    weakPointsEnabled: true,
    coachingNote: "Judged on muscle balance, conditioning and overall presentation. Full body development with all groups on show.",
  },
  {
    value: 'womens_bodybuilding',
    label: "Women's Bodybuilding",
    group: 'Female',
    icon: 'barbell-outline',
    subtitle: 'Maximum muscle size and definition. The most muscular female category.',
    weakPointsEnabled: true,
    coachingNote: "Everything is judged. Volume is pushed across all muscle groups for full development and conditioning, the female analogue of open bodybuilding.",
  },
];

export const GOAL_LABELS = Object.fromEntries(
  PHYSIQUE_GOALS.map(g => [g.value, g.label])
);

export const GOALS_WITH_WEAK_POINTS = PHYSIQUE_GOALS
  .filter(g => g.weakPointsEnabled)
  .map(g => g.value);

// Weak-point muscle list. Single source of truth so plan generation,
// validation, and the UI selector all agree on the canonical names.
// Used by ProGoalSetupScreen (chip grid) and consumed by plan-generation
// paths when the user has selected one or more.
export const WEAK_POINT_MUSCLES = Object.freeze([
  'Chest', 'Upper Chest', 'Lats / Back Width', 'Back Thickness',
  'Side Delts', 'Rear Delts', 'Front Delts',
  'Biceps', 'Triceps',
  'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Calves',
  'Core / Abs', 'Traps',
]);

/**
 * Display wording for a weak-point chip (design audit r8 P7, V-163): sentence case, "Lats / back width". Display only;
 * the stored and engine value stays the canonical label above.
 */
export function weakPointChipLabel(muscle) {
  const m = String(muscle || '');
  return m.charAt(0) + m.slice(1).toLowerCase();
}

// Region each weak-point label belongs to, so the selector can group chips
// (upper / lower / core) consistently across onboarding and the builder.
export const WEAK_POINT_REGION = Object.freeze({
  'Chest': 'upper', 'Upper Chest': 'upper', 'Lats / Back Width': 'upper',
  'Back Thickness': 'upper', 'Side Delts': 'upper', 'Rear Delts': 'upper',
  'Front Delts': 'upper', 'Biceps': 'upper', 'Triceps': 'upper', 'Traps': 'upper',
  'Quads': 'lower', 'Hamstrings': 'lower', 'Glutes': 'lower',
  'Adductors': 'lower', 'Calves': 'lower',
  'Core / Abs': 'core',
});

// Division-specific weak-point option sets. A weak point should only offer
// muscles that division is judged on or commonly wants to bring up, derived
// from each division's GOAL_OVERLAYS priorities and judging criteria (see the
// onboarding audit, doc 06). Goals not listed here (general, bodybuilding,
// womens_bodybuilding) fall back to the full WEAK_POINT_MUSCLES list, because
// they are balanced and nothing is de-prioritised. Every label is a member of
// WEAK_POINT_MUSCLES so WEAK_POINT_MAP stays the single label-to-key resolver.
export const WEAK_POINT_SETS = Object.freeze({
  mens_physique: ['Side Delts', 'Rear Delts', 'Front Delts', 'Lats / Back Width', 'Back Thickness', 'Upper Chest', 'Chest', 'Biceps', 'Triceps'],
  classic_physique: ['Side Delts', 'Rear Delts', 'Lats / Back Width', 'Back Thickness', 'Upper Chest', 'Chest', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Calves'],
  bikini: ['Side Delts', 'Rear Delts', 'Lats / Back Width', 'Glutes', 'Hamstrings', 'Adductors'],
  wellness: ['Side Delts', 'Glutes', 'Quads', 'Hamstrings', 'Adductors', 'Calves'],
  figure: ['Side Delts', 'Rear Delts', 'Lats / Back Width', 'Back Thickness', 'Glutes', 'Hamstrings'],
  womens_physique: ['Side Delts', 'Lats / Back Width', 'Back Thickness', 'Upper Chest', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves'],
});

// The weak-point options to show for a given division. Falls back to the full
// balanced list for goals without a specific set (general / open bodybuilding).
export function weakPointSetForGoal(goal) {
  return WEAK_POINT_SETS[goal] ?? WEAK_POINT_MUSCLES;
}

// Goals that trigger the Article 9 / safety-check goal-lock prompt
// during onboarding. Per ONBOARDING_SEQUENCE_LOCKED.md screen 6:
// shown to users picking physique competition divisions (where
// aggressive cuts are the norm) OR the recomp phase at an advanced
// experience level. Maps the locked spec's "physique_competition"
// and "advanced_recomp" to the actual values in this codebase.
// C10C: womens_physique was the one supported competition division
// missing here, while every sibling - including womens_bodybuilding -
// was present. It is treated as a competition division everywhere else
// that matters (ADVANCED_PROTEIN_GOALS in nutritionEngine, the plan
// engine's division matrix, subregion emphasis and superset allowlist),
// so its absence made the goal-lock prompt and the competitor-only
// high-day/low-day macro cycle behave differently from figure, wellness
// and bikini for no stated physiological or product reason. Parity only:
// no formula, threshold or female-specific rule is altered by adding it.
const _GOAL_LOCK_COMPETITION_VALUES = new Set([
  'mens_physique',
  'classic_physique',
  'bodybuilding',
  'bikini',
  'figure',
  'wellness',
  'womens_physique',
  'womens_bodybuilding',
]);

export function shouldShowGoalLockOnboarding({ trainingGoal, trainingPhase, experience }) {
  if (trainingGoal && _GOAL_LOCK_COMPETITION_VALUES.has(trainingGoal)) return true;
  if (trainingPhase === 'recomp' && experience === 'advanced') return true;
  return false;
}

// True when the training goal is a physique-competition category. The
// Competition goals still drive competition-specific coaching elsewhere; they
// no longer buy any day-by-day calorie cycling (see the note below).
export function isCompetitionGoal(trainingGoal) {
  return !!trainingGoal && _GOAL_LOCK_COMPETITION_VALUES.has(trainingGoal);
}

// Phases that count as a cut, mirroring weeklyCoach PHASE_CONFIG.isCut.
// mild_cut is the ONLY cut key since EN-4 deleted the dead agg_cut/mod_cut
// vocabulary (founder ruling 2026-07-02). recomp maps to its own -0.125 %/wk
// config but is deliberately NOT a cut: it must never gain the cut levers
// (resize and diet break in weeklyCoach). The sole
// phase alias (bulk -> mod_bulk) is not a cut, so a plain membership test is
// byte-identical to phaseConfig.isCut for every goalPhase the coach passes.
const _CUT_PHASE_KEYS = new Set(['mild_cut']);

export function isCutPhase(goalPhase) {
  return _CUT_PHASE_KEYS.has(goalPhase);
}

// `dayCalorieCyclingAllowed` lived here: the shared gate that let advanced
// cutters and physique competitors cycle calories between training and rest
// days. It is gone under the one-daily-truth law (Campaign 17A, founder):
// nobody cycles calories by day type, because nobody's training days are a
// fixed set of weekdays. Everyone gets the same base daily target.

// ─── Training phases (the primary "what are you focused on" question) ──────
// `nutritionKey` maps to nutritionEngine.js PHASE_ADJUSTMENTS keys
// `coachingPhaseKey` maps to planEngine NUT_MULT and weeklyCoach phaseConfig

export const TRAINING_PHASES = [
  {
    value: 'lean_gain',
    nutritionKey: 'lean_gain',
    coachingPhaseKey: 'mild_bulk',
    label: 'Build muscle (lean gain)',
    icon: 'arrow-up-circle-outline',
    subtitle: 'Building muscle slowly with minimal fat gain.',
    detail: 'A small calorie surplus. Steady muscle gains with little fat gain. Takes patience but keeps you lean throughout.',
  },
  {
    value: 'bulk',
    nutritionKey: 'build',
    coachingPhaseKey: 'bulk',
    label: 'Build muscle (bulk)',
    icon: 'rocket-outline',
    subtitle: 'Pushing muscle growth with a bigger calorie surplus.',
    detail: 'A moderate calorie surplus. Faster muscle gains, with some fat gain expected alongside.',
  },
  {
    // Previously a "PHYSIQUE_GOAL" called strength_hypertrophy.
    // It's actually a training emphasis for the current block, not a body shape.
    value: 'strength_size',
    nutritionKey: 'build',
    coachingPhaseKey: 'bulk',
    label: 'Strength + size',
    icon: 'flash-outline',
    subtitle: 'Compound-focused training with heavier loads. Build strength and muscle together.',
    detail: 'Eating in a calorie surplus to support strength gains. Big lifts that work several muscles at once take priority, and single-muscle exercises are cut back.',
  },
  {
    // Previously a "PHYSIQUE_GOAL" called weak_point_spec.
    // Specialisation block, strip volume from non-priority muscles.
    value: 'weak_point',
    nutritionKey: 'lean_gain',
    coachingPhaseKey: 'mild_bulk',
    label: 'Bring up a weak point',
    icon: 'git-branch-outline',
    subtitle: 'Target specific muscles you want to bring up while maintaining everything else.',
    detail: 'Your priority muscles get the most work your body can recover from; everything else gets just enough work to keep what you have. It comes with a small calorie surplus.',
  },
  {
    value: 'cut',
    nutritionKey: 'mild_cut',
    coachingPhaseKey: 'mild_cut',
    label: 'Lose fat (cut)',
    icon: 'arrow-down-circle-outline',
    subtitle: 'Losing fat while holding onto muscle.',
    detail: 'A calorie deficit with high protein. Train hard to protect your muscle while the fat comes off.',
  },
  {
    value: 'recomp',
    nutritionKey: 'recomp',
    // EN-4 (founder ruling 2026-07-02): recomp is coached at its own
    // -0.125 %/wk goal rate instead of aliasing to maintenance's 0 %/wk.
    coachingPhaseKey: 'recomp',
    label: 'Recomp',
    icon: 'swap-horizontal-outline',
    subtitle: 'Improving your shape without a big change in weight.',
    detail: 'Eating around the calories that keep your weight steady. A slow process, but it works well for beginners and people returning after a break.',
  },
  {
    value: 'maintain',
    nutritionKey: 'maintain',
    coachingPhaseKey: 'maint',
    label: 'Maintain',
    icon: 'pause-circle-outline',
    subtitle: 'Holding your current weight and focusing on performance.',
    detail: 'Eating the calories that keep your weight steady. Keep what you have, get stronger, and stay consistent.',
  },
];

export const PHASE_LABELS = Object.fromEntries(
  TRAINING_PHASES.map(p => [p.value, p.label])
);

// Map user-facing phase value → nutritionEngine goal key
export function phaseToNutritionKey(phase) {
  return TRAINING_PHASES.find(p => p.value === phase)?.nutritionKey ?? 'maintain';
}

// Map user-facing phase value → coaching system phase key (for weeklyCoach / planEngine)
// Falls back to 'maint' for unknown phases but logs a warning first, silent
// maintenance was masking data corruption / version skew bugs.
export function phaseToCoachingKey(phase) {
  const match = TRAINING_PHASES.find(p => p.value === phase);
  if (!match) {
    try {
      // eslint-disable-next-line global-require
      require('./errorLog').logWarn(
        'coachingGoals.phaseToCoachingKey',
        `unknown phase "${phase}", falling back to maint`,
        { phase },
      );
    } catch (_) { /* errorLog itself failed, nothing more to do */ }
    return 'maint';
  }
  return match.coachingPhaseKey;
}

// Map days per week → nutritionEngine activity level
export function daysToActivityLevel(daysPerWeek) {
  if (daysPerWeek <= 2) return 'light';
  if (daysPerWeek <= 4) return 'moderate';
  if (daysPerWeek <= 5) return 'active';
  return 'very_active';
}

// Build the exact input object calculateNutritionTargets expects from a user's
// stored profile fields. Single source of truth so the onboarding wizard and the
// Update-Your-Plan flow can never drift on which inputs reach the engine. The
// previous bug was exactly that drift: onboarding passed bodyFatSource (so BMR
// used Katch-McArdle) while the update flow omitted it (so BMR fell back to
// Mifflin), producing materially different calories from an unchanged body.
//
// Keep this equivalent across both call sites: any change here moves both
// onboarding and Update-Your-Plan output, so they always agree for the same
// profile. experienceLevel scales the surplus on lean_gain/build phases
// (advanced and competitive lifters gain fat fast above a modest surplus;
// beginners use a larger one), and it has no effect on maintenance or deficit
// phases. It falls back to 'intermediate' (the engine's own default) when the
// profile carries no experience.
export function buildNutritionEngineInputs({
  sex,
  age,
  heightCm,
  weightKg,
  bodyFatPct = null,
  bodyFatSource = null,
  daysPerWeek,
  trainingPhase,
  trainingGoal = null,
  proteinApproach = null,
  experience = null,
  pregnancy = null,
}) {
  // Range-guard body fat the same way the onboarding wizard does, so a corrupt
  // or fat-fingered reading can't flip the BMR formula or poison protein. A
  // source is only meaningful when a usable percentage came with it.
  const bf = Number(bodyFatPct);
  const safeBf = Number.isFinite(bf) && bf > 0 && bf < 60 ? bf : null;
  // Sex is REQUIRED at onboarding (founder 2026-07-01) and drives the SACRED ED
  // calorie floor. This is the single choke point where sex enters the nutrition
  // engine, so guard it: a missing/invalid value here means enforcement was
  // bypassed somewhere upstream — surface it loudly (Sentry) rather than let it
  // pass silently. We do NOT invent a sex (the engine keeps 1500 male / 1200
  // female by real value); the guard exists so any enforcement gap is caught.
  if (sex !== 'male' && sex !== 'female') {
    try {
      // eslint-disable-next-line global-require
      require('./errorLog').logError('nutrition.sexMissing', new Error('nutrition engine input has no valid biological sex'), { sex: sex ?? null });
    } catch (_) { /* logging is best-effort */ }
  }
  return {
    sex,
    ageYears: age,
    heightCm,
    weightKg,
    bodyFatPercent: safeBf,
    bodyFatSource: safeBf != null ? (bodyFatSource ?? null) : null,
    activityLevel: daysToActivityLevel(daysPerWeek),
    goal: phaseToNutritionKey(trainingPhase),
    trainingGoal,
    proteinApproach,
    experienceLevel: experience ?? 'intermediate',
    ...(pregnancy ? { pregnancy } : {}),
  };
}

// ─── Profile migration ─────────────────────────────────────────────────────
//
// Existing user profiles store legacy trainingGoal values that no longer
// exist post-merge. Run this on every profile load so the new code paths
// see clean values without forcing the user to re-onboard.

export function migrateProfileGoals(profile) {
  if (!profile || typeof profile !== 'object') return profile;
  const out = { ...profile };
  switch (profile.trainingGoal) {
    case 'general_hypertrophy':
      out.trainingGoal = 'general';
      break;
    case 'strength_hypertrophy':
      out.trainingGoal = 'general';
      // Don't clobber a user-set phase that's already a phase (e.g. cut).
      // Only assume strength_size if their phase was the auto-derived
      // surplus default (bulk / lean_gain).
      if (profile.trainingPhase === 'bulk' || profile.trainingPhase === 'lean_gain' || !profile.trainingPhase) {
        out.trainingPhase = 'strength_size';
      }
      break;
    case 'weak_point_spec':
      out.trainingGoal = 'general';
      if (profile.trainingPhase === 'bulk' || profile.trainingPhase === 'lean_gain' || !profile.trainingPhase) {
        out.trainingPhase = 'weak_point';
      }
      break;
    default:
      // mens_physique / classic_physique / bodybuilding / bikini /
      // wellness / figure / womens_physique → unchanged
      break;
  }
  return out;
}

// ─── Volume overlays per physique category ──────────────────────────────────
//
// Multipliers applied to computed weekly set targets in planEngine.
// 1.0 = no change. Values are relative to the balanced intermediate baseline.
// Scientific basis for each:
//
// general:         Balanced volume across all muscles. No overlay applied.
//
// mens_physique:   Judged from front/back, upper body only. Shoulder width
//                  and lat V-taper drive the look. Legs de-emphasised (shorts).
//                  Traps reduced (large traps narrow the shoulder-neck visual gap).
//
// classic_physique: All groups judged. Calves specifically called out.
//                   Shoulder-to-waist ratio critical. Waist control via reduced abs.
//
// bodybuilding:    Maximum development everywhere. Everything pushed towards MRV.
//
// bikini:          Glutes and hamstrings are the primary judging criterion.
//                  Upper body stays lean and proportional. Waist stays small.
//
// wellness:        Like bikini but heavier lower body overall, quads as well
//                  as glutes and hamstrings. Differentiates from bikini judging.
//
// figure:          Athletic symmetry. Capped shoulders, wide back, developed
//                  glutes. More muscular than bikini, less than physique.
//
// womens_physique: Balanced mass closest to the male bodybuilding model.
//                  All groups developed within a feminine frame.

export const GOAL_OVERLAYS = {
  general: {}, // no per-muscle bias, balanced volume

  // ── Male categories ──

  mens_physique: {
    side_delts:  1.40,  // primary width driver
    back:        1.30,  // lats create the V-taper
    rear_delts:  1.25,  // shoulder roundness and detail
    chest:       1.20,  // upper-body mass
    biceps:      1.15,
    triceps:     1.15,
    front_delts: 1.10,
    traps:       0.70,  // large traps narrow the shoulder-neck gap visually
    quads:       0.70,  // covered in competition, de-emphasised
    hamstrings:  0.70,
    glutes:      0.60,
    calves:      0.65,
    abs:         0.60,  // waist stays visually small
  },

  classic_physique: {
    calves:      1.30,  // heavily judged in classic
    side_delts:  1.25,
    back:        1.20,
    chest:       1.15,
    biceps:      1.15,
    triceps:     1.15,
    quads:       1.15,  // legs are displayed
    rear_delts:  1.15,
    hamstrings:  1.10,
    glutes:      1.05,
    traps:       0.85,
    abs:         0.80,  // waist control
  },

  bodybuilding: {
    chest:       1.20,
    back:        1.20,
    side_delts:  1.20,
    biceps:      1.20,
    triceps:     1.20,
    quads:       1.20,
    calves:      1.25,
    rear_delts:  1.15,
    hamstrings:  1.15,
    glutes:      1.15,
    traps:       1.15,
    abs:         1.10,
    front_delts: 1.10,
    forearms:    1.15,
  },

  // ── Female categories ──

  bikini: {
    glutes:      1.55,  // primary judging criterion
    hamstrings:  1.35,  // glute-ham tie-in
    adductors:   1.10,  // inner-thigh / lower-body line
    side_delts:  1.15,  // capped shoulder look
    back:        1.10,
    rear_delts:  1.05,
    quads:       0.90,  // not overly developed
    chest:       0.80,
    biceps:      0.90,
    triceps:     0.90,
    abs:         0.65,  // waist stays small
    traps:       0.70,
    calves:      0.80,
  },

  wellness: {
    glutes:      1.60,  // even more than bikini
    quads:       1.35,  // key differentiator from bikini
    hamstrings:  1.40,
    adductors:   1.40,  // judged lower-body sweep, a Wellness driver
    side_delts:  1.10,
    back:        1.10,
    rear_delts:  1.05,
    chest:       0.85,
    biceps:      0.90,
    triceps:     0.90,
    abs:         0.70,
    traps:       0.75,
    calves:      0.90,
  },

  figure: {
    side_delts:  1.30,  // capped shoulders central to figure
    back:        1.25,
    rear_delts:  1.20,
    glutes:      1.25,
    adductors:   1.10,
    hamstrings:  1.15,
    quads:       1.10,
    chest:       1.05,
    biceps:      1.10,
    triceps:     1.10,
    abs:         0.80,
    calves:      1.05,
    traps:       0.85,
  },

  womens_physique: {
    side_delts:  1.25,
    back:        1.25,
    quads:       1.20,
    glutes:      1.20,
    hamstrings:  1.15,
    chest:       1.10,
    biceps:      1.15,
    triceps:     1.15,
    calves:      1.15,
    rear_delts:  1.15,
    abs:         0.85,
    traps:       1.00,
    adductors:   1.10,
  },

  womens_bodybuilding: {
    back:        1.30,
    side_delts:  1.25,
    rear_delts:  1.20,
    quads:       1.35,
    hamstrings:  1.30,
    glutes:      1.20,
    chest:       1.15,
    biceps:      1.20,
    triceps:     1.20,
    calves:      1.25,
    abs:         1.10,
    traps:       1.10,
    adductors:   1.10,
  },
};

// ─── Phase overlays (applied on top of GOAL_OVERLAYS) ──────────────────────
//
// strength_size: compound-dominant. Reduce isolation-heavy muscles so the
//   sets budget goes to prime movers. (Previously lived under
//   GOAL_OVERLAYS.strength_hypertrophy when this was mis-filed as a goal.)
//
// weak_point: handled by separate weak-point logic in planEngine, empty
//   here so we don't double-up.
//
// All other phases (bulk, cut, lean_gain, recomp, maintain) leave the
// per-muscle distribution alone. Phase affects calories and overall volume
// tuning via NUT_MULT, not muscle-level emphasis.

export const PHASE_OVERLAYS = {
  strength_size: {
    side_delts: 0.70, rear_delts: 0.70, biceps: 0.80, triceps: 0.80,
    abs: 0.80, calves: 0.70, traps: 0.85, forearms: 0.80,
  },
  weak_point: {}, // handled by separate weak-point logic in planEngine
};

// ─── Goal-specific weekly coaching training notes ───────────────────────────

export function getTrainingNote(trainingGoal, volumeSignal, trainingSignal, matrixDeload) {
  if (matrixDeload) {
    return 'Several signs point to fatigue building up, so your coach is taking some sets out.';
  }

  // A single-week pull-back: recovery has dipped but it is not yet a full
  // deload (that needs a second poor week). Without this branch a 'reduce'
  // signal fell through to the push copy below, so the note told the user to
  // push while the prescription said reduce.
  if (trainingSignal === 'reduce') {
    const reduceNotes = {
      general:             'Your recovery dipped this week, so your coach is taking some sets out of each muscle group to give it time to come back.',
      mens_physique:       'Your recovery dipped this week, so your coach is taking some sets out of each muscle group, shoulders and back included, to give it time to come back.',
      classic_physique:    'Your recovery dipped this week, so your coach is taking some sets out of every muscle group, calves, shoulders and back included, to give it time to come back.',
      bodybuilding:        'Your recovery dipped this week, so your coach is taking some sets out of every muscle group to give it time to come back.',
      bikini:              'Your recovery dipped this week, so your coach is taking some sets out of each muscle group, glutes and hamstrings included, to give it time to come back.',
      wellness:            'Your recovery dipped this week, so your coach is taking some sets out of each muscle group, lower body included, to give it time to come back.',
      figure:              'Your recovery dipped this week, so your coach is taking some sets out of each muscle group, shoulders, back and glutes included, to give it time to come back.',
      womens_physique:     'Your recovery dipped this week, so your coach is taking some sets out of every muscle group, back and shoulders included, to give it time to come back.',
      womens_bodybuilding: 'Your recovery dipped this week, so your coach is taking some sets out of every muscle group to give it time to come back.',
    };
    return reduceNotes[trainingGoal] ?? reduceNotes.general;
  }

  if (trainingSignal === 'hold') {
    const holdNotes = {
      general:             'Your sets stay the same this week. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      mens_physique:       'Your sets stay the same this week, shoulder and back workouts included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      classic_physique:    'Your sets stay the same this week, every muscle group included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      bodybuilding:        'Your sets stay the same this week across every muscle group. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      bikini:              'Your sets stay the same this week, glute and hamstring workouts included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      wellness:            'Your sets stay the same this week, lower-body workouts included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      figure:              'Your sets stay the same this week, shoulder, back and glute workouts included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      womens_physique:     'Your sets stay the same this week, every muscle group included. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
      womens_bodybuilding: 'Your sets stay the same this week across every muscle group. Your coach adds more only when neither your training nor your recovery that week points to holding back.',
    };
    return holdNotes[trainingGoal] ?? holdNotes.general;
  }

  if (volumeSignal >= 2) {
    const pushHighNotes = {
      general:             'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets.',
      mens_physique:       'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      classic_physique:    'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      bodybuilding:        'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      bikini:              'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      wellness:            'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      figure:              'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      womens_physique:     'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
      womens_bodybuilding: 'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets for each muscle that can take them.',
    };
    return pushHighNotes[trainingGoal] ?? pushHighNotes.general;
  }

  // A push week whose volume step was held back (the volume-memory hold or
  // the coordination gate zero volumeSignal but leave trainingSignal 'push').
  // The decision card says volume is not rising, so the note must not offer a
  // step up. Lead review 2026-10-21.
  if (!(volumeSignal >= 1)) {
    const steadyNotes = {
      general:             'Your recovery is solid, and your training carries on as planned this week.',
      mens_physique:       'Your recovery is solid, and your training carries on as planned this week, shoulders and back included.',
      classic_physique:    'Your recovery is solid, and your training carries on as planned this week across every muscle group.',
      bodybuilding:        'Your recovery is solid, and your training carries on as planned this week across every muscle group.',
      bikini:              'Your recovery is solid, and your training carries on as planned this week, glutes and hamstrings included.',
      wellness:            'Your recovery is solid, and your training carries on as planned this week, lower body included.',
      figure:              'Your recovery is solid, and your training carries on as planned this week, shoulders, back and glutes included.',
      womens_physique:     'Your recovery is solid, and your training carries on as planned this week across every muscle group.',
      womens_bodybuilding: 'Your recovery is solid, and your training carries on as planned this week across every muscle group.',
    };
    return steadyNotes[trainingGoal] ?? steadyNotes.general;
  }

  // volumeSignal === 1, push lightly
  const pushNotes = {
    general:             'Your recovery is solid, so there is room for a small step up in sets.',
    mens_physique:       'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    classic_physique:    'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    bodybuilding:        'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    bikini:              'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    wellness:            'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    figure:              'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    womens_physique:     'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
    womens_bodybuilding: 'Your recovery is solid, so there is room for a small step up in sets for each muscle that can take them.',
  };
  return pushNotes[trainingGoal] ?? pushNotes.general;
}
