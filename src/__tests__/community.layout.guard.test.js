/**
 * The Community layout law, source-pinned (founder defect 2026-09-14:
 * "Look at the alignment of the lines", "it is meant to look like the rest
 * of the app").
 *
 * WHAT THIS SUITE PINS, and why every case is written to FAIL. Community
 * grew two competing left edges: its pages pay the app's gutter on the
 * scroll container (16 dp, the house rule every non-Community screen
 * follows), and its row components paid it a SECOND time, so avatars sat
 * at 32 while the eyebrow above them sat at 16, and each row's divider was
 * a bright `border` hairline inset past the avatar, which the app's own
 * settings primitives name as "the wireframe look". None of this was
 * guarded: the presentation guard covers four files and three of the ten
 * rules. These are the rules a future edit must not quietly undo.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** Strip comments, so a rule NAMED in a docblock is never read as code. */
function code(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

// D221 ruling 7, lane 2B: `ActivityItemRow.js` is retired (no importer
// remained once `PostRow` took the feed), so it leaves this list.
const ROW_FILES = [
  'src/components/community/PersonRow.js',
  'src/components/community/CohortRow.js',
  'src/components/community/SkeletonPersonRow.js',
];

// D221 ruling 7 / law V1, lane 2A: screens converted to bands.
const BANDED = [
  'CommunityProfileScreen.js', 'CommunityPostScreen.js', 'CommunityGroupScreen.js',
  'CommunityDimensionScreen.js', 'CommunityActivityScreen.js', 'CommunityBoardScreen.js',
  'CommunityFollowersScreen.js', 'CommunityConnectionsScreen.js', 'CommunityConversationsScreen.js',
  'CommunitySearchScreen.js', 'CommunityPeopleListScreen.js', 'CommunityFindPeopleScreen.js',
  'CommunityGroupMembersScreen.js',
  // D221 ruling 7, lane 2B: the form, staff and reading screens.
  'CommunityJoinScreen.js', 'CommunityEditProfileScreen.js', 'CommunityTrainingProfileScreen.js',
  'CommunityComposeScreen.js', 'CommunityGroupCreateScreen.js', 'CommunityPrivacyScreen.js',
  'CommunityRulesScreen.js', 'CommunityConversationScreen.js', 'CommunityModerationScreen.js',
  'CommunityGymAddScreen.js',
];

describe('one gutter, paid once by the page', () => {
  test.each(ROW_FILES)('%s pays no horizontal gutter of its own', (rel) => {
    const src = code(read(rel));
    const rowStyle = /row: \{[^}]*\}/.exec(src);
    expect({ rel, rowStyle: !!rowStyle }).toEqual({ rel, rowStyle: true });
    expect({ rel, padding: /padding(Horizontal|Left|Right)?: spacing\.(lg|xl)/.test(rowStyle[0]) })
      .toEqual({ rel, padding: false });
  });

  test('every Community screen that lists rows pays the house gutter on its list', () => {
    const screens = fs.readdirSync(path.join(ROOT, 'src/screens'))
      .filter((f) => /^Community.*\.js$/.test(f));
    const listers = screens.filter((f) => /PersonRow|CohortRow|GroupRow|SkeletonPersonRow/.test(read(`src/screens/${f}`)));
    expect(listers.length).toBeGreaterThan(3);
    for (const f of listers) {
      // D221 ruling 7 / law V1: inside the Hub the BAND sections own the
      // gutter (each row carries its own inline padding), superseding D163
      // rule 1 for those sections only. The skip is asserted positively in
      // the Hub test below, not by leaving the whole file unchecked.
      // Lane 2A converts the rest of the list and detail screens to bands
      // under the same ruling; the page container of every screen in
      // BANDED pays nothing and the rows carry `inBand` (pinned by
      // community.visualLaw.guard).
      if (f === 'CommunityHubScreen.js' || BANDED.includes(f)) continue;
      const src = read(`src/screens/${f}`);
      expect({ f, gutter: /(list|content): \{[^}]*padding(?:Horizontal)?: spacing\.lg/.test(src) })
        .toEqual({ f, gutter: true });
    }
  });
});

describe('every converted screen: the scroll container pays no gutter and a Band is drawn (round 3R, SF5)', () => {
  /** The style names a scroll container is given, from `style=` or `contentContainerStyle=`. */
  function scrollStyleNames(src) {
    const names = [];
    const tags = src.match(/<(?:Animated\.)?(?:ScrollView|FlatList|FlashList|SectionList|KeyboardAwareScrollView|KeyboardAvoidingView)\b[^>]*>/g) || [];
    for (const tag of tags) {
      if (/\bhorizontal\b/.test(tag)) continue; // a chip strip is not the page scroller
      for (const m of tag.matchAll(/(?:contentContainerStyle|style)=\{(?:\[)?\s*styles\.(\w+)/g)) names.push(m[1]);
    }
    return [...new Set(names)];
  }

  test.each(BANDED)('%s', (name) => {
    const src = code(read(`src/screens/${name}`));
    const named = scrollStyleNames(src);
    for (const key of named) {
      const block = new RegExp(`\\b${key}: \\{[^}]*\\}`).exec(src);
      if (!block) continue;
      expect({ name, key, gutter: /padding(Horizontal|Left|Right)\b/.test(block[0]) })
        .toEqual({ name, key, gutter: false });
    }
    // A message thread is bubbles and a composer, with no rows to band; it is
    // the one converted screen that draws no Band (reported to the lead).
    if (name !== 'CommunityConversationScreen.js') {
      expect({ name, band: /<Band[\s>]/.test(src) }).toEqual({ name, band: true });
    }
  });
});

// LOC-871 (LOC-855 piece 14): the approved Stage 2 layout (owner-approved, 28 Nov 2026) replaces the
// D221 grouped-container look these pins held. A Band is a flat section: no card, no border, no side
// margin inside the kit Page (the page token pays the side once); the Hub is a pushed screen with the
// stack header, the approved underline switch and hairline rows.
describe('the Hub band sections (approved layout, LOC-871)', () => {
  test('a band is flat: no card, no border, no radius, and the page pays the side once', () => {
    const band = code(read('src/components/community/Band.js'));
    // The default Band stays flat. The only surface it can draw is the opt-in `panel` branch (the Settings panel,
    // owner order 19 Dec 2026): take that branch out and nothing is left that fills, rounds or borders a band.
    // Re-pinned 2026-12-20 (design round 6, V6-001): the `form` panel of a field group shares the branch, so it reads `asPanel`.
    const panelAt = band.indexOf('if (asPanel) {');
    expect(panelAt).toBeGreaterThan(-1);
    const panelEnd = band.indexOf('\n  }\n', panelAt);
    expect(panelEnd).toBeGreaterThan(panelAt);
    const flat = band.slice(0, panelAt) + band.slice(panelEnd);
    expect(flat).not.toMatch(/borderWidth|borderRadius|backgroundColor|radius\./);
    // RE-PINNED 2026-12-20 (round 8, light panel ruling): the panel branch draws the one quiet panel edge (width 0 in dark).
    expect(band.replace('borderWidth: redesignTokens.color.panelEdgeWidth', '')).not.toMatch(/borderWidth/);
    expect(band).toMatch(/panel = false/);
    expect(band).toMatch(/return inPage \? 0 : t\.screenPadding/);
    const hub = code(read('src/screens/CommunityHubScreen.js'));
    // Design audit 2026-12-19 (#2): the Hub's row groups are the opt-in panel (filled, r12, 16 inset) like every
    // other tab; the default Band above stays flat for the section rhythm.
    expect(hub).toMatch(/<Band[^>]*\bpanel\b/);
    expect(/<Band[\s>]/.test(hub)).toBe(true);
    expect(hub).toMatch(/listContent\(/);
  });
});

describe('the Hub on the approved layout (LOC-871; supersedes the founder device verdict of 2026-10-08)', () => {
  test('the Hub segment bar is the approved underline switch, with the page side from the token', () => {
    const hub = code(read('src/screens/CommunityHubScreen.js'));
    expect(hub).toMatch(/<HubSegments\s/);
    expect(hub).not.toMatch(/<SegmentedControl\s/);
    expect(hub).not.toMatch(/paddingHorizontal: spacing\.lg/);
  });

  test('no pills on the feed: what you see is one hairline row opening the sheet', () => {
    const hub = code(read('src/screens/CommunityHubScreen.js'));
    expect(hub).not.toMatch(/import Chip from/);
    expect(hub).not.toMatch(/<Chip\s/);
    expect(hub).not.toMatch(/filterRow|filterChip|sortControl|LinearGradient/);
    expect(hub).toMatch(/title="What you see"/);
    expect(hub).toMatch(/<EntryRow[\s\S]*?title=\{scopeLabel\}/);
  });

  test('the Hub wears the stack header (title printed once) and its sections are flat hairline sections', () => {
    const hub = code(read('src/screens/CommunityHubScreen.js'));
    expect(hub).toMatch(/BackHeader|CommunityListScreen/);
    expect(hub).not.toMatch(/<ScreenHeader\s/);
    const band = code(read('src/components/community/Band.js'));
    expect(band).toMatch(/gap: \{ height: spacing\.lg \}/);
    // LOC-975 (D3): Community's heading is the shared SectionHeader (the section-role title), through the gutter adapter.
    const header = code(read('src/components/community/SectionHeader.js'));
    expect(header).toMatch(/SharedSectionHeader/);
    expect(code(read('src/components/SectionHeader.js'))).toMatch(/variant="title" heading/);
    const entry = code(read('src/components/community/EntryRow.js'));
    expect(entry).toMatch(/hairlineWidth/);
    expect(entry).not.toMatch(/const MARK = 36;/);
  });

  test('the You figures are label-and-figure rows, never tiles (founder verdict 2026-10-09)', () => {
    const strip = code(read('src/components/community/ProgressStrip.js'));
    expect(strip).toMatch(/function FigureRow\(/);
    expect(strip).not.toMatch(/cellBand|labelBand|cellsRowBand/);
  });
});

describe('the house divider: a borderSubtle hairline spanning the row', () => {
  test.each(ROW_FILES.slice(0, 2))('%s draws borderSubtle, never the bright border', (rel) => {
    const src = code(read(rel));
    expect({ rel, subtle: /divider.*borderSubtle|borderSubtle.*divider/s.test(src) }).toEqual({ rel, subtle: true });
    expect({ rel, bright: /styles\.divider, \{ backgroundColor: t\.colors\.border \}/.test(src) })
      .toEqual({ rel, bright: false });
  });

  test.each(ROW_FILES.slice(0, 2))('%s gives its divider no left inset', (rel) => {
    const src = code(read(rel));
    const divider = /divider: \{[^}]*\}/.exec(src);
    expect({ rel, found: !!divider }).toEqual({ rel, found: true });
    expect({ rel, inset: /marginLeft/.test(divider[0]) }).toEqual({ rel, inset: false });
  });
});

describe('the reader\'s own row sits on the same left edge as everyone else', () => {
  const SRC = code(read('src/components/community/PersonRow.js'));

  test('the own-row tint bleeds to the screen edges and pays the gutter back', () => {
    const own = /own: \{[^}]*\}/.exec(SRC);
    expect(own).toBeTruthy();
    // A tint that simply padded itself would push the reader's own avatar
    // 16 dp right of every other avatar on the screen; the negative margin
    // is what keeps one left edge while the band reaches both edges.
    expect(own[0]).toContain('marginHorizontal: -spacing.lg');
    expect(own[0]).toContain('paddingHorizontal: spacing.lg');
  });

  test('and it carries no divider: it is a standalone row, not a list member', () => {
    // LOC-871: inside a page the row has no tint but carries the "You" word, so it is a list row and keeps its
    // divider; only an own row with neither (the tinted bleed outside a page, a titled "My profile") has none.
    expect(SRC).toContain('isOwn && !marked ? null : (');
    expect(SRC).toContain('const marked = isOwn && inPage && !title;');
  });
});

describe('the eight-week bars belong to the strip, not to one cell', () => {
  const SRC = read('src/components/community/ProgressStrip.js');

  test('they are a named footer band spanning the strip, with a visible floor', () => {
    expect(SRC).toContain('Last 8 weeks');
    expect(SRC).toContain('const BAR_MIN_HEIGHT = 2;');
    const bars = /barsRow: \{[^}]*\}/.exec(code(SRC));
    expect(bars).toBeTruthy();
    // Centring is what put eight weeks of history under "weeks in a row".
    expect(/justifyContent/.test(bars[0])).toBe(false);
    const col = /barCol: \{[^}]*\}/.exec(code(SRC));
    expect(col[0]).toContain('flex: 1');
  });

  test('a zero week is drawn in a colour that exists on the ground it sits on', () => {
    expect(SRC).toContain('v > 0 ? t.colors.primary : t.colors.border');
    expect(SRC).not.toContain('BAR_MIN_HEIGHT = StyleSheet.hairlineWidth');
  });
});

describe('a small avatar is a person, not a blob', () => {
  const SRC = read('src/components/ProfileAvatarMark.js');

  test('the glyph and badge floors scale with the mark instead of sitting at 20', () => {
    expect(SRC).toContain('Math.max(Math.round(size * 0.38), Math.min(20, Math.round(size * 0.5)))');
    expect(SRC).not.toContain('Math.max(20, Math.round(size * 0.38))');
  });

  // RE-PINNED 2026-12-23: seen on an Android emulator, at 40 dp and above the badge sat over the glyph on list rows
  // and profiles. Only a picker mark (selected or editable) draws one now.
  test('a mark that is only being shown draws no badge over its glyph', () => {
    expect(SRC).toContain('const showBadge = selected || editable;');
    expect(SRC).toContain('const badge = showBadge ? (');
  });
});

describe('a skeleton stands in the shape of the row it replaces', () => {
  test('Community lists use the Community skeleton, never the 36 dp square one', () => {
    const skel = read('src/components/community/SkeletonPersonRow.js');
    expect(skel).toContain('const AVATAR = 32;');
    expect(skel).toContain('radius={circle(AVATAR)}');
    // D221 ruling 7 / V10: a feed-shaped screen uses SkeletonPostRow, a roster
    // SkeletonPersonRow; either way never the square one.
    for (const f of ['CommunityHubScreen', 'CommunityDimensionScreen', 'CommunityGroupScreen', 'CommunityProfileScreen']) {
      const src = read(`src/screens/${f}.js`);
      expect({ f, shared: /\bSkeletonRow\b/.test(src) }).toEqual({ f, shared: false });
      expect({ f, own: /SkeletonPersonRow|SkeletonPostRow/.test(src) }).toEqual({ f, own: true });
    }
  });
});

describe('a section with nothing in it is one quiet line, not a poster', () => {
  test('the Hub and the profile say it in a line, and keep EmptyState for a screen with nothing on it', () => {
    const hub = read('src/screens/CommunityHubScreen.js');
    // F11 (Opus adversarial review, founder order 2026-09-22 item 5):
    // re-anchored copy naming the action beneath it.
    // D221 2.3: the per-scope empty lines replace it.
    // An empty feed says what lands in it, tapped or not (lead's ruling 25 Dec 2026, a blank tab read as a fault).
    expect(hub).toContain('Posts from people you follow show here.');
    expect(hub).toContain('if (!joined && !scopeChosenRef.current) return null;');
    expect(hub).not.toContain('title="Nothing here yet"');
    // The error and offline states keep the shared box: they carry a retry.
    expect(hub).toContain('Could not load Community');
    const profile = read('src/screens/CommunityProfileScreen.js');
    expect(profile).not.toContain('title="No training stories yet"');
    expect(profile).not.toContain('Their sessions and personal bests show up here.');
  });
});
