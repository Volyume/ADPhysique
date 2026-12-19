/**
 * exerciseDetailSource: the source text of the ONE exercise detail experience, for source-level guards.
 *
 * The app's two exercise detail screens were merged into the three-tab screen (Guide | History | Records). What the
 * old `screens/ExerciseDetailScreen.js` held now lives across the files below, so a guard that used to read that one
 * file reads this concatenation instead (the rule it pins is unchanged; only where it lives moved).
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const FILES = [
  'screens/WorkoutExerciseDetailScreen.js',
  'components/exercise/GuideExtras.js',
  'components/exercise/TargetSection.js',
  'components/exercise/useExercisePlateau.js',
  'components/exercise/detailFormat.js',
  'components/workout/exerciseDetail/GuideBody.js',
  'components/workout/exerciseDetail/HistoryBody.js',
  'components/workout/exerciseDetail/RecordsBody.js',
  'lib/exerciseDetailModel.js',
];

function exerciseDetailSource() {
  return FILES.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
}

module.exports = { exerciseDetailSource, EXERCISE_DETAIL_FILES: FILES };
