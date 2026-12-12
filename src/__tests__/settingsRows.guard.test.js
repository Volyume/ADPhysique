/**
 * settingsRows.guard.test.js: a Settings row has no leading glyph and its detail has no closing full stop
 * (LOC-975, D13).
 *
 * The approved Settings frame draws each row as a label and a muted detail, with no glyph in front and no full
 * stop after the detail, like every other screen's row. Production drew a glyph on every row (from the row
 * producer, `SettingRow`) and ended every detail on the landing with a full stop ("How your coach talks and
 * decides."). The glyph is removed at the producer, the stops at the copy source.
 *
 * Scope, said plainly: the row details on the Settings LANDING (SettingsScreen.js) and its search results
 * (settingsSearchIndex.js `where`). The longer, multi-sentence details inside the sub-pages (Notifications,
 * Your data and so on) keep their sentence stops, as the approved sub-page frames have them.
 */
import fs from 'fs';
import path from 'path';
import { SETTINGS_SEARCH_INDEX } from '../lib/settingsSearchIndex';

const SRC = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('Settings landing row details', () => {
  const landing = code('screens/SettingsScreen.js');
  const subs = [...landing.matchAll(/\bsub=(?:"([^"]*)"|'([^']*)')/g)].map((m) => m[1] ?? m[2]);

  test('the landing has its row details to check', () => {
    // 11: F-039 made Notifications and Coaching reminders one "Reminders" row.
    expect(subs.length).toBeGreaterThanOrEqual(11);
  });

  test('none ends in a full stop', () => {
    expect(subs.filter((s) => /\.\s*$/.test(s))).toEqual([]);
  });

  test('the display line the landing computes has none either', () => {
    const lines = [...landing.matchAll(/displaySub\s*=\s*[\s\S]*?;/g)][0][0].match(/'([^']*)'/g).map((q) => q.slice(1, -1));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((s) => /\.\s*$/.test(s))).toEqual([]);
  });

  test('the search results name where the entry is without a full stop', () => {
    expect(SETTINGS_SEARCH_INDEX.filter((e) => /\.\s*$/.test(e.where))).toEqual([]);
  });
});

describe('the row producer draws no leading glyph', () => {
  test('the redesign branch of SettingRow does not render `icon`', () => {
    const src = code('components/SettingsPrimitives.js');
    const redesign = src.slice(src.indexOf('if (t.redesign) {'), src.indexOf('return (\n    <Wrapper\n      style={[styles.settingRow'));
    expect(redesign.length).toBeGreaterThan(200);
    expect(redesign).not.toMatch(/<Icon name=\{icon\}/);
    // the legacy row (flag off) is unchanged and still draws it
    expect(src).toMatch(/<Icon name=\{icon\} role="row" color=\{destructive \? t\.colors\.error : t\.colors\.primary\} \/>/);
  });
});
