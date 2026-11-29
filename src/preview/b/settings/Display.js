/**
 * Settings > Display and Settings > Units. Today's options only, read from
 * SettingsDisplayScreen.js and SettingsUnitsScreen.js (renders 085, 086):
 *   Display: Appearance (Dark, Light, Match phone), Nutrients shown (Fibre,
 *   Sugars, Show salt), Larger text, Higher contrast, Colour-blind safe
 *   palette, Reduce motion, Haptics, and the closing note.
 *   Units: Body weight (Stone, Kg, Lbs), Energy (kcal, kJ).
 * Defaults are the code's: Dark selected, the three nutrients and Haptics on,
 * the rest off; Stone and kcal. The preview itself is drawn light only, which
 * is the approved look; the Appearance choices are listed as the app has them.
 */
import { useState } from 'react';
import { Page, Panel } from '../../kit';
import { BackHeader, SwitchRow, ChoiceBlock, ChoiceChips, Note } from './common';

const NUTRIENTS_SUB = "Which extra nutrients appear under a food's calories and macros, when the food carries them. Shown for that food only. This never changes your targets or daily totals.";

export function Display({ navigation }) {
  const [theme, setTheme] = useState('dark');
  const [on, setOn] = useState({ fibre: true, sugars: true, salt: true, larger: false, contrast: false, blind: false, motion: false, haptics: true });
  const flip = (k) => (v) => setOn((s) => ({ ...s, [k]: v }));
  return (
    <Page header={<BackHeader title="Display" navigation={navigation} sample={false} />}>
      <Panel>
        <ChoiceBlock first title="Appearance" sub="Dark is the Volyume default. Light is easier to read in daylight. Match phone follows your system setting.">
          <ChoiceChips groupLabel="Appearance" value={theme} onChange={setTheme} options={[['dark', 'Dark'], ['light', 'Light'], ['system', 'Match phone']]} />
        </ChoiceBlock>
      </Panel>
      <Panel style={{ marginTop: 14 }}>
        <ChoiceBlock first title="Nutrients shown" sub={NUTRIENTS_SUB} />
        <SwitchRow first label="Fibre" sub="Show grams of fibre on a food's detail." value={on.fibre} onChange={flip('fibre')} />
        <SwitchRow label="Sugars" sub="Show grams of sugars on a food's detail." value={on.sugars} onChange={flip('sugars')} />
        <SwitchRow label="Show salt" sub="Shown as salt, the way UK packs label it." value={on.salt} onChange={flip('salt')} />
      </Panel>
      <Panel style={{ marginTop: 14 }}>
        <SwitchRow first label="Larger text" sub="Increases font size across the app. For finer control, use your phone's system text size. Volyume follows it, within limits that keep every screen usable." value={on.larger} onChange={flip('larger')} />
        <SwitchRow label="Higher contrast" sub="Brightens secondary text and strengthens dividers. Easier to read in bright light or with low vision." value={on.contrast} onChange={flip('contrast')} />
        <SwitchRow label="Colour-blind safe palette" sub="Replaces success-green and error-red with sky blue and reddish purple. Distinguishable in red-green colour blindness." value={on.blind} onChange={flip('blind')} />
        <SwitchRow label="Reduce motion" sub="Turns off PR celebration particles, rest timer animations, and other large transitions. Does not change vibration; use Haptics for that. Useful if on-screen motion makes you feel unwell." value={on.motion} onChange={flip('motion')} />
        <SwitchRow label="Haptics" sub="Small vibrations when you log a set, finish a rest or hit a PR. On by default. Separate from Reduce motion." value={on.haptics} onChange={flip('haptics')} />
      </Panel>
      <Note>All these settings apply straight away. There is no need to restart or reopen Volyume.</Note>
    </Page>
  );
}

export function Units({ navigation }) {
  const [weight, setWeight] = useState('st');
  const [energy, setEnergy] = useState('kcal');
  return (
    <Page header={<BackHeader title="Units" navigation={navigation} sample={false} />}>
      <Panel>
        <ChoiceBlock first title="Body weight" sub="How your own body weight is shown. Gym weights stay in kg.">
          <ChoiceChips groupLabel="Body weight" value={weight} onChange={setWeight} options={[['st', 'Stone'], ['kg', 'Kg'], ['lbs', 'Lbs']]} />
        </ChoiceBlock>
      </Panel>
      <Panel style={{ marginTop: 14 }}>
        <ChoiceBlock first title="Energy" sub="How food energy is shown. kJ (kilojoules) matches the energy on EU food labels. This changes the display only. Your targets and coaching stay the same.">
          <ChoiceChips groupLabel="Energy" value={energy} onChange={setEnergy} options={[['kcal', 'kcal', 'Kilocalories'], ['kj', 'kJ', 'Kilojoules']]} />
        </ChoiceBlock>
      </Panel>
    </Page>
  );
}
