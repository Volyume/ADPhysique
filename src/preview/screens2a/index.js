/**
 * Registers the 2a screens into the preview shell (`screensA.js` imports this).
 * Tabs: Today, Train, Progress. Stack: every pushed screen. Full: the logger.
 * The frames in `frames.js` are the same components, rendered for pictures.
 */
import TodayScreen from './TodayScreens';
import TrainHome from './TrainHome';
import Logger from './Logger';
import GenericScreen from './GenericScreen';
import SCREENS from './specs';
import { ProgressHome, BodyMetrics, ProgressPhotos } from './ProgressScreens';

const named = (name, Comp) => { Comp.displayName = name; return Comp; };

const stack = {};
Object.keys(SCREENS).forEach((id) => {
  stack[id] = named(`Preview(${id})`, (props) => <GenericScreen id={id} navigation={props.navigation} />);
});
// Screens with their own component (a safety gate or a state of their own).
stack.BodyMetrics = named('Preview(BodyMetrics)', (p) => <BodyMetrics navigation={p.navigation} />);
stack.ProgressPhotos = named('Preview(ProgressPhotos)', (p) => <ProgressPhotos navigation={p.navigation} />);
stack.RoutinePreview = stack.RoutineDetail;

export const screens2a = {
  tabs: {
    Today: named('Preview(Today)', (p) => <TodayScreen navigation={p.navigation} />),
    Train: named('Preview(Train)', (p) => <TrainHome navigation={p.navigation} />),
    Progress: named('Preview(Progress)', (p) => <ProgressHome navigation={p.navigation} />),
  },
  stack,
  full: {
    ActiveWorkout: named('Preview(ActiveWorkout)', (p) => <Logger navigation={p.navigation} />),
  },
};
export default screens2a;
