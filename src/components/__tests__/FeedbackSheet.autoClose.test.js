/**
 * D255: the feedback sheet's 12 second timer never closes it once the person has picked a chip or typed.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'FeedbackSheet.js'), 'utf8');

test('a chosen sentiment or typed message clears the auto close timer', () => {
  expect(SRC).toMatch(/useEffect\(\(\) => \{\s*if \(sentiment \|\| message\) clearAutoDismiss\(\);\s*\}, \[sentiment, message\]\);/);
});
