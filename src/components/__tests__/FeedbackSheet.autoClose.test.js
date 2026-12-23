/**
 * D255: the feedback sheet's 12 second timer never closes it once the person has picked a chip or typed.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'FeedbackSheet.js'), 'utf8');

test('a chosen sentiment or typed message clears the auto close timer', () => {
  expect(SRC).toMatch(/useEffect\(\(\) => \{\s*if \(sentiment \|\| message\) clearAutoDismiss\(\);\s*\}, \[sentiment, message\]\);/);
});

// Lead ruling 2026-12-23: the sheet never closes itself while its notes box has focus.
test('the notes box holds the sheet open while focused', () => {
  expect(SRC).toContain('if (!notesFocusedRef.current && !sentiment && !message) closeSheet();');
  expect(SRC).toContain('onFocus={() => { notesFocusedRef.current = true; clearAutoDismiss(); }}');
  expect(SRC).toContain('onBlur={() => { notesFocusedRef.current = false; scheduleAutoDismiss(); }}');
});
