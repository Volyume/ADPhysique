// Is this person one the coach's figures are withheld from? The app asks first, on the phone; this asks again from the
// person's own cloud rows, through their own sign-in, and either one saying yes means no question is sent.
//
// It mirrors coachFiguresWithheld (src/lib/coachOutput/coachLines.js:32) as CoachOutputScreen.js:2969 feeds it, and is
// stricter in two places on purpose. An unknown age is withheld, where deficitHoldReason lets it through (the app's own
// check for this feature withholds it too). And no body-profile row is withheld, where the app falls back to the profile
// on the phone: without the row, the screener's score may simply not have reached the cloud yet.
//
// A read that fails is withheld. What the app treats as the ordinary default is treated the same here, and only these:
//   - no open flag row: no flag                       (safetyState.js:77, getOpenEdPatternFlag gives null)
//   - no calm-mode row: calm mode is off              (safetyState.js:76, `v || 'unspecified'`)
//   - the screener was never answered: not positive   (CoachOutputScreen.js:2973, `scoffScore ?? 0`)
//   - height or weight unknown: no low-BMI reason     (nutritionEngine.js:740, "a missing one never invents a reason")
import { MIN_AGE_YEARS, MIN_BMI, SCREENER_POSITIVE_FROM } from './limits.ts'

const CALM_KEY = '@volyume_wellbeing_mode' // src/lib/wellbeing.js:17
const PROFILE_KEY = '@volyume_user_profile_' // src/store/useAppStore.js:19, followed by the person's id
const MS_PER_YEAR = 365.2425 * 86400000 // src/lib/ageFromDateOfBirth.js:15

type Row = Record<string, unknown>
export interface OwnRows { openFlags: Row[]; prefs: Row[]; body: Row | null; weights: Row[] }

// A figure counts only when it is a real one above zero (deficitHoldReason, nutritionEngine.js:741).
const known = (v: unknown): number | null => (
  v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null
)

// src/lib/ageFromDateOfBirth.js:17
function ageFrom(dateOfBirth: unknown, nowMs: number): number | null {
  const born = dateOfBirth ? new Date(String(dateOfBirth)) : null
  if (!born || !Number.isFinite(born.getTime())) return null
  return Math.floor((nowMs - born.getTime()) / MS_PER_YEAR)
}

export function withheldFrom({ openFlags, prefs, body, weights }: OwnRows, userId: string, nowMs: number): boolean {
  if (openFlags.length > 0) return true
  if (prefs.some((p) => p.key === CALM_KEY && p.value === 'calm')) return true // wellbeing.js:46
  if (!body) return true

  // The profile the app keeps on the phone, which it also saves here as text. Unreadable is withheld.
  let saved: Row = {}
  const blob = prefs.find((p) => p.key === PROFILE_KEY + userId)?.value
  if (blob) {
    try { saved = JSON.parse(String(blob)) } catch (_) { return true }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return true
  }

  // safetyState.js:51 (2 or more). The app can hold the score in either place, so the higher one counts.
  const score = Math.max(known(body.scoff_score) ?? 0, known(saved.scoffScore) ?? 0)
  if (score >= SCREENER_POSITIVE_FROM) return true

  // maintenanceInputs.js:45 to 51: the date of birth first, a saved age only without one; the body profile's height
  // first, then the saved one; the latest weigh-in first, then the saved weight.
  const age = body.date_of_birth ? ageFrom(body.date_of_birth, nowMs) : (known(saved.ageYears) ?? known(saved.age))
  if (age == null || age < MIN_AGE_YEARS) return true
  const height = known(body.height_cm ?? saved.heightCm)
  const weight = known(weights[0]?.weight_kg ?? saved.weightKg)
  return height != null && weight != null && weight / ((height / 100) ** 2) < MIN_BMI
}

// `client` carries the person's own sign-in, so the database's own rules limit every read to their rows.
// deno-lint-ignore no-explicit-any
export async function figuresWithheld(client: any, userId: string, nowMs = Date.now()): Promise<boolean> {
  try {
    const [flags, prefs, body, weights] = await Promise.all([
      // database.js:14227 getOpenEdPatternFlag
      client.from('ed_pattern_flags').select('id').eq('user_id', userId)
        .is('cleared_at', null).is('deleted_at', null).limit(1),
      client.from('user_prefs').select('key, value').eq('user_id', userId).in('key', [CALM_KEY, PROFILE_KEY + userId]),
      // date_of_birth is the column the app writes (sync.js:1727); birth_date is an old one it never does.
      client.from('user_body_profile').select('date_of_birth, height_cm, scoff_score').eq('user_id', userId).maybeSingle(),
      // maintenanceInputs.js:60 latestWeighIn: the newest one above zero
      client.from('morning_weights').select('weight_kg').eq('user_id', userId)
        .is('deleted_at', null).gt('weight_kg', 0).order('logged_at', { ascending: false }).limit(1),
    ])
    if (flags.error || prefs.error || body.error || weights.error) return true
    if (!Array.isArray(flags.data) || !Array.isArray(prefs.data) || !Array.isArray(weights.data)) return true
    return withheldFrom({ openFlags: flags.data, prefs: prefs.data, body: body.data, weights: weights.data }, userId, nowMs)
  } catch (_) {
    return true
  }
}
