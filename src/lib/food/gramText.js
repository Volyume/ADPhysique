/**
 * gramText: the redesign's one way of writing a gram figure in running text
 * (LOC-742 Step 7, review item 63, the class of item 5): a figure and its
 * unit are separated by a space and kept together, "228 g", never "228g".
 *
 * Display text only. It rewrites how an already-built sentence is spelt and
 * never touches a number, a target, a floor or a calculation: the screen
 * builds the same string as before and passes it through `gramText` only on
 * the redesigned path (the one redesign flag, off by default).
 */
import { NBSP } from '../format';

// A digit then "g" that ends the unit: "228g", "5.5g", "1,200g". "g/kg", "g protein"
// and words that merely start with g ("grams", "gain") are not matched.
const GRAM_FIGURE = /(\d)g(?![A-Za-z0-9])/g;

/**
 * "Your 228g target" -> "Your 228 g target" (the space does not break).
 * @param {string} text
 * @returns {string}
 */
export function spaceGrams(text) {
  return typeof text === 'string' ? text.replace(GRAM_FIGURE, `$1${NBSP}g`) : text;
}

/**
 * The text as the screen should draw it: spaced on the redesigned path,
 * exactly as built otherwise.
 * @param {string} text
 * @param {boolean} redesign
 */
export function gramText(text, redesign) {
  return redesign ? spaceGrams(text) : text;
}
