/**
 * coachQuestion.parity.guard.test.js: "Ask your coach" runs the same logic at both ends (register D303).
 *
 * The app's src/lib/askCoach files are the source; the edge function cannot import them, so it carries copies. This
 * fails when a copy's text between the two markers differs from the app's, and when a threshold stops being the one
 * the safety system itself uses.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const BEGIN = '// ---- shared logic: begin ----';
const END = '// ---- shared logic: end ----';

function shared(text) {
  expect(text.split(BEGIN)).toHaveLength(2);
  expect(text.split(END)).toHaveLength(2);
  return text.slice(text.indexOf(BEGIN), text.indexOf(END));
}

describe('the function runs the app\'s own logic', () => {
  test.each(['limits', 'lists', 'screenTopic', 'checkAnswer'])('%s is the same text', (name) => {
    const app = read(`src/lib/askCoach/${name}.js`);
    const copy = read(`supabase/functions/coach-question/${name}.ts`);
    expect(shared(app).length).toBeGreaterThan(200);
    expect(shared(copy)).toBe(shared(app));
    // What is around the markers may only be comments, imports of the other copies, and the export list.
    const around = (copy.slice(0, copy.indexOf(BEGIN)) + copy.slice(copy.indexOf(END)))
      .replace(/^\/\/.*$/gm, '')
      .replace(/^import \{[^}]*\} from '\.\/(limits|lists|screenTopic)\.ts';$/gm, '')
      .replace(/^export \{[^}]*\};$/gm, '');
    expect(around.trim()).toBe('');
  });

  test('the contact screen is the same text as in facts.js', () => {
    const app = read('src/lib/askCoach/facts.js');
    const from = app.indexOf('const LINK = ');
    const to = app.indexOf('/** May this one be sent?');
    expect(to - from).toBeGreaterThan(1000);
    const copy = read('supabase/functions/coach-question/contact.ts');
    expect(copy.slice(copy.indexOf('const LINK = ')).trim()).toBe(app.slice(from, to).trim());
  });

  test('the thresholds are the safety system\'s own', () => {
    const limits = require('../lib/askCoach/limits');
    const engine = require('../lib/nutritionEngine');
    const { deriveSafetyState } = require('../lib/safetyState');
    expect(limits.MIN_AGE_YEARS).toBe(engine.DEFICIT_MIN_AGE_YEARS);
    expect(limits.MIN_BMI).toBe(engine.DEFICIT_MIN_BMI);
    expect(limits.MIN_AGE_YEARS).toBe(18);
    expect(limits.MIN_BMI).toBe(18.5);
    expect(deriveSafetyState({ scoffScore: limits.SCREENER_POSITIVE_FROM }).scoffPositive).toBe(true);
    expect(deriveSafetyState({ scoffScore: limits.SCREENER_POSITIVE_FROM - 1 }).scoffPositive).toBe(false);
  });
});
