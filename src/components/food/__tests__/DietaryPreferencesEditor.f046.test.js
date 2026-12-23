/**
 * F-046 (LOC-870 piece 13): the Dietary needs panel, shared by Settings and the
 * meal-plan sheet. What it pins, written to fail on the editor before:
 *   - the voice is Volyume's, not "we/us": "Foods to leave out", no "tell us"
 *     or "told us" anywhere in the panel;
 *   - the empty-state line uses the small sub-line role, never a bigger one
 *     than the section sub lines above it (it was `type.body`, bigger);
 *   - the 14 allergen chips lie in an even two-column grid: the same basis,
 *     no growing (a lone last chip stretched to a full row), stretched to the
 *     tallest in the row so a label that wraps does not leave its neighbour
 *     shorter; the two long names are shortened for DISPLAY only, with the full
 *     FSA name as the accessible label and the stored tags untouched;
 *   - behaviour is unchanged: the store writes are pinned in
 *     DietaryPreferencesEditor.test.js, which this sits beside.
 */
import { create, act } from 'react-test-renderer';
import useAppStore from '../../../store/useAppStore';
import DietaryPreferencesEditor from '../DietaryPreferencesEditor';
import { ALLERGENS } from '../../../lib/food/foodRoles';

jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

function mount(profile = {}) {
  act(() => {
    useAppStore.setState({
      userProfile: { dietPreference: 'omnivore', mealPlanExcludeTags: [], mealPlanExcludeFoods: [], ...profile },
      setDietPreference: jest.fn(),
      setAllergenExcludes: jest.fn(),
      removeMealPlanExcludedFood: jest.fn(),
    });
  });
  let tree;
  act(() => { tree = create(<DietaryPreferencesEditor />); });
  return tree;
}

const texts = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [n.props.children].flat().join(''));
// Nested style arrays (the design roles are arrays) flattened by hand.
const flat = (style) => (Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : (style || {}));
const allergenChips = (tree) => ALLERGENS.map(({ label }) => tree.root.find(
  (n) => n.props?.accessibilityRole === 'checkbox' && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && typeof n.type !== 'string',
)).map((n) => n);

describe('the voice is Volyume\'s', () => {
  test('"Foods to leave out", and no "we", "us", "tell us" or "told us" in the panel', () => {
    const tree = mount({ mealPlanExcludeFoods: ['peanut_butter'] });
    const all = texts(tree).join(' | ');
    expect(all).toContain('Foods to leave out');
    expect(all).not.toContain('Foods we will not suggest');
    expect(all).not.toMatch(/\btell us\b|\btold us\b|\bwe will\b|\bwe\b|\bus\b/i);
    expect(all).not.toMatch(/—/);
    act(() => { tree.unmount(); });
  });

  test('the empty state says how to add one, in Volyume\'s voice', () => {
    const tree = mount();
    expect(texts(tree)).toContain('Nothing here yet. You can leave a food out from any meal plan.');
    act(() => { tree.unmount(); });
  });
});

describe('the empty-state line is not bigger than a section sub line', () => {
  test('its font size is no larger than the "Diet" sub line\'s', () => {
    const tree = mount();
    const size = (needle) => {
      const node = tree.root.find((n) => typeof n.type === 'string' && n.type === 'Text' && [n.props.children].flat().join('').startsWith(needle));
      return flat(node.props.style).fontSize;
    };
    const sub = size('Filters the meals Volyume suggests');
    const empty = size('Nothing here yet.');
    expect(sub).toBeGreaterThan(0);
    expect(empty).toBeLessThanOrEqual(sub);
    act(() => { tree.unmount(); });
  });
});

describe('the allergen chips lie in an even two-column grid', () => {
  test('all 14 share one basis, grow only to half a row, all stretch to the row height', () => {
    const tree = mount();
    const chips = allergenChips(tree);
    expect(chips).toHaveLength(14);
    const styles = chips.map((c) => flat(c.props.style));
    expect(new Set(styles.map((s) => s.flexBasis)).size).toBe(1);
    expect(styles[0].flexBasis).toBe('48%');
    for (const s of styles) {
      // RE-PINNED (spacing pass, lead ruling 2026-12-23): the pair fills the panel (equal inset both sides); the cap under half
      // keeps a lone chip at half a row.
      expect(s.flexGrow).toBe(1);
      expect(s.maxWidth).toBe('49%');
      expect(s.alignSelf).toBe('stretch');
    }
    act(() => { tree.unmount(); });
  });

  test('the two long names are shortened on screen only; the full FSA name stays the accessible label and the tag is unchanged', () => {
    const tree = mount();
    const shown = texts(tree);
    expect(shown).not.toContain('Cereals containing gluten');
    expect(shown).not.toContain('Sulphur dioxide and sulphites');
    // RE-PINNED 19 Dec 2026 (design audit r13 R2, display copy only): the chip reads "Gluten" so it is one line in a half chip at 360;
    // the tag and the full FSA wording (the accessible label, asserted below) are unchanged.
    expect(shown).toContain('Gluten');
    expect(shown).toContain('Sulphites');
    // The accessible name keeps the full legal wording.
    const labels = allergenChips(tree).map((c) => c.props.accessibilityLabel);
    expect(labels).toContain('Cereals containing gluten');
    expect(labels).toContain('Sulphur dioxide and sulphites');
    expect(ALLERGENS.map((a) => a.tag)).toContain('cereals_gluten');
    act(() => { tree.unmount(); });
  });

  test('a tapped chip still writes the stored tag, not the shortened label', () => {
    const tree = mount();
    const setAllergenExcludes = jest.fn();
    act(() => { useAppStore.setState({ setAllergenExcludes }); });
    const chip = allergenChips(tree).find((c) => c.props.accessibilityLabel === 'Cereals containing gluten');
    act(() => chip.props.onPress());
    expect(setAllergenExcludes).toHaveBeenCalledWith(['cereals_gluten']);
    act(() => { tree.unmount(); });
  });
});
