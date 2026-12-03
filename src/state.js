// -----------------------------------------------------------------------------
// What the integration remembers across restarts, in /data/state.json (mode
// 0600, the only writable place of the container):
//   - `batches`:     per batch, the values the scene triggers compare (status,
//                    step of the profile, stable, last check);
//   - `hydrometers`: per hydrometer, whether its readings stopped, and the
//                    batch it measured last;
//   - `history`:     per batch, the last gravity readings ({ time, sg }, one
//                    per reading, the last 7 days, 400 at most) the
//                    "fermentation stable" trigger looks at.
// A missing or unreadable file is an empty state: nothing fires on the first
// reading.
// -----------------------------------------------------------------------------

import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DEFAULT_PATH = '/data/state.json';
const HISTORY_MS = 7 * 24 * 60 * 60 * 1000;
const HISTORY_POINTS = 400;
const BUCKETS = ['batches', 'hydrometers', 'history'];

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * @description Create the store.
 * @param {object} [options] - Options.
 * @param {string|null} [options.path] - The file (null: memory only, tests).
 * @param {object} [options.logger] - Logger.
 * @returns {object} The store.
 */
function createState({ path = DEFAULT_PATH, logger = null } = {}) {
  let data = Object.fromEntries(BUCKETS.map((bucket) => [bucket, {}]));
  let dirty = false;

  if (path) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      data = Object.fromEntries(
        BUCKETS.map((bucket) => [bucket, isObject(parsed?.[bucket]) ? parsed[bucket] : {}]),
      );
    } catch (err) {
      if (err.code !== 'ENOENT') logger?.warn(`Unreadable ${path}, starting afresh`);
    }
  }

  const set = (bucket, id, value) => {
    if (JSON.stringify(data[bucket][id]) === JSON.stringify(value)) return;
    data[bucket][id] = value;
    dirty = true;
  };

  return {
    batch: (id) => data.batches[id] ?? null,
    setBatch: (id, snapshot) => set('batches', id, snapshot),
    hydrometer: (key) => data.hydrometers[key] ?? null,
    setHydrometer: (key, snapshot) => set('hydrometers', key, snapshot),
    /** @returns {string[]} The hydrometers seen so far. */
    hydrometerKeys: () => Object.keys(data.hydrometers),
    /**
     * @param {string} id - The batch.
     * @returns {Array<{time: number, sg: number}>} Its gravity readings, by time.
     */
    history: (id) => (Array.isArray(data.history[id]) ? data.history[id] : []),
    /**
     * @description Add a gravity reading to a batch (once per reading time).
     * @param {string} id - The batch.
     * @param {{time: number, sg: number|null}} point - The reading.
     * @param {number} now - Now (ms).
     */
    addReading(id, point, now) {
      if (point.sg === null || point.sg === undefined) return;
      const list = Array.isArray(data.history[id]) ? data.history[id] : [];
      if (list.some((item) => item.time === point.time)) return;
      const next = [...list, { time: point.time, sg: point.sg }]
        .filter((item) => item.time >= now - HISTORY_MS)
        .sort((a, b) => a.time - b.time)
        .slice(-HISTORY_POINTS);
      set('history', id, next);
    },
    /**
     * @description Drop the batches no longer listed (snapshots and history).
     * @param {string[]} ids - The batches to keep.
     */
    keepBatches(ids) {
      const wanted = new Set(ids);
      for (const bucket of ['batches', 'history']) {
        for (const id of Object.keys(data[bucket])) {
          if (!wanted.has(id)) {
            delete data[bucket][id];
            dirty = true;
          }
        }
      }
    },
    /** @description Write the file when something changed (atomically). */
    save() {
      if (!dirty || !path) return;
      try {
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        writeFileSync(temporary, JSON.stringify(data), { mode: 0o600 });
        renameSync(temporary, path);
        dirty = false;
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },
  };
}

export { DEFAULT_PATH, HISTORY_MS, createState };
