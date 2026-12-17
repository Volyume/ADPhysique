/**
 * iconMeaning: which glyph says what (LOC-975, the render check's "Icons" defect).
 *
 * The pulse glyph used to mean four things at once: the Coach tab, Consistency, Coaching reminders
 * and a switch that shows you are training. A glyph that says four things says none. Each meaning is
 * written here once, with the glyph the approved frames (tag `loc742-samples`) draw for it, and a
 * screen reads the meaning, never a glyph name of its own:
 *   - `coach`: the kit's pulse. The Coach tab, and the rows that are the coach's own.
 *   - `recovery`: the pulse as well, because the approved Progress frame draws Recovery with it
 *     (`ProgressScreens.js`, `icon: 'coach'`); the old battery was this app's own.
 *   - `targetReason`: the on-demand "why this target" control on Today (F-203), the info circle.
 *   - `consistency`, `reminders`, `readiness`, `showTraining` (shown to people while you train, so a live-signal glyph): the approved frames draw no glyph for
 *     these, so each takes one that no other meaning uses and that is not the pulse.
 * Kit names (`coach`, `check`, `train`) are drawn by the one `Icon` component as the kit's own line
 * glyphs; any other name is an Ionicons name, as `Icon` has always drawn it. Pure data, so a lib
 * module (the coach output rows) can read it without importing a component.
 */
export const ICON_MEANING = Object.freeze({
  coach: 'coach',
  recovery: 'coach',
  consistency: 'check',
  reminders: 'notifications-outline',
  readiness: 'help-circle-outline',
  showTraining: 'radio-outline',
  // F-203 (LOC-1218): the info control that opens the reason behind a target on Today.
  targetReason: 'information-circle-outline',
});

/** The one meaning that may be drawn with the pulse. A guard pins that no other meaning shares it. */
export const PULSE_GLYPH = 'coach';
