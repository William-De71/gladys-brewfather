// The traps of the Gladys core that the fake Gladys does not catch: every
// feature needs min / max / read_only / has_feedback, a known category /
// type pair, a unit of its category (none on a counter sensor), a text
// feature published as `text`, and one invalid field rejects the batch.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { parseBatch, parseReading, stepAt, abvOf } from '../src/brewfather.js';
import { buildDevice, buildStates, deviceName, FEATURE_KEYS } from '../src/device.js';
import { LANGUAGES } from '../src/i18n.js';
import { PALE_ALE, READINGS, T0, fakeGladys } from './helpers/fixtures.js';

const batch = parseBatch(PALE_ALE);
const reading = parseReading(READINGS[PALE_ALE._id]);
const MODEL = {
  key: reading.sensor,
  sourceType: reading.sourceType,
  deviceId: reading.deviceId,
  reading,
  batch,
  abv: abvOf(batch.og, reading.sg),
  step: stepAt(batch, T0).current,
};
const IDLE = {
  key: 'tilt:RED',
  sourceType: 'Tilt',
  deviceId: 'RED',
  reading: null,
  batch: null,
  abv: null,
  step: null,
};
const statesOf = (model, language = 'en') =>
  Object.fromEntries(
    buildStates(fakeGladys, model, language).map((s) => [
      s.device_feature_external_id.split(':').pop(),
      s.text ?? s.state,
    ]),
  );
const PAIRS = [
  [CATEGORIES.COUNTER_SENSOR, TYPES.SENSOR.DECIMAL],
  [CATEGORIES.TEMPERATURE_SENSOR, TYPES.SENSOR.DECIMAL],
  [CATEGORIES.TEXT, TYPES.TEXT.TEXT],
];
const UNITS_OF = {
  [CATEGORIES.TEMPERATURE_SENSOR]: [UNITS.CELSIUS, UNITS.FAHRENHEIT, UNITS.KELVIN],
};

test('hydrometers are never polled by Gladys: the integration has its own clock', () => {
  const device = buildDevice(fakeGladys, MODEL);
  assert.equal(device.should_poll, false);
  assert.equal(device.poll_frequency, undefined);
});

test('every feature: min, max, read-only, a known pair, the unit of its category', () => {
  for (const language of LANGUAGES) {
    const device = buildDevice(fakeGladys, MODEL, language);
    assert.deepEqual(
      device.features.map((f) => f.external_id.split(':').pop()),
      FEATURE_KEYS,
    );
    for (const feature of device.features) {
      assert.equal(typeof feature.min, 'number');
      assert.equal(typeof feature.max, 'number');
      assert.ok(feature.min <= feature.max);
      assert.deepEqual([feature.read_only, feature.has_feedback], [true, false]);
      assert.ok(feature.name);
      assert.ok(
        PAIRS.some(([c, t]) => feature.category === c && feature.type === t),
        `${feature.category} / ${feature.type}`,
      );
      if (UNITS_OF[feature.category]) assert.ok(UNITS_OF[feature.category].includes(feature.unit));
      else assert.equal(feature.unit, undefined, feature.external_id);
      assert.equal(feature.value, undefined);
    }
  }
});

test('the states: gravity, temperature, ABV, profile, batch and step texts', () => {
  assert.deepEqual(statesOf(MODEL, 'fr'), {
    gravity: 1.014,
    temperature: 19.4,
    abv: 5,
    profile_temperature: 19,
    batch: '#12 Pale Ale · Fermentation',
    step: 'Primary · 19 °C',
  });
  assert.deepEqual(statesOf(IDLE, 'de'), { batch: 'Kein laufender Sud', step: 'Keine Stufe' });
});

test('the external id comes from the type and the name of the hydrometer', () => {
  const device = buildDevice(fakeGladys, MODEL);
  assert.equal(device.external_id, 'ext:test-integration:hydrometer:ispindel%3AGREEN');
  assert.equal(deviceName(MODEL), 'iSpindel GREEN');
});

test('the Discovery batch and the states are accepted by the fake Gladys', async () => {
  for (const language of LANGUAGES) {
    const gladys = createFakeGladys();
    await gladys.connect();
    await gladys.publishDiscoveredDevices(
      [MODEL, IDLE].map((m) => buildDevice(gladys, m, language)),
    );
    assert.equal(gladys.fake.discoveredDevices.length, 2);
    await gladys.publishStates([MODEL, IDLE].flatMap((m) => buildStates(gladys, m, language)));
    assert.equal(gladys.fake.requests.filter((r) => r.status >= 400).length, 0);
    await gladys.disconnect();
  }
});
