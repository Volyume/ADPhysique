/**
 * Pins the Coach lane of piece 2b (LOC-767): the safety and consent copy drawn
 * in the preview is the current screen's own text, word for word. The source
 * files are read as text (the preview imports no app module); each sentence in
 * the lane's data must appear in its screen after the source's string
 * concatenation is flattened. A reworded floor, consent or signposting line
 * fails here instead of drifting.
 */
import fs from 'fs';
import path from 'path';
import { METHOD, LOCK, WELLBEING } from '../b/coach/data';

const read = (f) => fs.readFileSync(path.join(__dirname, '../../screens', f), 'utf8');
// Flatten 'a ' + 'b' concatenations and line wraps, drop escapes of apostrophes.
const flat = (s) => s.replace(/'\s*\+\s*\n?\s*'/g, '').replace(/\\'/g, "'").replace(/\s+/g, ' ');

describe('coach lane copy is the screens own', () => {
  test('Methodology: intro, every section and the closing line', () => {
    const src = flat(read('MethodologyScreen.js'));
    expect(src).toContain(flat(METHOD.intro));
    for (const [, title, body] of METHOD.sections) {
      expect(src).toContain(title);
      expect(src).toContain(flat(body).replace(/\\'/g, "'"));
    }
    expect(src).toContain('Built on published training and sports-medicine science.');
  });
  test('Goal lock: the locked consent sentences', () => {
    const src = flat(read('GoalLockConsentScreen.js'));
    for (const t of [LOCK.body1, LOCK.body2, LOCK.advanced, LOCK.standard, LOCK.never]) expect(src).toContain(flat(t));
  });
  test('Wellbeing: the five questions, the privacy line and the result prompt', () => {
    const src = flat(read('WellbeingCheckScreen.js'));
    for (const t of [...WELLBEING.questions, WELLBEING.intro, WELLBEING.privacy, WELLBEING.resultTitle, WELLBEING.resultBody]) expect(src).toContain(flat(t));
  });
});
