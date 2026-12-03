// The whole integration against the fake Gladys of the SDK and a fake
// Brewfather API: readings, hydrometers, states, triggers, actions, widgets,
// errors, persistence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { createApp, REFUSED_RETRY_MS, MIN_MANUAL_GAP_MS } from '../src/app.js';
import { KeyError, ScopeError, RateLimitError, NetworkError } from '../src/brewfather-api.js';
import { T0, fakeApi, variant } from './helpers/fixtures.js';

const CONFIG = { user_id: 'xyz123', api_key: 'the-key', language: 'en' };
const GREEN = 'ext:test-integration:hydrometer:ispindel%3AGREEN';
const BLACK = 'ext:test-integration:hydrometer:tilt%3ABLACK';

async function start({
  config = CONFIG,
  api = fakeApi(),
  statePath = null,
  created = true,
  devices = [],
} = {}) {
  const clock = { now: T0 };
  const gladys = createFakeGladys({ config: { ...config }, devices });
  const app = createApp(gladys, {
    api,
    now: () => clock.now,
    statePath,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  if (created && devices.length === 0) {
    for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
  }
  const advance = async (ms) => {
    clock.now += ms;
    await app.tick();
  };
  const state = (ext, key) => gladys.fake.lastState(`${ext}:${key}`);
  return { gladys, app, api, clock, advance, state };
}

test('without credentials: nothing is requested, the configuration says what to do', async () => {
  const { gladys, api } = await start({ config: {} });
  assert.deepEqual(api.calls, []);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /Read Batches/);
});

test('one list, one last reading per active batch; a device per hydrometer', async () => {
  const { gladys, api, state } = await start();
  assert.deepEqual(api.calls, [
    'getBatches',
    'getLastReading:bAtCh12PaleAle',
    'getLastReading:bAtCh11Stout',
  ]);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => [d.name, d.features.length]),
    [
      ['iSpindel GREEN', 6],
      ['Tilt BLACK', 6],
    ],
  );
  assert.equal(state(GREEN, 'gravity'), 1.014);
  assert.equal(state(GREEN, 'abv'), 5);
  assert.equal(state(GREEN, 'profile_temperature'), 19);
  assert.equal(state(GREEN, 'batch'), '#12 Pale Ale · Fermenting');
  assert.equal(state(BLACK, 'step'), 'No step', 'conditioning: no fermentation step');
  assert.match(
    gladys.fake.connectionStatus.message.en,
    /1 batch\(es\) fermenting, 1 conditioning, 2 hydrometer/,
  );
});

test('the clock reads at the interval; a hydrometer stays after its batch ends', async () => {
  const { gladys, api, advance, state } = await start();
  await advance(9 * 60 * 1000);
  assert.equal(api.calls.filter((c) => c === 'getBatches').length, 1);
  api.batches = variant(([, pale, stout]) => {
    pale.status = 'Completed';
    stout.status = 'Completed';
  });
  await advance(60 * 1000);
  assert.equal(api.calls.filter((c) => c === 'getBatches').length, 2);
  assert.equal(gladys.fake.discoveredDevices.length, 2, 'the hydrometers are still offered');
  assert.equal(state(GREEN, 'batch'), 'No batch in progress');
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.status]),
    [
      ['batch_status_changed', 'Completed'],
      ['batch_status_changed', 'Completed'],
    ],
  );
});

test('fermentation stable after 48 flat hours, once', async () => {
  const { gladys, api, clock, advance } = await start();
  for (let hour = 1; hour <= 50; hour += 1) {
    clock.now = T0 + hour * 60 * 60 * 1000 - 10 * 60 * 1000;
    api.readings.bAtCh12PaleAle = { ...api.readings.bAtCh12PaleAle, sg: 1.012, time: clock.now };
    await advance(10 * 60 * 1000);
  }
  const stable = gladys.fake.sceneEvents.filter((e) => e.key === 'fermentation_stable');
  assert.equal(stable.length, 1);
  assert.deepEqual(
    [stable[0].data.device, stable[0].data.gravity, stable[0].data.abv],
    [GREEN, 1.012, 5.3],
  );
});

test('readings stopped for a hydrometer the user added', async () => {
  const { gladys, advance } = await start();
  await advance(4 * 60 * 60 * 1000);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.device]),
    [
      ['readings_stopped', GREEN],
      ['readings_stopped', BLACK],
    ],
  );
});

test('scene action set_batch_status: by hydrometer or number; no trigger for it', async () => {
  const { gladys, api, advance } = await start();
  const ok = await gladys.fake.sceneAction('set_batch_status', {
    device: GREEN,
    status: 'Conditioning',
  });
  assert.deepEqual(ok.data.outputs, { batch_name: 'Pale Ale', status: 'Conditioning' });
  const byNumber = await gladys.fake.sceneAction('set_batch_status', {
    batch_number: 11,
    status: 'Completed',
  });
  assert.equal(byNumber.success, true);
  assert.deepEqual(api.statuses, [
    { id: 'bAtCh12PaleAle', status: 'Conditioning' },
    { id: 'bAtCh11Stout', status: 'Completed' },
  ]);
  api.batches = variant(([, pale]) => (pale.status = 'Conditioning'));
  await advance(MIN_MANUAL_GAP_MS);
  assert.deepEqual(
    gladys.fake.sceneEvents.filter((e) => e.key === 'batch_status_changed'),
    [],
  );
  api.failNext = new ScopeError('batches.write');
  const refused = await gladys.fake.sceneAction('set_batch_status', {
    device: GREEN,
    status: 'Completed',
  });
  assert.match(refused.error, /Edit Batches/);
  const unknown = await gladys.fake.sceneAction('set_batch_status', {
    batch_number: 99,
    status: 'Completed',
  });
  assert.equal(unknown.success, false);
});

test('scene action refresh and "Test the connection"', async () => {
  const { gladys, clock } = await start();
  clock.now += MIN_MANUAL_GAP_MS;
  const result = await gladys.fake.sceneAction('refresh', {});
  assert.deepEqual(result.data.outputs, { fermenting: 1, conditioning: 1 });
  const test = await gladys.fake.action('test_connection', {});
  assert.match(
    test.data.message.en,
    /4 batch\(es\) read, in progress: Pale Ale \(Fermenting, iSpindel GREEN\)/,
  );
});

test('widgets: fermentation, gravity curve (cached), status', async () => {
  const { gladys, api, clock } = await start();
  api.history.bAtCh12PaleAle = Array.from({ length: 20 }, (_, i) => ({
    time: T0 - (20 - i) * 3600000,
    sg: 1.05 - i * 0.002,
  }));
  const fermentation = (await gladys.fake.widgetGet('fermentation', { language: 'en' })).data
    .content;
  assert.equal(fermentation.components.find((c) => c.type === 'card-list').items.length, 2);
  const curve = (await gladys.fake.widgetGet('gravity', { language: 'en', settings: {} })).data
    .content;
  assert.equal(curve.components.find((c) => c.type === 'chart').series[0].points.length, 20);
  await gladys.fake.widgetGet('gravity', { language: 'fr', settings: { device: GREEN } });
  assert.equal(api.calls.filter((c) => c.startsWith('getReadings')).length, 1, 'cached 10 min');
  clock.now += 11 * 60 * 1000;
  await gladys.fake.widgetGet('gravity', { language: 'en', settings: {} });
  assert.equal(api.calls.filter((c) => c.startsWith('getReadings')).length, 2);
  const status = (await gladys.fake.widgetGet('status', { language: 'en' })).data.content;
  assert.deepEqual(
    status.components.slice(0, 2).map((c) => c.value),
    [1, 1],
  );
  const toast = await gladys.fake.widgetAction('status', 'refresh', {}, {});
  assert.match(toast.data.message.en, /2 batch\(es\) in progress read/);
});

test('refused key, missing scope, 429, unreachable: status and retry', async () => {
  const api = fakeApi();
  api.failNext = new KeyError('REFUSED');
  const { gladys, advance } = await start({ api });
  assert.match(gladys.fake.connectionStatus.message.en, /refuses the user id or the API key/);
  await advance(30 * 60 * 1000);
  assert.equal(api.calls.length, 1, 'not before an hour');
  await gladys.fake.configUpdated({ ...CONFIG, api_key: 'new' });
  assert.equal(gladys.fake.connectionStatus.connected, true);

  const scoped = fakeApi();
  scoped.failNext = new ScopeError('batches.read');
  const second = await start({ api: scoped });
  assert.match(second.gladys.fake.connectionStatus.message.en, /Read Batches/);
  await second.advance(REFUSED_RETRY_MS - 60000);
  assert.equal(scoped.calls.length, 1, 'a missing scope is never retried in a loop');

  const limited = fakeApi();
  limited.failNext = new RateLimitError(25 * 60 * 1000);
  const third = await start({ api: limited });
  await third.advance(20 * 60 * 1000);
  assert.equal(limited.calls.length, 1, 'Retry-After respected');
  await third.advance(5 * 60 * 1000);
  assert.ok(limited.calls.length > 1);
  limited.failNext = new NetworkError('ENOTFOUND');
  await third.advance(10 * 60 * 1000);
  assert.match(third.gladys.fake.connectionStatus.message.en, /does not answer/);
});

test('the state survives a restart: baselines and hydrometers, file mode 0600', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brewfather-'));
  const statePath = join(dir, 'state.json');
  const first = await start({ statePath });
  const devices = first.gladys.fake.devices;
  await first.gladys.fake.shutdown('SIGTERM');
  assert.equal(statSync(statePath).mode & 0o777, 0o600);
  const api = fakeApi(
    variant(([, pale]) => (pale.status = 'Conditioning')),
    {},
  );
  const second = await start({ statePath, devices, api });
  assert.deepEqual(
    second.gladys.fake.sceneEvents.map((e) => [e.key, e.data.batch_name]),
    [['batch_status_changed', 'Pale Ale']],
  );
  assert.equal(
    second.gladys.fake.discoveredDevices.length,
    2,
    'known hydrometers, without reading now',
  );
});
