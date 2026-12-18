/**
 * Owner polish 18 Dec 2026: on the iPhone the Today title sat about 7 pt lower than the other four tabs, because
 * Today alone has right-hand extras (the date and the people icon) and they could grow the row. Layout is not
 * measurable in Jest, so this pins what decides the title's box: it is the same style on every tab, at the top
 * of the row, and the extras are held to the title box's own height, at any text size.
 */
import { PixelRatio, StyleSheet, Text, View } from 'react-native';
import { create, act } from 'react-test-renderer';

import ScreenHeader from '../ScreenHeader';

const boxOf = (tree) => tree.root.findByProps({ testID: 'screen-header-title-box' });
const rowOf = (tree) => boxOf(tree).parent;

function render(props) {
  let tree;
  act(() => { tree = create(<ScreenHeader {...props} />); });
  return tree;
}

describe.each([1, 1.3])('tab header title box at font scale %s', (scale) => {
  let spy;
  beforeEach(() => { spy = jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(scale); });
  afterEach(() => spy.mockRestore());

  const today = () => render({
    title: 'Today',
    date: 'Friday 18 December',
    right: <View style={{ minWidth: 44, minHeight: 44 }} />,
  });
  const train = () => render({ title: 'Train' });

  test('Today and Train have the same title box (same top offset and height)', () => {
    const a = StyleSheet.flatten(boxOf(today()).props.style);
    const b = StyleSheet.flatten(boxOf(train()).props.style);
    expect(a).toEqual(b);
    expect(a.minHeight).toBe(48);
    expect(a.justifyContent).toBe('center');
  });

  test('the row starts every child at the top, so extras cannot move the title', () => {
    const a = StyleSheet.flatten(rowOf(today()).props.style);
    const b = StyleSheet.flatten(rowOf(train()).props.style);
    expect(a).toEqual(b);
    expect(a.alignItems).toBe('flex-start');
    expect(a.minHeight).toBeUndefined();
  });

  test('the extras are held to the title box height', () => {
    const extras = StyleSheet.flatten(today().root.findByProps({ testID: 'screen-header-extras' }).props.style);
    expect(extras.height).toBe(48);
  });

  test('the title is the first child of the row on both', () => {
    expect(rowOf(today()).props.children[0].props.testID).toBe('screen-header-title-box');
    expect(rowOf(train()).props.children[0].props.testID).toBe('screen-header-title-box');
    expect(today().root.findAllByType(Text).some((n) => n.props.children === 'Today')).toBe(true);
  });
});
