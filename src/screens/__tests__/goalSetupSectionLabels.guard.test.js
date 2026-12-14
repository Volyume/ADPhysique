import fs from 'fs';
import path from 'path';

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

describe('goal setup surfaces use shared section labels', () => {
  test.each([
    ['PlanUpdateScreen.js'],
    ['ProGoalSetupScreen.js'],
  ])('%s does not carry local section-label typography', (file) => {
    const source = read(file);

    // LOC-1117: Adjust training plan labels its fields with the shared FieldLabel (the one field-label role);
    // Pro goal setup keeps the shared SectionLabel. Neither carries its own label typography.
    const shared = file === 'PlanUpdateScreen.js' ? 'FieldLabel' : 'SectionLabel';
    expect(source).toMatch(new RegExp(`import ${shared} from '../components/${shared}'`));
    expect(source).toMatch(new RegExp(`<${shared}`));
    expect(source).not.toMatch(/<Text style=\{\[styles\.sectionLabel/);
    expect(source).not.toMatch(/<Text style=\{styles\.sectionLabel\}/);
    expect(source).not.toMatch(/sectionLabel:\s*\{[\s\S]*?\.\.\.type\.label/);
  });

  test('Pro goal setup no longer carries plan-retry copy, because it never rebuilds the plan (item 10)', () => {
    const source = read('ProGoalSetupScreen.js');

    expect(source).not.toContain('Start with a plan');
    expect(source).not.toContain('On Home, tap Build my plan to retry');
    expect(source).not.toContain("plan didn't reroll");
  });
});
