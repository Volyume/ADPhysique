/**
 * LOC-882 D1 (R240, R244): at 360 wide and 2.0x text the Today title was cut to "Toda" because the
 * title took flex:1 (basis 0) beside a date that cannot shrink. The redesign header row must wrap, so
 * the date drops under the title, and the title must keep its natural width instead of flex:1.
 * Layout is not measurable in Jest, so this pins the style contract in the source.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'ScreenHeader.js'), 'utf8');
const rule = (name) => {
  const m = src.match(new RegExp(`\\n  ${name}: \\{([^}]*)\\}`));
  return m ? m[1] : '';
};

describe('ScreenHeader redesign row at large text (LOC-882 D1)', () => {
  test('the row wraps so the date can drop under the title', () => {
    expect(rule('designRow')).toMatch(/flexWrap: 'wrap'/);
  });

  test('the title keeps its natural width and is not flex:1', () => {
    const r = rule('designTitleBox');
    expect(r).toMatch(/flexBasis: 'auto'/);
    expect(r).not.toMatch(/flex: 1/);
  });

  test('the redesign title uses the wrapping style, not the legacy flex:1 title', () => {
    expect(src).toMatch(/styles\.designTitleBox/);
    expect(src).toMatch(/style=\{title_\.style\}/);
  });
});
