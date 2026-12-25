/**
 * The notification preview shown before the permission ask (first run, step 8)
 * must be the words that are really sent. Pins each preview string to the
 * scheduler source that sends it.
 */
import fs from 'fs';
import path from 'path';
import { REST_PREVIEW, MORNING_PREVIEW, CHECKIN_PREVIEW } from '../previewCopy';

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replace(/\\'/g, "'");

test('the rest alert preview is the rest alert that is sent', () => {
  const source = read('restEnd.js');
  expect(source).toContain(`title: '${REST_PREVIEW.title}'`);
  expect(source).toContain(`body: '${REST_PREVIEW.body}'`);
});

test('the weigh-in and check-in previews are what the scheduler sends', () => {
  const source = read('scheduler.js');
  expect(source).toContain(`title: \`${MORNING_PREVIEW.title}\${name}\`, body: '${MORNING_PREVIEW.body}'`);
  expect(source).toContain(`title: \`${CHECKIN_PREVIEW.title.slice(0, -1)}\${name}?\``);
  expect(source).toContain(`body: '${CHECKIN_PREVIEW.body}'`);
});
