/**
 * knownSetupAnswers.js: what coaching set-up already knows about a person who started quickly, as the
 * values its fields hold, so nothing known is asked again. Only explicit saved answers; anything missing
 * or out of range stays empty and is asked as before. No safety or consent answer is here. Pure.
 */
import { kgToLbs, kgToStoneLbsStrings, usesImperialHeight, resolveBodyWeightUnit } from './units';
import { ageYearsFromDateOfBirth } from './profileAge';
import { normaliseItems, seedEquipment } from './equipmentItems';

// An older weigh-in is not today's weight, and set-up logs what it is given as today's.
const EXPERIENCE = ['beginner', 'intermediate', 'advanced', 'competitive'];
export const RECENT_WEIGHT_MS = 14 * 24 * 60 * 60 * 1000;

const within = (v, min, max) => (Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) >= min && Number(v) <= max ? Number(v) : null);

export function knownSetupAnswers({ profile, bodyProfile = null, lastWeighIn = null, now = Date.now() } = {}) {
  const p = profile || {};
  const out = {};
  const sex = p.sex ?? bodyProfile?.sex;
  if (sex === 'male' || sex === 'female') out.sex = sex;
  const age = within(ageYearsFromDateOfBirth(bodyProfile?.dateOfBirth, new Date(now)) ?? p.age, 13, 100);
  if (age != null) out.age = String(Math.floor(age));
  const unit = p.bodyWeightUnits ? resolveBodyWeightUnit(p.bodyWeightUnits) : null;
  const height = within(bodyProfile?.heightCm ?? p.heightCm, 100, 250);
  if (height != null) {
    if (unit && usesImperialHeight(unit)) {
      const inches = Math.round(height / 2.54);
      Object.assign(out, { heightUnits: 'imperial', heightFt: String(Math.floor(inches / 12)), heightIn: String(inches % 12) });
    } else {
      Object.assign(out, { heightUnits: 'metric', heightCm: String(Math.round(height)) });
    }
  }
  const recent = lastWeighIn && now - lastWeighIn.loggedAt <= RECENT_WEIGHT_MS ? within(lastWeighIn.weightKg, 25, 350) : null;
  if (recent != null && unit === 'st') {
    const s = kgToStoneLbsStrings(recent);
    Object.assign(out, { bodyWeightSt: s.stoneStr, bodyWeightStLbs: s.lbsStr });
  } else if (recent != null && unit) {
    out.bodyWeight = String(Math.round((unit === 'lbs' ? kgToLbs(recent) : recent) * 10) / 10);
  }
  if (EXPERIENCE.includes(p.experience)) out.experience = p.experience;
  const days = within(p.daysPerWeek, 2, 6);
  if (days != null) out.daysPerWeek = days;
  if (p.equipment || normaliseItems(p.equipmentItems).length > 0) {
    const { items, answer } = seedEquipment(p);
    Object.assign(out, { equipment: answer, equipmentItems: items });
  }
  return out;
}
