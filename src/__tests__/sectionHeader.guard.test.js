// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * sectionHeader.guard.test.js: no screen declares its own section heading or section link (LOC-975, D3/P3).
 *
 * The render check counted seven local implementations (Train's `SectionHead`, Today's, Progress's, Community's
 * `SectionHeader`, Settings' `SectionHeader`, Nutrition targets' `SectionHeading` and `ResultHead`), and three
 * link styles among them. One producer carries the heading and its link now: `components/SectionHeader.js`.
 * This fails when a source file other than that one declares a heading component of the old names, or draws a
 * "section link" of its own (a muted link with a chevron under a heading).
 *
 * The two adapters that remain are allowed, and only because they declare no heading or link style: Community's
 * (it adds the gutter a screen not yet on a Page keeps) and Settings' (it picks the shared `group` variant).
 *
 * Not covered by this guard (said plainly): a heading written inline with no component name (`<Type
 * role="section">` beside a row), the plan-detail row, and the dormant billing screens. Those are not "link
 * styles"; they are one-off headings and need their own task if the owner wants them moved.
 */
import fs from 'fs';
import path from 'path';
import { relPosix } from './helpers/posixPath';

const SRC = path.resolve(__dirname, '..');
const SHARED = 'components/SectionHeader.js';
const ADAPTERS = ['components/community/SectionHeader.js', 'components/SettingsPrimitives.js'];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(p);
  return /\.js$/.test(e.name) ? [p] : [];
});
const rel = (p) => relPosix(SRC, p);
const code = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const files = walk(SRC);

describe('one section heading producer', () => {
  test('the shared SectionHeader draws the heading, and its link is muted, regular, with a chevron', () => {
    const src = code(path.join(SRC, SHARED));
    expect(src).toMatch(/<SectionLabel variant="title" heading/);
    // the link's face (words and chevron) is SectionLinkFace in this same file, and the heading renders it through SectionLink
    expect(src).toMatch(/<Type role="link" tone="muted">\{label\}<\/Type>/);
    expect(src).toMatch(/<SectionLink label=\{linkLabel\}/);
    expect(src).toMatch(/<Icon name="chevron" role="inline" color=\{t\.colors\.textMuted\}/);
    // never a Button (ink, semibold) and never a bare Pressable
    expect(src).not.toMatch(/<Button\b|<Pressable\b|TouchableOpacity/);
  });

  test('no other file declares a heading component of the old names', () => {
    const decl = /(?:function|const|let)\s+(Section(?:Head|Header|Heading)|ResultHead)\b\s*(?:=|\()/;
    const offenders = files
      .filter((f) => rel(f) !== SHARED && !ADAPTERS.includes(rel(f)))
      .filter((f) => decl.test(code(f)))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  test('every adapter is a thin wrapper of the shared one and declares no link style', () => {
    const community = code(path.join(SRC, 'components/community/SectionHeader.js'));
    expect(community).toMatch(/import SharedSectionHeader from '\.\.\/SectionHeader'/);
    expect(community).not.toMatch(/role="link"|accessibilityRole="link"|name="chevron|chevron-forward|<Press\b/);
    // Settings' file also holds the row producer (with its own chevron); only its SectionHeader function is the adapter.
    const settings = code(path.join(SRC, 'components/SettingsPrimitives.js'));
    expect(settings).toMatch(/import SharedSectionHeader from '\.\/SectionHeader'/);
    const fn = settings.match(/export function SectionHeader\(\{ title \}\) \{([\s\S]*?)\n\}/);
    expect(fn).not.toBeNull();
    expect(fn[1].trim()).toBe('return <SharedSectionHeader variant="group" title={title} />;');
  });

  test('no file draws a section link of its own: a muted link role beside a chevron under a section-role title', () => {
    const offenders = files
      .filter((f) => rel(f) !== SHARED)
      .filter((f) => {
        const s = code(f);
        return /role="section"/.test(s) && /role="link"/.test(s) && /name="chevron"/.test(s);
      })
      .map(rel);
    expect(offenders).toEqual([]);
  });

  test('the six old local pieces are gone, and every caller reads the shared one', () => {
    expect(code(path.join(SRC, 'components/train/TrainParts.js'))).not.toMatch(/export function SectionHead/);
    expect(code(path.join(SRC, 'components/progress/PageParts.js'))).not.toMatch(/export function SectionHead/);
    expect(code(path.join(SRC, 'components/home/TodayWeek.js'))).not.toMatch(/function SectionHead/);
    expect(code(path.join(SRC, 'screens/NutritionTargetsScreen.js'))).not.toMatch(/function SectionHeading|function ResultHead/);
    for (const [file, how] of [
      ['screens/PlansScreen.js', /import SectionHeader(, \{ SectionLinkFace \})? from '\.\.\/components\/SectionHeader'/],
      ['components/progress/ProgressHome.js', /import SectionHeader from '\.\.\/SectionHeader'/],
      ['components/home/TodayWeek.js', /import SectionHeader from '\.\.\/SectionHeader'/],
      ['screens/BodyMetricsScreen.js', /import SectionHeader from '\.\.\/components\/SectionHeader'/],
      ['screens/ProgressPhotosScreen.js', /import SectionHeader from '\.\.\/components\/SectionHeader'/],
      ['screens/NutritionTargetsScreen.js', /import SectionHeader from '\.\.\/components\/SectionHeader'/],
    ]) {
      expect({ file, ok: how.test(code(path.join(SRC, file))) }).toEqual({ file, ok: true });
    }
  });

  test('the three link users the render check named all say "link" with the same props', () => {
    // Train: "View full plan", "All sessions"; Today: "View progress"; Progress: "View lifts", "View trend", "View volume".
    const plans = code(path.join(SRC, 'screens/PlansScreen.js'));
    expect(plans).toMatch(/linkLabel="View full plan"/);
    expect(plans).toMatch(/linkLabel="All workouts"/);
    expect(plans).not.toMatch(/\bonLink=/);
    expect(code(path.join(SRC, 'components/home/TodayWeek.js'))).toMatch(/linkLabel="View progress"/);
    const progress = code(path.join(SRC, 'components/progress/ProgressHome.js'));
    for (const l of ['View lifts', 'View trend', 'View volume']) expect(progress).toContain(`linkLabel="${l}"`);
  });
});
