/**
 * iconMeaning.guard.test.js: each meaning has its own glyph (LOC-975, "Icons" of the render check).
 *
 * The pulse glyph meant Coach (the tab), Consistency (Progress), Coaching reminders (Settings) and "Show when I
 * am training" (Community privacy); Recovery used a battery where the approved Progress frame uses the pulse.
 * `lib/iconMeaning.js` writes each meaning once. This fails if two unrelated meanings share a glyph, if
 * Recovery is not the approved pulse, or if a screen goes back to naming the pulse or the battery itself.
 */
import fs from 'fs';
import path from 'path';
import { relPosix } from './helpers/posixPath';
import { ICON_MEANING, PULSE_GLYPH } from '../lib/iconMeaning';
import { ICON_NAMES } from '../components/Icon';
import { getShellTabs } from '../navigation/shellTabs';

const SRC = path.resolve(__dirname, '..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(p);
  return /\.js$/.test(e.name) ? [p] : [];
});
const rel = (p) => relPosix(SRC, p);
const code = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('the glyph of each meaning', () => {
  test('Coach and Recovery draw the approved pulse (the kit\'s `coach`), and nothing else does', () => {
    expect(ICON_MEANING.coach).toBe(PULSE_GLYPH);
    expect(ICON_MEANING.recovery).toBe(PULSE_GLYPH);
    const others = Object.entries(ICON_MEANING).filter(([k]) => !['coach', 'recovery'].includes(k));
    for (const [, glyph] of others) expect(glyph).not.toBe(PULSE_GLYPH);
    expect(others.some(([, g]) => /^pulse/.test(g))).toBe(false);
  });

  test('every other meaning has a glyph of its own, and none is a tab glyph', () => {
    const tabGlyphs = getShellTabs(true).map((t) => t.icon);
    const others = Object.entries(ICON_MEANING).filter(([k]) => !['coach', 'recovery'].includes(k)).map(([, g]) => g);
    expect(new Set(others).size).toBe(others.length);
    for (const g of others) expect(tabGlyphs).not.toContain(g);
  });

  test('Recaps has no meaning of its own: no free kit glyph fits it, and the Looking back rows draw none (R233)', () => {
    expect(ICON_MEANING.recaps).toBeUndefined();
  });

  test('every named kit glyph exists in the kit', () => {
    for (const g of Object.values(ICON_MEANING)) {
      if (!/-outline$|-sharp$/.test(g)) expect(ICON_NAMES).toContain(g);
    }
  });
});

describe('a meaning glyph is not borrowed by an unrelated row', () => {
  // Scoped to the two screens LOC-1116 owns. The same sweep over all of src/screens and src/components finds 30 older
  // literals (CoachReviewScreen, CommunityActivityScreen, HowYouTrainScreen, ...): that is separate sweep debt, not fixed here.
  test('no `icon=` or `leadingIcon=` literal on Today or Progress reuses a glyph a meaning owns', () => {
    const owned = new Set(Object.entries(ICON_MEANING).filter(([k]) => !['coach', 'recovery'].includes(k)).map(([, g]) => g));
    const hits = [];
    for (const f of walk(SRC)) {
      if (!/\/components\/(home\/|progress\/|HomeCommunity)/.test(f)) continue;
      for (const m of code(f).matchAll(/\b(?:icon|leadingIcon)="([^"]+)"/g)) if (owned.has(m[1])) hits.push({ f: rel(f), glyph: m[1] });
    }
    expect(hits).toEqual([]);
  });
});

describe('the readers', () => {
  const files = walk(SRC);
  const read = (f) => code(path.join(SRC, f));

  test('Progress draws Recovery from the meaning on both bodies, and Consistency from it on the Coach body only', () => {
    for (const f of ['components/progress/ProgressHome.js', 'components/coach/CoachProgress.js']) {
      const s = read(f);
      expect({ f, recovery: /icon=\{ICON_MEANING\.recovery\}\s+label="Recovery"/.test(s) }).toEqual({ f, recovery: true });
      // The redesigned Progress draws Consistency with no glyph (R233, ruled 14 Dec); the Coach body still reads the meaning.
      expect({ f, consistency: /icon=\{ICON_MEANING\.consistency\} label="Consistency"/.test(s) }).toEqual({ f, consistency: f.includes('CoachProgress') });
      expect(s).not.toMatch(/battery-charging-outline|icon="pulse"/);
    }
  });

  test('Reminders is the reminders glyph on the landing, the search index and its own screen (F-039: one screen)', () => {
    expect(read('screens/SettingsScreen.js')).toMatch(/icon=\{ICON_MEANING\.reminders\}\s+label="Reminders"/);
    expect(read('screens/NotificationSettingsScreen.js')).toMatch(/icon=\{ICON_MEANING\.reminders\}\s+label="Weekly check-in reminder"/);
    expect(read('lib/settingsSearchIndex.js')).not.toMatch(/pulse/);
  });

  test('the coach output Recovery row reads the recovery meaning', () => {
    expect(read('lib/coachOutput/viewCopy.js')).toMatch(/push\('recovery', ICON_MEANING\.recovery,/);
  });

  test('no screen or component names the pulse as an Ionicons glyph for an unrelated meaning', () => {
    // The pulse stays where it means the coach or recovery (the coach adjusting a session, the recovery state card)
    // and as one of the profile pictures a person picks (it names the Conditioning avatar, not a meaning).
    const allowed = [
      'components/workout/session/SessionSheets.js', // "Adjusted today": the coach adjusted the session
      'components/RecoveryStateCard.js',             // the Recovery state card
      'components/WhatsNewSheet.js',                 // past release notes, kept as they were shipped
      'lib/profileAvatarPresets.js',                 // the Conditioning avatar
      'lib/iconMeaning.js',
    ];
    const offenders = files
      .filter((f) => !allowed.includes(rel(f)))
      .filter((f) => /['"]pulse(-outline)?['"]|name="pulse|icon="pulse/.test(code(f)))
      .map(rel);
    expect(offenders).toEqual([]);
  });
});
