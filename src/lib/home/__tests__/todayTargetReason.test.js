/**
 * todayTargetReason.test: F-203 (owner answer 11 Dec 2026, LOC-1218). The rule behind today's calorie
 * target is on demand on Today, from fixed reason codes: the same inputs always give the same words, no
 * figure is printed, the coach's change is named only while the stored target is still the one it set
 * and never under the safety withhold, and the safe-minimum line is said in every state. Also pins the
 * Today wiring: the info control sits on the Nutrition row and opens the sheet, and the row keeps its
 * one trailing action ("Log food") and no chevron (the 16 Dec Today layout).
 */
import fs from 'fs';
import path from 'path';
import { todayTargetReason, TARGET_REASON_TITLE } from '../todayTargetReason';

const target = { phase: 'mild_cut', targetKcal: 2100, floored: false };
const output = { adjustments: { calories: { change: -150, newKcal: 2100 } }, appliedAdjustments: { calories: { at: 1 } } };
const ids = (r) => r.lines.map((l) => l.id);

describe('F-203: the reason behind today\'s calorie target', () => {
  test('no stored target, no reason (and so no control)', () => {
    expect(todayTargetReason({ target: null })).toBeNull();
    expect(todayTargetReason({ target: { ...target, targetKcal: null } })).toBeNull();
  });

  test('the goal by its own name, the applied coach change and the floor, in that order', () => {
    const r = todayTargetReason({ target: { ...target, floored: true }, latestOutput: output, withheld: false });
    expect(r.title).toBe(TARGET_REASON_TITLE);
    expect(ids(r)).toEqual(['goal_named', 'coach_lowered', 'floor']);
    expect(r.lines[0].text).not.toMatch(/mild_cut/);
    expect(todayTargetReason({ target, latestOutput: { ...output, adjustments: { calories: { change: 200, newKcal: 2100 } } }, withheld: false }).lines[1].id)
      .toBe('coach_raised');
  });

  test('the coach change is not named when unapplied, superseded by a later edit, or withheld', () => {
    expect(ids(todayTargetReason({ target, latestOutput: { ...output, appliedAdjustments: {} }, withheld: false }))).toEqual(['goal_named']);
    expect(ids(todayTargetReason({ target: { ...target, targetKcal: 2300 }, latestOutput: output, withheld: false }))).toEqual(['goal_named']);
    expect(ids(todayTargetReason({ target, latestOutput: output, withheld: true }))).toEqual(['goal_named']);
    expect(ids(todayTargetReason({ target, latestOutput: output }))).toEqual(['goal_named']);
  });

  test('the safe-minimum line is said under the withhold too, and no line carries a figure', () => {
    const r = todayTargetReason({ target: { phase: 'unknown_key', targetKcal: 1500, floored: true }, latestOutput: output, withheld: true });
    expect(ids(r)).toEqual(['goal', 'floor']);
    for (const l of r.lines) expect(l.text).not.toMatch(/\d/);
  });

  test('deterministic: the same inputs give the same words', () => {
    const a = todayTargetReason({ target, latestOutput: output, withheld: false });
    const b = todayTargetReason({ target: { ...target }, latestOutput: JSON.parse(JSON.stringify(output)), withheld: false });
    expect(a).toEqual(b);
  });

  test('Today wires the info control on the Nutrition row to the reason sheet, keeping Log food and no chevron', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../../components/home/TodayRedesign.js'), 'utf8');
    const row = src.slice(src.indexOf('const foodRow ='), src.indexOf('const panel ='));
    expect(row).toMatch(/info=\{targetReason \?/);
    expect(row).toMatch(/chevron=\{false\}/);
    expect(row).toMatch(/label="Log food"/);
    expect(src).toMatch(/todayTargetReason\(\{ target: remainingToday\?\.target \?\? null, latestOutput: latestCoachOutput, withheld \}\)/);
    expect(src).toMatch(/<TodayTargetReasonSheet[\s\S]*?reason=\{targetReason\}/);
  });
});
