// The HTTP client on a fake fetch: Basic user id / key, errors, Retry-After,
// paging, ids checked before a URL, spacing. Never the network.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  API_URL,
  MIN_INTERVAL_MS,
  PAGE_SIZE,
  KeyError,
  ScopeError,
  RateLimitError,
  ApiError,
  NetworkError,
  retryAfterMs,
} from '../src/brewfather-api.js';
import { apiWithFetch, BATCHES } from './helpers/fixtures.js';

test('reads the batches with Basic userid:apikey, the fields it needs, newest first', async () => {
  const { api, fetch } = apiWithFetch(() => ({ body: BATCHES }));
  api.setCredentials(' xyz123 ', 'the-key');
  const batches = await api.getBatches();
  assert.equal(batches.length, 4);
  const [request] = fetch.requests;
  const url = new URL(request.url);
  assert.equal(`${url.origin}${url.pathname}`, `${API_URL}/batches`);
  assert.equal(url.searchParams.get('order_by_direction'), 'desc');
  assert.match(url.searchParams.get('include'), /recipe\.fermentation/);
  assert.equal(
    request.headers.Authorization,
    `Basic ${Buffer.from('xyz123:the-key').toString('base64')}`,
  );
});

test('paging with start_after when a page is full', async () => {
  const page = (n) =>
    Array.from({ length: n }, (_, i) => ({ _id: `b${n}x${i}`, status: 'Completed' }));
  const { api, fetch } = apiWithFetch((url, init, n) => ({
    body: n === 1 ? page(PAGE_SIZE) : page(3),
  }));
  api.setCredentials('u', 'k');
  const batches = await api.getBatches({ pages: 3 });
  assert.equal(batches.length, PAGE_SIZE + 3);
  assert.equal(
    new URL(fetch.requests[1].url).searchParams.get('start_after'),
    `b${PAGE_SIZE}x${PAGE_SIZE - 1}`,
  );
  assert.equal(fetch.requests.length, 2, 'a short page ends the list');
});

test('no credentials: nothing is sent', async () => {
  const { api, fetch } = apiWithFetch(() => ({ body: [] }));
  api.setCredentials('u', '');
  await assert.rejects(
    api.getBatches(),
    (err) => err instanceof KeyError && err.reason === 'MISSING',
  );
  assert.equal(fetch.requests.length, 0);
});

test('401 -> KeyError, 403 -> ScopeError, 429 -> Retry-After, 5xx, network', async () => {
  const answers = [
    { status: 401, body: 'Unauthorized' },
    { status: 403, body: 'Forbidden' },
    { status: 429, headers: { 'retry-after': '120' } },
    { status: 500, body: 'Oops' },
  ];
  const { api } = apiWithFetch((url, init, n) => answers[n - 1]);
  api.setCredentials('u', 'k');
  await assert.rejects(
    api.getBatches(),
    (err) => err instanceof KeyError && err.reason === 'REFUSED',
  );
  await assert.rejects(
    api.getBatches(),
    (err) => err instanceof ScopeError && err.scope === 'batches.read',
  );
  await assert.rejects(
    api.getBatches(),
    (err) => err instanceof RateLimitError && err.retryAfterMs === 120000,
  );
  await assert.rejects(api.getBatches(), (err) => err instanceof ApiError && err.status === 500);
  const broken = apiWithFetch(() => {
    throw Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNRESET' } });
  });
  broken.api.setCredentials('u', 'k');
  await assert.rejects(broken.api.getBatches(), NetworkError);
  assert.equal(retryAfterMs(null, 0), 10 * 60 * 1000);
  assert.equal(retryAfterMs(new Date(60_000).toUTCString(), 0), 60_000);
});

test('the key never appears in an error', async () => {
  const { api } = apiWithFetch(() => ({ status: 500, body: 'error' }));
  api.setCredentials('u', 'super-secret-key');
  const err = await api.getBatches().catch((e) => e);
  assert.doesNotMatch(`${err.message} ${err.stack}`, /super-secret-key|c3VwZXI/);
});

test('last reading: 404 is "none yet"; readings; status PATCH with its scope', async () => {
  const answers = [
    { status: 404 },
    { body: { sg: 1.01, time: 1 } },
    { body: [{ sg: 1.02, time: 1 }, null] },
    { status: 200, body: 'Updated' },
    { status: 403, body: 'Forbidden' },
  ];
  const { api, fetch } = apiWithFetch((url, init, n) => answers[n - 1]);
  api.setCredentials('u', 'k');
  assert.equal(await api.getLastReading('abc'), null);
  assert.deepEqual(await api.getLastReading('abc'), { sg: 1.01, time: 1 });
  assert.equal((await api.getReadings('abc')).length, 1);
  await api.setStatus('abc', 'Conditioning');
  const patch = fetch.requests[3];
  assert.equal(patch.method, 'PATCH');
  assert.equal(patch.url, `${API_URL}/batches/abc`);
  assert.deepEqual(JSON.parse(patch.body), { status: 'Conditioning' });
  await assert.rejects(api.setStatus('abc', 'Completed'), (err) => err.scope === 'batches.write');
  await assert.rejects(api.getLastReading('../x'), ApiError);
  assert.equal(fetch.requests.length, 5, 'an odd id never reaches a URL');
});

test('requests are spaced, one at a time, and counted', async () => {
  const { api, clock } = apiWithFetch(() => ({ body: [] }));
  api.setCredentials('u', 'k');
  await Promise.all([api.getBatches(), api.getBatches(), api.getBatches()]);
  assert.deepEqual(clock.slept, [MIN_INTERVAL_MS, MIN_INTERVAL_MS]);
  assert.equal(api.requestsLastHour(), 3);
});
