/**
 * The rest of the person's own records for "Export everything (CSV)": the
 * tables the workout, food and weight sections do not cover. One section per
 * kind of record, over all history, deleted rows left out, units in the column
 * headers. Tape measurements and height follow the person's length unit.
 *
 * Left out on purpose (the full JSON backup carries them): what the app works
 * out for itself (coach reviews, insights, rollups, volume plans, scan
 * results), device caches and server-held records. Progress photos are files
 * on the phone and are not part of a spreadsheet export.
 */
import { csvEscape } from './food/csvExport';
import { localDayKey } from './dayKey';
import { cmToLength } from './units';
import { onWeightLossMedicine, pregnancyAnswerOf } from './bodyAnswers';

const KG_TO_LB = 2.2046226218;

const pad2 = (n) => String(n).padStart(2, '0');

function day(ms) {
  if (ms == null || !Number.isFinite(new Date(Number(ms)).getTime())) return '';
  return localDayKey(Number(ms));
}

function time(ms) {
  const d = new Date(Number(ms));
  if (ms == null || !Number.isFinite(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const has = (v) => v != null && v !== '' && Number.isFinite(Number(v));
const kg2 = (v) => (has(v) ? Number(v).toFixed(2) : '');
const lb1 = (v) => (has(v) ? (Number(v) * KG_TO_LB).toFixed(1) : '');

const SITES = [
  ['chest', 'chest_cm'],
  ['shoulders', 'shoulders_cm'],
  ['arm', 'arm_cm'],
  ['forearm', 'forearm_cm'],
  ['waist', 'waist_cm'],
  ['hips', 'hips_cm'],
  ['thigh', 'thigh_cm'],
  ['hamstring', 'ham_cm'],
  ['calf', 'calf_cm'],
];

const length = (cm, unit) => (has(cm) ? cmToLength(cm, unit) : '');

// A column is [header, key] or [header, (row, ctx) => value].
const col = (name) => [name, name];

const EXERCISE_NAME = 'COALESCE(ce.name, e.name)';
const exerciseJoin = (ref) => `LEFT JOIN exercises e ON e.id = ${ref}.exercise_id
  LEFT JOIN custom_exercises ce ON ce.id = ${ref}.exercise_id AND ce.user_id = ${ref}.user_id`;

/**
 * Every section, in file order. `sql` takes the user id once. `columns` may be
 * a function of the person's length unit and the rows read.
 */
export const OWN_DATA_SECTIONS = Object.freeze([
  {
    key: 'measurements',
    title: 'Body measurements and body fat',
    // Prints its header even when empty, as the three sections before it do.
    always: true,
    sql: `SELECT * FROM body_metric_log WHERE user_id = ? AND deleted_at IS NULL ORDER BY logged_at ASC`,
    columns: ({ lengthUnit }) => [
      ['date', (r) => day(r.logged_at)],
      ['time', (r) => time(r.logged_at)],
      ['weight_kg', (r) => kg2(r.weight_kg)],
      ['weight_lb', (r) => lb1(r.weight_kg)],
      col('body_fat_percent'),
      col('body_fat_source'),
      ...SITES.map(([site, column]) => [`${site}_${lengthUnit}`, (r) => length(r[column], lengthUnit)]),
      ['note', 'notes'],
    ],
  },
  {
    key: 'workoutDiary',
    title: 'Workout notes and ratings (one row per finished workout)',
    sql: `SELECT w.*, (SELECT GROUP_CONCAT(n.note, ' | ') FROM workout_notes_v2 n
            WHERE n.workout_id = w.id AND n.user_id = w.user_id AND n.deleted_at IS NULL) AS added_notes
          FROM workouts w WHERE w.user_id = ? AND w.is_completed = 1 AND w.deleted_at IS NULL
          ORDER BY w.started_at ASC`,
    columns: () => [
      ['date', (r) => day(r.started_at)],
      ['time', (r) => time(r.started_at)],
      ['workout', 'name'],
      col('duration_minutes'),
      ['note', 'notes'],
      col('added_notes'),
      col('session_difficulty'),
      col('overall_pump'),
      col('soreness_24h_before'),
      col('fatigue_level'),
      col('sleep_quality'),
      col('energy_score'),
      col('joint_discomfort'),
    ],
  },
  {
    key: 'exerciseNotes',
    title: 'Exercise notes',
    sql: `SELECT n.note, n.updated_at, ${EXERCISE_NAME} AS exercise FROM exercise_user_notes n ${exerciseJoin('n')}
          WHERE n.user_id = ? AND n.deleted_at IS NULL ORDER BY n.updated_at ASC`,
    columns: () => [['date', (r) => day(r.updated_at)], col('exercise'), col('note')],
  },
  {
    key: 'reminderNotes',
    title: 'Reminder notes for next time',
    sql: `SELECT n.note, n.created_at, ${EXERCISE_NAME} AS exercise FROM workout_notes n ${exerciseJoin('n')}
          WHERE n.user_id = ? ORDER BY n.created_at ASC`,
    columns: () => [['date', (r) => day(r.created_at)], col('exercise'), col('note')],
  },
  {
    key: 'liftTargets',
    title: 'Lift targets',
    sql: `SELECT g.*, ${EXERCISE_NAME} AS exercise FROM exercise_goals g ${exerciseJoin('g')}
          WHERE g.user_id = ? AND g.deleted_at IS NULL ORDER BY g.created_at ASC`,
    columns: () => [
      col('exercise'),
      ['target_weight_kg', (r) => kg2(r.target_weight)],
      ['target_weight_lb', (r) => lb1(r.target_weight)],
      ['set_date', (r) => day(r.created_at)],
      ['target_date', (r) => day(r.target_date)],
      ['reached_date', (r) => day(r.achieved_at)],
    ],
  },
  {
    key: 'customExercises',
    title: 'Your own exercises',
    sql: `SELECT * FROM custom_exercises WHERE user_id = ? AND deleted_at IS NULL ORDER BY name ASC`,
    columns: () => [
      col('name'),
      col('primary_muscle'),
      col('secondary_muscles'),
      col('equipment'),
      col('exercise_type'),
      col('default_rep_min'),
      col('default_rep_max'),
      col('increment_kg'),
      col('notes'),
    ],
  },
  {
    key: 'routines',
    title: 'Plans and saved workouts (one row per exercise)',
    sql: `SELECT f.name AS folder, p.name AS plan, r.name AS workout, re.order_in_routine, re.recommended_sets,
            re.recommended_reps_min, re.recommended_reps_max, re.starting_weight, re.rest_seconds, re.notes,
            COALESCE(ce.name, e.name, re.exercise_name) AS exercise
          FROM routines r
          LEFT JOIN programmes p ON p.id = r.programme_id
          LEFT JOIN plan_folders f ON f.id = p.folder_id AND f.deleted_at IS NULL
          LEFT JOIN routine_exercises re ON re.routine_id = r.id AND re.deleted_at IS NULL
          LEFT JOIN exercises e ON e.id = re.exercise_id
          LEFT JOIN custom_exercises ce ON ce.id = re.exercise_id AND ce.user_id = r.user_id
          WHERE r.user_id = ? AND r.deleted_at IS NULL AND p.deleted_at IS NULL
            AND COALESCE(r.is_library, 0) = 0
          ORDER BY p.name, r.name, re.order_in_routine`,
    columns: () => [
      col('folder'),
      col('plan'),
      col('workout'),
      col('exercise'),
      ['sets', 'recommended_sets'],
      ['reps_min', 'recommended_reps_min'],
      ['reps_max', 'recommended_reps_max'],
      ['starting_weight_kg', 'starting_weight'],
      col('rest_seconds'),
      ['note', 'notes'],
    ],
  },
  {
    key: 'exercisePreferences',
    title: 'Exercise preferences',
    sql: `SELECT i.kind, i.reason, i.updated_at, ${EXERCISE_NAME} AS exercise FROM exercise_intent i ${exerciseJoin('i')}
          WHERE i.user_id = ? AND i.deleted_at IS NULL ORDER BY i.updated_at ASC`,
    columns: () => [['date', (r) => day(r.updated_at)], col('exercise'), ['preference', 'kind'], col('reason')],
  },
  {
    key: 'trainingBlocks',
    title: 'Training blocks',
    sql: `SELECT * FROM mesocycles WHERE user_id = ? AND deleted_at IS NULL ORDER BY start_date ASC`,
    columns: () => [col('name'), col('start_date'), col('end_date'), col('planned_weeks'), col('status')],
  },
  {
    key: 'steps',
    title: 'Daily steps',
    sql: `SELECT * FROM daily_steps WHERE user_id = ? ORDER BY entry_date ASC`,
    columns: () => [['date', 'entry_date'], col('steps'), col('source')],
  },
  {
    key: 'cardio',
    title: 'Cardio',
    sql: `SELECT * FROM cardio_log WHERE user_id = ? AND deleted_at IS NULL ORDER BY entry_date ASC, created_at ASC`,
    columns: () => [
      ['date', 'entry_date'],
      ['activity', 'activity_name'],
      col('duration_min'),
      col('intensity'),
      ['distance_unit_not_recorded', 'distance'],
      ['avg_heart_rate_bpm', 'avg_hr'],
      ['estimated_kcal', 'est_kcal'],
      ['note', 'notes'],
    ],
  },
  {
    key: 'checkIns',
    title: 'Weekly check-ins',
    sql: `SELECT * FROM weekly_checkins WHERE user_id = ? AND deleted_at IS NULL ORDER BY week_start ASC`,
    columns: () => [
      ['week_start', (r) => day(r.week_start)],
      col('energy_score'),
      col('soreness_score'),
      col('stress_score'),
      col('sleep_hours'),
      col('sleep_quality'),
      col('training_performance'),
      col('joint_pain'),
      col('sore_muscles'),
      col('cals_adherence'),
      col('steps_adherence'),
      col('steps_avg'),
      col('cardio_adherence'),
      ['note', 'notes'],
    ],
  },
  {
    key: 'limits',
    title: 'Injuries and limits',
    sql: `SELECT * FROM capability_constraints WHERE user_id = ? AND deleted_at IS NULL ORDER BY starts_at ASC`,
    columns: () => [
      ['start_date', (r) => day(r.starts_at)],
      ['end_date', (r) => day(r.ended_at ?? r.ends_at)],
      col('state'),
      col('source'),
      ['kind', 'rule_kind'],
      ['value', 'rule_value'],
      ['side', 'laterality'],
    ],
  },
  {
    key: 'profile',
    title: 'Profile',
    sql: `SELECT * FROM user_body_profile WHERE user_id = ? AND deleted_at IS NULL`,
    columns: ({ lengthUnit }) => [
      col('sex'),
      col('date_of_birth'),
      [`height_${lengthUnit}`, (r) => length(r.height_cm, lengthUnit)],
      col('experience_level'),
      col('training_age_years'),
      col('primary_goal'),
      // The two answers from Settings, Coaching: they live in the app's profile, not on this row (bodyAnswers.js).
      ['pregnancy_or_after_birth', (_r, ctx) => pregnancyAnswerOf(ctx.userProfile) ?? ''],
      ['weight_loss_medicine', (_r, ctx) => (onWeightLossMedicine(ctx.userProfile) ? 'yes' : '')],
    ],
  },
  {
    key: 'nutritionTargets',
    title: 'Nutrition targets',
    sql: `SELECT * FROM nutrition_targets WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at ASC`,
    columns: () => [
      ['date', (r) => day(r.created_at)],
      col('phase'),
      col('goal'),
      ['target_kcal', 'target_kcal'],
      col('protein_g'),
      col('carbs_g'),
      col('fat_g'),
      ['maintenance_kcal', 'tdee'],
      ['bmr_kcal', 'bmr'],
    ],
  },
  {
    key: 'customFoods',
    title: 'Your own foods',
    sql: `SELECT * FROM custom_foods WHERE user_id = ? AND deleted_at IS NULL ORDER BY name ASC`,
    columns: (_ctx, rows) => [
      col('name'),
      col('brand'),
      col('barcode_ean'),
      col('serving_g'),
      col('serving_label'),
      // Every per-100 g figure the table holds, named as the table names it.
      ...Object.keys(rows[0] ?? {})
        .filter((k) => k.endsWith('_100g') && rows.some((r) => r[k] != null))
        .map(col),
      ['note', 'notes'],
    ],
  },
  {
    key: 'recipes',
    title: 'Recipes (one row per ingredient)',
    sql: `SELECT r.name AS recipe, r.total_servings, r.cooked_weight_g, r.notes, i.food_ref, i.quantity_g
          FROM recipes r
          LEFT JOIN recipe_ingredients i ON i.recipe_id = r.id AND i.deleted_at IS NULL
          WHERE r.user_id = ? AND r.deleted_at IS NULL ORDER BY r.name, i.order_index`,
    columns: () => [
      col('recipe'),
      ['servings', 'total_servings'],
      col('cooked_weight_g'),
      ['ingredient', (r, ctx) => ctx.foodName(r.food_ref)],
      col('quantity_g'),
      ['note', 'notes'],
    ],
  },
  {
    key: 'savedMeals',
    title: 'Saved meals (one row per food)',
    sql: `SELECT name, items_json FROM saved_meals WHERE user_id = ? AND deleted_at IS NULL ORDER BY name ASC`,
    expand: (row) => {
      let items = [];
      try { items = JSON.parse(row.items_json); } catch (_) { /* unreadable list: the name still exports */ }
      return (Array.isArray(items) && items.length ? items : [{}]).map((item) => ({ ...item, meal: row.name }));
    },
    columns: () => [
      col('meal'),
      ['food', (r, ctx) => r.name ?? ctx.foodName(r.foodRef)],
      ['quantity_g', 'quantityG'],
      col('kcal'),
      ['protein_g', 'proteinG'],
      ['carbs_g', 'carbsG'],
      ['fat_g', 'fatG'],
      ['fibre_g', 'fibreG'],
    ],
  },
  {
    key: 'favouriteFoods',
    title: 'Favourite and hidden foods',
    sql: `SELECT food_ref, kind, last_used_at FROM food_favourites WHERE user_id = ? AND deleted_at IS NULL ORDER BY last_used_at ASC`,
    columns: () => [
      ['food', (r, ctx) => ctx.foodName(r.food_ref)],
      col('kind'),
      ['last_used', (r) => day(r.last_used_at)],
    ],
  },
]);

/**
 * Reads every section's rows. A failed read throws: an export that silently
 * left records out would not be "everything".
 * @returns {Promise<Object<string, object[]>>}
 */
export async function readOwnData(d, userId) {
  if (!userId) throw new Error('A signed-in user is required to export.');
  const out = {};
  for (const section of OWN_DATA_SECTIONS) {
    const rows = await d.getAllAsync(section.sql, [userId]);
    out[section.key] = section.expand ? rows.flatMap(section.expand) : rows;
  }
  return out;
}

/** The food references the sections need names for. */
export function ownDataFoodRefs(data) {
  const rows = [...(data?.recipes ?? []), ...(data?.favouriteFoods ?? []), ...(data?.savedMeals ?? [])];
  return rows
    .map((r) => r.food_ref ?? (r.name ? null : r.foodRef))
    .filter(Boolean)
    .map((ref) => ({ food_ref: ref }));
}

/**
 * Pure. One { key, title, csv, count } per section that has rows, plus any
 * `always` section; other empty sections are left out of the file.
 */
export function buildOwnDataSections(data, { lengthUnit = 'cm', foodLookup = new Map(), userProfile = null } = {}) {
  const ctx = {
    lengthUnit,
    userProfile,
    foodName: (ref) => (ref ? foodLookup.get(ref)?.name ?? ref : ''),
  };
  return OWN_DATA_SECTIONS.flatMap((section) => {
    let rows = data?.[section.key] ?? [];
    // An answer is exported even when no body profile row was ever saved.
    if (section.key === 'profile' && !rows.length && (pregnancyAnswerOf(userProfile) || onWeightLossMedicine(userProfile))) rows = [{}];
    if (!rows.length && !section.always) return [];
    const columns = section.columns(ctx, rows);
    const lines = [columns.map(([header]) => header).join(',')];
    for (const r of rows) {
      lines.push(columns.map(([, from]) => csvEscape(typeof from === 'function' ? from(r, ctx) : r[from])).join(','));
    }
    return [{ key: section.key, title: section.title, csv: lines.join('\n'), count: rows.length }];
  });
}
