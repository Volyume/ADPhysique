/**
 * Reads RootNavigator.js as text the way each stack really registers it
 * (F-334, LOC-1026). Used by the source-level navigation guards and by the
 * tools that parse the navigator source: scripts/paper-render/registry.js
 * and scripts/certification/route-graph.js. Pure, no React imports.
 *
 * RootNavigator.js defines every route that more than one stack hosts once,
 * in SHARED_SCREENS, and each hosting stack mounts it with
 * `{sharedScreen('Name')}`. The older guards read the file as text and look
 * for `<Stack.Screen name="X" component={Y} options={...} />` inside a stack
 * body. This helper rewrites each `{sharedScreen('Name')}` into the exact
 * element the call renders, so those guards keep checking what each stack
 * really registers. It changes no runtime behaviour and is imported by tests
 * only.
 */
function expandSharedScreens(src) {
  const block = /const SHARED_SCREENS = \{([\s\S]*?)\n\};/.exec(src);
  if (!block) return src;
  const defs = {};
  const entry = /^\s{2}(\w+): \{ component: (\w+), options: (.+?) \},$/gm;
  let m;
  while ((m = entry.exec(block[1]))) defs[m[1]] = { component: m[2], options: m[3] };
  return src.replace(/\{sharedScreen\('(\w+)'\)\}/g, (all, name) => {
    const d = defs[name];
    return d ? `<Stack.Screen name="${name}" component={${d.component}} options={${d.options}} />` : all;
  });
}

module.exports = { expandSharedScreens };
