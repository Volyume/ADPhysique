/**
 * LOC-1116 (R23, R27, R33, R226, R231, R233, R290): source-level pins on the Today fixes the owner's
 * brief asked for. Each fails on the code as it was at 0489d3218.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
const redesign = read('components/home/TodayRedesign.js');
const week = read('components/home/TodayWeek.js');

describe('Today, LOC-1116 conformance', () => {
  test('"View progress" opens the Progress tab, not the Coach tab (R33, R290), and the flag-off shell has a landing too', () => {
    // LOC-1349: the call names the Progress landing through the Coach tab like every other caller (the flag-off shell has no
    // ProgressTab route, so naming it here sent that shell nowhere); shellRouting resolves it per shell.
    expect(redesign).toMatch(/onViewProgress=\{\(\) => \{[^}]*navigateCrossTab\(navigation, 'ProfileTab', 'Progress'\)/);
    const { resolveTabTarget } = require('../../../navigation/shellRouting');
    expect(resolveTabTarget({ tab: 'ProfileTab', screen: 'Progress' }, true)).toMatchObject({ tab: 'ProgressTab', screen: 'Progress' });
    expect(resolveTabTarget({ tab: 'ProfileTab', screen: 'Progress' }, false)).toMatchObject({ tab: 'ProfileTab', screen: 'You' });
  });
  test('the Next check-in row is the countdown alone: no second weigh-in target (R27, R231)', () => {
    expect(redesign).not.toMatch(/weighInNeed|need:/);
    expect(week).not.toMatch(/nextCheckIn\.need/);
  });
  test('the Nutrition row always has a plain line (R23)', () => {
    expect(redesign).toContain("'No food logged today'");
  });
  test('wording: the exercise count agrees in number and "Starting" has no full stops (R226)', () => {
    expect(redesign).toContain("plural(exerciseTotal, 'exercise')");
    expect(redesign).not.toContain("'Starting...'");
  });
  test('no Ionicons names on Today rows (R233)', () => {
    expect(redesign).not.toMatch(/leadingIcon="[a-z-]+-outline"/);
    expect(read('components/HomeCommunityTodayRow.js')).toContain('leadingIcon="community"');
  });
  test('Your week draws the shared Stats part Progress draws (R218, R289)', () => {
    expect(week).toMatch(/from '\.\.\/progress\/PageParts'/);
    expect(read('components/progress/PageParts.js')).toContain('size={40}');
  });
  test('every row and button glyph on Today and Progress is a kit glyph or a meaning, never an Ionicons name (R233)', () => {
    const { ICON_NAMES } = require('../../Icon');
    const files = [
      'components/home/TodayRedesign.js',
      'components/progress/ProgressHome.js',
      'components/HomeCommunityIntroCard.js',
      'components/HomeCommunityTodayRow.js',
    ];
    for (const f of files) {
      // EmptyState and error-state glyphs are not row glyphs; only the row and button props are read.
      const src = read(f).replace(/<EmptyState[\s\S]*?\/>/g, '');
      const names = [...src.matchAll(/\b(?:icon|leadingIcon)="([^"]+)"/g)].map((m) => m[1]);
      for (const n of names) expect({ f, n, kit: ICON_NAMES.includes(n) }).toEqual({ f, n, kit: true });
      expect({ f, own: /\b(?:icon|leadingIcon)=\{['"]/.test(src) }).toEqual({ f, own: false });
    }
  });
  // RE-PINNED (design pass round 3, 2026-12-19): each Progress block is its heading over one panel, so the page's one
  // section gap spaces them all and no page rule is drawn between them (R218, R164 asked for one spacing).
  test('Progress "Looking back" is a block like the other three: its heading over one panel, no page rule (R218, R164)', () => {
    // The structure itself is pinned by a render in components/progress/__tests__/ProgressHome.test.js; this reads the source.
    const p = read('components/progress/ProgressHome.js');
    expect(p).toMatch(/<View>\s*<SectionHeader title="Looking back" \/>\s*<NavGroup style=\{styles\.underHead\}>/);
    expect(p).not.toMatch(/<Rule \/>/);
  });
  test('the three "Looking back" rows draw no glyph, as the approved frame has them (R233, ruled 14 Dec)', () => {
    const p = read('components/progress/ProgressHome.js');
    const block = p.slice(p.indexOf('title="Looking back"'));
    for (const label of ['Consistency', 'Recaps', 'Year of lifts']) {
      const row = block.match(new RegExp('<NavRow[^>]*label="' + label + '"[^>]*/>'));
      expect({ label, found: !!row }).toEqual({ label, found: true });
      expect({ label, glyph: /\bicon=/.test(row[0]) }).toEqual({ label, glyph: false });
    }
  });
});
