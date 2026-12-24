/**
 * memoLatest(Component): the component re-renders only when a value it shows changes.
 *
 * The logger screen hands its parts fresh handlers and small arrays on every render, so a tick re-rendered all of them.
 * Here each `on...` handler becomes a proxy that is stable for the life of the part and always calls the latest one, and
 * arrays and plain objects are compared one level deep. SetTable does the same per row (B5). Every other prop, a function
 * that is read while rendering included, is compared as it is.
 */
import { memo, useRef } from 'react';

const isHandler = (name, value) => typeof value === 'function' && /^on[A-Z]/.test(name);
const isPlain = (v) => v != null && typeof v === 'object'
  && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);

function sameEntries(a, b, same) {
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]));
}
const sameValue = (a, b) => Object.is(a, b) || (isPlain(a) && isPlain(b) && sameEntries(a, b, sameOneDeeper));
const sameOneDeeper = (a, b) => Object.is(a, b) || (isPlain(a) && isPlain(b) && sameEntries(a, b, Object.is));

/** Exported for its test. */
export const samePropValues = (a, b) => sameEntries(a, b, sameValue);

export default function memoLatest(Component) {
  const Inner = memo(Component, samePropValues);
  function Latest(props) {
    const latest = useRef(props);
    latest.current = props;
    const proxies = useRef({});
    const stable = {};
    Object.keys(props).forEach((name) => {
      if (!isHandler(name, props[name])) { stable[name] = props[name]; return; }
      proxies.current[name] = proxies.current[name] || ((...args) => latest.current[name]?.(...args));
      stable[name] = proxies.current[name];
    });
    return <Inner {...stable} />;
  }
  Latest.displayName = `memoLatest(${Component.displayName || Component.name || 'Component'})`;
  return Latest;
}
