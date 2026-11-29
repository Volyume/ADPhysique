/**
 * Frame plumbing for piece 2b (LOC-767). A "frame" is one drawn state of one
 * screen: the unit the render sheets, the coverage trace and the journey
 * sequences are built from. Lane files (nutrition.js, coach.js, settings.js,
 * community.js, shell.js) export `frames`, `routes` and `journeys`; this file
 * and `index.js` only collect them.
 *
 * Frame shape:
 *   id        unique, kebab-case, e.g. 'nutrition-diary-full'
 *   title     what the picture shows, one plain line
 *   covers    checklist row ids from coverage.js ('D1', 'E3', ...)
 *   states    what it shows: 'default' | 'empty' | 'loading' | 'offline' | 'failed-save' | 'calm' | 'flag' | 'confirm' | ...
 *   flags     'S' safety, 'G' privacy or consent, 'E' engine output (from stage2-coverage.md)
 *   source    the CURRENT screen it is drawn beside (a registered component name from paper-render, with an optional
 *             '-variant' suffix as paper-render names its extra states), or null when the app has no such screen
 *   tab       'Nutrition' | 'Coach' | null: the tab bar drawn under it, as on a device
 *   route     the preview route name the screen is registered under (used by journeys and the real preview)
 *   Component the screen: ({ navigation, route }) => element; `route.params` is `params`
 *   params    sample route params for this state
 *   dots      optional: tab-bar dots, e.g. { Coach: true } (S14), passed to the TabBar
 *   pinned    true when the screen pins a footer (a message or comment field): the harness then draws it one phone tall, so the footer sits at the bottom as on a device (LOC-768 round 2, item 35)
 *   sampleFree true when the frame draws only the app's fixed copy and no figures: the render harness then draws no "Sample data" strip under it (every other frame gets the one strip, outside the phone screen; no frame draws the words itself)
 */
import { StyleSheet, View } from 'react-native';
import { TabBar } from '../kit';

/** A navigation stand-in that records calls. Frames and tests use it; the real preview uses React Navigation's. */
export function stubNavigation() {
  const calls = [];
  const rec = (name) => (...args) => { calls.push([name, ...args]); };
  return {
    calls,
    navigate: rec('navigate'), push: rec('push'), replace: rec('replace'), goBack: rec('goBack'),
    popToTop: rec('popToTop'), setParams: rec('setParams'), setOptions: rec('setOptions'),
    addListener: () => () => {}, canGoBack: () => true, isFocused: () => true,
  };
}

/** Draws one frame: its screen, and the tab bar under it when the frame has a tab. */
export function FrameShell({ frame, navigation }) {
  const nav = navigation || stubNavigation();
  const { Component } = frame;
  return (
    <View style={styles.shell} testID={`frame-${frame.id}`}>
      <View style={styles.body}>
        <Component navigation={nav} route={{ name: frame.route || frame.id, params: frame.params || {} }} />
      </View>
      {frame.tab ? <TabBar active={frame.tab} dots={frame.dots} onSelect={() => {}} /> : null}
    </View>
  );
}

/** What the harness mounts for a frame: a component with a stable identity per frame. */
const mounted = new Map();
export function mountFor(frame) {
  if (!mounted.has(frame.id)) {
    const C = () => <FrameShell frame={frame} />;
    C.displayName = `Frame(${frame.id})`;
    mounted.set(frame.id, C);
  }
  return mounted.get(frame.id);
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  body: { flex: 1 },
});
