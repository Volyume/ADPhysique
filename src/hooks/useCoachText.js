/**
 * useCoachText: what to draw for one of the coach's own texts (founder 25 Dec 2026). Whether there is a place for it is
 * decided once, before the screen's content is first drawn, and never again for that visit. While `waiting` the place is
 * held at its full height; once the outcome is known CoachWords closes it to what is shown:
 *   - a screen with a loading state (`waits`) keeps it while `pending`, a read of this phone only;
 *   - a screen without one has a place only if memory already says so (peekCoachSlot: an earlier read in this run, or
 *     what was preloaded); otherwise the text shows from the next open. On the workout just finished (`justFinished`) the
 *     notice is never put up, and nothing is asked twice.
 * In the place: a kept text; or the checking lines and then a fresh one, if it is ready within SHOW_WITHIN_MS; or else the
 * engine's own sentence, and a later text waits for the next open. Under reduced motion there are no lines. With
 * `keptOnly` there is no place to hold: kept words or nothing, never put in later.
 *
 * `about` is what openCoachText takes.
 */
import { useEffect, useRef, useState } from 'react';
import useAppStore from '../store/useAppStore';
import { openCoachText, peekCoachSlot, SHOW_WITHIN_MS } from '../lib/askCoach/coachText';
import { subscribeCoachWords } from '../lib/askCoach/consent';

export const CHECKING_FLOOR_MS = 1200;
// The read before first paint is local; a screen is never held longer than this for it.
export const DECIDE_WITHIN_MS = 1500;

const NOTHING = Object.freeze({ exists: false, words: null, checking: null, engine: null });

const reducedMotion = () => useAppStore.getState?.()?.accessibility?.reduceMotion === true;

/**
 * @param {boolean} enabled  may it be read and asked for now
 * @param {object} about
 * @param {{ ready?: boolean, waits?: boolean, closed?: boolean, keptOnly?: boolean, send?: boolean,
 *   justFinished?: boolean, hasSets?: boolean }} [opts] hasSets: that workout has logged sets
 *   ready: the screen's own content can be drawn; closed: the screen knows nothing may be shown; send: false to read only
 * @returns {{ pending: boolean, waiting?: boolean, exists: boolean, words: string|null, checking: { lines: string[] }|null,
 *   engine: string|null }}
 */
export default function useCoachText(enabled, about, {
  ready = true, waits = false, closed = false, keptOnly = false, send = true, justFinished = false, hasSets = false,
} = {}) {
  const openedAt = useRef(Date.now());
  const latest = useRef(about);
  latest.current = about;
  const item = about?.userId && about.id ? `${about.userId}|${about.kind}|${about.id}` : null;
  const key = enabled ? item : null;
  const [state, setState] = useState(null);
  const [turnedOff, setTurnedOff] = useState(false);
  // The one decision of this visit: { item, slot }.
  const lock = useRef(null);
  const looked = !!key && state?.key === key && state.looked === true;
  // The screen has drawn its content on this visit: it is never held again, and an item that turns up now has no place.
  const drawn = useRef(false);
  if (!lock.current && waits && drawn.current && item) lock.current = { item, slot: null };

  if (!lock.current && ready && item) {
    let decided;
    if (closed) decided = null;
    else if (looked) decided = state.slot;
    // A single line of kept words is never put in later, so it takes nothing from the preloaded memory.
    else if (!waits) decided = peekCoachSlot(about.userId, about.kind, about.id, keptOnly ? undefined : { hasSets });
    else if (!key) decided = null;
    if (decided !== undefined) {
      lock.current = { item, slot: decided?.spent ? null : decided };
      if (waits) openedAt.current = Date.now();
    }
  }
  const pending = waits && ready && !!key && !lock.current;
  if (ready && !pending) drawn.current = true;

  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => setState({ key, looked: true, slot: null }), DECIDE_WITHIN_MS);
    return () => clearTimeout(timer);
  }, [pending, key]);

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    let startedAt = null;
    let arrived = false;
    let late = false;
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(() => { if (alive) fn(); }, ms));
    const set = (next) => { if (alive) setState((was) => ({ ...(was?.key === key ? was : { key }), ...next })); };
    const left = () => openedAt.current + SHOW_WITHIN_MS - Date.now();
    const onChecking = (lines) => {
      if (!alive || keptOnly || reducedMotion() || lines.length < 2 || left() <= 0) return;
      startedAt = Date.now();
      set({ lines });
    };
    const { slot, result } = openCoachText({
      ...latest.current, onChecking, send, ...(justFinished ? { ask: false, once: true } : null),
    });
    slot.then((found) => set({ looked: true, slot: found }));
    if (!keptOnly) later(Math.max(0, left()), () => { if (!arrived) { late = true; set({ late }); } });
    result.then((out) => {
      if (!alive) return;
      arrived = true;
      const inTime = !!out && (out.stored || (!late && left() >= 0));
      const settle = () => set(inTime ? { words: out.words } : { late: true });
      const wait = startedAt ? Math.min(CHECKING_FLOOR_MS - (Date.now() - startedAt), left()) : 0;
      if (wait > 0) later(wait, settle);
      else settle();
    });
    // Turned off while the words are on screen: they go.
    const unswitch = subscribeCoachWords(({ off }) => { if (alive) setTurnedOff(off === true); });
    return () => { alive = false; unswitch(); timers.forEach(clearTimeout); };
  }, [key, send, keptOnly, justFinished]);

  const held = lock.current && lock.current.item === item && !closed && !turnedOff ? lock.current.slot : null;
  if (!held) return { ...NOTHING, pending };
  // A place remembered from an earlier read stays empty until this visit's own read has passed it again.
  if (keptOnly) {
    const words = looked ? state.slot?.words ?? null : held.words;
    return { ...NOTHING, pending, words };
  }
  const place = { ...NOTHING, pending, exists: true };
  if (!looked) return { ...place, waiting: true };
  if (!state.slot) return { ...NOTHING, pending }; // closed since it was remembered
  // The engine's sentence goes with the words: CoachWords shows it instead when they do not fit their place.
  if (state.slot.words) return { ...place, words: state.slot.words, engine: state.slot.headline };
  if (state.words) return { ...place, words: state.words, engine: state.slot.headline };
  if (state.late || state.slot.spent) return { ...place, engine: state.slot.headline };
  return { ...place, waiting: true, checking: state.lines ? { lines: state.lines } : null };
}
