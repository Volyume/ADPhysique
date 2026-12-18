/**
 * Import this FIRST in a test that pins the LIGHT palette's values (owner order 18 Dec 2026: the
 * redesign has two palettes, Graphite dark by default and light on choice). It applies the light
 * appearance before any module that builds a StyleSheet from the static colours is required, the way
 * App.js applies the saved choice at boot, and writes the same choice to the app store, which
 * useTheme() reads. Dark pins live in the theme tests and the dark guards.
 */
import { applyAccessibility } from '../../styles/theme';
import useAppStore from '../../store/useAppStore';

applyAccessibility({ appearance: 'light' });
if (typeof useAppStore?.setState === 'function') {
  useAppStore.setState({ accessibility: { ...useAppStore.getState().accessibility, appearance: 'light' } });
}
