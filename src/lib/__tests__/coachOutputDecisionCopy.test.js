/**
 * coachOutputDecisionCopy.test.js (LOC-866, LOC-855 piece 9, register row F-135).
 *
 * Pins the two pure helpers the Coaching decision screen's rebuild added to viewCopy.js, and the
 * one wording row F-135 needed there:
 *
 *  - decisionWeekRange: the decision writes its week range exactly as the weekly check-in does
 *    ("Mon 7 Sep – Sun 13 Sep", checkinDerive.formatWeekRange, no year), where the old line wrote
 *    "7 Sep to 13 Sep 2026" in capitals. A week that is not a real date reads as before.
 *  - whyRepeatsChangeReason: the reason a training step-up is made is said once. It is true ONLY for
 *    the training hero whose engine reason is push_volume and which has its own note under the change;
 *    every other reason (a safety hold, lagging recovery, the D15 escalation receipt, a calorie reason,
 *    a diet break, a deload) says something the change line does not, and always shows. Nothing the
 *    engine wrote is changed: this only chooses which stored sentence is drawn.
 *  - the sleep row is written out ("7.5 hours a night"), one unit style beside "a week" and "7 days".
 */
import { decisionWeekRange, whyRepeatsChangeReason, buildWeekRows, weekRangeLabel } from '../coachOutput/viewCopy';
import { formatWeekRange } from '../checkinDerive';

describe('decisionWeekRange', () => {
  const monday = new Date(2026, 8, 7).getTime(); // Mon 7 Sep 2026, local

  test('is the weekly check-in\'s own range: weekdays, no year, an en dash', () => {
    expect(decisionWeekRange(monday)).toBe('Mon 7 Sep – Sun 13 Sep');
    expect(decisionWeekRange(monday)).toBe(formatWeekRange(new Date(monday)));
  });

  test('is not the old "7 Sep to 13 Sep 2026" line', () => {
    expect(weekRangeLabel(monday)).toBe('7 Sep to 13 Sep 2026'); // the shared helper other screens use is untouched
    expect(decisionWeekRange(monday)).not.toMatch(/ to |2026/);
  });

  test('a week that is not a date keeps the calm fallback', () => {
    expect(decisionWeekRange(null)).toBe('Week dates unavailable');
    expect(decisionWeekRange(undefined)).toBe('Week dates unavailable');
    expect(decisionWeekRange('not a date')).toBe('Week dates unavailable');
  });
});

describe('whyRepeatsChangeReason', () => {
  const output = (reasonKey, note = 'Your recovery is solid, so there is room for a small step up in volume.') => ({
    primary: { domain: 'training', reasonKey },
    adjustments: { training: { note } },
  });

  test('a training step-up that states its reason under the change does not say it again', () => {
    expect(whyRepeatsChangeReason(output('push_volume'), 'training')).toBe(true);
  });

  test('every other engine reason still shows', () => {
    for (const key of ['recovery_lagging', 'exceeded_escalation', 'deload_suggested', 'off_target_cal_up', 'off_target_cal_down',
      'diet_break_suggested', 'steps_bump', 'ffm_floor_hold', 'rapid_loss_corrected', 'on_target_holding', 'holding_off_target',
      'holding_no_trend', 'low_data_weight', 'building_baseline', 'stabilise_sessions']) {
      expect({ key, repeats: whyRepeatsChangeReason(output(key), 'training') }).toEqual({ key, repeats: false });
    }
  });

  test('only when the hero is the training panel, and only when the change has its own note', () => {
    expect(whyRepeatsChangeReason(output('push_volume'), 'nutrition')).toBe(false);
    expect(whyRepeatsChangeReason(output('push_volume'), 'dietBreak')).toBe(false);
    expect(whyRepeatsChangeReason(output('push_volume'), null)).toBe(false);
    expect(whyRepeatsChangeReason(output('push_volume', ''), 'training')).toBe(false);
    expect(whyRepeatsChangeReason(output('push_volume', '   '), 'training')).toBe(false);
    expect(whyRepeatsChangeReason({ primary: { domain: 'training', reasonKey: 'push_volume' }, adjustments: {} }, 'training')).toBe(false);
  });

  test('an older stored output with no primary, or no output, never hides a reason', () => {
    expect(whyRepeatsChangeReason({ adjustments: { training: { note: 'x' } } }, 'training')).toBe(false);
    expect(whyRepeatsChangeReason(null, 'training')).toBe(false);
    expect(whyRepeatsChangeReason(undefined, undefined)).toBe(false);
  });
});

describe('the "Your week" sleep row', () => {
  const sleepRow = (sleepHours) => buildWeekRows({ checkin: { sleepHours } }).find((r) => r.key === 'sleep');

  test('is written out, one style for a time', () => {
    expect(sleepRow(7.5).value).toBe('7.5 hours a night');
    expect(sleepRow(6.2).value).toBe('6.2 hours a night');
  });

  test('no row in "Your week" abbreviates a unit the others spell out', () => {
    const rows = buildWeekRows({
      sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 1,
      rate: { label: 'Coaching trend', value: '+0.2 lbs a week' },
      context: { nutrition: { coverage: { value: 5 } } },
      checkin: { sleepHours: 7.5, energyScore: 4, sorenessScore: 2, calsAdherence: 'yes' },
    });
    const values = rows.map((r) => r.value);
    expect(values).toEqual(expect.arrayContaining(['3 of 4', '5 of 7 days', '7.5 hours a night']));
    for (const v of values) expect(v).not.toMatch(/\b\d+(\.\d+)? h\b/);
  });
});
