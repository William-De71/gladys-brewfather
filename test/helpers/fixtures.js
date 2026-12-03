// -----------------------------------------------------------------------------
// Made-up Brewfather answers, shaped like the official API v2 documentation
// (https://docs.brewfather.app/api and /api/types: Batch Object, Reading
// Object, Fermentation Step Object, Batch Event Object). Never a real account.
// -----------------------------------------------------------------------------

import { createBrewfatherApi } from '../../src/brewfather-api.js';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse('2026-12-03T17:00:00Z');
const START = T0 - 4 * DAY - 6 * 60 * 60 * 1000;

const PALE_ALE = {
  _id: 'bAtCh12PaleAle',
  name: 'Pale Ale',
  batchNo: 12,
  status: 'Fermenting',
  brewer: 'William',
  brewDate: START - DAY,
  fermentationStartDate: START,
  measuredOg: 1.052,
  estimatedOg: 1.05,
  estimatedFg: 1.011,
  recipe: {
    name: 'Citra Pale Ale',
    style: { name: 'American Pale Ale' },
    fermentation: {
      name: 'Ale',
      steps: [
        { name: 'Primary', type: 'Primary', stepTemp: 19, stepTime: 7, ramp: null },
        { name: 'Diacetyl rest', type: 'Primary', stepTemp: 21, stepTime: 2, ramp: 0 },
        { name: 'Cold crash', type: 'Cold Crash', stepTemp: 2, stepTime: 3, ramp: 1 },
      ],
    },
  },
  events: [
    {
      active: true,
      eventType: 'event-batch-dry-hop',
      title: 'Dry hop: Citra 50 g',
      time: T0 + 2 * DAY,
      notifyTime: T0 + 2 * DAY,
    },
    { active: false, eventType: 'event-batch-general', title: 'Old', time: T0 - DAY },
  ],
};

const STOUT = {
  _id: 'bAtCh11Stout',
  name: 'Oatmeal Stout',
  batchNo: 11,
  status: 'Conditioning',
  brewDate: T0 - 30 * DAY,
  fermentationStartDate: T0 - 29 * DAY,
  measuredOg: null,
  estimatedOg: 1.058,
  estimatedFg: 1.016,
  recipe: { name: 'Oatmeal Stout', fermentation: { steps: [] } },
  events: [],
};

const DONE = {
  _id: 'bAtCh10Ipa',
  name: 'West Coast IPA',
  batchNo: 10,
  status: 'Completed',
  measuredOg: 1.064,
  measuredFg: 1.01,
};

const PLANNED = { _id: 'bAtCh13Saison', name: 'Saison', batchNo: 13, status: 'Planning' };

const BATCHES = [PLANNED, PALE_ALE, STOUT, DONE];

const READINGS = {
  [PALE_ALE._id]: {
    battery: 4.08,
    id: 'GREEN',
    rssi: -75,
    temp: 19.4,
    type: 'iSpindel',
    sg: 1.014,
    angle: 32.8,
    time: T0 - 10 * 60 * 1000,
  },
  [STOUT._id]: {
    id: 'BLACK',
    temp: 12.1,
    type: 'Tilt',
    sg: 1.017,
    time: T0 - 25 * 60 * 1000,
  },
};

/**
 * @description A deep copy of the batches, changed by a function.
 * @param {Function} [change] - `([planned, paleAle, stout, done]) => void`.
 * @returns {object[]} The copy.
 */
function variant(change = () => {}) {
  const copy = JSON.parse(JSON.stringify(BATCHES));
  change(copy);
  return copy;
}

/**
 * @description A fake Brewfather API (no network).
 * @param {object[]} [batches] - The batches.
 * @param {object} [readings] - Batch id -> last reading.
 * @returns {object} The fake API.
 */
function fakeApi(batches = BATCHES, readings = READINGS) {
  const fake = {
    batches: JSON.parse(JSON.stringify(batches)),
    readings: JSON.parse(JSON.stringify(readings)),
    // Batch id -> every reading (the curve).
    history: {},
    calls: [],
    statuses: [],
    credentials: null,
    failNext: null,
    setCredentials(userId, key) {
      fake.credentials = userId && key ? { userId, key } : null;
    },
    hasCredentials: () => fake.credentials !== null,
    async getBatches() {
      fake.calls.push('getBatches');
      fake.throwIfAsked();
      return JSON.parse(JSON.stringify(fake.batches));
    },
    async getLastReading(id) {
      fake.calls.push(`getLastReading:${id}`);
      fake.throwIfAsked();
      return fake.readings[id] ? { ...fake.readings[id] } : null;
    },
    async getReadings(id) {
      fake.calls.push(`getReadings:${id}`);
      fake.throwIfAsked();
      return JSON.parse(JSON.stringify(fake.history[id] ?? []));
    },
    async setStatus(id, status) {
      fake.calls.push('setStatus');
      fake.throwIfAsked();
      fake.statuses.push({ id, status });
    },
    requestsLastHour: () => fake.calls.length,
    throwIfAsked() {
      if (fake.failNext) {
        const error = fake.failNext;
        fake.failNext = null;
        throw error;
      }
    },
  };
  return fake;
}

/**
 * @description A fake `fetch` answering from a handler.
 * @param {Function} handler - `(url, init, n) => { status, body, headers }`.
 * @returns {Function & { requests: object[] }} The fetch.
 */
function fakeFetch(handler) {
  const requests = [];
  const impl = async (url, init = {}) => {
    requests.push({ url, ...init });
    const answer = await handler(url, init, requests.length);
    const text =
      answer.body === undefined
        ? ''
        : typeof answer.body === 'string'
          ? answer.body
          : JSON.stringify(answer.body);
    const headers = new Map(Object.entries(answer.headers ?? {}));
    return {
      status: answer.status ?? 200,
      headers: { get: (name) => headers.get(name.toLowerCase()) ?? null },
      text: async () => text,
    };
  };
  impl.requests = requests;
  return impl;
}

/**
 * @description A real API client on a fake fetch and a fake clock.
 * @param {Function} handler - The fetch handler.
 * @returns {{ api: object, fetch: Function, clock: object }} The client.
 */
function apiWithFetch(handler) {
  const clock = { now: 1_800_000_000_000, slept: [] };
  const fetchImpl = fakeFetch(handler);
  const api = createBrewfatherApi({
    fetchImpl,
    now: () => clock.now,
    sleep: async (ms) => {
      clock.slept.push(ms);
      clock.now += ms;
    },
  });
  return { api, fetch: fetchImpl, clock };
}

// Ids of the fake Gladys (selector "test-integration").
const fakeGladys = {
  externalIds: (type, id) => {
    const device = `ext:test-integration:${type}:${id}`;
    return { device, feature: (key) => `${device}:${key}` };
  },
};

export {
  DAY,
  T0,
  START,
  PALE_ALE,
  STOUT,
  DONE,
  PLANNED,
  BATCHES,
  READINGS,
  variant,
  fakeApi,
  fakeFetch,
  apiWithFetch,
  fakeGladys,
};
