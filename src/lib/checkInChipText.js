/**
 * checkInChipText: what one weekly check-in choice prints and speaks. Pure.
 *
 * Numeric options are points on a 1 to 5 scale. The word leads and the number
 * sits under it (ScalePicker `showValues`, C5-P20-04 / D96, F-074), and the
 * spoken name is "Below normal, 2 of 5": the number is never pasted into the
 * label text, so a word never wraps beside its digit ("Low 1", "Below normal 2").
 * Word-valued options ('yes', 'no', 'untracked') ARE their own word, so printing
 * the value as well gave "Yes yes", "No no" and "Didn't track untracked"
 * (VC-16): they speak the word alone. Only the display differs; the stored
 * value is always the option's own value.
 */

/**
 * One option as the shared ScalePicker takes it.
 * `short` (additive, design audit r13 W-023): a shorter word to PRINT on the chip when the full phrase wraps
 * ("Below" for "Below normal"); the spoken name keeps the full phrase.
 * @param {{ value: string|number, label: string, short?: string }} opt
 * @returns {{ value: string|number, label: string, accessibilityLabel: string }}
 */
export function scalePickerOption(opt) {
  if (typeof opt.value === 'number') {
    return { value: opt.value, label: opt.short || opt.label, accessibilityLabel: `${opt.label}, ${opt.value} of 5` };
  }
  // Round 7 (2026-12-20, V7-001): a word option may carry a `short` display word too ("On target" for "Hit your target"),
  // so three answers share one line at 360. The spoken name and the stored value keep the full phrase.
  return { value: opt.value, label: opt.short || opt.label, accessibilityLabel: opt.label };
}

/** A whole option set, mapped. A set is either all numeric (a 1 to 5 scale) or all words. */
export function scalePickerOptions(options) {
  return options.map(scalePickerOption);
}

/** True for a 1 to 5 scale, the sets whose numbers are drawn under the word. */
export function isNumericScale(options) {
  return options.length > 0 && options.every((o) => typeof o.value === 'number');
}
