/**
 * recipe_ingredients per-table push + pull.
 *
 * Bidirectional, last_write_wins, soft-delete. The food-domain
 * bulk RPC does not include this table, recipe_ingredients is
 * synced directly against the cloud table.
 *
 * Schema (matching both ends after the deleted_at + updated_at
 * additions):
 *   (user_id, id) PRIMARY KEY
 *   id          TEXT NOT NULL
 *   recipe_id   TEXT NOT NULL
 *   food_ref    TEXT NOT NULL
 *   quantity_g  REAL NOT NULL
 *   order_index INTEGER
 *   user_id     TEXT NOT NULL
 *   created_at  INTEGER NOT NULL
 *   updated_at  INTEGER NOT NULL  (backfilled = created_at for legacy rows)
 *   deleted_at  INTEGER NULL      (tombstone, soft delete)
 *
 * Push: read every row for the user including tombstones, map to
 * the cloud schema, upsert in 200-row batches on user_id + id. Tombstones
 * ship as rows with deleted_at set; the cloud side either accepts
 * them (creates / updates the tombstone) or its LWW gate rejects
 * (cloud row is newer than this client's delete).
 * Food data-layer audit 2026-10-16, item 4:
 *  - an ingredient whose recipe is tombstoned on this device is not sent.
 *    It needs no cloud write (after migrate_196 the cloud rows stay under
 *    their soft-deleted recipe), and sending it failed its whole batch every
 *    cycle once the cloud had hard-deleted the recipe (migrate_195 and
 *    earlier), because the table's row-level policy requires the parent
 *    recipe row to exist.
 *  - only rows changed since the last clean push are sent, by the per-table
 *    push watermark (sync/watermark.js), as the workouts push does: inclusive
 *    (`>=`) so a row stamped in the boundary millisecond goes again (an
 *    idempotent upsert), advanced to the newest updated_at pushed only when
 *    every batch succeeded. Every write to a recipe_ingredients row bumps its
 *    updated_at (setRecipeIngredients, the soft delete, the pull's apply), so
 *    no change can hide below the watermark. Sign-out clears it, so the next
 *    sign-in pushes everything once.
 *
 * Food review D2 (2026-10-16): a recipe another phone hard-deleted in the
 * cloud before migrate_196 can still be live on this device, so its
 * ingredients are due and the cloud refuses them (42501, the row-level
 * policy's parent check, or 23503, the foreign key). That refusal failed the
 * whole batch every cycle and the watermark never moved. Now a batch refused
 * with 42501 or 23503 is retried row by row; the rows that are still refused
 * are skipped, counted, logged once per push (the table and the count only,
 * never an id or a food), and the watermark advances past them. Any other
 * error, on the batch or on a row, keeps the old behaviour: no advance, the
 * rows go again next cycle.
 *
 * Food ref identity (migrate_208, FOOD_REF_SOURCE_PUSH): a `global:<id>` ref
 * holds an id that differs per install, so the push also sends the food's
 * (source, source_id) and the pull points an unresolved ref at the local food.
 * A row whose pair this device cannot name omits both keys, never nulls them.
 *
 * Pull: read every row for the user from the cloud, including
 * tombstones. For each row, compare local updated_at against
 * cloud updated_at; only upsert when the cloud is strictly newer
 * (LWW). Local writes that haven't synced yet are NOT clobbered.
 */

import { logSyncError } from '../telemetry';
import { fetchAllUserRows } from './_paginate';
import { getPushWatermark, setPushWatermark, toMs } from '../watermark';
import { logWarn } from '../../errorLog';
import { FOOD_REF_SOURCE_PUSH } from '../featureFlags';
import { recipesPushFailedThisRun } from './foodDomain';

// A separate cursor once the pair is sent, so rows pushed before it go again once.
const WATERMARK_TABLE = FOOD_REF_SOURCE_PUSH ? 'recipe_ingredients_src' : 'recipe_ingredients';

const PUSH_BATCH_SIZE = 200;

// The refusals a row of a recipe the cloud no longer holds meets: the
// row-level policy's parent-recipe check (42501) and the foreign key (23503).
const PARENT_GONE_CODES = new Set(['42501', '23503']);
const _parentGone = (error) => !!error && PARENT_GONE_CODES.has(String(error.code ?? ''));

function _toIso(ms) {
  if (!ms) return null;
  if (typeof ms === 'string') return ms;
  return new Date(Number(ms)).toISOString();
}

function _toMs(t) {
  if (t == null) return 0;
  if (typeof t === 'number') return t;
  if (typeof t === 'string') return Date.parse(t) || 0;
  return 0;
}

export async function pushRecipeIngredients(sb, { userId, localUserId } = {}) {
  if (!sb || !userId) return { count: 0, errors: 0 };
  try {
    // eslint-disable-next-line global-require
    const { getAllRecipeIngredientsForUser, getTombstonedRecipeIdsForUser } = require('../../database');
    const ingredients = await getAllRecipeIngredientsForUser(localUserId);
    if (!ingredients?.length) return { count: 0, errors: 0 };
    const deadRecipes = new Set(await getTombstonedRecipeIdsForUser(localUserId));
    const wm = await getPushWatermark(userId, WATERMARK_TABLE);
    const changedMs = (r) => toMs(r.updatedAt ?? r.createdAt);
    const due = ingredients.filter((r) => !deadRecipes.has(r.recipeId)
      && (wm <= 0 || changedMs(r) >= wm));
    if (due.length === 0) return { count: 0, errors: 0 };

    const rows = due.map((r) => ({
      id: r.id,
      recipe_id: r.recipeId,
      food_ref: r.foodRef,
      quantity_g: r.quantityG,
      order_index: r.orderIndex ?? 0,
      user_id: userId,
      created_at: _toIso(r.createdAt) ?? new Date().toISOString(),
      updated_at: _toIso(r.updatedAt ?? r.createdAt) ?? new Date().toISOString(),
      deleted_at: r.deletedAt ? _toIso(r.deletedAt) : null,
    }));

    // supabase-js fills a key missing from some rows of a bulk upsert with
    // NULL, so rows with and without the food pair go in separate batches.
    let groups = [rows];
    if (FOOD_REF_SOURCE_PUSH) {
      // eslint-disable-next-line global-require
      const { getFoodSourcesForRefs } = require('../../database');
      const sources = await getFoodSourcesForRefs(rows.map((r) => r.food_ref));
      groups = [
        rows.filter((r) => sources.has(r.food_ref)).map((r) => ({ ...r, ...sources.get(r.food_ref) })),
        rows.filter((r) => !sources.has(r.food_ref)),
      ];
    }
    const batches = [];
    for (const group of groups) {
      for (let i = 0; i < group.length; i += PUSH_BATCH_SIZE) batches.push(group.slice(i, i + PUSH_BATCH_SIZE));
    }

    let pushed = 0;
    let errors = 0;
    let refused = 0;
    const upsert = (payload) => sb.from('recipe_ingredients').upsert(payload, { onConflict: 'user_id,id' });
    for (const batch of batches) {
      const { error } = await upsert(batch);
      if (!error) {
        pushed += batch.length;
      } else if (_parentGone(error)) {
        // D2: row by row, so one recipe the cloud no longer holds does not
        // hold back the rest of the batch.
        for (const row of batch) {
          const { error: rowError } = await upsert([row]);
          if (!rowError) {
            pushed += 1;
          } else if (_parentGone(rowError)) {
            refused += 1;
          } else {
            errors += 1;
            logSyncError('sync.tables.recipeIngredients.pushUpsert', rowError);
          }
        }
      } else {
        errors += 1;
        logSyncError('sync.tables.recipeIngredients.pushUpsert', error);
      }
    }
    if (refused > 0) {
      logWarn('sync.tables.recipeIngredients.pushRefused', null, { table: WATERMARK_TABLE, count: refused });
    }
    // Advance only after a clean push, so a failed batch is sent again. Rows
    // the cloud refused for a missing parent recipe (D2) do not count as a
    // failure: the watermark moves past them, unless the recipes themselves
    // failed to push this run. The parent is then only late, and moving on would
    // leave the recipe without its ingredients in the cloud for good.
    if (errors === 0 && !(refused > 0 && recipesPushFailedThisRun())) {
      let maxMs = wm;
      for (const r of due) maxMs = Math.max(maxMs, changedMs(r));
      if (maxMs > wm) await setPushWatermark(userId, WATERMARK_TABLE, maxMs);
    }
    return { count: pushed, errors, ...(refused ? { skipped: refused } : {}) };
  } catch (e) {
    logSyncError('sync.tables.recipeIngredients.push', e);
    return { count: 0, errors: 1 };
  }
}

export async function pullRecipeIngredients(sb, { userId } = {}) {
  if (!sb || !userId) return { count: 0, errors: 0 };
  try {
    const { data, error } = await fetchAllUserRows(
      () => sb.from('recipe_ingredients').select('*').eq('user_id', userId),
    );
    if (error) {
      logSyncError('sync.tables.recipeIngredients.pull', error);
      return { count: 0, errors: 1 };
    }
    if (!data?.length) return { count: 0, errors: 0 };

    // eslint-disable-next-line global-require
    const {
      upsertRecipeIngredientFromCloud,
      getRecipeIngredientUpdatedAt,
      remapFoodRefFromCloud,
    } = require('../../database');
    let applied = 0;
    let skipped = 0;
    let errors = 0;
    for (const row of data) {
      try {
        // LWW gate: skip cloud rows that the local copy has
        // already written past. Avoids the "pulled row echoes
        // back as fresh write" loop the Codex re-audit flagged
        // for notification_preferences (F4).
        const localUpdatedAt = await getRecipeIngredientUpdatedAt(userId, row.id);
        const cloudUpdatedAt = _toMs(row.updated_at);
        if (localUpdatedAt && cloudUpdatedAt && localUpdatedAt >= cloudUpdatedAt) {
          skipped += 1;
        } else {
          await upsertRecipeIngredientFromCloud(userId, row);
          applied += 1;
        }
        // Skipped rows too: the food may have reached this device since.
        if (row.food_source) await remapFoodRefFromCloud('recipe_ingredients', userId, row);
      } catch (e) {
        errors += 1;
        logSyncError('sync.tables.recipeIngredients.pullRow', e);
      }
    }
    return { count: applied, errors, ...(skipped ? { skipped } : {}) };
  } catch (e) {
    logSyncError('sync.tables.recipeIngredients.pull', e);
    return { count: 0, errors: 1 };
  }
}
