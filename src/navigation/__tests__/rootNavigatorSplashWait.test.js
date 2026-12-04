/**
 * F-020 (LOC-870): the in-app hold (the boot gate, the consent resolver, the
 * challenge-boot hold, the app-lock gate) was a bare background, so a slow boot
 * (the consent resolver can wait up to 15 s) looked like a crash. After two
 * seconds the hold now says "Setting things up..." with a spinner; before that
 * it is still a bare background so the normal fast boot has no flash.
 *
 * RootNavigator is far too heavy to mount, and SplashScreen is private to it, so
 * this compiles the function's own source text (the same text the guards read)
 * against real React and the real react-native components, with fake timers.
 */
const fs = require('fs');
const path = require('path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const babel = require('@babel/core');
const RN = require('react-native');

const NAV = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');
const start = NAV.indexOf('const BOOT_NOTICE_MS');
const end = NAV.indexOf('// SigningInSplash removed', start);
const SNIPPET = NAV.slice(start, end);

let reduceMotion = false;
function build() {
  const { code } = babel.transformSync(`function build() {\n${SNIPPET}\nreturn SplashScreen;\n}`, {
    filename: 'splash.js',
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-react', { runtime: 'classic' }]],
  });
  const Text = require('../../components/Text').default;
  const { designRole } = require('../../styles/designRole');
  const { colors } = require('../../styles/theme');
  const useAppStore = (sel) => sel({ accessibility: { reduceMotion } });
  const splashStyles = { container: { flex: 1 }, wait: {} };
  // eslint-disable-next-line no-new-func
  return new Function('React', 'useState', 'useEffect', 'View', 'Text', 'ActivityIndicator', 'useAppStore', 'designRole', 'colors', 'splashStyles',
    `${code}\nreturn build();`)(React, React.useState, React.useEffect, RN.View, Text, RN.ActivityIndicator, useAppStore, designRole, colors, splashStyles);
}

const hasText = (tree) => JSON.stringify(tree.toJSON()).includes('Setting things up...');
const spinners = (tree) => tree.root.findAllByType(RN.ActivityIndicator);

beforeEach(() => { jest.useFakeTimers(); reduceMotion = false; });
afterEach(() => { jest.useRealTimers(); });

test('a bare background at first, then the line and a spinner after two seconds', () => {
  const SplashScreen = build();
  let tree;
  act(() => { tree = create(React.createElement(SplashScreen)); });
  expect(hasText(tree)).toBe(false);
  expect(spinners(tree)).toHaveLength(0);

  act(() => { jest.advanceTimersByTime(1999); });
  expect(hasText(tree)).toBe(false);

  act(() => { jest.advanceTimersByTime(1); });
  expect(hasText(tree)).toBe(true);
  expect(spinners(tree)).toHaveLength(1);
});

test('the timer is cleared when the hold unmounts (the normal fast boot leaves nothing behind)', () => {
  const SplashScreen = build();
  let tree;
  act(() => { tree = create(React.createElement(SplashScreen)); });
  expect(jest.getTimerCount()).toBe(1);
  act(() => { tree.unmount(); });
  expect(jest.getTimerCount()).toBe(0);
});

test('under reduce motion the words appear and the spinner does not', () => {
  reduceMotion = true;
  const SplashScreen = build();
  let tree;
  act(() => { tree = create(React.createElement(SplashScreen)); });
  act(() => { jest.advanceTimersByTime(2000); });
  expect(hasText(tree)).toBe(true);
  expect(spinners(tree)).toHaveLength(0);
});
