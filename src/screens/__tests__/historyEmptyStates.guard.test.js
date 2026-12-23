// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Source guard: history/reflection empty states should use the shared
 * EmptyState component instead of local empty-card typography.
 */
const fs = require('fs');
const path = require('path');

const blockReflection = fs.readFileSync(path.join(__dirname, '..', 'BlockReflectionScreen.js'), 'utf8');
const coachHistory = fs.readFileSync(path.join(__dirname, '..', 'CoachHeldHistoryScreen.js'), 'utf8');

describe('history empty states', () => {
  test('BlockReflectionScreen uses shared EmptyState for the no-data state', () => {
    expect(blockReflection).toMatch(/import EmptyState from '\.\.\/components\/EmptyState';/);
    expect(blockReflection).toMatch(
      /<EmptyState[\s\S]*icon="calendar-outline"[\s\S]*title="Nothing to show yet"[\s\S]*text="This block does not have any logged workouts yet\."[\s\S]*compact/,
    );
    expect(blockReflection).not.toMatch(/styles\.empty(?:Card|Title|Body)/);
  });

  test('CoachHeldHistoryScreen uses shared EmptyState for the no-history state', () => {
    expect(coachHistory).toMatch(/import EmptyState from '\.\.\/components\/EmptyState';/);
    // Same-meaning re-anchor (C5-P35-06, D96): the text gained the sentence
    // that states the unlock condition, in place of the CTA that bounced off
    // the check-in's own data gate. This suite pins the shared primitive and
    // the empty state's identity, both unchanged.
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    // RE-POINTED (LOC-1118, R233): the empty state uses the kit glyph "calendar", not the Ionicons "book-outline".
    expect(coachHistory).toMatch(
      /<EmptyState[\s\S]*icon="calendar"[\s\S]*title="No entries yet"[\s\S]*text="After your first weekly check-in, each week's decisions will appear here, including what stayed the same\.[^"]*"[\s\S]*compact/,
    );
    expect(coachHistory).not.toMatch(/styles\.empty(?:Card|Title|Body)/);
  });

  test('CoachHeldHistoryScreen fails closed on missing user or load failure', () => {
    expect(coachHistory).toMatch(/if \(!user\?\.id\) \{\s*failClosed\(\);\s*return;\s*\}/);
    expect(coachHistory).toMatch(/const failClosed = \(error\) => \{[\s\S]*setSuppress\(true\);[\s\S]*setHistoryFull\(\[\]\);[\s\S]*setWeeks\(\[\]\);[\s\S]*setLoading\(false\);[\s\S]*\};/);
    expect(coachHistory).toMatch(/catch \(e\) \{\s*failClosed\(e\);\s*\}/);
    expect(coachHistory).not.toMatch(/load\(\)\.catch\(\(\) => setLoading\(false\)\)/);
  });
});
