/**
 * scripts/paper-render/journeyFlows.js
 *
 * The journeys themselves (journeys.js runs them). Each is: the account it starts in, what (if anything) is taken
 * away through the app's own writers before it starts, and the steps. A step is j.step(label, control, act, check);
 * README.md "Journeys" says how to add one.
 */
'use strict';

const { NOW_MS } = require('./seedPersona');

module.exports = ({ h }) => {
  const { ENV } = h;
  const database = () => require('../../src/lib/database');
  const rows = async (sql, params) => (await database().db()).getAllAsync(sql, params);
  const todayStartMs = () => new Date(NOW_MS).setHours(0, 0, 0, 0);
  const todaysWeights = (userId) => rows(
    'SELECT id, weight_kg FROM morning_weights WHERE user_id = ? AND deleted_at IS NULL AND logged_at >= ?', [userId, todayStartMs()],
  );

  const weighIn = {
    id: 'weigh-in',
    account: 'full',
    // The persona has already weighed in today: that one row is deleted through the app's own delete, so the person
    // opens Today on a morning with nothing logged yet.
    prepare: async (seed) => {
      for (const row of await todaysWeights(seed.userId)) await database().deleteMorningWeightById(seed.userId, row.id);
    },
    walk: async (j) => {
      const userId = j.seed.userId;
      j.finding('Door used: the Today weight row, shown because today\'s weigh-in was deleted first.');
      await j.step('Today before the weigh-in', 'open the Today tab', () => j.open('HomeTab'), async (t) => {
        t.see('Today', 'Morning weight', 'Not logged today', 'Log weight');
        t.gone('82.4 kg');
        t.equal(await todaysWeights(userId), [], 'no weigh-in row for today');
      });
      await j.step('Morning weight sheet', 'Log morning weight', () => j.press('Log morning weight'), async (t) => {
        t.see('Morning weight', 'Save weight');
      });
      await j.step('Weight typed and saved', 'the weight field, then Save weight', async () => {
        await j.type('kg', '81.6');
        await j.press('Save weight');
      }, async (t) => {
        t.see('81.6 kg', 'Edit');
        t.gone('Not logged today', 'Is that weight right?', 'Check this weigh-in');
        t.equal((await todaysWeights(userId)).map((r) => r.weight_kg), [81.6], 'the weigh-in row written for today');
      });
      // Progress's Bodyweight panel is the trend, not the day's reading (ProgressHome.js): what it must show is the
      // trend that includes the new row, the same figure Body metrics heads with. The reading itself is in History.
      let progressTrend = null;
      await j.step('Progress shows the bodyweight trend', 'Progress tab', () => j.tab('Progress', 'ProgressTab'), async (t) => {
        t.see('Progress', 'Bodyweight', /[\d.]+ kg Current trend/);
        progressTrend = (j.visible().match(/([\d.]+) kg Current trend/) || [])[1];
      });
      await j.step('Body metrics shows the new weight', 'View trend (Bodyweight)', () => j.press(/View trend/), async (t) => {
        t.ok(j.top().component === 'BodyMetricsScreen', 'the screen is Body metrics');
        t.see('Thu 17 Sep · 81.6 kg', `Trend weight ${progressTrend} kg`);
        t.gone('17 Sep · 82.4 kg');
      });
      j.finding('Progress never shows the day\'s own reading, only the trend (ProgressHome.js Bodyweight panel).');
    },
  };

  // An account that has just finished setup: the brand-new one, with coaching set up and the plan onboarding builds
  // (generateAndSavePlan, which also makes it the active one). Nothing is logged.
  const setupProfile = () => ({
    ...h.dayZeroProfile({ coachingDeferred: false }).userProfile,
    experience: 'beginner', daysPerWeek: 3, equipment: 'full_gym', trainingGoal: 'general', trainingPhase: 'lean_gain',
    sessionLengthMinutes: 60, planWeakPoints: [],
  });
  const accounts = {
    setup: {
      from: 'empty',
      store: (x, seed) => x.personaStoreState(seed, { userProfile: setupProfile() }),
      make: async (seed) => {
        const made = await require('../../src/lib/planAutoGen').generateAndSavePlan(seed.userId, setupProfile(), { telemetryTrigger: 'onboarding' });
        if (!made.ok) throw new Error(`journeys: onboarding's plan generator failed: ${made.error}`);
      },
    },
  };

  const openSets = (userId) => rows(
    'SELECT s.set_number, s.set_type, s.actual_reps, s.weight, w.is_completed FROM workout_sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND s.deleted_at IS NULL ORDER BY s.created_at', [userId],
  );

  // "Start workout" on Today, then the readiness ask, answered by not answering.
  async function startFromToday(j, { more } = {}) {
    await j.step('Start workout', 'Start <session name> (the Start workout button)', () => j.press(/^Start (?!without)/), async (t) => {
      t.see('Start without answering');
      if (more) await more(t);
    });
    await j.step('The logger', 'Start without answering', () => j.press('Start without answering'), async (t) => {
      t.ok(j.top().component === 'ActiveWorkoutScreen', 'the screen is the workout logger');
      t.see('Finish');
    });
  }

  const firstLog = {
    id: 'first-log',
    account: 'setup',
    walk: async (j) => {
      const userId = j.seed.userId;
      await j.step('Today after setup', 'open the Today tab', () => j.open('HomeTab'), async (t) => {
        t.see('Today', 'Start workout');
        t.gone('Last workout');
        t.equal(await openSets(userId), [], 'no set is logged');
      });
      await startFromToday(j);
      // On a lift with no history nothing fills the weight in: the first tick is refused with "Weight needed", and the
      // person types the weight once. Both are walked.
      await j.step('Tick with no weight yet', 'the first set\'s tick (volyume-btn-complete-set)', () => j.press('volyume-btn-complete-set'), async (t) => {
        t.see('Weight needed', 'Add the weight you used (in kg) before completing this set.');
        t.equal(await openSets(userId), [], 'nothing written without a weight');
      });
      j.finding('First ever set: the weight is not prefilled, so the first log is type then tick, not one tap (the reps are prefilled).');
      await j.step('Weight typed and ticked', 'OK, the weight cell, type, then the set\'s tick', async () => {
        await j.press('OK');
        await j.press('volyume-well-weight');
        await j.type('volyume-weight-input', '40');
        await j.press('volyume-btn-complete-set');
      }, async (t) => {
        const written = await openSets(userId);
        t.ok(written.length === 1, `one set row written (got ${JSON.stringify(written)})`);
        t.ok(written[0]?.weight === 40 && written[0]?.actual_reps > 0, `the row carries 40 kg and the reps (got ${JSON.stringify(written[0])})`);
        t.ok(j.find('Set 1 options').length > 0, 'set 1 is drawn as a logged row (it has its own options)');
        t.see(/\b40\b/);
        t.gone('Weight needed');
      });
    },
  };

  const session = {
    id: 'session',
    account: 'full',
    walk: async (j) => {
      const userId = j.seed.userId;
      const finishedIds = async () => (await rows('SELECT id FROM workouts WHERE user_id = ? AND is_completed = 1 AND deleted_at IS NULL', [userId])).map((r) => r.id);
      const before = await finishedIds();
      let workoutId = null;
      let nextName = null;
      const sessionSets = () => rows('SELECT exercise_id, set_type, actual_reps, weight FROM workout_sets WHERE workout_id = ? AND user_id = ? AND deleted_at IS NULL ORDER BY created_at', [workoutId, userId]);
      await j.step('Today with the next workout', 'open the Today tab', () => j.open('HomeTab'), async (t) => {
        t.see('Today', 'Next workout', 'Start workout');
        nextName = (j.visible().match(/Next workout Change (.+?) \1 \d+ exercises/) || [])[1];
        t.ok(Boolean(nextName), `Today names the next workout (${nextName})`);
      });
      await startFromToday(j);
      workoutId = ENV.useAppStore.getState().activeWorkout?.id;
      const planned = ENV.useAppStore.getState().workoutExercises[0].routineExercise.recommendedSets;
      await j.step(`Every set of the first exercise ticked (${planned})`, `Log set, ${planned} times`, async () => {
        for (let i = 0; i < planned; i += 1) await j.press('volyume-btn-complete-set');
      }, async (t) => {
        const written = await sessionSets();
        t.equal(written.length, planned, 'set rows written for this session');
        t.ok(written.every((r) => r.weight > 0 && r.actual_reps > 0), 'every row carries weight and reps');
        t.ok(j.find(`Set ${planned} options`).length > 0, `set ${planned} is drawn as a logged row`);
        t.gone('Weight needed', 'Something went wrong');
      });
      await j.step('The next exercise', 'Next exercise', () => j.press(/^Next exercise/), async (t) => {
        t.equal(ENV.useAppStore.getState().currentExerciseIndex, 1, 'the second exercise is open');
        t.see('Finish');
      });
      let confirm = null;
      await j.step('Finish', 'Finish (top of the logger)', async () => { await j.press('Finish workout'); if (!j.visible().includes('here?')) await j.untilNavigated(); }, async (t) => {
        confirm = ['Finish for today', 'Finish anyway', 'Finish workout'].find((label) => j.top().component === 'ActiveWorkoutScreen' && j.visible().includes(label));
        t.ok(j.top().component !== 'ActiveWorkoutScreen' || Boolean(confirm), 'either the summary opened or a confirm is up');
      });
      if (j.top().component === 'ActiveWorkoutScreen') {
        await j.step('Confirm the early finish', confirm, async () => { await j.press(confirm); await j.untilNavigated(); }, async (t) => {
          t.ok(j.top().component === 'WorkoutSummaryScreen', `the summary opened (on ${j.top().component})`);
        });
      }
      await j.step('The summary', 'read the summary', null, async (t) => {
        t.ok(j.top().component === 'WorkoutSummaryScreen', 'the screen is the workout summary');
        t.see(new RegExp(`(^|\\D)${planned} sets\\b|\\b${planned} Sets\\b|Sets ${planned}(\\D|$)`, 'i'));
        const done = await finishedIds();
        t.ok(done.includes(workoutId) && done.length === before.length + 1, 'the session row exists and is completed');
        t.equal((await sessionSets()).length, planned, 'the summary counts the rows stored');
      });
      await j.step('Done, back to Today', 'Done', () => j.press('Done'), async (t) => {
        t.ok(j.top().component === 'HomeScreen', `back on Today (on ${j.top().component})`);
        t.gone(`Next workout Change ${nextName} `);
        t.see('Last workout', nextName);
      });
      j.finding('The summary reads "1 Exercises" after a one-exercise session (WorkoutSummaryScreen.js, the Exercises StatBox).');
    },
  };

  const checkIn = {
    id: 'check-in',
    account: 'full',
    walk: async (j) => {
      await j.step('Coach', 'open the Coach tab', () => j.open('ProfileTab'), async (t) => {
        t.see(/check.?in/i);
      });
      await j.step('Weekly check-in', 'the check-in door', () => j.press(/check.?in/i), async (t) => {
        t.ok(j.top().component === 'WeeklyCheckInScreen', `the screen is the weekly check-in (on ${j.top().component})`);
      });
      const userId = j.seed.userId;
      const weekStart = require('../../src/lib/dayKey').localWeekStartMs(NOW_MS);
      const saved = () => rows('SELECT energy_score, soreness_score, cals_adherence FROM weekly_checkins WHERE user_id = ? AND week_start = ?', [userId, weekStart]);
      await j.step('Answers given', 'energy Normal, soreness Mild, joint pain No, target Not tracked', async () => {
        for (const label of ['Low, 1 of 5', 'Severe, 5 of 5', 'No', 'Not tracked']) await j.press(label);
      }, async (t) => {
        t.see("See this week's coaching");
        t.gone('Rate your energy and soreness to continue.');
        t.equal(await saved(), [], 'no check-in row for this week before submitting');
      });
      await j.step('Submit', "See this week's coaching", async () => {
        await j.press("See this week's coaching");
        await j.untilNavigated();
      }, async (t) => {
        const row = await saved();
        t.ok(row.length === 1 && row[0].energy_score === 1, `the check-in row is written (got ${JSON.stringify(row)})`);
        t.ok(j.top().component === 'CoachOutputScreen', `the coaching decision opened (on ${j.top().component})`);
        t.gone('Something went wrong', 'Building your baseline');
      });
      // The proposed change (with these answers: pull volume back) and the person's yes to it.
      const planned = async () => Object.fromEntries((await rows('SELECT mesocycle_week_id AS week, SUM(planned_sets) AS n FROM planned_muscle_volume GROUP BY mesocycle_week_id', [])).map((r) => [r.week, r.n]));
      const before = await planned();
      await j.step('The decision', 'read the coaching decision', null, async (t) => {
        t.see('Coaching decision', 'Pull back 2 sets per muscle group', 'Apply', 'Keep as is');
        t.equal(await planned(), before, 'nothing changes before Apply');
      });
      await j.step('Apply', 'Apply: Pull back 2 sets per muscle group', async () => {
        await j.press(/^Apply: /);
      }, async (t) => {
        const after = await planned();
        const changed = Object.keys(before).filter((week) => after[week] !== before[week]);
        t.ok(changed.length === 1 && after[changed[0]] < before[changed[0]], `one week's planned sets fell (${changed.map((w) => `${before[w]} to ${after[w]}`).join(', ') || 'none changed'})`);
        const stored = await rows('SELECT * FROM coach_outputs WHERE user_id = ? AND week_start = ?', [userId, weekStart]);
        t.ok(stored.length === 1 && JSON.stringify(stored[0]).includes('appliedAdjustments'), 'the decision row records what was applied');
        t.ok(j.find(/^Apply: /).length === 0, 'the Apply button is gone');
        t.gone('Something went wrong', 'nothing was applied');
      });
    },
  };

  const mealPlan = {
    id: 'meal-plan',
    account: 'full',
    walk: async (j) => {
      await j.step('Nutrition', 'open the Nutrition tab', () => j.open('DiaryTab'), async (t) => { t.see('Meal builder'); });
      await j.step('Meal builder', 'Meal builder', () => j.press(/Meal builder/), async (t) => { t.see('Build today'); });
      await j.step('Build today', 'Build today', async () => { await j.press(/Build today/); }, async (t) => { t.see(/Add this day/); });
      await j.step('Add this day', 'Add this day', async () => { await j.press(/Add this day/); await j.untilNavigated(3); }, async (t) => {
        t.see('Food already logged', 'That food stays.', 'Add plan');
      });
      const userId = j.seed.userId;
      const today = require('../../src/lib/dayKey').localDayKey(NOW_MS);
      const food = () => rows('SELECT meal_slot, kcal, is_planned FROM food_entries WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL', [userId, today]);
      const sum = (list) => Math.round(list.reduce((n, r) => n + r.kcal, 0));
      const eatenBefore = await food();
      const remaining = () => Number(((j.visible().match(/([\d,]+) kcal (?:remaining|and [\d,]+ g protein left)/) || [])[1] || '').replace(/,/g, ''));
      let left = null;
      let plannedKcal = null;
      await j.step('The planned day in the Diary', 'Add plan', async () => { await j.press('Add plan'); await j.untilNavigated(8); }, async (t) => {
        t.ok(j.top().component === 'DiaryScreen', `the Diary opened (on ${j.top().component})`);
        const now = await food();
        const planned = now.filter((r) => r.is_planned);
        plannedKcal = sum(planned);
        left = remaining();
        t.ok(planned.length > 0, `planned rows written (${planned.length}, ${plannedKcal} kcal)`);
        t.equal(sum(now.filter((r) => !r.is_planned)), sum(eatenBefore), 'eaten total unchanged by planning');
        t.equal(left, 1025, 'remaining calories not reduced by planned food');
        t.see('planned', 'Planned', 'Mark as eaten', `+${plannedKcal} kcal planned`);
      });
      await j.step('One planned meal marked eaten', 'Mark Meal 4 as eaten', () => j.press(/^Mark .+ as eaten$/), async (t) => {
        const now = await food();
        t.equal(now.filter((r) => r.is_planned).length, 0, 'no rows left planned');
        t.equal(sum(now), sum(eatenBefore) + plannedKcal, 'the planned rows now count as eaten');
        t.equal(remaining(), left - plannedKcal, 'the Diary\'s remaining calories fell by the meal');
        t.gone('Mark as eaten', 'kcal planned');
      });
      await j.step('Today agrees', 'Today tab', () => j.tab('Today', 'HomeTab'), async (t) => {
        t.equal(remaining(), left - plannedKcal, 'Today\'s remaining calories are the Diary\'s');
        t.gone('1,025 kcal');
      });
    },
  };

  // A joined account. Posts live on the server, not in the phone's database, so the harness's stand-in server
  // (communityFixtures.js) is given a memory for this journey: what community_create_post is sent is kept, and
  // community_get_post and community_feed answer it back. The row asserted is what the app sent.
  const note = 'Journey note: first pause bench of the block felt strong.';
  const sent = [];
  const communityPost = {
    id: 'community-post',
    account: 'full',
    prepare: async (seed) => {
      process.env.PAPER_RENDER_COMMUNITY = 'filled';
      global.__PAPER_RENDER_COMMUNITY_SCREEN__ = 'CommunityHubScreen';
      await h.restoreCommunityMe(seed);
      const server = require('./communityFixtures');
      const answer = server.answerCommunityRpc;
      const row = () => {
        const base = answer('community_get_post', { _id: 'cf-p-mine' });
        const s = sent[0];
        return {
          ...base,
          post: { ...base.post, id: 'journey-post-1', kind: s._kind, payload: s._payload, caption: s._caption, visibility: s._visibility, reaction_count: 0, comment_count: 0, created_at: new Date(NOW_MS).toISOString() },
          my_reaction: false,
        };
      };
      sent.length = 0;
      server.answerCommunityRpc = (name, args) => {
        if (name === 'community_create_post') { sent.push(args); return { id: 'journey-post-1' }; }
        if (name === 'community_get_post' && args._id === 'journey-post-1') return row();
        if (name === 'community_list_comments' && args._target_id === 'journey-post-1') return { comments: [], cursor: null };
        const data = answer(name, args);
        if (name === 'community_feed' && sent.length) return { ...data, posts: [row(), ...data.posts] };
        return data;
      };
    },
    walk: async (j) => {
      j.finding('Posting is a server write: the harness\'s stand-in server answers it, so no live server behaviour is covered.');
      await j.step('Community', 'open Community', () => j.open('CommunityTab'), async (t) => {
        t.see('Community');
        t.gone(note, 'Could not load Community', 'Join Community');
      });
      await j.step('The compose door', 'Write a post', () => j.press('Write a post'), async (t) => { t.see('Share something', 'A note'); });
      await j.step('A note', 'A note', () => j.press(/^A note/), async (t) => {
        t.ok(j.top().component === 'CommunityComposeScreen', `the compose screen (on ${j.top().component})`);
        t.see('Post', 'Who can see it');
      });
      await j.step('The note typed and posted', 'the note field, then Post', async () => {
        const field = j.find(/.*/, 'onChangeText')[0];
        if (!field) throw new Error('no note field');
        await j.type(field.props.accessibilityLabel || field.props.label || field.props.placeholder, note);
        await j.press('Post');
        await j.untilNavigated(10);
      }, async (t) => {
        t.equal(sent.map((s) => [s._kind, JSON.stringify([s._payload, s._caption]).includes(note)]), [['note', true]], 'one note sent to the server, carrying the text');
        t.ok(j.top().component === 'CommunityPostScreen', `the post screen opened (on ${j.top().component})`);
        t.see(note);
        t.gone('Something went wrong', 'Could not');
      });
      await j.step('Back to the feed', 'Back', () => j.press(/^Back/), async (t) => {
        t.ok(j.top().component === 'CommunityHubScreen', `the feed (on ${j.top().component})`);
        t.see(note);
      });
    },
  };

  return { accounts, journeys: [firstLog, session, weighIn, checkIn, mealPlan, communityPost] };
};
