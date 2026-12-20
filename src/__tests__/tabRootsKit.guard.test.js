/**
 * Tab roots kit guard (operability and consistency review, 18 Dec 2026, faults 2, 3, 6 and 8).
 *
 * The five tab roots (Today, Train, Nutrition, Progress, Coach) and the components they draw directly must
 * stay on the kit's one part per job. This is a SOURCE guard: it reads the files, it does not mount anything.
 *
 * WHAT IT CATCHES
 *  (a) A bare word drawn as the only content of a press: a Press / Pressable / PressableCard / TouchableOpacity
 *      whose single child is one Type / Text / DesignText / Role / Label in an action, label, link or detail role.
 *      That is the shape "Edit", "Log food", "Check in", "Repeat", "Got it" and "Today" had before they became the
 *      kit's compact outlined button (J2) or the kit link (J1). Any new one fails with its file and line.
 *  (b) A ratchet on raw TouchableOpacity, Pressable and TouchableHighlight elements per file. A count may fall
 *      (lower the number in RAW_PRESS_SEED when it does), never rise; a file that had none may not gain one.
 *  (c) A ratchet on icon-only presses per file outside the allow-list of icon-only controls the kit permits
 *      (close X, back chevron, previous and next chevrons, clear search), found by the press's spoken name.
 *      An icon-only press is a Press, Pressable, PressableCard, TouchableOpacity or Button whose content is an Icon
 *      or Ionicons and no words. Same rule: may fall, never rise.
 *
 * WHAT IT CANNOT CATCH
 *  - A word-only press whose words arrive through a prop or a child component it cannot see into (a row part
 *    that draws its own action, such as NavRow's `action`, is guarded by its own tests, not here).
 *  - A bare word drawn with a style that is not a Type role, or wrapped in a second element (a View, a fragment).
 *  - Icon-only controls inside shared parts (Stepper's plus and minus, Chip, HeaderGlyph): they sit in other
 *    files, so only the call site's own icons are seen. The water stepper's glyphs are covered by WaterRow's tests.
 *  - A hold or a swipe with no visible twin: nothing here can tell that an ability has no other route.
 *  - Whether a press that carries words is also the right part for its job (J1 against J2 against J3): that is
 *    judged in review. The guard only stops the known wrong shapes coming back.
 *  - Files outside the folders listed in SCOPE, and the screens behind the tabs.
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..');

const ROOTS = [
  'screens/HomeScreen.js',
  'screens/PlansScreen.js',
  'screens/DiaryScreen.js',
  'screens/ProgressScreen.js',
  'screens/YouScreen.js',
];
const DIRS = ['components/home', 'components/train', 'components/progress'];
// The Nutrition parts the diary root draws directly (the food folder holds many other sheets and screens' parts).
const FILES = [
  'components/food/MealSection.js',
  'components/food/EntryRow.js',
  'components/food/FoodDetailSheet.js',
  'components/food/WaterRow.js',
  'components/food/NutritionSummary.js',
  'components/food/PlannedMealsLine.js',
  'components/food/FeatureRow.js',
  'components/food/DayToolsSheet.js',
  'components/TodayStrip.js',
  'components/HintCaption.js',
  'components/HomeCommunityTodayRow.js',
  'components/HomeCommunityIntroCard.js',
  'components/HomeHowYouTrainOfferCard.js',
  'components/RoutineVersionNotice.js',
];

function scopeFiles() {
  const out = [...ROOTS, ...FILES];
  for (const d of DIRS) {
    for (const f of fs.readdirSync(path.join(SRC, d))) {
      if (f.endsWith('.js')) out.push(`${d}/${f}`);
    }
  }
  return out.sort();
}

const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
// Comments are not code: a note that quotes `<Press>` must not count.
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^(\s*)\/\/.*$/gm, (m) => m.replace(/[^\n]/g, ' '));

/**
 * Every element named in `tags`: { tag, open (the opening tag text), inner (children text or ''), line }.
 * A small scanner, not a parser: it skips `>` inside a `{...}` attribute and matches the close tag by depth.
 */
function elements(src, tags) {
  const code = strip(src);
  const found = [];
  const re = new RegExp(`<(${tags.join('|')})(?=[\\s/>])`, 'g');
  let m;
  while ((m = re.exec(code))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let selfClosed = false;
    for (; i < code.length; i += 1) {
      const ch = code[i];
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      else if (depth === 0 && ch === '>') { selfClosed = code[i - 1] === '/'; break; }
    }
    const open = code.slice(m.index, i + 1);
    const line = code.slice(0, m.index).split('\n').length;
    if (selfClosed) { found.push({ tag: m[1], open, inner: '', line }); continue; }
    const tag = m[1];
    const tokens = new RegExp(`<${tag}(?=[\\s/>])|</${tag}>`, 'g');
    tokens.lastIndex = i + 1;
    let level = 1;
    let t;
    let end = -1;
    while ((t = tokens.exec(code))) {
      if (t[0].startsWith('</')) { level -= 1; if (level === 0) { end = t.index; break; } } else {
        // a nested same-name element that self-closes does not add a level
        let j = t.index + t[0].length;
        let d = 0;
        for (; j < code.length; j += 1) {
          const c = code[j];
          if (c === '{') d += 1; else if (c === '}') d -= 1; else if (d === 0 && c === '>') break;
        }
        if (code[j - 1] !== '/') level += 1;
      }
    }
    found.push({ tag, open, inner: end < 0 ? '' : code.slice(i + 1, end), line });
  }
  return found;
}

const PRESS_TAGS = ['Press', 'Pressable', 'PressableCard', 'TouchableOpacity', 'TouchableHighlight'];
const WORD_TAGS = ['Type', 'Text', 'DesignText', 'Role', 'Label'];
const BARE_ROLES = /role="(action|label|labelStrong|link|detail)"/;

/** (a) Press > one word element (a bare action role) > nothing else. */
export function bareWordPresses(src) {
  const hits = [];
  for (const el of elements(src, PRESS_TAGS)) {
    // An optional glyph (`{icon ? <Icon /> : null}`, the old TodayTextAction) does not make a bare word a button. A fixed
    // glyph with a word (the selection bar's icon over its label) is an icon-and-word control and is not a hit.
    const inner = el.inner.replace(/\{[^{}]*\?\s*<(?:Icon|Ionicons)\b[^{}]*\/>[^{}]*\}/g, '').trim();
    if (!inner) continue;
    const word = new RegExp(`^<(${WORD_TAGS.join('|')})\\b([^<]*)>([^<]*)</\\1>$`).exec(inner);
    if (!word) continue;
    if (!BARE_ROLES.test(word[2])) continue;
    hits.push({ line: el.line, text: word[3].trim() });
  }
  return hits;
}

// The icon-only controls the kit permits: close X, back chevron, previous and next chevrons, clear search.
// Lead ruling 2026-12-20 (register D237): the three-dot overflow that opens a kit PeekMenu joins the list, found by its
// spoken name "More actions". It is the one glyph for "more" where a word would crowd a row's own action.
const J4_ALLOWED = /\b(close|dismiss|cancel|no thanks|back|previous|next|clear (search|the search)|clear search|more actions)\b/i;

function nameOf(open) {
  const m = /(?:accessibilityLabel|label)=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\})/.exec(open);
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
}

/** (c) presses whose content is an icon and no words, outside the J4 allow-list. */
export function iconOnlyPresses(src) {
  const hits = [];
  for (const el of elements(src, [...PRESS_TAGS, 'Button'])) {
    let iconOnly = false;
    if (el.tag === 'Button') {
      iconOnly = /\bicon=/.test(el.open) && !/\btitle=/.test(el.open) && el.inner.trim() === '';
    } else {
      const rest = el.inner.replace(/<(Icon|Ionicons)\b(?:[^>{]|\{[^}]*\})*\/>/g, '').trim();
      iconOnly = /<(Icon|Ionicons)\b/.test(el.inner) && !/[A-Za-z{<]/.test(rest);
    }
    if (!iconOnly) continue;
    const name = nameOf(el.open);
    if (name && J4_ALLOWED.test(name)) continue;
    hits.push({ line: el.line, name });
  }
  return hits;
}

export function rawPressCount(src) {
  return elements(src, ['TouchableOpacity', 'Pressable', 'TouchableHighlight']).length;
}

// Seeded from the files as they stood when the kit pass on the tab roots landed. A count may fall, never rise.
const RAW_PRESS_SEED = {
  'components/HomeHowYouTrainOfferCard.js': 1,
  'components/TodayStrip.js': 2,
  'components/food/NutritionSummary.js': 2,
  'components/home/CommunityHeaderButton.js': 1,
  'components/home/EvidencePanel.js': 1,
  'components/home/TodayDesign.js': 2,
  'components/home/TodayHeaderParts.js': 1,
  'screens/HomeScreen.js': 7,
};
// Open (listed in the report, not fixed here): the small info glyph beside Today's "Nutrition" label that opens the
// reason for the calorie target. It needs a word or a different place; the right one is the owner's call.
const ICON_ONLY_SEED = {
  'components/home/TodayDesign.js': 1,
};

describe('scanner self-checks (so the guard cannot go blind)', () => {
  test('(a) finds the bare-word shapes the kit pass removed', () => {
    const was = [
      '<Pressable onPress={() => go()} style={s.a}>{icon ? <Icon name="add" /> : null}<DesignText role="action">{label}</DesignText></Pressable>',
      '<Press onPress={onDismiss} visual={24} label="Got it"><Type role="action">Got it</Type></Press>',
      '<Press label="Jump to today" onPress={() => gotoToday()} style={s.n}><Type role="detail">Today</Type></Press>',
      '<Press label={`${a} ${b}`} onPress={onAction}><Text style={x}>Repeat</Text></Press>',
    ];
    expect(bareWordPresses(was[1])).toHaveLength(1);
    expect(bareWordPresses(was[2])).toHaveLength(1);
    // With a glyph beside it (the old TodayTextAction) it is still a bare word.
    expect(bareWordPresses(was[0])).toHaveLength(1);
    // No Type role (NavRow's old action Text) is a documented limit, not a hit.
    expect(bareWordPresses(was[3])).toHaveLength(0);
  });
  test('(a) does not flag the kit parts', () => {
    expect(bareWordPresses('<Press onPress={f}><SectionLinkFace label="Options" /></Press>')).toHaveLength(0);
    expect(bareWordPresses('<Button variant="secondary" size="sm" title="Edit" onPress={f} />')).toHaveLength(0);
    expect(bareWordPresses('<Press onPress={f}><Type role="label">Name</Type><Type role="detail">more</Type></Press>')).toHaveLength(0);
  });
  test('(c) finds icon-only presses and lets the J4 names through', () => {
    expect(iconOnlyPresses('<Press label="Plan options" onPress={f}><Icon name="more" /></Press>')).toHaveLength(1);
    expect(iconOnlyPresses('<Press label="Close" onPress={f}><Icon name="close" /></Press>')).toHaveLength(0);
    expect(iconOnlyPresses('<Press label="Previous day" onPress={f}><Icon name="chevron-back" role="control" color={c} /></Press>')).toHaveLength(0);
    expect(iconOnlyPresses('<Press label="Delete entry" onPress={f}><Icon name="trash-outline" /><Type role="detail">Delete</Type></Press>')).toHaveLength(0);
    expect(iconOnlyPresses('<Button icon="add" onPress={f} accessibilityLabel="Add" />')).toHaveLength(1);
  });
  test('(b) counts raw presses, not comments', () => {
    expect(rawPressCount('// <Pressable>\n<Pressable onPress={() => 1}><View /></Pressable><TouchableOpacity onPress={f} />')).toBe(2);
  });
});

describe('tab roots stay on the kit', () => {
  const files = scopeFiles();

  test('the scope is real: every listed file exists', () => {
    expect(files.length).toBeGreaterThan(25);
    for (const f of files) expect(fs.existsSync(path.join(SRC, f))).toBe(true);
  });

  test('(a) no bare word is the only content of a press', () => {
    const offenders = [];
    for (const f of files) {
      for (const h of bareWordPresses(read(f))) offenders.push(`${f}:${h.line} "${h.text}"`);
    }
    expect(offenders).toEqual([]);
  });

  test('(b) raw TouchableOpacity, Pressable and TouchableHighlight: a count may fall, never rise', () => {
    const rose = [];
    for (const f of files) {
      const now = rawPressCount(read(f));
      const allowed = RAW_PRESS_SEED[f] ?? 0;
      if (now > allowed) rose.push(`${f}: ${now} raw presses, seeded at ${allowed}`);
    }
    expect(rose).toEqual([]);
  });

  test('(c) icon-only presses outside the close, back, previous, next and clear-search allow-list: a count may fall, never rise', () => {
    const rose = [];
    for (const f of files) {
      const hits = iconOnlyPresses(read(f));
      const allowed = ICON_ONLY_SEED[f] ?? 0;
      if (hits.length > allowed) rose.push(`${f}: ${hits.length} icon-only presses (${hits.map((h) => `line ${h.line} ${h.name ?? 'unnamed'}`).join('; ')}), seeded at ${allowed}`);
    }
    expect(rose).toEqual([]);
  });
});
