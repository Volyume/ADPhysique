/**
 * config.js: the one switch for "Ask your coach". On by default (the owner, 25 Dec 2026). It needs the model service's key in the
 * function's settings to answer; until then the sheet says so and shows the coach's own notes.
 *
 * EXPO_PUBLIC_ASK_COACH=0 is the emergency off switch: in a build made with it neither entry point is drawn, and nothing
 * is read or sent. Any other value, or none, leaves it on.
 */
export const ASK_COACH_ENABLED = process.env.EXPO_PUBLIC_ASK_COACH !== '0';

// The texts nobody asks for, each with its own off switch, and all off whenever the switch above is.
export const COACH_NOTE_ENABLED = ASK_COACH_ENABLED && process.env.EXPO_PUBLIC_COACH_NOTE !== '0';
export const COACH_REVIEW_ENABLED = ASK_COACH_ENABLED && process.env.EXPO_PUBLIC_COACH_REVIEW !== '0';
export const COACH_CHANGE_ENABLED = ASK_COACH_ENABLED && process.env.EXPO_PUBLIC_COACH_CHANGE !== '0';
