/**
 * PreviewApp: the clickable preview of the redesigned Volyume, built in the
 * app's own stack (React Navigation, react-native-svg, Inter). NOT the app:
 * it is its own root, reached only from `index.preview.js`, registers none of
 * the production routes, and nothing in the app imports it.
 *
 * Shape (mirrors the real navigator): five tabs, each with its own stack so
 * the tab bar stays under pushed screens; a root stack above the tabs for
 * screens that hide the bar (the logger) and for Community, which opens from
 * the people icon on Today and a row on Coach.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Font from 'expo-font';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { appFonts } from '../styles/fonts';
import { TabBar } from './kit';
import { registry, TAB_NAMES } from './registry';
import PlaceholderScreen from './PlaceholderScreen';

const Tabs = createBottomTabNavigator();
const Root = createStackNavigator();
const TabStacks = Object.fromEntries(TAB_NAMES.map((n) => [n, createStackNavigator()]));

// Built once at module load so a re-render never remounts a screen.
const TAB_ROOTS = Object.fromEntries(TAB_NAMES.map((name) => {
  if (registry.tabs[name]) return [name, registry.tabs[name]];
  const Placeholder = (props) => <PlaceholderScreen title={name} {...props} />;
  Placeholder.displayName = `Placeholder(${name})`;
  return [name, Placeholder];
}));

function TabStack({ name }) {
  const S = TabStacks[name];
  return (
    <S.Navigator screenOptions={{ headerShown: false, animationEnabled: false }}>
      <S.Screen name={`${name}Root`} component={TAB_ROOTS[name]} />
      {Object.entries(registry.stack).map(([route, component]) => <S.Screen key={route} name={route} component={component} />)}
    </S.Navigator>
  );
}

const TAB_COMPONENTS = Object.fromEntries(TAB_NAMES.map((n) => {
  const C = () => <TabStack name={n} />;
  C.displayName = `Tab(${n})`;
  return [n, C];
}));

function Shell() {
  return (
    <Tabs.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigation }) => (
        <TabBar
          active={state.routes[state.index].name}
          onSelect={(key) => navigation.navigate(key)}
        />
      )}
    >
      {TAB_NAMES.map((n) => <Tabs.Screen key={n} name={n} component={TAB_COMPONENTS[n]} />)}
    </Tabs.Navigator>
  );
}

function CommunityPlaceholder(props) {
  return <PlaceholderScreen title="Community" {...props} />;
}

export default function PreviewApp() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    Font.loadAsync(appFonts).catch(() => {}).then(() => { if (live) setReady(true); }); // best-effort: the system font is an acceptable fallback in a preview
    return () => { live = false; };
  }, []);
  if (!ready) return <View style={{ flex: 1 }} />;
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Root.Navigator screenOptions={{ headerShown: false, animationEnabled: false }}>
          <Root.Screen name="Tabs" component={Shell} />
          <Root.Screen name="Community" component={registry.full.Community || CommunityPlaceholder} />
          {Object.entries(registry.full).filter(([k]) => k !== 'Community').map(([route, component]) => <Root.Screen key={route} name={route} component={component} />)}
        </Root.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
