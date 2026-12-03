import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import { parseBatch, parseReading, stepAt, abvOf, attenuationOf } from '../src/brewfather.js';
import {
  buildFermentationWidget,
  buildGravityWidget,
  buildStatusWidget,
  curveOf,
  badgeOf,
  summaryOf,
  detailsOf,
  MAX_POINTS,
} from '../src/widgets.js';
import { LANGUAGES } from '../src/i18n.js';
import { PALE_ALE, STOUT, READINGS, T0 } from './helpers/fixtures.js';

const TZ = 'Europe/Paris';
const STATES = ['ok', 'unknown', 'unconfigured', 'refused', 'scope', 'rate_limited', 'error'];
const entry = (raw, extra = {}) => {
  const batch = parseBatch(raw);
  const reading = READINGS[raw._id] ? parseReading(READINGS[raw._id]) : null;
  const { current, next } = stepAt(batch, T0);
  return {
    batch,
    reading,
    abv: abvOf(batch.og, reading?.sg ?? null),
    attenuation: attenuationOf(batch.og, reading?.sg ?? null),
    step: batch.status === 'Fermenting' ? current : null,
    next: batch.status === 'Fermenting' ? next : null,
    nextEvent: batch.events.find((e) => e.at > T0) ?? null,
    stable: false,
    silent: false,
    ...extra,
  };
};
const ENTRIES = [entry(PALE_ALE), entry(STOUT)];
const HOUR = 60 * 60 * 1000;
const READS = Array.from({ length: 500 }, (_, i) => ({
  time: T0 - (500 - i) * 15 * 60 * 1000,
  sg: 1.052 - i * 0.00008,
}));
const options = (language = 'en') => ({ language, units: 'metric', timezone: TZ, now: T0 });
const byType = (content, type) => content.components.filter((c) => c.type === type);

test('every content is rendered exactly as sent, in every language and state', () => {
  for (const language of LANGUAGES) {
    for (const units of ['metric', 'us']) {
      const content = buildFermentationWidget({
        entries: ENTRIES,
        connection: 'ok',
        lastSuccessAt: T0 - 60000,
        language,
        units,
        timezone: TZ,
        now: T0,
      });
      assert.deepEqual(validateWidgetContent(content), [], language);
    }
    const many = Array.from({ length: 11 }, () => entry(PALE_ALE));
    assert.deepEqual(
      validateWidgetContent(
        buildFermentationWidget({
          entries: many,
          connection: 'ok',
          lastSuccessAt: T0,
          language,
          timezone: TZ,
          now: T0,
        }),
      ),
      [],
    );
    assert.deepEqual(
      validateWidgetContent(
        buildGravityWidget({
          entry: ENTRIES[0],
          readings: READS,
          connection: 'ok',
          language,
          now: T0,
        }),
      ),
      [],
    );
    assert.deepEqual(
      validateWidgetContent(
        buildGravityWidget({
          entry: entry(STOUT, { reading: null, abv: null, attenuation: null }),
          readings: [],
          connection: 'ok',
          language,
          now: T0,
        }),
      ),
      [],
    );
    for (const connection of STATES) {
      assert.deepEqual(
        validateWidgetContent(
          buildFermentationWidget({
            entries: [],
            connection,
            lastSuccessAt: 0,
            language,
            timezone: TZ,
            now: T0,
          }),
        ),
        [],
      );
      assert.deepEqual(
        validateWidgetContent(buildGravityWidget({ entry: null, connection, language, now: T0 })),
        [],
      );
      assert.deepEqual(
        validateWidgetContent(
          buildStatusWidget({
            connection,
            fermenting: 1,
            conditioning: 1,
            requests: 450,
            allowance: 500,
            lastSuccessAt: T0 - HOUR,
            refreshMinutes: 10,
            pausedUntil: T0 + 600000,
            language,
            now: T0,
          }),
        ),
        [],
        `${language} ${connection}`,
      );
    }
  }
});

test('fermentation: a row per batch, badge, summary, details of the profile', () => {
  const content = buildFermentationWidget({
    entries: ENTRIES,
    connection: 'ok',
    lastSuccessAt: T0 - 60000,
    language: 'en',
    timezone: TZ,
    now: T0,
  });
  const [list] = byType(content, 'card-list');
  assert.deepEqual(
    list.items.map((item) => [item.title, item.subtitle, item.badge.text]),
    [
      ['#12 Pale Ale', '1.014 · 19.4 °C · 5 % ABV', 'Fermenting'],
      ['#11 Oatmeal Stout', '1.017 · 12.1 °C · 5.4 % ABV', 'Conditioning'],
    ],
  );
  const details = list.items[0].description.split('\n');
  assert.ok(details.includes('Original gravity: 1.052'), details.join(' | '));
  assert.ok(details.includes('Expected final gravity: 1.011'));
  assert.ok(details.includes('Attenuation: 73 %'));
  assert.ok(details.some((l) => l.startsWith('Step: Primary · 19 °C (until ')));
  assert.ok(details.some((l) => l.startsWith('Next reminder: Dry hop: Citra 50 g')));
  assert.ok(details.some((l) => l.startsWith('Hydrometer: iSpindel GREEN · 10 min ago')));
  assert.match(detailsOf(ENTRIES[1], options('fr')), /Densité initiale \(prévue\) : 1\.058/);
  assert.equal(badgeOf({ ...ENTRIES[0], stable: true }, 'de').text, 'Stabil');
  assert.equal(badgeOf({ ...ENTRIES[0], silent: true }, 'es').text, 'Sin lectura');
  assert.equal(
    summaryOf({ ...ENTRIES[0], reading: null }, options('fr')),
    'DI 1.052 · pas encore de relevé',
  );
  assert.equal(byType(content, 'button')[0].action.key, 'refresh');
});

test('gravity: the curve thinned to 300 points, the last kept; the tiles', () => {
  const points = curveOf(READS);
  assert.ok(points.length <= MAX_POINTS);
  assert.equal(points.at(-1).t, new Date(READS.at(-1).time).toISOString());
  const content = buildGravityWidget({
    entry: ENTRIES[0],
    readings: READS,
    connection: 'ok',
    language: 'en',
    now: T0,
  });
  assert.deepEqual(
    byType(content, 'value').map((tile) => [tile.label, tile.value]),
    [
      ['Gravity', '1.014'],
      ['Alcohol', 5],
      ['Attenuation', 73],
    ],
  );
  assert.equal(content.ttl_seconds, 600);
  assert.equal(byType(content, 'chart')[0].series[0].points.length, points.length);
});

test('status: batches, calls against the allowance, slow-down', () => {
  const content = buildStatusWidget({
    connection: 'ok',
    fermenting: 1,
    conditioning: 1,
    requests: 450,
    allowance: 500,
    lastSuccessAt: T0,
    refreshMinutes: 10,
    language: 'en',
    now: T0,
  });
  const [rows] = byType(content, 'status');
  assert.deepEqual(
    rows.items.map((r) => r.value),
    ['Connected', 'just now', 'every 10 min', '450 / 500'],
  );
  assert.equal(rows.items[3].color, 'warning');
});
