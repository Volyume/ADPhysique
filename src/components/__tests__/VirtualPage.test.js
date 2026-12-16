/**
 * F-168 (LOC-1212): the long screens build their sections lazily.
 *
 * Pins: (1) VirtualPage opens fragments and drops conditional holes, so each
 * real section is one list row and nothing renders as a stray `false`;
 * (2) it keys sections by their own key, de-duplicating clashes; (3) its ref
 * keeps the ScrollView calls the screens use; (4) Today, Train, Nutrition and
 * the exercise page draw their body through it, not a plain ScrollView, and
 * the two jump-to-section paths (Train's Manage programme, the Diary's
 * jump-to-meal) scroll by key, since an onLayout y inside a list row is
 * relative to that row. (4) fails on the code before F-168.
 */
const fs = require('fs');
const path = require('path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { Text } = require('react-native');
const { default: VirtualPage, flattenSections, sectionKey, INITIAL_SECTIONS } = require('../VirtualPage');

function mount(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const texts = (tree) => tree.root.findAllByType(Text).map((n) => n.props.children);
const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('flattenSections', () => {
  it('opens fragments and drops null, false, undefined and empty strings', () => {
    const show = false;
    const out = flattenSections([
      <Text key="a">a</Text>,
      null,
      show && <Text key="x">x</Text>,
      undefined,
      '',
      <React.Fragment key="f"><Text key="b">b</Text>{null}<><Text key="c">c</Text></></React.Fragment>,
    ]);
    expect(out.map((n) => n.key)).toEqual(['a', 'b', 'c']);
  });

  it('keys an unkeyed section by its place counting the holes, so a conditional sibling never shifts it', () => {
    const keys = (show) => flattenSections([<Text key="a">a</Text>, show ? <Text>x</Text> : null, <Text>c</Text>]).map((n) => n.key);
    expect(keys(false)[1]).toBe(keys(true)[2]);
  });

  it('keys a section by its own key, else by position', () => {
    expect(sectionKey(<Text key="manage">m</Text>, 3)).toBe('manage');
    expect(sectionKey(<Text>m</Text>, 3)).toBe('section-3');
  });
});

describe('VirtualPage', () => {
  it('renders the first sections on the first frame, unkeyed and clashing keys included', () => {
    const tree = mount(
      <VirtualPage>
        <Text>one</Text>
        {[<Text key="dup">two</Text>, <Text key="dup2">three</Text>]}
        <Text key="dup">four</Text>
        {false}
      </VirtualPage>,
    );
    expect(texts(tree)).toEqual(['one', 'two', 'three', 'four']);
  });

  it('hands the list a small first batch, so first paint builds only the top of a long page', () => {
    const many = Array.from({ length: 60 }, (_, i) => <Text key={`s${i}`}>{`section ${i}`}</Text>);
    const tree = mount(<VirtualPage>{many}</VirtualPage>);
    const list = tree.root.findByType(require('react-native').VirtualizedList);
    expect(list.props.data).toHaveLength(60);
    expect(list.props.initialNumToRender).toBe(INITIAL_SECTIONS);
    expect(INITIAL_SECTIONS).toBeLessThanOrEqual(4);
    expect(list.props.maxToRenderPerBatch).toBeLessThanOrEqual(4);
    expect(list.props.windowSize).toBeLessThan(21);
  });

  it('keeps the ScrollView calls on its ref and adds scrollToKey and offsetOf', () => {
    const ref = React.createRef();
    mount(<VirtualPage ref={ref}><Text key="a">a</Text></VirtualPage>);
    expect(typeof ref.current.scrollTo).toBe('function');
    expect(typeof ref.current.scrollToEnd).toBe('function');
    expect(typeof ref.current.scrollToKey).toBe('function');
    expect(ref.current.offsetOf('a')).toBeNull();
    expect(() => ref.current.scrollTo({ y: 0 })).not.toThrow();
  });
});

describe('a conditional section appearing (review finding 2)', () => {
  it('does not remount the unkeyed sections after it', () => {
    const mounts = jest.fn();
    function C() { React.useEffect(() => { mounts(); }, []); return null; }
    const { View } = require('react-native');
    const page = (show) => (
      <VirtualPage>
        <View />
        {show ? <View /> : null}
        <View><C /></View>
      </VirtualPage>
    );
    let tree;
    act(() => { tree = create(page(false)); });
    act(() => { tree.update(page(true)); });
    act(() => { tree.update(page(false)); });
    expect(mounts).toHaveBeenCalledTimes(1);
  });
});

describe('the long screens draw through VirtualPage (F-168)', () => {
  it('Today hands VirtualPage one row per region, not the whole page as one row', () => {
    const src = read('screens/HomeScreen.js');
    expect(src).toMatch(/const todayPage = t\.redesign \? todayRedesignPageSections\(\{/);
    expect(src).toMatch(/const redesignContent = todayPage \? todayPage\.sections : null;/);
    expect(src).not.toMatch(/<TodayRedesign\b/);
  });

  // Review d608d683: each Today region is a cell straight inside the content
  // container, so the container's gap would add 16 px between every region
  // the 16 Dec layout spaces by its own margins. The redesign zeroes it.
  it('Today redesign rows get no container gap', () => {
    const src = read('screens/HomeScreen.js');
    expect(src).toMatch(/contentContainerStyle=\{\[styles\.content, t\.redesign && styles\.contentRedesign,/);
    expect(src).toMatch(/contentRedesign: \{ gap: 0 \}/);
  });


  it.each(['screens/HomeScreen.js', 'screens/PlansScreen.js', 'screens/DiaryScreen.js'])('%s has no plain outer ScrollView', (rel) => {
    const src = read(rel);
    expect(src).toMatch(/<VirtualPage\n\s+ref=\{scrollRef\}/);
    expect(src).not.toMatch(/<ScrollView\b/);
  });

  // F-203 on main: the target reason sheet must exist whatever rows the lazy page has built, so it sits outside it.
  it("Today's target reason sheet is drawn outside the lazy page", () => {
    const src = read('screens/HomeScreen.js');
    const after = src.slice(src.indexOf('</VirtualPage>'));
    expect(after).toMatch(/<TodayTargetReason navigation=\{navigation\} visible=\{showTodayTargetReason\} reason=\{todayPage\.targetReason\}/);
  });

  it('the jump-to-section paths scroll by key, not by an onLayout y', () => {
    expect(read('screens/PlansScreen.js')).toMatch(/scrollToKey\('manage'\)/);
    expect(read('screens/PlansScreen.js')).not.toMatch(/manageYRef/);
    expect(read('screens/DiaryScreen.js')).toMatch(/scrollToKey\(slotKey, \{ inset: 8 \}\)/);
    expect(read('screens/DiaryScreen.js')).not.toMatch(/mealLayoutY/);
  });
});
