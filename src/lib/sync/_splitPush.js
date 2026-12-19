/**
 * Batch upsert that survives one poison row.
 *
 * Registry tables that push every local row each cycle send up to 200 rows in
 * one request. If the server refuses ONE row with a 4xx (a CHECK or RLS
 * refusal), the whole request fails and the valid rows never land, every
 * cycle. On a 4xx batch error the batch is split and the halves retried,
 * recursively down to single rows, so every valid row lands and only the
 * refused row(s) count as errors.
 *
 * Network errors, 5xx, 401 (sign-in refused), 408 and 429 never split: the whole batch
 * counts as one error exactly as before and is retried next cycle.
 */

function _isClientRefusal(result) {
  const err = result?.error;
  if (!err) return false;
  const status = Number(result?.status ?? err.status);
  if (Number.isFinite(status) && status > 0) {
    // 401 is the whole request refused (expired or missing sign-in), not one
    // bad row: splitting would turn one failure into hundreds of requests.
    return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
  }
  const code = String(err.code ?? '');
  // PGRST301/302: the sign-in token was refused. Same reasoning as 401.
  if (code === 'PGRST301' || code === 'PGRST302') return false;
  // Postgres data-exception (22), integrity (23) and privilege/RLS (42)
  // classes are definitive refusals the server answers with a 4xx.
  if (/^(22|23|42)[0-9A-Z]{3}$/.test(code)) return true;
  // PostgREST request-level codes (PGRST1xx, 2xx, 3xx) are 4xx answers.
  return /^PGRST[123]\d\d$/.test(code);
}

/**
 * @param {Array} rows
 * @param {number} batchSize
 * @param {(batch: Array) => Promise<{error?: object, status?: number}>} upsert
 * @param {(error: object, batch: Array) => void} onError  called once per failing request
 * @returns {Promise<{ pushed: number, errors: number, refusedRows: Array }>}
 */
export async function pushBatchesSplittingRefusals(rows, batchSize, upsert, onError) {
  let pushed = 0;
  let errors = 0;
  const refusedRows = [];

  async function send(batch) {
    const result = await upsert(batch);
    if (!result?.error) {
      pushed += batch.length;
      return;
    }
    if (onError) onError(result.error, batch);
    if (batch.length > 1 && _isClientRefusal(result)) {
      const mid = Math.ceil(batch.length / 2);
      await send(batch.slice(0, mid));
      await send(batch.slice(mid));
      return;
    }
    errors += 1;
    if (batch.length === 1 && _isClientRefusal(result)) refusedRows.push(batch[0]);
  }

  for (let i = 0; i < rows.length; i += batchSize) {
    await send(rows.slice(i, i + batchSize));
  }
  return { pushed, errors, refusedRows };
}
