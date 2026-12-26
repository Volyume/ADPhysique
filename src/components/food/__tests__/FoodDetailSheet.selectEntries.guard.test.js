/**
 * Discoverability audit 2026-08-10 (docs/discoverability-audit-2026-08-10/
 * CONTROL-GAPS-EVIDENCE.md, Phase 10 finding #2): multi-select (move to
 * another meal / copy to today / save as a meal) was reachable ONLY through
 * an undisclosed long press on a diary row. FoodDetailSheet is the sheet a
 * normal TAP on an entry already opens (DiaryScreen's openEditSheet ->
 * EntryRow's onPress -> onEdit); this pins the visible route added there:
 * an edit-mode-only "Select entries" button that calls the caller-supplied
 * onSelectEntries, with no new selection mechanism of its own.
 *
 * Source-level guard, the same idiom FoodDetailSheet.eatenAt.guard.test.js
 * already uses for this file (a full mount pulls in store/network deps that
 * are expensive to stub reliably).
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'FoodDetailSheet.js'), 'utf8');

describe('FoodDetailSheet: visible "Select entries" route (edit mode only)', () => {
  test('accepts an onSelectEntries prop', () => {
    expect(SRC).toMatch(/onSave, onDelete, onSelectEntries, onClose,/);
  });

  test('the button renders only in edit mode, and only when the caller supplied the callback', () => {
    expect(SRC).toMatch(/\{mode === 'edit' && onSelectEntries \? \(/);
  });

  test('pressing it calls onSelectEntries directly - no local selection state in the sheet', () => {
    expect(SRC).toMatch(
      /onPress=\{\(\) => \{ onSelectEntries\(\); \}\}/,
    );
  });

  test('carries an accessible name and a hint describing what selecting unlocks', () => {
    // RE-POINTED (kit pass on the tab roots): the icon is the compact "Select" button; it keeps the spoken name.
    // RE-POINTED (26 Dec 2026): Select is a ruled row, as every sheet of options lists its actions; the row gives the haptic itself.
    expect(SRC).toMatch(/label="Select"/);
    expect(SRC).toMatch(/accessibilityLabel="Select foods"/);
    // CHANGED BEHAVIOUR (founder ruling 26 Dec 2026, diary rebuild): "copy to today" is said only for another day's entry.
    expect(SRC).toContain("? 'Choose this and other foods to move to a meal, copy to today or save as a meal'");
    expect(SRC).toContain(": 'Choose this and other foods to move to a meal or save as a meal')");
    // RE-ANCHORED (founder ruling 26 Dec 2026: flat diary by default, grouping optional): moving to a meal is offered only while the diary has meals.
    expect(SRC).toMatch(/sub=\{grouped \? \(dateLine/);
    expect(SRC).toContain(": 'Choose this and other foods to save as a meal')}");
  });

  test('the delete action keeps its own handler, now a visible "Delete" button', () => {
    // RE-POINTED (kit pass on the tab roots): the bin icon is the compact "Delete" button; the handler is unchanged.
    expect(SRC).toMatch(
      /\{mode === 'edit' && onDelete \? \(\s*<NavRow[\s\S]*?label="Delete"[\s\S]*?onPress=\{handleDelete\}/,
    );
  });
});
