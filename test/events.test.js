// Scene triggers: transitions only, never a status Gladys set, reminders
// fired once, flat event data.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseBatch, parseReading, stepAt } from '../src/brewfather.js';
import { detectBatchEvents, detectHydrometerEvents, TRIGGERS } from '../src/events.js';
import { PALE_ALE, READINGS, T0, START, DAY } from './helpers/fixtures.js';

const batch = (change = () => {}) => {
  const raw = JSON.parse(JSON.stringify(PALE_ALE));
  change(raw);
  return parseBatch(raw);
};
const context = (b, now, extra = {}) => ({
  now,
  step: stepAt(b, now).current,
  stable: false,
  device: 'ext:test-integration:hydrometer:ispindel%3AGREEN',
  gravity: 1.014,
  abv: 5,
  attenuation: 73,
  ...extra,
});
const keys = (result) => result.events.map((event) => event.key);

test('the first reading sets the baseline only', () => {
  const b = batch();
  const result = detectBatchEvents(null, b, context(b, T0));
  assert.deepEqual(result.events, []);
  assert.deepEqual(result.snapshot, {
    status: 'Fermenting',
    step: 0,
    stable: false,
    checkedAt: T0,
  });
});

test('status changed in Brewfather fires; one Gladys set does not', () => {
  const first = detectBatchEvents(null, batch(), context(batch(), T0)).snapshot;
  const conditioning = batch((raw) => (raw.status = 'Conditioning'));
  const fired = detectBatchEvents(first, conditioning, context(conditioning, T0 + 1000));
  assert.deepEqual(fired.events, [
    {
      key: TRIGGERS.BATCH_STATUS_CHANGED,
      data: {
        device: 'ext:test-integration:hydrometer:ispindel%3AGREEN',
        batch_name: 'Pale Ale',
        batch_number: 12,
        status: 'Conditioning',
        previous_status: 'Fermenting',
      },
    },
  ]);
  const quiet = detectBatchEvents(
    first,
    conditioning,
    context(conditioning, T0 + 1000, { isExpected: (s) => s === 'Conditioning' }),
  );
  assert.deepEqual(quiet.events, []);
});

test('a new step of the profile fires with its temperature; stable fires once', () => {
  const b = batch();
  const before = detectBatchEvents(null, b, context(b, START + 6 * DAY)).snapshot;
  const now = START + 7 * DAY + 1000;
  const result = detectBatchEvents(before, b, context(b, now, { stable: true }));
  assert.deepEqual(keys(result), [
    TRIGGERS.FERMENTATION_STABLE,
    TRIGGERS.FERMENTATION_STEP_STARTED,
  ]);
  assert.deepEqual(
    [
      result.events[1].data.step_name,
      result.events[1].data.target_temperature,
      result.events[1].data.previous_temperature,
    ],
    ['Diacetyl rest', 21, 19],
  );
  const again = detectBatchEvents(result.snapshot, b, context(b, now + 1000, { stable: true }));
  assert.deepEqual(again.events, []);
});

test('a reminder fires once when its time passes, never an old one', () => {
  const b = batch();
  const dryHop = T0 + 2 * DAY;
  const before = detectBatchEvents(null, b, context(b, dryHop - 60000)).snapshot;
  const result = detectBatchEvents(before, b, context(b, dryHop + 60000));
  assert.deepEqual(keys(result), [TRIGGERS.BATCH_EVENT_DUE]);
  assert.deepEqual(
    [result.events[0].data.event_type, result.events[0].data.title],
    ['event-batch-dry-hop', 'Dry hop: Citra 50 g'],
  );
  assert.deepEqual(detectBatchEvents(result.snapshot, b, context(b, dryHop + 120000)).events, []);
  const late = detectBatchEvents(
    { ...before, checkedAt: dryHop - 2 * DAY },
    b,
    context(b, dryHop + DAY),
  );
  assert.deepEqual(
    keys(late).filter((k) => k === TRIGGERS.BATCH_EVENT_DUE),
    [],
    'more than 6 h late',
  );
});

test('readings stopped then resumed, only while the batch is active', () => {
  const b = batch();
  const reading = parseReading(READINGS[PALE_ALE._id]);
  const ctx = (now) => ({ now, silentHours: 3, device: 'ext:x', name: 'iSpindel GREEN' });
  const model = { reading, batch: b };
  const base = detectHydrometerEvents(null, model, ctx(T0)).snapshot;
  const stopped = detectHydrometerEvents(base, model, ctx(reading.time + 4 * 60 * 60 * 1000));
  assert.deepEqual(keys(stopped), [TRIGGERS.READINGS_STOPPED]);
  assert.equal(stopped.events[0].data.minutes_since_reading, 240);
  const fresh = { reading: { ...reading, time: reading.time + 5 * 60 * 60 * 1000 }, batch: b };
  const resumed = detectHydrometerEvents(
    stopped.snapshot,
    fresh,
    ctx(reading.time + 5 * 60 * 60 * 1000),
  );
  assert.deepEqual(keys(resumed), [TRIGGERS.READINGS_RESUMED]);
  const done = { reading, batch: batch((raw) => (raw.status = 'Completed')) };
  assert.equal(detectHydrometerEvents(base, done, ctx(T0 + DAY)).snapshot.silent, false);
  for (const { data } of [...stopped.events, ...resumed.events]) {
    for (const value of Object.values(data)) {
      assert.ok(['string', 'number', 'boolean'].includes(typeof value) || value === null);
    }
  }
});
