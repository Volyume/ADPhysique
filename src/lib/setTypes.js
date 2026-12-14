/**
 * The set types a logged set can carry, the one list. The live logger
 * (ActiveWorkoutScreen) and the session correction screen (LOC-1091) both
 * read it, so neither can offer, or reject, a type the other stores.
 */
export const SET_TYPE_OPTIONS = [
  { value: 'straight', label: 'Working', description: 'Counts towards your weekly volume and progress tracking.' },
  { value: 'warmup', label: 'Warm-up', description: 'Lighter sets before your main work. Not counted in your weekly volume.' },
  { value: 'dropset', label: 'Drop set', description: "Reduce the weight once you cannot do any more reps, then keep going. Counts towards weekly volume, but not towards your planned number of sets." },
  { value: 'myo_reps', label: 'Myo-reps', description: 'A heavy activation set, then short mini-sets with a few breaths between. Counts towards volume and progress.' },
  { value: 'rest_pause', label: 'Rest-pause', description: "Go until you cannot do any more reps, rest 10 to 20 seconds, then squeeze out more reps. Counts towards volume and progress." },
  { value: 'amrap', label: 'AMRAP', description: 'As many reps as possible, usually the last set. Counts towards volume and progress.' },
];

export const SET_TYPE_VALUES = SET_TYPE_OPTIONS.map((o) => o.value);
