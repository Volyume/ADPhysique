// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
const fs = require('fs');
const path = require('path');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'ImportScreen.js'), 'utf8');

describe('ImportScreen CTA primitives', () => {
  test('uses shared Button for import flow CTAs instead of bespoke pressable cards', () => {
    expect(SOURCE).toMatch(/import Button from '\.\.\/components\/Button';/);
    expect(SOURCE).toMatch(/<Button[\s\S]*title="Pick CSV file"[\s\S]*icon="document-attach-outline"/);
    expect(SOURCE).toMatch(/<Button[\s\S]*title=\{newWorkouts > 0 \? `Import \$\{newWorkouts\} \$\{plural\(newWorkouts, 'workout'\)\}` : 'Nothing new to import'\}[\s\S]*icon="checkmark"/);
    expect(SOURCE).toMatch(/<Button[\s\S]*title="Pick a different file"[\s\S]*variant="secondary"/);
    expect(SOURCE).toMatch(/<Button[\s\S]*title="Import another file"[\s\S]*variant="secondary"/);
    expect(SOURCE).not.toMatch(/import PressableCard from '\.\.\/components\/PressableCard';/);
    expect(SOURCE).not.toMatch(/primaryCta(Text)?|secondaryCta(Text)?/);
  });

  // Seen on the emulator 2026-12-24: "What your history says" pushed Done a full screen down.
  test('Done is docked under the scroll, not at the end of what the history says', () => {
    const afterScroll = SOURCE.slice(SOURCE.indexOf('</ScrollView>'), SOURCE.indexOf('</SafeAreaView>'));
    expect(afterScroll).toMatch(/stage === 'done' && result \? \([\s\S]*<Button title="Done" onPress=\{\(\) => navigation\.goBack\(\)\} \/>/);
    expect(SOURCE.match(/title="Done"/g)).toHaveLength(1);
  });

  test('the finished import does not explain importing again, nor count zero new exercises', () => {
    expect(SOURCE).toContain("{stage === 'done' ? null : (");
    expect(SOURCE).toContain('{result.exercisesCreated > 0');
  });

  test('the last import stands clear of the button above it, and the preview names what it counts', () => {
    expect(SOURCE).toContain('<Card style={styles.lastImport}>');
    expect(SOURCE).toContain('lastImport: { marginTop: spacing.xl }');
    expect(SOURCE).toContain("${plural(analysis.mappedCount, 'exercise')} already in your list");
    expect(SOURCE).toContain("${plural(analysis.alreadyImported, 'workout')} already in Volyume, will skip");
  });
});
