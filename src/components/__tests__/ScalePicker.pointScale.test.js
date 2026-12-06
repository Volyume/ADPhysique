/**
 * The 1 to 5 point scale and the one large-text pairing rule (LOC-978, LOC-855 piece 9 corrective, render pass 2, K3).
 *
 * The render check found the check-in's energy and soreness as a 3 + 2 grid of large buttons at 412, and at 2.0x energy
 * stacked one per row while soreness was a 2 + 2 + 1 grid, so two questions on one screen disagreed. The approved
 * check-in (src/preview/b/coach/common.js ScaleRow) draws five compact cells in one row at normal text and one point
 * to a line at large text, the same for every scale. ScalePicker is the one producer, and the switch is the one
 * `useStackAtLargeText` rule the kit's LabelValueRow and RowLink already use. Written to fail on the picker as it was:
 * `pointScaleRows` and `useStackAtLargeText` did not exist, and a five-option scale wrapped by its widest word.
 */
const fs = require('fs');
const path = require('path');
const { pointScaleRows, scaleRows } = require('../ScalePicker');
const { stackAtFontScale, STACK_AT_FONT_SCALE } = require('../../hooks/useStackAtLargeText');
const { STACK_AT_FONT_SCALE: LABEL_VALUE_SWITCH } = require('../LabelValueRow');

describe('pointScaleRows: one row of five, or one point to a line at large text', () => {
  test('normal text: every point in one row, whatever the width', () => {
    expect(pointScaleRows(5, false)).toEqual([5]);
    expect(pointScaleRows(3, false)).toEqual([3]);
  });
  test('large text: one point to a line', () => {
    expect(pointScaleRows(5, true)).toEqual([1, 1, 1, 1, 1]);
  });
  test('no options, no rows', () => {
    expect(pointScaleRows(0, false)).toEqual([]);
    expect(pointScaleRows(0, true)).toEqual([]);
  });
  test('it is not the balanced wrap that gave 3 + 2 and 2 + 2 + 1 for the same five options', () => {
    expect(scaleRows(5, 364, 112)).toEqual([3, 2]); // 412 wide, "Below normal" sets the box width
    expect(scaleRows(5, 250, 112)).toEqual([2, 2, 1]);
    expect(pointScaleRows(5, false)).not.toEqual(scaleRows(5, 364, 112));
  });
});

describe('the one large-text pairing rule', () => {
  test('it is the switch the kit already uses, 1.3, and nothing below it stacks', () => {
    expect(STACK_AT_FONT_SCALE).toBe(1.3);
    expect(LABEL_VALUE_SWITCH).toBe(STACK_AT_FONT_SCALE);
    expect(stackAtFontScale(1)).toBe(false);
    expect(stackAtFontScale(1.29)).toBe(false);
    expect(stackAtFontScale(1.3)).toBe(true);
    expect(stackAtFontScale(2)).toBe(true);
    expect(stackAtFontScale(undefined)).toBe(false);
  });

  test('the check-in and its scale picker read the rule and type no switch of their own', () => {
    for (const rel of ['../ScalePicker.js', '../../screens/WeeklyCheckInScreen.js']) {
      const src = fs.readFileSync(path.join(__dirname, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      expect(src).toMatch(/useStackAtLargeText/);
      expect(src).not.toMatch(/fontScale\s*(>=|>)\s*1\.\d/);
    }
  });
});
