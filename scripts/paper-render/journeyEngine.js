/**
 * scripts/paper-render/journeyEngine.js
 *
 * What the journey pass (journeys.js) walks a flow with: a stack of mounted screens driven only by the screens' own
 * navigation calls, controls found by their spoken label or visible words and pressed through their own onPress /
 * onChangeText, one frame written per step, and assertions collected per step.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const registry = require('./registry');
const { SCRATCH, WORK_DIR } = require('./paths');

const OUT = path.join(SCRATCH, 'journey-renders');

/** A journey stops here because the next step needs the phone itself (camera, system sheet, keyboard). */
class NeedsPhone extends Error {}

const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const hiddenModal = (n) => /Modal/.test(String(n.type && (n.type.displayName || n.type.name || n.type))) && n.props && n.props.visible === false;

/** Every node of a test instance tree in order, leaving out what a closed modal holds. */
function nodes(root) {
  const out = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object' || hiddenModal(n)) return;
    out.push(n);
    (n.children || []).forEach(walk);
  };
  walk(root);
  return out;
}

/** The words drawn under a node (a rendered tree node or a test instance). Icons and closed modals say nothing. */
function words(n) {
  const out = [];
  const walk = (x) => {
    if (x === null || x === undefined) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.type === 'Ionicons' || (x.type === 'Modal' && x.props && x.props.visible === false)) return;
    if (x.type === 'TextInput' && x.props && x.props.value) out.push(String(x.props.value));
    [].concat(x.children || []).forEach(walk);
  };
  walk(n);
  return out;
}

function createEngine(h) {
  const { ENV, REPORT } = h;
  const tabs = h.tabs;
  const screenRows = registry.parseStackScreens();

  /** The registration a route name means, from the stack the person is in (or the one the call names). */
  function resolveRoute(name, stack) {
    const tab = tabs.find((t) => t.name === name);
    if (tab) {
      const stackName = registry.parseTabs().find((t) => t.name === name).stack;
      const root = screenRows.find((r) => r.stack === stackName);
      return { ...root, tabName: name };
    }
    const row = screenRows.find((r) => r.route === name && r.stack === stack) || screenRows.find((r) => r.route === name);
    if (!row) return null;
    return row;
  }
  const tabOfStack = (stack) => registry.parseTabs().find((t) => t.stack === stack);
  const stackOfTab = (name) => registry.parseTabs().find((t) => t.name === name).stack;

  return function journey(id, seed) {
    const record = { id, status: 'pass', steps: [], failures: [], findings: [] };
    let stack = []; // [{ route, component, params, stack }]
    let current = null; // { tree, navigation }
    let pending = null; // navigation calls the last press made

    const settle = async (times = 3) => { for (let i = 0; i < times; i += 1) await h.settle(); };
    const top = () => stack[stack.length - 1];

    async function unmount() {
      if (!current) return;
      const { tree } = current;
      current = null;
      await settle(1);
      await ENV.TestRenderer.act(async () => { tree.unmount(); });
      await settle(1);
    }

    async function mountTop() {
      await unmount();
      const entry = top();
      const Screen = require(`../../src/screens/${entry.component.replace(/^Lazy/, '')}`).default;
      const tab = tabOfStack(entry.stack);
      const tabIndex = tab ? tabs.findIndex((t) => t.name === tab.name) : -1;
      global.__PAPER_RENDER_REAL_TOAST__ = true;
      const extra = ENV.React.createElement(
        ENV.React.Fragment, {},
        tabIndex >= 0 && entry.component !== 'ActiveWorkoutScreen' ? h.buildTabBarElement(tabIndex, entry.route) : null,
        ENV.React.createElement(require('../../src/components/AppAlert').AppAlertHost),
      );
      const mounted = await h.mountScreen(Screen, {
        Screen, params: entry.params || {}, extra, routeName: entry.route, behind: stack.slice(0, -1).map((e) => e.route),
      });
      if (!mounted.tree) throw new Error(`${entry.component} did not mount: ${mounted.errors.join(' | ').slice(0, 400)}`);
      current = mounted;
      await settle();
    }

    /** Opens the first screen of a journey (a tab root, as a person's app opens). */
    async function open(routeName) {
      const row = resolveRoute(routeName);
      stack = [{ route: row.route, component: row.component, stack: row.stack, params: {} }];
      await mountTop();
    }

    function visible() {
      const { json } = h.safeTreeJSON(current.tree);
      return flat(words(json).join(' '));
    }

    // ── following navigation ────────────────────────────────────────────
    const NAV_CALLS = ['navigate', 'replace', 'push', 'goBack', 'pop', 'popToTop', 'reset', 'dispatch'];
    function takeCalls() {
      if (!current) return [];
      const calls = [];
      for (const name of NAV_CALLS) {
        const mock = current.navigation[name].mock;
        mock.calls.forEach((args, i) => calls.push({ name, args, order: mock.invocationCallOrder[i] }));
        current.navigation[name].mockClear();
      }
      return calls.sort((a, b) => a.order - b.order);
    }

    async function follow() {
      const calls = pending || [];
      pending = null;
      if (!calls.length) return null;
      for (const { name, args } of calls) {
        if (name === 'goBack' || name === 'pop') {
          if (stack.length > 1) stack.pop();
          else throw new Error(`${top().component} called ${name} with nothing behind it`);
        } else if (name === 'popToTop') {
          stack = stack.slice(0, 1);
        } else if (name === 'navigate' || name === 'replace' || name === 'push') {
          let [target, params] = args;
          if (typeof target === 'object' && target) { params = target.params; target = target.name; }
          let from = top().stack;
          // navigate('SomeTab', { screen, params }) goes into that tab's stack.
          if (tabs.some((t) => t.name === target)) {
            from = stackOfTab(target);
            const root = resolveRoute(target);
            const base = { route: root.route, component: root.component, stack: from, params: {} };
            if (params && params.screen && params.screen !== root.route) {
              const inner = resolveRoute(params.screen, from);
              if (!inner) throw new Error(`no screen is registered for route ${params.screen}`);
              stack = [base, { route: inner.route, component: inner.component, stack: from, params: params.params || {} }];
            } else {
              stack = [{ ...base, params: (params && params.params) || {} }];
            }
            continue;
          }
          const row = resolveRoute(target, from);
          if (!row) throw new Error(`no screen is registered for route ${target}`);
          const entry = { route: row.route, component: row.component, stack: row.stack === from ? from : from, params: params || {} };
          if (name === 'replace') stack[stack.length - 1] = entry;
          else {
            // navigate to a route already in the stack goes back to it, as React Navigation does.
            const at = name === 'navigate' ? stack.findIndex((e) => e.route === entry.route) : -1;
            if (at >= 0) { stack = stack.slice(0, at + 1); stack[at] = { ...stack[at], params: { ...stack[at].params, ...(params || {}) } }; }
            else stack.push(entry);
          }
        } else {
          throw new Error(`${top().component} called navigation.${name}, which the journey cannot follow`);
        }
      }
      await mountTop();
      return calls;
    }

    // ── finding and pressing the real control ───────────────────────────
    const matches = (value, wanted) => (wanted instanceof RegExp ? wanted.test(value) : value === wanted);
    /** Controls whose spoken label, testID, title or visible words are `wanted`. */
    function find(wanted, handler = 'onPress') {
      return nodes(current.tree.root).filter((n) => {
        const p = n.props || {};
        if (typeof p[handler] !== 'function') return false;
        if (typeof p.accessibilityLabel === 'string' && matches(flat(p.accessibilityLabel), wanted)) return true;
        if (typeof p.testID === 'string' && matches(p.testID, wanted)) return true;
        for (const key of ['title', 'label', 'placeholder', 'text']) if (typeof p[key] === 'string' && matches(flat(p[key]), wanted)) return true;
        const texts = [];
        const walk = (x) => {
          if (typeof x === 'string') { texts.push(x); return; }
          if (hiddenModal(x) || x.type === 'Ionicons') return;
          (x.children || []).forEach(walk);
        };
        walk(n);
        return texts.length > 0 && matches(flat(texts.join(' ')), wanted);
      });
    }
    const disabled = (n) => n.props.disabled === true || Boolean(n.props.accessibilityState && n.props.accessibilityState.disabled);

    async function press(wanted, { nth = 0, optional = false, args = [] } = {}) {
      const all = find(wanted);
      // The wrapper and the host node of one control share the handler: count each control once.
      const found = all.filter((n, i) => all.findIndex((m) => m.props.onPress === n.props.onPress) === i);
      const usable = found.filter((n) => !disabled(n));
      const node = usable[nth];
      if (!node) {
        if (optional) return false;
        const why = found.length ? 'is there but disabled' : 'is not on screen';
        throw new Error(`control ${wanted} ${why} on ${top().component}. Controls: ${JSON.stringify(controls())}. On screen: ${visible().slice(0, 600)}`);
      }
      takeCalls();
      await ENV.TestRenderer.act(async () => { await node.props.onPress(...args); });
      await settle();
      pending = [...(pending || []), ...takeCalls()];
      return true;
    }

    /** For a press whose work runs on after it: waits (real time, a second at a time) for the navigation it makes. */
    async function untilNavigated(seconds = 20) {
      for (let i = 0; i < seconds * 4 && !(pending && pending.length); i += 1) {
        await ENV.TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, 250)); });
        pending = [...(pending || []), ...takeCalls()];
      }
    }

    async function type(wanted, text) {
      const node = find(wanted, 'onChangeText')[0];
      if (!node) throw new Error(`no field ${wanted} on ${top().component}. Controls: ${JSON.stringify(controls())}. On screen: ${visible().slice(0, 600)}`);
      await ENV.TestRenderer.act(async () => { node.props.onChangeText(text); });
      await settle(1);
    }

    /** The labels of everything that can be pressed or typed into, for a failure and for writing a step. */
    function controls() {
      return [...new Set(nodes(current.tree.root)
        .filter((n) => n.props && (typeof n.props.onPress === 'function' || typeof n.props.onChangeText === 'function'))
        .map((n) => n.props.accessibilityLabel || n.props.title || n.props.label || n.props.testID || n.props.placeholder)
        .filter((x) => typeof x === 'string'))];
    }

    // ── one step ────────────────────────────────────────────────────────
    function writeFrame(n, label) {
      const { json } = h.safeTreeJSON(current.tree);
      const backgroundColor = require('../../src/styles/theme').colors.background;
      const { html, stats } = h.treeToHtml(json, { theme: 'dark', title: `${id} ${label}`, backgroundColor, fontScale: 1, width: 412 });
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      const name = `${String(n).padStart(2, '0')}-${slug}`;
      fs.mkdirSync(path.join(OUT, id), { recursive: true });
      const htmlPath = path.join(OUT, id, `${name}.html`);
      fs.writeFileSync(htmlPath, html, 'utf8');
      REPORT.screens.push({
        n: id, name, variant: null, group: 'Other', stacks: [], route: top().route, htmlPath, pngHint: `${id}/${name}.png`,
        mounted: true, pageHeightPx: stats.estimatedHeightPx,
      });
      return path.relative(OUT, htmlPath);
    }

    /**
     * One step: `act` (presses and typing), then the navigation those presses made is followed, then the assertions
     * on the screen now in front. A failed assertion is recorded and the walk goes on; a control or a route that is
     * not there ends the journey.
     */
    async function step(label, control, act, check) {
      const entry = { n: record.steps.length + 1, label, screen: null, control, assertions: [], failed: [], frame: null };
      record.steps.push(entry);
      const t = {
        see(...strings) { const text = visible(); for (const s of strings) t.ok(matches(text, s) || (typeof s === 'string' && text.includes(s)), `shows ${s}`); },
        gone(...strings) { const text = visible(); for (const s of strings) t.ok(!(s instanceof RegExp ? s.test(text) : text.includes(s)), `does not show ${s}`); },
        ok(value, what) { (value ? entry.assertions : entry.failed).push(what); },
        equal(got, want, what) { t.ok(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(want)}${JSON.stringify(got) === JSON.stringify(want) ? '' : ` (got ${JSON.stringify(got)})`}`); },
      };
      try {
        if (act) await act();
        await follow();
        entry.screen = top().component;
        entry.stack = stack.map((e) => e.route);
        entry.params = Object.keys(top().params || {});
        if (check) await check(t);
      } catch (e) {
        entry.screen = entry.screen || (stack.length ? top().component : null);
        if (e instanceof NeedsPhone) { record.needsPhone = { step: entry.n, label, why: e.message }; record.status = 'needs a phone'; }
        else entry.failed.push(`stopped: ${e.message}`);
        throw e;
      } finally {
        if (current) {
          try { entry.frame = writeFrame(entry.n, label); entry.text = visible().slice(0, 700); } catch (e) { entry.failed.push(`no frame: ${e.message}`); }
        }
        for (const f of entry.failed) record.failures.push(`${id} step ${entry.n} "${label}": ${f}`);
        if (record.failures.length && record.status === 'pass') record.status = 'fail';
        process.stdout.write(`[journey ${id}] ${entry.n} ${label} (${entry.screen}): ${entry.assertions.length} passed, ${entry.failed.length} failed\n`);
        for (const f of entry.failed) process.stdout.write(`[journey ${id}]     ${f.slice(0, 900)}\n`);
      }
    }

    /** A tap on a tab: the real tab bar button is pressed, then that tab's root is mounted as the navigator would. */
    async function tab(title, routeName) {
      if (!find(new RegExp(`^${title}(,|$)`)).length) throw new Error(`the tab bar has no "${title}" tab on ${top().component}`);
      await press(new RegExp(`^${title}(,|$)`));
      pending = null;
      await open(routeName);
    }

    return {
      tab, record, seed, open, step, press, untilNavigated, type, find, visible, controls, settle, unmount,
      top: () => top(), stack: () => stack, tree: () => current.tree,
      needsPhone: (why) => { throw new NeedsPhone(why); },
      finding: (text) => record.findings.push(text),
    };
  };
}

module.exports = { createEngine, NeedsPhone, OUT, words, flat, WORK_DIR };
