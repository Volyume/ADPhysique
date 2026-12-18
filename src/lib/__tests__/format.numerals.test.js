/**
 * format.js numeral grammar (P1-07, one way of writing numbers).
 *
 * Pins the helpers that every weight, set, count and fact-line in the app is
 * written with (joinDot, int, pct, minutes, kg, signedKg, kgByReps), and the
 * two contracts the build item names:
 *
 *   AC-2  the same set, fed through the logger's, the summary's, the history's,
 *         the share card's and the community's formatters, comes out as ONE
 *         string ("72.5 kg × 8", with a no-break space before the unit and a
 *         breaking thin space either side of the ×);
 *   AC-4  the record wording ("New heaviest weight", "New estimated max",
 *         "Most reps at", "First lift logged", "Least assistance") is unchanged:
 *         only the number-and-unit inside it follows the shared grammar.
 *
 * Display only: nothing here converts a unit or touches a stored value.
 */
jest.mock('../haptics', () => ({ selection: jest.fn(), prAchieved: jest.fn() }));
jest.mock('../wellbeing', () => ({
  getWellbeingMode: jest.fn(() => Promise.resolve('standard')),
  isCalm: jest.fn((m) => m === 'calm'),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ accessibility: { reduceMotion: true } }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => (props) => {
  const React = require('react');
  return React.createElement('Ionicons', props);
});

import {
  joinDot, int, pct, minutes, kg, signedKg, kgByReps, loadIn,
  NBSP, GAP, TIMES, MIDDLE_DOT, DOT_JOIN, MINUS,
} from '../format';
import { formatLoggedSet } from '../workoutHelpers';
import { buildRecordLine } from '../workoutRecordLine';
import { setString, prHeroRuns, weightString } from '../shareCard/drawShareCard';
import { buildWeeklyRecapParams } from '../shareCard/greatWeek';
import { recordText } from '../../components/workout/session/recordFeedback';
import { bodyForKind } from '../../components/community/PostCard';
import { postRowLines } from '../../components/community/PostRow';
import { relPosix } from '../../__tests__/helpers/posixPath';

const SET = `72.5${NBSP}kg${GAP}×${GAP}8`;

describe('the characters', () => {
  test('a set is written with a no-break space before the unit and a breaking thin space either side of the ×', () => {
    expect(NBSP).toBe(' ');
    expect(GAP).toBe(' ');
    expect(TIMES).toBe('\u2009\u00d7\u2009');
    expect(DOT_JOIN).toBe(` ${MIDDLE_DOT} `);
    expect(MINUS).toBe('−');
  });
});

describe('joinDot', () => {
  test('joins facts with a middle dot and drops empty parts', () => {
    expect(joinDot('Push', '6 exercises', '55 min')).toBe('Push · 6 exercises · 55 min');
    expect(joinDot('Push', null, undefined, false, '', '  ', '55 min')).toBe('Push · 55 min');
    expect(joinDot(['a', 'b'])).toBe('a · b');
    expect(joinDot()).toBe('');
    expect(joinDot(0, 'x')).toBe('0 · x');
  });
});

describe('int / pct / minutes', () => {
  test('int groups thousands the en-GB way and never prints NaN', () => {
    expect(int(1625)).toBe('1,625');
    expect(int(1624.6)).toBe('1,625');
    expect(int(0)).toBe('0');
    expect(int(NaN)).toBe('0');
    expect(int(null, { fallback: '-' })).toBe('-');
    expect(int(1234567)).toBe('1,234,567');
  });
  test('pct is a whole number by default and takes the figure already in percent', () => {
    expect(pct(38)).toBe('38%');
    expect(pct(38.4)).toBe('38%');
    expect(pct(38.45, { dp: 1 })).toBe('38.5%');
    expect(pct(undefined)).toBe('');
  });
  test('minutes rounds, groups and prints nothing for no duration', () => {
    expect(minutes(55)).toBe(`55${NBSP}min`);
    expect(minutes(54.6)).toBe(`55${NBSP}min`);
    expect(minutes(0)).toBe('');
    expect(minutes(NaN, { fallback: 'n/a' })).toBe('n/a');
  });
});

describe('kg / signedKg', () => {
  test('a weight keeps its half plate and microplate, drops a trailing .0 and groups thousands', () => {
    expect(kg(72.5)).toBe(`72.5${NBSP}kg`);
    expect(kg(90)).toBe(`90${NBSP}kg`);
    expect(kg('90.0')).toBe(`90${NBSP}kg`);
    expect(kg(1.25)).toBe(`1.25${NBSP}kg`);
    expect(kg(1625)).toBe(`1,625${NBSP}kg`);
    // F-174: kg() takes STORED kilograms and converts for pounds (72.5 kg is 159.8 lb).
    expect(kg(72.5, { units: 'lbs' })).toBe(`159.8${NBSP}lb`);
    expect(kg(61.235, { units: 'lbs' })).toBe(`135${NBSP}lb`);
    expect(kg(123.456, { maxDp: 1 })).toBe(`123.5${NBSP}kg`);
  });
  test('a missing weight prints the fallback, never NaN or undefined', () => {
    expect(kg(null)).toBe('');
    expect(kg(undefined, { fallback: '-' })).toBe('-');
    expect(kg('abc')).toBe('');
  });
  test('signedKg always shows the sign, with a true minus', () => {
    expect(signedKg(2.5)).toBe(`+2.5${NBSP}kg`);
    expect(signedKg(-2.5)).toBe(`−2.5${NBSP}kg`);
    expect(signedKg(0)).toBe(`0${NBSP}kg`);
    expect(signedKg(-0.001)).toBe(`0${NBSP}kg`);
    expect(signedKg(NaN)).toBe('');
  });
});

describe('kgByReps', () => {
  test('the one way to write a set', () => {
    expect(kgByReps(72.5, 8)).toBe(SET);
    expect(kgByReps('72.5', '8')).toBe(SET);
    expect(kgByReps(70, 8, { units: 'lbs' })).toBe(`154.3${NBSP}lb${TIMES}8`);
    expect(kgByReps(61.235, 8, { units: 'lb' })).toBe(`135${NBSP}lb${TIMES}8`);
  });
  test('bodyweight, assistance, no reps and nothing at all', () => {
    expect(kgByReps(0, 12)).toBe(`BW${TIMES}12`);
    expect(kgByReps(0, 12, { noLoad: '0' })).toBe(`0${TIMES}12`);
    expect(kgByReps(0, 12, { noLoad: null })).toBe('');
    expect(kgByReps(40, 8, { assisted: true })).toBe(`40${NBSP}kg assistance${TIMES}8`);
    expect(kgByReps(72.5, null)).toBe(`72.5${NBSP}kg`);
    expect(kgByReps(null, null)).toBe('');
    expect(kgByReps(undefined, 8, { noLoad: null })).toBe('');
  });
  test('the logger Last column: no unit (the heading says KG), compact under scaled text', () => {
    expect(kgByReps(137.5, 15, { showUnit: false })).toBe(`137.5${TIMES}15`);
    expect(kgByReps(137.5, 15, { showUnit: false, compact: true })).toBe('137.5×15');
  });
  test('never prints a hyphen, a lower-case x or the word undefined', () => {
    for (const out of [kgByReps(72.5, 8), kgByReps(0, 8), kgByReps(40, 8, { assisted: true })]) {
      expect(out).not.toMatch(/ - | x |undefined|NaN/);
    }
  });
});

describe('AC-2: one set, one string, whichever surface writes it', () => {
  const w = 72.5;
  const r = 8;
  const set = kgByReps(w, r);

  test('the logger, the summary, the history, the share card and the community agree', () => {
    // history / summary: the logged-set formatter
    expect(formatLoggedSet({ weight: w, actualReps: r }, 'kg').text).toBe(set);
    expect(formatLoggedSet({ weight: w, actual_reps: r }, 'kg', 'weighted_bodyweight').text).toBe(set);
    // logger: the live record line's bar to beat
    const line = buildRecordLine({
      weight: 0, reps: 0, units: 'kg',
      historySets: [{ weight: w, actualReps: r }],
    });
    expect(line.bestLabel).toBe(`Best ${set}`);
    // logger: the record sentence
    expect(recordText({ type: 'heaviest_weight', weight: w, reps: r, units: 'kg' }))
      .toBe(`New heaviest weight ${MIDDLE_DOT} ${set}`);
    // share card
    expect(setString(w, r, 'kg')).toBe(set);
    // community post (card hero and row line)
    expect(bodyForKind({ kind: 'pr', payload: { weight: w, reps: r, units: 'kg' } }).hero).toBe(set);
    expect(postRowLines({ kind: 'pr', payload: { exerciseName: 'Bench', weight: w, reps: r, units: 'kg' } }).achievement)
      .toBe(`Bench ${set}`);
    // the Great Week recap hero
    const recap = buildWeeklyRecapParams(
      { bestLiftBlock: { exerciseName: 'Bench', weight: w, reps: r, units: 'kg', isNewBest: false } },
      { units: 'kg' },
    );
    if (recap?.hero?.value) expect(recap.hero.value).toBe(set);
  });

  test('the share card mirror (which cannot import format.js) writes what kgByReps writes', () => {
    for (const [weight, reps, units] of [[72.5, 8, 'kg'], [100, 5, 'kg'], [1.25, 10, 'kg'], [1625, 1, 'kg'], [225, 3, 'lbs'], [90, 0, 'kg']]) {
      // The card is handed the figure already in the reader's unit (ShareCardScreen converts, F-174).
      expect(setString(loadIn(weight, units), reps, units)).toBe(kgByReps(weight, reps, { units }));
    }
  });
});

describe('AC-2: the PR share card hero draws the same set (review of e830ac4f3, finding 1)', () => {
  test('the hero runs, joined end to end, are exactly what kgByReps writes', () => {
    for (const [weight, reps, units] of [[72.5, 8, 'kg'], [1002.5, 3, 'kg'], [100, 5, 'kg'], [225, 3, 'lbs'], [1.25, 10, 'kg'], [90, 0, 'kg']]) {
      const joined = prHeroRuns(loadIn(weight, units), reps, units, true).map((r) => r.t).join('');
      expect(joined).toBe(kgByReps(weight, reps, { units }));
    }
  });

  test('the figure is the large run, the unit and the reps are smaller and glued (no extra gap)', () => {
    const [fig, unit, times] = prHeroRuns(1002.5, 3, 'kg', true);
    expect(fig).toEqual({ t: '1,002.5', ratio: 1 });
    expect(unit.t).toBe('\u00a0kg');
    expect(unit.glued).toBe(true);
    expect(times.t).toBe('\u2009\u00d7\u20093');
    expect(times.glued).toBe(true);
    expect(unit.ratio).toBeLessThan(1);
    expect(times.ratio).toBeLessThan(1);
  });

  test('with the weight toggled off the reps are drawn alone', () => {
    expect(prHeroRuns(72.5, 8, 'kg', false)).toEqual([{ t: '8', ratio: 1 }, { t: 'reps', ratio: 0.3 }]);
  });

  test('drawPR draws its hero from prHeroRuns, not a hand-built line', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', 'shareCard', 'drawShareCard.js'), 'utf8');
    const body = src.slice(src.indexOf('function drawPR('), src.indexOf('function drawMilestone('));
    expect(body).toContain('prHeroRuns(p.weight, p.reps, unit, p.showPRWeight)');
    expect(body).not.toMatch(/String\(p\.weight/);
    expect(body).not.toMatch(/\u00d7|\u00D7|×/);
  });

  // Round 4: the share-card mirror has one weight producer, pinned to kg() the
  // way setString is pinned to kgByReps, and no weight is joined to a unit by
  // hand in that file (the PR caption and the two stickers were).
  test('weightString writes what kg() writes', () => {
    for (const [weight, units] of [[1002.5, 'kg'], [1000, 'kg'], [72.333333, 'kg'], [225, 'lbs'], [1080, 'lbs'], [1.25, 'kg'], [92.5, 'kg']]) {
      expect(weightString(loadIn(weight, units), units)).toBe(kg(weight, { units }));
    }
    expect(weightString(1002.5, 'kg')).toBe('1,002.5\u00a0kg');
    expect(weightString('-', 'kg')).toBe('-\u00a0kg');
  });

  test('drawShareCard.js joins a weight to its unit in one place only: weightString', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', 'shareCard', 'drawShareCard.js'), 'utf8');
    expect(src).not.toContain('withUnit(String(');
    // the definition and the single call inside weightString
    expect(src.match(/withUnit\(/g)).toHaveLength(2);
    const producer = src.slice(src.indexOf('export function weightString('), src.indexOf('export function setString('));
    expect(producer).toContain('return withUnit(fig, unit);');
    // the three sites that were hand-built now call the producer
    expect(src).toContain('Previous best: ${weightString(p.previousBest, unit)}');
    expect(src).toContain("weightString(p.weight || '-', p.units || 'kg')");
    expect(src).toContain("weightString(bl.weight, bl.units || 'kg')");
  });

  test('no source file outside format.js, algorithms.js and the portion sheet builds "× ${reps}" by hand', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.join(__dirname, '..', '..');
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
      return /\.js$/.test(e.name) && !/\.test\.js$/.test(e.name) ? [f] : [];
    });
    // Left on purpose: format.js (the producer itself), algorithms.js (the
    // engine's detectPR labels, listed for the lead as protected) and
    // FoodDetailSheet (a portion count, "2 × slice", not a load by reps). The
    // share card file is NOT exempt: its mirror writes the × from a constant,
    // so it has no hit, and a hand-built hero line would be caught here.
    // LOC-862: displayFormat.js (formatSet) and progress/progressHome.js are the
    // redesign's own producers, ported from the approved preview kit with a plain
    // space round the ×. They are the one producer for the redesigned Progress
    // screens; folding them into kgByReps is the cross-app number sweep
    // (LOC-855 pieces 4 and 15), not this port.
    // LOC-872 (F-165): algorithms.js is no longer left. detectPR's labels now come
    // from kgByReps, so the file is scanned like every other.
    const LEFT = new Set([
      'lib/format.js', 'components/food/FoodDetailSheet.js',
      'lib/displayFormat.js', 'lib/progress/progressHome.js',
    ]);
    const hits = walk(root)
      .map((f) => relPosix(root, f))
      .filter((rel) => !LEFT.has(rel))
      .filter((rel) => /(?:\u00d7|\u00D7|×)\s*\$\{/.test(fs.readFileSync(path.join(root, rel), 'utf8')));
    expect(hits).toEqual([]);
  });
});

describe('AC-4: the record wording is unchanged', () => {
  const rec = { weight: 72.5, reps: 8, units: 'kg', label: 'engine label' };
  test('typed record sentences keep their words and structure', () => {
    expect(recordText({ ...rec, type: 'first_lift' })).toBe(`First lift logged ${MIDDLE_DOT} ${SET}`);
    expect(recordText({ ...rec, type: 'heaviest_weight' })).toBe(`New heaviest weight ${MIDDLE_DOT} ${SET}`);
    expect(recordText({ ...rec, type: '1rm_estimate', value: 90.04 })).toBe(`New estimated max ${MIDDLE_DOT} 90${NBSP}kg`);
    expect(recordText({ ...rec, type: 'most_reps_at_weight' })).toBe(`Most reps at 72.5${NBSP}kg ${MIDDLE_DOT} 8`);
    expect(recordText({ ...rec, type: 'least_assistance' })).toBe(`Least assistance ${MIDDLE_DOT} ${SET}`);
  });
  test('the fallback is the engine label, untouched', () => {
    expect(recordText({ type: 'heaviest_weight', label: 'New heaviest weight: 75 kg × 8 reps' }))
      .toBe('New heaviest weight: 75 kg × 8 reps');
  });
  test('the live record line still names each record the same way', () => {
    const line = buildRecordLine({
      weight: 80, reps: 8, units: 'kg',
      historySets: [{ weight: 72.5, actualReps: 8 }],
    });
    expect(line.isRecord).toBe(true);
    const text = line.reasons.join('\n');
    expect(text).toMatch(/Heaviest weight yet · Previous best 72\.5 kg/);
    expect(text).toMatch(/Est\. max ~\d+ kg · Previous best ~\d+ kg/);
  });
  test('the engine labels (detectPR) are written by the one set writer (LOC-872, F-165)', () => {
    // Re-pointed from "not touched" (the LOC-855 piece 4 port left them for piece 15,
    // which is this change): the labels now read "80 kg × 5 reps", figure and unit
    // apart, and the old glued forms must not come back.
    const src = require('fs').readFileSync(require('path').join(__dirname, '../algorithms.js'), 'utf8');
    expect(src).toContain('label: `New heaviest weight: ${kgByReps(weight, `${reps} reps`, { units })}`');
    expect(src).toContain('label: `New best: ${kgByReps(weight, `${reps} reps`, { units, assisted: true })}`');
    expect(src).not.toMatch(/label: `[^`]*\$\{weight\}\$\{units\}/);
  });
});
