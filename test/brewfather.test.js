// The data model: tolerant parsing, ABV, attenuation, the steps of the
// fermentation profile, the events, the stable gravity.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseBatch,
  parseBatches,
  parseReading,
  abvOf,
  attenuationOf,
  stepAt,
  isStable,
  gravity,
  formatGravity,
} from '../src/brewfather.js';
import { PALE_ALE, STOUT, BATCHES, READINGS, T0, START, DAY } from './helpers/fixtures.js';

test('a batch: number, gravities measured or planned, style, steps, active events', () => {
  const batch = parseBatch(PALE_ALE);
  assert.deepEqual(
    [
      batch.id,
      batch.number,
      batch.name,
      batch.status,
      batch.og,
      batch.ogMeasured,
      batch.estimatedFg,
    ],
    ['bAtCh12PaleAle', 12, 'Pale Ale', 'Fermenting', 1.052, true, 1.011],
  );
  assert.equal(batch.style, 'American Pale Ale');
  assert.deepEqual(
    batch.steps.map((step) => [step.name, step.temp, step.startAt, step.endAt]),
    [
      ['Primary', 19, START, START + 7 * DAY],
      ['Diacetyl rest', 21, START + 7 * DAY, START + 9 * DAY],
      ['Cold crash', 2, START + 9 * DAY, START + 13 * DAY],
    ],
  );
  assert.deepEqual(
    batch.events.map((event) => event.title),
    ['Dry hop: Citra 50 g'],
    'an inactive event is left out',
  );
  const stout = parseBatch(STOUT);
  assert.deepEqual([stout.og, stout.ogMeasured], [1.058, false], 'planned OG without a measure');
});

test('tolerant: no id, duplicates, odd gravities, unknown status', () => {
  assert.equal(parseBatch({ name: 'x' }), null);
  const list = parseBatches([...BATCHES, BATCHES[1], { _id: 'x', status: 'Weird', measuredOg: 7 }]);
  assert.equal(list.length, 5);
  const odd = list.at(-1);
  assert.deepEqual([odd.status, odd.og, odd.name], ['Weird', null, 'Batch x']);
  assert.equal(gravity('1.0504'), 1.0504);
  assert.equal(gravity(1050), null);
  assert.deepEqual(parseBatches(null), []);
});

test('a reading: its hydrometer key; a manual reading has none', () => {
  const reading = parseReading(READINGS[PALE_ALE._id]);
  assert.deepEqual(
    [reading.sensor, reading.sourceType, reading.sg, reading.temp, reading.battery],
    ['ispindel:GREEN', 'iSpindel', 1.014, 19.4, 4.08],
  );
  assert.equal(parseReading({ time: T0, sg: 1.02, type: 'manual' }).sensor, null);
  assert.equal(parseReading({ sg: 1.02 }), null, 'no time');
});

test('ABV (OG − SG) × 131.25 and apparent attenuation', () => {
  assert.equal(abvOf(1.052, 1.014), 5);
  assert.equal(abvOf(1.05, 1.06), null, 'a gravity above the OG');
  assert.equal(abvOf(null, 1.01), null);
  assert.equal(attenuationOf(1.052, 1.014), 73);
  assert.equal(formatGravity(1.0141), '1.014');
  assert.equal(formatGravity(null), '—');
});

test('the step of the profile now, the next one; before and after', () => {
  const batch = parseBatch(PALE_ALE);
  const now = stepAt(batch, T0);
  assert.deepEqual([now.current.name, now.next.name], ['Primary', 'Diacetyl rest']);
  assert.equal(stepAt(batch, START + 8 * DAY).current.name, 'Diacetyl rest');
  assert.deepEqual(stepAt(batch, START - DAY), { current: null, next: batch.steps[0] });
  assert.equal(stepAt(batch, START + 20 * DAY).current.name, 'Cold crash');
  assert.deepEqual(stepAt(parseBatch(STOUT), T0), { current: null, next: null });
});

test('stable: the whole window covered, 0.001 at most', () => {
  const hour = 60 * 60 * 1000;
  const flat = Array.from({ length: 60 }, (_, i) => ({
    time: T0 - i * hour,
    sg: 1.012 + (i % 2) * 0.0005,
  }));
  assert.equal(isStable(flat, T0, 48), true);
  const moving = flat.map((point, i) => ({ ...point, sg: 1.012 + i * 0.0002 }));
  assert.equal(isStable(moving, T0, 48), false);
  assert.equal(isStable(flat.slice(0, 20), T0, 48), false, 'only 20 hours of readings');
  assert.equal(isStable([], T0, 48), false);
});
