/**
 * planLibraryFilters.js: the library's days, level and equipment filters, the one line on who a plan suits,
 * and which filter to drop when nothing matches. All from the plan's own saved tags and difficulty. Pure.
 */
import { getPlanDays, planEquipmentAllows } from './onboarding/freeStarter';
import { planEquipmentLabel } from './planDisplay';

export const NO_FILTERS = Object.freeze({ days: null, level: null, equipment: null });

export const LEVEL_OPTIONS = Object.freeze([
  { key: '0', label: 'Beginner' },
  { key: '1', label: 'Intermediate' },
  { key: '2', label: 'Advanced' },
]);

// The keys planEquipmentAllows reads. A full gym can run anything, so it is "Any equipment".
export const EQUIPMENT_FILTER_OPTIONS = Object.freeze([
  { key: 'bodyweight', label: 'No equipment' },
  { key: 'dumbbell', label: 'Dumbbells only' },
  { key: 'kettlebell', label: 'Kettlebells' },
  { key: 'band', label: 'Bands' },
]);

const FILTER_NAMES = Object.freeze({ days: 'days', level: 'level', equipment: 'equipment' });

/** The days-per-week values the plans actually have, ascending. */
export function dayOptions(plans) {
  const days = [...new Set((plans ?? []).map(getPlanDays).filter((d) => d != null))].sort((a, b) => a - b);
  return days.map((d) => ({ key: String(d), label: `${d} days a week` }));
}

export function matchesPlanFilters(plan, filters) {
  const { days, level, equipment } = filters ?? NO_FILTERS;
  if (days != null && String(getPlanDays(plan)) !== days) return false;
  if (level != null && String(plan?.difficulty) !== level) return false;
  if (equipment != null && !planEquipmentAllows(plan, equipment)) return false;
  return true;
}

/**
 * With nothing to show: the first filter whose removal alone brings plans back, and how many.
 * Null when no filter is set or no single one would do it.
 */
export function filterToDrop(plans, filters) {
  for (const key of Object.keys(FILTER_NAMES)) {
    if (filters?.[key] == null) continue;
    const count = plans.filter((p) => matchesPlanFilters(p, { ...filters, [key]: null })).length;
    if (count > 0) return { key, name: FILTER_NAMES[key], count };
  }
  return null;
}

const AUDIENCE = Object.freeze(['For beginners', 'For intermediate lifters', 'For advanced lifters']);

/** Who a plan suits, as the parts of its one line: level, days, minutes, and kit where it is not a full gym. */
export function planSuitsParts(plan, { minutes = null, short = false } = {}) {
  const days = getPlanDays(plan);
  const kit = planEquipmentLabel(plan);
  return [
    plan?.difficulty != null ? (AUDIENCE[plan.difficulty] ?? AUDIENCE[1]) : null,
    days != null ? (short ? `${days} days` : `${days} days a week`) : null,
    minutes != null ? `${minutes} min` : null,
    kit !== 'Full gym' ? kit.replace(/ /g, '\u00a0') : null,
  ].filter(Boolean);
}
