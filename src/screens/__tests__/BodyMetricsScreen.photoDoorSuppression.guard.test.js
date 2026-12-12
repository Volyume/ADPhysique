/**
 * F-103 (LOC-876, s3): the Progress photos door on Body metrics follows the
 * same law as the Coach Progress row. It is hidden under calm mode or an open
 * ED flag, and it fails closed: only an explicit false from the shared
 * usePhotoSuppression gate shows it. Before this change the door was always
 * drawn, so photos stayed one tap away under suppression.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'BodyMetricsScreen.js'), 'utf8');

describe('Body metrics Progress photos door (F-103)', () => {
  test('reads the shared photo suppression gate', () => {
    expect(src).toMatch(/import usePhotoSuppression from '\.\.\/hooks\/usePhotoSuppression';/);
    expect(src).toMatch(/const photosSuppressed = usePhotoSuppression\(user\?\.id\);/);
  });

  test('draws the door only on an explicit false (fails closed)', () => {
    const doors = src.slice(src.indexOf('function renderDoors()'));
    const row = doors.indexOf("navigation.navigate('ProgressPhotos')");
    const gate = doors.indexOf('photosSuppressed === false ?');
    expect(row).toBeGreaterThan(-1);
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(row);
    expect(src.match(/navigate\('ProgressPhotos'\)/g)).toHaveLength(1);
  });
});
