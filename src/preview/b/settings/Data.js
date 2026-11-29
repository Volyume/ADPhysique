/**
 * Settings > Your data (SettingsDataScreen), render 087 and the screen's rows.
 * Includes the Snapshots entry ("Restore a snapshot", opens Snapshots) and the
 * Import entry (opens Import). route.params.sync:
 *   'default'  the persona's own line, "Not saved online yet."
 *   'pending'  the same line the app builds with formatLastSynced
 *              (syncStatusLabel.js) when a change is waiting. The sample
 *              inputs are the smallest case: saved "just now" and one change
 *              waiting. The strings are the app's; the numbers are sample.
 * The rows that run an action (refresh, backup, restore, export, report,
 * clear) are drawn but do nothing in the preview.
 */
import { useState } from 'react';
import { Page, Panel, RowLink, SectionHead } from '../../kit';
import { BackHeader, SwitchRow, ChoiceBlock, ChoiceChips, Note, Gap } from './common';

export const SYNC_LINE = {
  default: 'Not saved online yet.',
  pending: 'Last saved online just now. 1 change waiting to be saved online.',
};

const KEEP_SUB = "Older videos are removed from this phone. Tap Keep on a video, in Your videos under the exercise's three dots during a workout or under the workout in History, and it stays until you delete it. A video of a PR set is kept for you.";

export default function Data({ navigation, route }) {
  const sync = route?.params?.sync || 'default';
  const [skipName, setSkipName] = useState(false);
  const [keep, setKeep] = useState('7');
  return (
    <Page header={<BackHeader title="Your data" navigation={navigation} />}>
      <Panel>
        <RowLink first inPanel label="Cloud sync" detail={SYNC_LINE[sync]} />
        <RowLink inPanel label="Refresh food library" detail="Pull the latest food data now" />
        <SwitchRow label="Skip name on label scans" sub={skipName ? 'On. Scanning a label goes straight to the nutrition panel, no name step. Turn off to be asked for a name again.' : 'Off. Scanning a label asks for a name first.'} value={skipName} onChange={setSkipName} />
        <RowLink inPanel label="Import from another app" detail="Bring sessions over from Hevy or Strong" onPress={() => navigation.navigate('Import')} />
        <RowLink inPanel label="Import food history" detail="Bring your diary over from MyFitnessPal or Cronometer. MyFitnessPal emails a zip: unzip it, then choose the file starting Nutrition-Summary" />
        <RowLink inPanel label="Back up app data (JSON)" detail="Database records; photo image files stay on this device" />
        <RowLink inPanel label="Restore from backup" detail="Choose a Volyume JSON backup and replace current app data" />
        <RowLink inPanel label="Restore a snapshot" detail="Automatic safety copies from before each app update" onPress={() => navigation.navigate('Snapshots')} />
        <RowLink inPanel label="Export workout log (CSV)" detail="Workout sets only" />
        <RowLink inPanel label="Coach handover report (PDF)" detail="Training, trend, targets and coaching decisions, for a coach or GP" />
      </Panel>
      <Gap n={20} />
      <SectionHead title="Workout videos" />
      <Gap n={8} />
      <Panel>
        <ChoiceBlock first title="Videos on this phone" sub="No videos on this phone." />
        <ChoiceBlock title="Keep videos for" sub={KEEP_SUB}>
          <ChoiceChips groupLabel="Keep videos for" value={keep} onChange={setKeep} options={[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['forever', 'Until I delete them']]} />
        </ChoiceBlock>
        <RowLink inPanel label="Delete all videos" detail="No videos on this phone." />
      </Panel>
      <Gap n={20} />
      <SectionHead title="Clear history" />
      <Gap n={8} />
      <Panel>
        <RowLink first inPanel label="Clear workout history" detail="Deletes logged sessions and the PRs calculated from them" />
      </Panel>
      <Note>Export workout sets, create a JSON database backup, or restore a safety snapshot any time. Photo image files stay on this device unless you share or export them yourself.</Note>
    </Page>
  );
}
