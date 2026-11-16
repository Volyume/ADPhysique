/**
 * checkInChipText: what one weekly check-in chip prints and speaks. Pure.
 *
 * Numeric options are points on a 1 to 5 scale and keep their number (the
 * word leads, the number follows, C5-P20-04 / D96). Word-valued options
 * ('yes', 'no', 'untracked') ARE their own word, so printing the value as
 * well gave "Yes yes", "No no" and "Didn't track untracked" (VC-16). Only the
 * display differs; the stored value is always the option's own value.
 */
export function chipRowOptionText(opt) {
  if (typeof opt.value === 'number') {
    return {
      label: `${opt.label}\n${opt.value}`,
      accessibilityLabel: `${opt.label}, ${opt.value} of 5`,
    };
  }
  return { label: opt.label, accessibilityLabel: opt.label };
}
