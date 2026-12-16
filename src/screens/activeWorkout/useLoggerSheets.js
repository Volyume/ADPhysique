// F-167: which of the logger's sheets are open, lifted out of
// ActiveWorkoutScreen verbatim (same names, same initial values, same
// comments), so the logger component holds less state of its own. The
// handlers that open and close them stay in the screen.
import { useState } from 'react';

export default function useLoggerSheets() {
  const [showSetTypePicker, setShowSetTypePicker] = useState(false);
  const [showOverflow, setShowOverflow] = useState(false);
  // Logger rebuild stage A (D220): the toolbar's Rest and Notes tools open
  // the full rest view and the session note.
  const [showRestSheet, setShowRestSheet] = useState(false);
  const [showWhyTarget, setShowWhyTarget] = useState(false);
  const [showNotesSheet, setShowNotesSheet] = useState(false);
  // LOC-863: the three sheets that hold what the approved layout takes off the main table.
  const [showLeaveSheet, setShowLeaveSheet] = useState(false);
  const [showExercisesSheet, setShowExercisesSheet] = useState(false);
  return {
    showSetTypePicker,
    setShowSetTypePicker,
    showOverflow,
    setShowOverflow,
    showRestSheet,
    setShowRestSheet,
    showWhyTarget,
    setShowWhyTarget,
    showNotesSheet,
    setShowNotesSheet,
    showLeaveSheet,
    setShowLeaveSheet,
    showExercisesSheet,
    setShowExercisesSheet,
  };
}
