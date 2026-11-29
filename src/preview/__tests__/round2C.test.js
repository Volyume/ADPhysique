/**
 * LOC-768 round 2, task C: the 2b half (Nutrition, food logging, Coach, check-in, decision, Community,
 * settings). One describe per owned item of the round 1 review. Each test pins a fault at the producer
 * (a screen, a shared part or the sample world), over every frame the producer feeds, so it fails on the
 * task A base and passes on the candidate:
 *
 *   2   journeys: each step shows the state the previous step left (diary totals follow the food added;
 *       trend, sessions, goal and date ranges agree across Coach, check-in, review and decision)
 *   6   Coach and the check-in prompt under calm mode, an open flag and a positive screening score,
 *       drawn as the code gates them (read from the screen sources)
 *   21-25  Nutrition: the approved date row, its own icon for Higher-calorie day, the offer where the code
 *       puts it, one drawing of the offline state, no tab bar under a root-stack modal
 *   26-31  Coach: links to Progress, one home for Community, one "check-in is open", the coach note once and
 *       small, one name for the review, the repeated line once
 *   32-36  Community: Messages and Notifications rows, Train with others, an encouraging empty feed, no zero
 *       counts, fields at the foot, the handle once
 *   40, 41 settings: the LOC-396 sign-out wording with its count, "kg"
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { frames } from '../b';
import { FrameShell } from '../b/frameKit';
import { MODAL_ROUTES } from '../b/nutrition';
import { PrimaryButton, SecondaryButton, TextAction } from '../kit';
import pv from '../kit/tokens';
import * as W from '../sampleWorld';
import { groupRowLine, countLine } from '../b/community/data';
import { mealReminderOfferEligible, OFFER_RULE } from '../b/nutrition/data';
import { STATUS, REVIEW, DECISION, CHECKIN } from '../b/coach/data';
import { ALERTS, deviceOnlyMediaWarning } from '../b/settings/alerts';
import { plain } from './plainText';

const ROOT = path.resolve(__dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const flat = (s) => s.replace(/'\s*\+\s*\n?\s*'/g, '').replace(/\\'/g, "'").replace(/\s+/g, ' ');
const render = (el) => { let r; act(() => { r = create(el); }); return r; };

const byId = (id) => {
  const f = frames.find((x) => x.id === id);
  if (!f) throw new Error(`no frame ${id}`);
  return f;
};
const CACHE = new Map();
/** The rendered tree of a frame (kept for the run; trees are read-only here). */
const treeOf = (id) => {
  if (!CACHE.has(id)) CACHE.set(id, render(<FrameShell frame={byId(id)} />));
  return CACHE.get(id);
};
const textOf = (id) => treeOf(id).root.findAll((n) => typeof n.type === 'string' && n.type === 'Text')
  .map((n) => plain([].concat(n.props.children).join(''))).join(' | ');
const labels = (id) => treeOf(id).root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel);
const count = (haystack, needle) => haystack.split(needle).length - 1;

const COACH_HOME = ['coach-home-default', 'coach-home-empty', 'coach-home-check-in-due', 'coach-home-decision', 'coach-home-screening', 'coach-home-calm', 'coach-home-flag'];

describe('item 2: journeys follow from their own steps', () => {
  test('food logging: after one food the diary holds only that food and the target less it', () => {
    const t = textOf('nutrition-diary-added');
    expect(t).toContain(W.DAY_AFTER_FIRST_FOOD.hero);
    expect(W.DAY_AFTER_FIRST_FOOD.remainingKcal).toBe(W.TARGETS.kcal - W.FIRST_FOOD.kcal);
    expect(t).toContain(W.FIRST_FOOD.name);
    expect(t).toContain(W.FIRST_MEAL.detail);
    // The other meals are the empty rows, and none of the full day's other foods appear.
    for (const m of W.LOGGED_MEALS) for (const [name] of m.items) if (name !== W.FIRST_FOOD.name) expect(t).not.toContain(name);
    expect(t).not.toContain(W.DAY_FULL.hero);
  });

  test('the amount sheet and the diary give the same kcal for the amount that was added', () => {
    const sheet = textOf('nutrition-search-portion');
    expect(sheet).toContain(`${W.FIRST_FOOD.grams} g`);
    expect(sheet).toContain(`${W.FIRST_FOOD.kcal} kcal`);
    expect(Math.round(31 * (W.FIRST_FOOD.grams / 100))).toBe(W.FIRST_FOOD.p); // 31 g protein per 100 g, to the whole gram the diary shows
    expect(W.DAY_AFTER_FIRST_FOOD.macros[0].value).toBe(W.FIRST_FOOD.p);
  });

  test('the food logging journey ends on the day after that one food, not the full day', () => {
    const { journeys } = require('../b');
    const j = journeys.find((x) => x.id === 'food-logging');
    expect(j.steps[j.steps.length - 1].frame).toBe('nutrition-diary-added');
  });

  test('Add to Meal 2 opens the diary at the meal the food went to', () => {
    const nav = { calls: [], navigate(...a) { this.calls.push(a); }, goBack() {}, setParams() {} };
    const f = byId('nutrition-search-portion');
    const r = render(<FrameShell frame={f} navigation={nav} />);
    const btn = r.root.find((n) => n.props && n.props.accessibilityLabel === 'Add to Meal 2' && typeof n.props.onPress === 'function');
    act(() => { btn.props.onPress(); });
    expect(nav.calls.pop()).toEqual(['Nutrition', { state: 'added', meal: 'Meal 2' }]);
  });

  test('the check-in, decision, review and story write one week, one trend, one session count and one goal', () => {
    const ids = ['coach-check-in-form', 'coach-decision', 'coach-review', 'coach-weekly-story'];
    for (const id of ids) expect([id, textOf(id).includes(W.LAST_WEEK_TEXT)]).toEqual([id, true]);
    // The old "14 Sep to 20 Sep 2026" style is not used for that week beside the other one.
    for (const id of [...ids, 'coach-held-history']) expect(textOf(id)).not.toMatch(/\d{1,2} \w{3} to \d{1,2} \w{3}/);
    const sessions = `${W.LAST_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`;
    expect(textOf('coach-check-in-form')).toContain(`From your logged sessions: ${sessions}`);
    expect(textOf('coach-decision')).toContain(sessions);
    expect(textOf('coach-review')).toContain(`${W.LAST_WEEK_TRAINING.sessions} | sessions`);
    expect(textOf('coach-check-in-form')).toContain(`trend ${W.TREND_TEXT}`);
    expect(textOf('coach-decision')).toContain(`${W.signedKg(W.TREND_PER_WEEK)} a week`);
    expect(textOf('coach-weekly-story')).toContain(`${W.signedKg(W.TREND_WEEK_CHANGE)} this week`);
    // The goal is Build muscle (lean gain): the decision's phase is that goal's label, never Maintenance. The goal has one
    // name in the sample world (CEO ruling on LOC-788, item 47), so the decision no longer writes weeklyCoach's "Lean bulk".
    expect(textOf('coach-home-default')).toContain(W.GOAL);
    expect(textOf('coach-decision')).toContain(W.GOAL);
    expect(textOf('coach-decision')).not.toContain('Lean bulk');
    expect(textOf('coach-decision')).not.toContain('Maintenance');
    expect(textOf('coach-decision')).toContain(`Week ${W.WEEK.n}`);
  });

  test('the goal label is the onboarding\'s own (lean_gain, "Build muscle (lean gain)"); the code\'s own decision word for it is "Lean bulk"', () => {
    expect(flat(read('src/lib/coachingGoals.js'))).toMatch(/value: 'lean_gain', nutritionKey: 'lean_gain', coachingPhaseKey: 'mild_bulk', label: 'Build muscle \(lean gain\)'/);
    expect(read('src/lib/weeklyCoach.js')).toMatch(/mild_bulk:\s*\{ label: 'Lean bulk'/);
  });

  test('the last review on Coach is dated the day the reviewed week began, on the world\'s calendar', () => {
    expect(STATUS.sub).toContain(W.LAST_REVIEW_TEXT);
    expect(W.LAST_REVIEW_TEXT).toBe(W.shortAt(W.LAST_WEEK.from));
    expect(REVIEW.date).toBe(W.LAST_WEEK_TEXT);
  });
});

describe('item 6: Coach and the check-in prompt under the safety states', () => {
  test('Coach is drawn under calm mode, an open flag and a positive screening score, with the neutral line and no weight figure', () => {
    for (const id of ['coach-home-calm', 'coach-home-flag', 'coach-home-screening']) {
      const f = byId(id);
      expect(f.flags).toContain('S');
      const t = textOf(id);
      expect(t).toContain('Answer a few questions so your coach knows how your week went.');
      expect(t).not.toMatch(/\d\s?kg/);
      expect(t).not.toMatch(/[Tt]rend/);
      expect(t).not.toContain('Progress photos');
      expect(t).not.toMatch(/weigh-in (count|streak)|\d+ of \d+ weigh/);
    }
    expect(byId('coach-home-calm').states).toContain('calm');
    expect(byId('coach-home-flag').states).toContain('flag');
  });

  test('under calm mode and an open flag the Progress row names neither body nor photos (CoachProgress.js withholds both)', () => {
    for (const id of ['coach-home-calm', 'coach-home-flag']) expect(labels(id).some((l) => /^Progress, Training and recovery$/.test(l))).toBe(true);
    expect(labels('coach-home-default').some((l) => /^Progress, Training, body, photos and recovery$/.test(l))).toBe(true);
    const src = flat(read('src/components/coach/CoachProgress.js'));
    expect(src).toContain("Body keeps withholding its figures (useWeightTrend's `pillarFigure`, calm * mode and an open ED flag");
    expect(src).toContain('Progress photos stays hidden while its pillar is suppressed');
  });

  test('the neutral Coach line is the code\'s own, for calm, a flag and a screening score alike (edSuppressed)', () => {
    const src = flat(read('src/screens/YouScreen.js'));
    expect(src).toContain('const edSuppressed = safety.suppressed || safety.scoffPositive;');
    expect(src).toContain('const ESTABLISHED_CHECKIN_TITLE = \'Answer a few questions so your coach knows how your week went.\';');
  });

  test('the "Daily weight reminders" prompt is drawn under calm, an open flag and a screening score', () => {
    for (const id of ['coach-check-in-confirm', 'coach-check-in-confirm-calm', 'coach-check-in-confirm-flag', 'coach-check-in-confirm-screening']) {
      expect([id, textOf(id).includes(CHECKIN.dialogTitle)]).toEqual([id, true]);
      expect(byId(id).flags).toContain('S');
    }
  });

  test('the trend weight leaves the check-in\'s Weight row under an open flag only (calm alone keeps it)', () => {
    expect(textOf('coach-check-in-confirm-flag')).not.toMatch(/trend \d/);
    expect(textOf('coach-check-in-confirm-flag')).toContain(`${W.CHECKIN_FORM.weighDays} days logged`);
    for (const id of ['coach-check-in-confirm', 'coach-check-in-confirm-calm', 'coach-check-in-confirm-screening']) expect(textOf(id)).toContain(`trend ${W.TREND_TEXT}`);
    const src = flat(read('src/lib/safetyState.js'));
    expect(src).toContain('return !!state.edFlagOpen || !!state.readFailed || !state.known;');
    expect(flat(read('src/screens/WeeklyCheckInScreen.js'))).toContain('trendKg && !withholdWeight');
  });

  test('the code gives the reminder prompt no safety gate: it opens on an undetermined permission and reads no safety state', () => {
    const src = read('src/screens/WeeklyCheckInScreen.js');
    const at = src.indexOf("'Daily weight reminders'");
    expect(at).toBeGreaterThan(0);
    const block = src.slice(src.lastIndexOf('submitContinuationRef.current', at), src.indexOf('setSubmitSuccess(true)', at));
    expect(block).toContain("permStatus === 'undetermined'");
    expect(block).not.toMatch(/safety|quiet|calm|edFlag|scoff|suppress|withholdWeight/);
    expect(src).not.toMatch(/scoff/i); // the screen reads no screening score at all
  });
});

describe('items 21 to 25: Nutrition', () => {
  const texts = (id) => textOf(id);

  test('21: the date control is the approved plain row, "Today, 24 Nov", with a calendar icon and two chevrons', () => {
    for (const id of ['nutrition-diary-empty', 'nutrition-diary-added', 'nutrition-diary-full']) {
      expect(texts(id)).toContain(W.DATE_TODAY);
      expect(labels(id)).toContain(`${W.DATE_TODAY}. Jump to a date`);
      expect(labels(id)).not.toContain(`Today, ${W.DATE_DAY}`); // the old two-line box
    }
  });

  test('22: Higher-calorie day has its own icon, not the Progress tab\'s bars', () => {
    const r = treeOf('nutrition-diary-full');
    const row = r.root.find((n) => n.props && n.props.accessibilityLabel === 'Plan a higher-calorie day' && n.props.leadingIcon);
    expect(row.props.leadingIcon).toBe('trendUp');
    expect(row.props.leadingIcon).not.toBe('progress');
  });

  test('23: the reminder offer follows the code\'s rule and sits last on the page', () => {
    const src = flat(read('src/lib/food/mealReminderOffer.js'));
    expect(src).toContain(`export const MIN_MISSING_DAYS = ${OFFER_RULE.minMissingDays};`);
    expect(src).toContain(`export const WINDOW_DAYS = ${OFFER_RULE.windowDays};`);
    expect(mealReminderOfferEligible(0)).toBe(false); // a first-day user is not nudged
    expect(mealReminderOfferEligible(1)).toBe(true);
    expect(mealReminderOfferEligible(6)).toBe(false); // fewer than two missing days
    for (const id of ['nutrition-diary-empty', 'nutrition-diary-added', 'nutrition-diary-full']) {
      const t = texts(id);
      expect([id, t.includes('Want a nudge to log?')]).toEqual([id, true]);
      expect(t.indexOf('Want a nudge to log?')).toBeGreaterThan(t.lastIndexOf('Nutrition targets'));
      expect(t.indexOf('Want a nudge to log?')).toBeGreaterThan(t.indexOf('Trends'));
    }
    for (const id of ['nutrition-diary-calm', 'nutrition-diary-flag']) expect(texts(id)).not.toContain('Want a nudge to log?');
  });

  test('24: the offline state is one drawing under one name, and there is no "Add to Lunch"', () => {
    expect(textOf('shell-sync-offline')).toBe(textOf('nutrition-search-offline'));
    expect(textOf('nutrition-search-offline')).toContain('Add to Meal 2');
    for (const f of frames) expect([f.id, textOf(f.id).includes('Add to Lunch')]).toEqual([f.id, false]);
    const r = treeOf('shell-sync-offline');
    expect(r.root.findAll((n) => n.type === PrimaryButton && n.props.label === 'Add custom food').length).toBe(1);
    expect(r.root.findAll((n) => n.type === SecondaryButton && n.props.label === 'Clear search').length).toBe(1);
    expect(r.root.findAll((n) => n.type === TextAction && n.props.label === 'Clear search').length).toBe(0);
  });

  test('25: every screen the navigator opens as a root-stack modal is drawn without a tab bar, and no other 2b Nutrition screen loses it', () => {
    const nav = read('src/navigation/RootNavigator.js');
    const modals = [...nav.matchAll(/<Stack\.Screen\s+name="(\w+)"\s+component=\{\w+\}\s+options=\{\{([^}]*)\}\}/g)].filter((m) => m[2].includes("presentation: 'modal'")).map((m) => m[1]);
    const nutritionModals = modals.filter((n) => frames.some((f) => f.route === n && f.lane === 'nutrition'));
    expect([...nutritionModals].sort()).toEqual([...MODAL_ROUTES].sort());
    for (const f of frames.filter((x) => x.lane === 'nutrition' || x.id === 'shell-sync-offline')) {
      const modal = modals.includes(f.route) || f.id === 'shell-sync-offline';
      if (modal) expect([f.id, f.tab || null]).toEqual([f.id, null]);
    }
    expect(treeOf('nutrition-search-default').root.findAll((n) => n.props && n.props.testID === 'tab-bar').length).toBe(0);
    expect(treeOf('nutrition-diary-empty').root.findAll((n) => n.props && n.props.testID === 'tab-bar').length).toBeGreaterThan(0);
  });
});

describe('items 26 to 31: Coach', () => {
  test('26: Coach links to Progress and repeats none of its figures', () => {
    for (const id of COACH_HOME) {
      const t = textOf(id);
      for (const gone of ['Your progress', 'Looking back', 'Strength up on', 'Holding steady over', 'Looks fuller', 'still recovering', 'Consistency', 'Recaps']) expect([id, t.includes(gone)]).toEqual([id, false]);
      expect(t).not.toMatch(/\d{2,3}(\.\d)? kg/);
    }
    const nav = { calls: [], navigate(...a) { this.calls.push(a); }, goBack() {} };
    const r = render(<FrameShell frame={byId('coach-home-default')} navigation={nav} />);
    const row = r.root.find((n) => n.props && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Progress,') && typeof n.props.onPress === 'function');
    act(() => { row.props.onPress(); });
    expect(nav.calls.pop()).toEqual(['Progress']);
  });

  test('27: Community sits in its own group with its row icon-free like every other row, not under Safety checks', () => {
    for (const id of ['coach-home-default', 'coach-home-decision']) {
      const t = textOf(id);
      expect(t.indexOf('Community and profile')).toBeGreaterThan(t.indexOf('Wellbeing check'));
      expect(t.indexOf('Community and profile')).toBeLessThan(t.lastIndexOf('Community'));
      const rows = treeOf(id).root.findAll((n) => n.props && n.props.label && n.props.leadingIcon !== undefined && typeof n.props.onPress === 'function');
      expect(rows.filter((n) => n.props.label === 'Community').length).toBe(0);
    }
  });

  test('28: an open check-in is said once, in the Weekly check-in row: no amber banner, no "Start check-in" link', () => {
    const t = textOf('coach-home-check-in-due');
    expect(count(t, 'Check-in is open')).toBe(1);
    expect(t).not.toContain('Start check-in');
    expect(t).not.toContain('is ready. It shapes');
    expect(byId('coach-home-check-in-due').dots).toEqual({ Coach: true });
  });

  test('29: the coach note is a small bulb line, once ever, not a lead paragraph (CoachOutputScreen.js:3183-3190)', () => {
    const src = flat(read('src/screens/CoachOutputScreen.js'));
    expect(src).toContain('{showAdherenceWhy ? (');
    expect(src).toContain('name="bulb-outline"');
    expect(src).toContain(flat(DECISION.tip));
    const r = treeOf('coach-decision');
    const note = r.root.find((n) => n.props && n.props.testID === 'coach-note');
    const text = note.findAll((n) => typeof n.type === 'string' && n.type === 'Text')[0];
    const style = [].concat(text.props.style).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});
    expect(style.fontSize).toBe(pv.text.detail.fontSize); // the small detail size, not the lead "sub" size
    expect(style.fontSize).toBeLessThan(pv.text.sub.fontSize);
    expect(note.findAll((n) => n.props && n.props.name === 'bulb').length).toBeGreaterThan(0);
    expect(textOf('coach-decision-seen')).not.toContain('Your coach learns most from consistency');
    expect(textOf('coach-decision')).toContain('Your coach learns most from consistency');
  });

  test('29: the review journey reaches the decision after the note has been seen; the check-in journey shows it first', () => {
    const { journeys } = require('../b');
    expect(journeys.find((j) => j.id === 'weekly-check-in').steps.map((s) => s.frame)).toContain('coach-decision');
    expect(journeys.find((j) => j.id === 'coaching-review').steps.map((s) => s.frame)).toContain('coach-decision-seen');
  });

  test('30: the screen that "View coaching review" opens has the same name', () => {
    expect(STATUS.action).toBe(`View ${REVIEW.title.toLowerCase()}`);
    expect(textOf('coach-review')).toContain(REVIEW.title);
    expect(textOf('coach-review')).not.toContain('Weekly volume review');
  });

  test('31: "What went well" says its one line once, under the heading', () => {
    expect(count(textOf('coach-review'), REVIEW.winSub)).toBe(1);
    const src = flat(read('src/screens/CoachReviewScreen.js'));
    expect(src).toContain('Consistent small improvements are the foundation of long-term progress.');
  });
});

describe('items 32 to 36: Community', () => {
  const hubIds = frames.filter((f) => f.route === 'Community' && f.params.joined !== false).map((f) => f.id);

  test('32: Messages and Notifications are labelled rows on every joined hub frame, and there are no unlabelled header icons', () => {
    expect(hubIds.length).toBeGreaterThan(4);
    for (const id of hubIds) {
      const t = textOf(id);
      expect([id, t.includes('Messages') && t.includes('Notifications')]).toEqual([id, true]);
      for (const gone of ['Search Community', 'Activity']) expect([id, labels(id).includes(gone)]).toEqual([id, false]);
    }
    // S14: the count and the dot appear only when something is new; nothing at zero.
    expect(labels('community-hub-new-count')).toContain(`Messages, ${W.SOCIAL.unread} unread`);
    expect(labels('community-hub-new-count')).toContain('Notifications, new activity');
    expect(labels('community-hub-feed')).toContain('Messages');
    expect(labels('community-hub-feed')).not.toContain(`Messages, ${W.SOCIAL.unread} unread`);
    // The row and the screen it opens carry one name.
    expect(textOf('community-activity')).toContain('Notifications');
  });

  test('32: the empty Groups state is "Train with others" over the dark New group button', () => {
    const t = textOf('community-hub-groups');
    expect(t).toContain('Train with others');
    expect(treeOf('community-hub-groups').root.findAll((n) => n.type === PrimaryButton && n.props.label === 'New group').length).toBe(1);
    expect(t.indexOf('Train with others')).toBeLessThan(t.indexOf('Browse open groups'));
  });

  test('33: the empty feed offers its action as a control, not bold plain text', () => {
    for (const id of ['community-hub-feed', 'community-hub-empty']) {
      const r = treeOf(id);
      expect([id, r.root.findAll((n) => n.type === SecondaryButton && /^(Find people|Write a post|Set gym|Groups)$/.test(n.props.label)).length]).toEqual([id, 1]);
      expect([id, r.root.findAll((n) => n.type === TextAction && /^(Find people|Write a post)$/.test(n.props.label)).length]).toEqual([id, 0]);
    }
  });

  test('34: no Community frame writes a zero count', () => {
    expect(groupRowLine(1, 0)).toBe('1 member');
    expect(groupRowLine(5, 2)).toBe('2 trained today · 5 members');
    expect(countLine(0, 'lifter', 'lifters')).toBeNull();
    for (const f of frames) {
      const t = textOf(f.id);
      expect([f.id, /(^|[^\d.,/])0 (trained|lifters?|members?|followers?|following|posts?|comments?|people|unread|new)\b/.test(t)]).toEqual([f.id, false]);
    }
    expect(textOf('community-hub-groups-mine')).toContain('1 member');
  });

  test('35: the message and comment fields sit in the pinned footer, under the thread', () => {
    for (const [id, placeholder] of [['community-group-chat', 'Write to the group'], ['community-conversation', null], ['community-post', null]]) {
      const r = treeOf(id);
      const footer = r.root.find((n) => n.props && n.props.testID === 'footer-field');
      const inFooter = footer.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ');
      expect([id, inFooter.length > 0]).toEqual([id, true]);
      expect([id, byId(id).pinned]).toEqual([id, true]); // the harness draws it a phone tall so the footer is at the bottom
      if (placeholder) expect(inFooter).toContain(placeholder);
      // The footer is the last child of the page, after the scrolling thread.
      const page = footer.parent;
      expect(page.children[page.children.length - 1]).toBe(footer);
    }
  });

  test('35: every frame that draws a pinned footer says so, so the render fills the phone', () => {
    for (const f of frames) {
      const has = treeOf(f.id).root.findAll((n) => n.props && n.props.testID === 'footer-field').length > 0;
      expect([f.id, !!f.pinned]).toEqual([f.id, has]);
    }
    expect(read('scripts/paper-render/paper-render.test.js')).toContain('minHeight: f.pinned ? undefined : 0');
    expect(read('src/preview/kit/Layout.js')).toContain('footer ? styles.pageScroll : undefined');
  });

  test('36: a profile writes the handle once', () => {
    const other = textOf('community-profile');
    expect(count(other, 'iron_mara')).toBe(1);
    const mine = textOf('community-profile-me');
    expect(count(mine, W.PERSON.handle)).toBe(1);
    expect(mine).toContain(W.PERSON.name);
  });

});

describe('items 40 and 41: settings', () => {
  test('40: the sign-out confirm is the LOC-396 wording with the persona\'s device-only count', () => {
    const body = ALERTS['sign-out'].body;
    expect(body).toBe(`Your ${W.DEVICE_ONLY_MEDIA.photos} progress photos are only on this phone. Signing out deletes them. Back them up first.`);
    expect(W.DEVICE_ONLY_MEDIA.photos).toBe(W.PHOTO_SETS.reduce((a, p) => a + p.count, 0));
    expect(ALERTS['sign-out'].buttons.map((b) => b.text)).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
    const t = textOf('settings-account-sign-out-confirm');
    expect(t).toContain(body);
    expect(t).not.toMatch(/safe in the cloud/);
    for (const label of ['Back up first', 'Sign out and delete', 'Cancel']) expect(t).toContain(label);
  });

  test('40: the Account row and the confirm button are both "Sign out" in sentence case, and no frame says "Sign Out"', () => {
    const t = textOf('settings-account');
    expect(t).toContain('Sign out');
    expect(t).toContain(`Ends this session and deletes the ${W.DEVICE_ONLY_MEDIA.photos} progress photos kept only on this phone.`);
    expect(t).not.toContain('after your local data is safe');
    for (const f of frames) expect([f.id, /Sign Out/.test(textOf(f.id))]).toEqual([f.id, false]);
  });

  test('40: delete and withdraw name the same photos, with Back up first (the same helper)', () => {
    expect(deviceOnlyMediaWarning({ photos: 1, scans: 0, videos: 0, avatars: 0 }, 'Signing out')).toBe('Your 1 progress photo is only on this phone. Signing out deletes it. Back it up first.');
    expect(deviceOnlyMediaWarning({ photos: 9, scans: 3, videos: 2, avatars: 1 }, 'Deleting your account')).toBe('Your 9 progress photos, 3 scans, 2 workout videos and 1 profile picture are only on this phone. Deleting your account deletes them. Back them up first.');
    expect(ALERTS.delete.body).toContain(ALERTS['sign-out'].body.replace('Signing out', 'Deleting your account'));
    expect(ALERTS.withdraw.body).toContain(ALERTS['sign-out'].body.replace('Signing out', 'Withdrawing consent'));
    expect(textOf('settings-account-delete-confirm')).toContain('Back up first');
    expect(textOf('settings-privacy-withdraw-confirm')).toContain('Back up first');
  });

  test('41: Units writes "kg", not "Kg"', () => {
    const t = textOf('settings-units');
    expect(t).toContain('kg');
    expect(t).not.toMatch(/\bKg\b/);
    for (const f of frames) expect([f.id, /\bKg\b/.test(textOf(f.id))]).toEqual([f.id, false]);
  });
});
