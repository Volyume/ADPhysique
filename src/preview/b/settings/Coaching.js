/**
 * Settings > Coaching (SettingsCoachingScreen). Every label and sentence is the
 * screen's own (SettingsCoachingScreen.js; render 084). Today's defaults: Calmer
 * coaching off, Session readiness check on, tone Automatic, autonomy
 * Collaborative, Show the science off. The Cycle tracking row is only for a
 * profile recording a female sex (the render's persona does not show it), so it
 * is not drawn. The switches and choices work locally in the preview.
 * Safety words are unchanged: "The safety limits on calories and training load
 * are always on, in both modes."
 */
import { useState } from 'react';
import { Page, Panel } from '../../kit';
import { BackHeader, SwitchRow, ChoiceBlock, ChoiceChips } from './common';

const CALM_SUB = 'Quieter progress prompts, and coaching never pushes for more while it is on. Your plan, your numbers and your weight figures do not change. Calmer coaching:\n• Hides your Community counts, presence, group boards and challenge board from other members\n• Stops new automatic posts from your workouts (posts already on the feed stay)\n• Stops reminders to come back, and keeps the monthly recap neutral\n• Switches off photo prompts, comparisons and share cards\n• Turns the PR vibration into a plain tap\n• Quietens Home\'s comparison prompts\nThe safety limits on calories and training load are always on, in both modes.';
const READINESS_ON = 'Asks how you are feeling before each session. Poor sleep or heavy soreness can ease that session; answering well never adds work above the plan.';
const READINESS_OFF = 'Off. Sessions start straight away. When coaching is active that also means no readiness answers to ease a session after poor recovery, and your next block\'s set targets stay where they are rather than moving based on what the block showed.';
const TONE_SUB = {
  supportive: 'Plainer wording with a little more explanation.',
  precise: 'Terser. Numbers first, no padding.',
  automatic: 'Your coach matches its wording to your training experience.',
};
const AUTONOMY_SUB = {
  coached: "Your coach applies each week's changes when you open this week's Coaching decision. Anything safety-related still waits for your confirmation.",
  manual: 'Your coach shows each change and the reason. You make the change yourself.',
  collaborative: 'Your coach suggests each change. You tap to apply it.',
};
const SCIENCE_ON = 'On. The technical name appears in brackets where your coach reports your weight trend.';
const SCIENCE_OFF = 'Off. Everything stays in plain English.';

export default function Coaching({ navigation }) {
  const [calm, setCalm] = useState(false);
  const [readiness, setReadiness] = useState(true);
  const [tone, setTone] = useState('automatic');
  const [autonomy, setAutonomy] = useState('collaborative');
  const [science, setScience] = useState(false);
  return (
    <Page header={<BackHeader title="Coaching" navigation={navigation} sample={false} />}>
      <Panel>
        <SwitchRow first label="Calmer coaching" sub={CALM_SUB} value={calm} onChange={setCalm} />
        <SwitchRow label="Session readiness check" sub={readiness ? READINESS_ON : READINESS_OFF} value={readiness} onChange={setReadiness} />
        <ChoiceBlock title="Coaching tone" sub={TONE_SUB[tone]}>
          <ChoiceChips groupLabel="Coaching tone" value={tone} onChange={setTone} options={[['automatic', 'Automatic', 'Coaching tone Automatic'], ['supportive', 'Supportive', 'Coaching tone Supportive'], ['precise', 'Precise', 'Coaching tone Precise']]} />
        </ChoiceBlock>
        <ChoiceBlock title="Autonomy" sub={AUTONOMY_SUB[autonomy]}>
          <ChoiceChips groupLabel="Autonomy" value={autonomy} onChange={setAutonomy} options={[['coached', 'Coached', 'Autonomy Coached'], ['collaborative', 'Collaborative', 'Autonomy Collaborative'], ['manual', 'Manual', 'Autonomy Manual']]} />
        </ChoiceBlock>
        <SwitchRow label="Show the science" sub={science ? SCIENCE_ON : SCIENCE_OFF} value={science} onChange={setScience} />
      </Panel>
    </Page>
  );
}
