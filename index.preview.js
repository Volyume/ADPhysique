// Entry for the Volyume design preview (LOC-742 stage 2). Not the app's entry:
// index.js and App.js are untouched, and nothing in the app imports this file
// or src/preview. Expo only reads the entry from package.json "main", so to
// open it set main to this file in the working tree for a local dev-client
// run and revert it afterwards (docs/design/stage2-design-system.md,
// "Running the preview").
import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';
import PreviewApp from './src/preview/PreviewApp';

registerRootComponent(PreviewApp);
