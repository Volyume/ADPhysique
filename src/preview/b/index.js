/**
 * Piece 2b collects its five lanes here: frames (every drawn state), routes
 * (what the clickable preview registers) and journeys (ordered step
 * sequences). Nothing here is read by the app.
 */
import * as nutrition from './nutrition';
import * as coach from './coach';
import * as settings from './settings';
import * as community from './community';
import * as shell from './shell';

const LANES = { nutrition, coach, settings, community, shell };

export const frames = Object.entries(LANES).flatMap(([lane, m]) => m.frames.map((f) => ({ ...f, lane })));
export const journeys = Object.entries(LANES).flatMap(([lane, m]) => m.journeys.map((j) => ({ ...j, lane })));

export const routes = Object.values(LANES).reduce((acc, m) => {
  for (const slot of ['tabs', 'stack', 'full']) {
    for (const [name, comp] of Object.entries(m.routes[slot])) {
      if (name in acc[slot]) throw new Error(`preview 2b: route ${slot}.${name} registered by two lanes`);
      acc[slot][name] = comp;
    }
  }
  return acc;
}, { tabs: {}, stack: {}, full: {} });

export const frameById = (id) => frames.find((f) => f.id === id);
