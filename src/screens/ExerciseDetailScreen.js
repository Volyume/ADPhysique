/**
 * ExerciseDetailScreen: the route name 'ExerciseDetail', kept as an ALIAS of the one exercise detail screen.
 *
 * Founder's goal "one product, no duplicated doors": the app had two exercise detail screens showing overlapping
 * things. The three-tab screen (WorkoutExerciseDetailScreen: Guide | History | Records) is the single destination;
 * everything the old screen offered now lives in a tab there (progress chart, plateau line and session rows in
 * History; target and records in Records; setup, similar exercises, facts and the custom-exercise delete in Guide).
 *
 * This route stays registered so deep links, stored references and every old navigate('ExerciseDetail', ...) keep
 * working. Its params are the same ones the merged screen reads ({ exerciseId, exerciseName, tab?, focus? }); with no
 * `tab` it opens on History, where the progress chart is. A retired exercise id is read as its survivor there.
 */
import WorkoutExerciseDetailScreen from './WorkoutExerciseDetailScreen';

export default function ExerciseDetailScreen() {
  return <WorkoutExerciseDetailScreen />;
}
