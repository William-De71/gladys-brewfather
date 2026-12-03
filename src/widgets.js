// -----------------------------------------------------------------------------
// Dashboard widgets, built from the last readings (no request to Brewfather,
// except the gravity curve, read at most once per 10 minutes per batch).
//
//   - fermentation: the Fermenting and Conditioning batches as a list —
//                   gravity, temperature, ABV, a badge (fermenting, stable,
//                   conditioning, no reading), the details on tap (OG,
//                   expected FG, attenuation, profile step, next step, next
//                   event, hydrometer) — and "Refresh";
//   - gravity:      the gravity curve of one batch (the one of the hydrometer
//                   chosen in the settings, else the first fermenting one),
//                   with its gravity, ABV and attenuation now;
//   - status:       the connection to the API, the batches followed, the
//                   calls of the last hour against the allowance, "Refresh".
//
// The content stays within the budget of the core (8 components, 1 focal,
// 2 texts, 1 status, 4 buttons) and every text exists in the four languages
// (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { formatGravity, DAY_MS } from './brewfather.js';
import { stepText } from './device.js';
import { t, ago, formatNumber } from './i18n.js';

const WIDGETS = { FERMENTATION: 'fermentation', GRAVITY: 'gravity', STATUS: 'status' };
const WIDGET_ACTIONS = { REFRESH: 'refresh' };
// A list card holds 8 rows at most; a chart series 300 points.
const MAX_ITEMS = 8;
const MAX_POINTS = 300;
const TTL_SECONDS = 60;
const GRAVITY_TTL_SECONDS = 600;

const isFahrenheit = (units) => units === 'us' || units === 'imperial';

/**
 * @description A temperature in the unit of the user: "19.5 °C", "67.1 °F".
 * @param {number|null} celsius - The temperature.
 * @param {string} units - metric or us.
 * @param {string} language - The language.
 * @returns {string} The text ("—" when unknown).
 */
function formatTemperature(celsius, units, language) {
  if (celsius === null || celsius === undefined) return '—';
  if (isFahrenheit(units)) return `${formatNumber((celsius * 9) / 5 + 32, language)} °F`;
  return `${formatNumber(celsius, language)} °C`;
}

/**
 * @description A date as the user reads it: "Tue 8 Dec, 14:00".
 * @param {number|null} ms - The instant.
 * @param {object} options - `{ language, timezone }`.
 * @returns {string} The text.
 */
function formatDate(ms, { language, timezone }) {
  if (!ms) return '—';
  const locale = ['en', 'fr', 'de', 'es'].includes(language) ? language : 'en';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(ms);
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * @description The title of a batch: "#12 Pale Ale".
 * @param {object} batch - A parsed batch.
 * @returns {string} The title.
 */
const titleOf = (batch) =>
  `${batch.number === null ? '' : `#${batch.number} `}${batch.name}`.slice(0, 60);

/**
 * @description The badge of a batch.
 * @param {object} entry - `{ batch, reading, stable, silent }`.
 * @param {string} language - The language.
 * @returns {{text: string, color: string}} The badge.
 */
function badgeOf(entry, language) {
  if (entry.silent) return { text: t('badgeSilent', language), color: WIDGET_COLORS.WARNING };
  if (entry.batch.status === 'Fermenting' && entry.stable) {
    return { text: t('badgeStable', language), color: WIDGET_COLORS.SUCCESS };
  }
  if (entry.batch.status === 'Fermenting') {
    return { text: t('badgeFermenting', language), color: WIDGET_COLORS.INFO };
  }
  return { text: t(`status_${entry.batch.status}`, language), color: WIDGET_COLORS.NEUTRAL };
}

/**
 * @description The one-line summary of a batch: "1.012 · 19.8 °C · 5.1 % ABV".
 * @param {object} entry - `{ batch, reading, abv }`.
 * @param {object} options - `{ language, units }`.
 * @returns {string} The summary.
 */
function summaryOf(entry, { language, units }) {
  if (!entry.reading) {
    return t('summaryNoReading', language, { og: formatGravity(entry.batch.og) });
  }
  const parts = [formatGravity(entry.reading.sg)];
  if (entry.reading.temp !== null)
    parts.push(formatTemperature(entry.reading.temp, units, language));
  if (entry.abv !== null)
    parts.push(t('abvShort', language, { n: formatNumber(entry.abv, language) }));
  return parts.join(' · ');
}

/**
 * @description The details of a batch, shown when its row is tapped.
 * @param {object} entry - `{ batch, reading, abv, attenuation, step, next, nextEvent, hydrometer }`.
 * @param {object} options - `{ language, units, timezone, now }`.
 * @returns {string} One fact per line.
 */
function detailsOf(entry, options) {
  const { language, units, now } = options;
  const { batch } = entry;
  const lines = [];
  const separator = language === 'fr' ? ' : ' : ': ';
  const line = (key, value) => {
    if (value === null || value === undefined || value === '') return;
    lines.push(`${t(key, language)}${separator}${value}`);
  };
  line('detailStyle', batch.style ?? batch.recipe);
  line('detailStatus', t(`status_${batch.status}`, language));
  line(
    batch.ogMeasured ? 'detailOg' : 'detailOgEstimated',
    batch.og === null ? null : formatGravity(batch.og),
  );
  line('detailFgExpected', batch.estimatedFg === null ? null : formatGravity(batch.estimatedFg));
  if (entry.attenuation !== null) line('detailAttenuation', `${entry.attenuation} %`);
  if (batch.fermentationStart) {
    line(
      'detailDays',
      t('days', language, { n: Math.max(0, Math.floor((now - batch.fermentationStart) / DAY_MS)) }),
    );
  }
  if (entry.step) {
    const until = entry.step.endAt
      ? ` (${t('until', language, { when: formatDate(entry.step.endAt, options) })})`
      : '';
    line('detailStep', `${stepText(entry.step, language)}${until}`);
  }
  if (entry.next) {
    line(
      'detailNextStep',
      `${stepText(entry.next, language)} — ${formatDate(entry.next.startAt, options)}`,
    );
  }
  if (entry.nextEvent)
    line(
      'detailNextEvent',
      `${entry.nextEvent.title} — ${formatDate(entry.nextEvent.at, options)}`,
    );
  if (entry.reading) {
    line(
      'detailHydrometer',
      `${entry.reading.sourceType}${entry.reading.deviceId ? ` ${entry.reading.deviceId}` : ''} · ${ago(entry.reading.time, now, language)}`,
    );
    if (entry.reading.temp !== null)
      line('detailTemperature', formatTemperature(entry.reading.temp, units, language));
    if (entry.reading.battery !== null)
      line('detailBattery', formatNumber(entry.reading.battery, language));
    if (entry.reading.pressure !== null)
      line('detailPressure', formatNumber(entry.reading.pressure, language));
    if (entry.reading.ph !== null) line('detailPh', formatNumber(entry.reading.ph, language));
  }
  return lines.join('\n');
}

/**
 * @description The fermentation widget.
 * @param {object} options - Options.
 * @param {object[]} options.entries - The active batches (see detailsOf).
 * @param {string} options.connection - ok, unconfigured, refused, scope, rate_limited, error, unknown.
 * @param {number} options.lastSuccessAt - Last successful reading (ms, 0: never).
 * @param {string} options.language - The language.
 * @param {string} [options.units] - metric or us.
 * @param {string} options.timezone - IANA timezone.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildFermentationWidget({
  entries,
  connection,
  lastSuccessAt,
  language,
  units = 'metric',
  timezone,
  now,
}) {
  const options = { language, units, timezone, now };
  const components = [];
  if (lastSuccessAt) {
    const hidden = Math.max(0, entries.length - MAX_ITEMS);
    components.push({
      type: 'text',
      variant: 'caption',
      text:
        hidden > 0
          ? t('captionUpdatedHidden', language, {
              ago: ago(lastSuccessAt, now, language),
              n: hidden,
            })
          : t('captionUpdated', language, { ago: ago(lastSuccessAt, now, language) }),
    });
  }
  if (entries.length > 0) {
    components.push({
      type: 'card-list',
      display: 'list',
      items: entries.slice(0, MAX_ITEMS).map((entry) => ({
        title: titleOf(entry.batch),
        subtitle: summaryOf(entry, options),
        badge: badgeOf(entry, language),
        description: detailsOf(entry, options),
      })),
    });
  } else {
    const key = connection === 'ok' ? 'emptyBatches' : `connection_${connection}_hint`;
    components.push({ type: 'text', variant: 'body', text: t(key, language) });
  }
  components.push({
    type: 'button',
    label: t('buttonRefresh', language),
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.REFRESH },
  });
  return { ttl_seconds: TTL_SECONDS, components };
}

/**
 * @description Thin a gravity curve to the 300 points of a chart (the last
 * point always kept).
 * @param {Array<{time: number, sg: number|null}>} readings - The readings.
 * @returns {Array<{t: string, v: number}>} The points.
 */
function curveOf(readings) {
  const points = readings
    .filter((reading) => reading.sg !== null && reading.sg !== undefined)
    .sort((a, b) => a.time - b.time);
  const step = Math.max(1, Math.ceil(points.length / MAX_POINTS));
  const kept = points.filter((_, index) => index % step === 0);
  if (points.length && kept.at(-1) !== points.at(-1)) kept.push(points.at(-1));
  return kept.slice(-MAX_POINTS).map((point) => ({
    t: new Date(point.time).toISOString(),
    v: Math.round(point.sg * 10000) / 10000,
  }));
}

/**
 * @description The gravity widget.
 * @param {object} options - Options.
 * @param {object|null} options.entry - The batch shown (see detailsOf), null: none.
 * @param {Array<{time: number, sg: number|null}>} options.readings - Its readings.
 * @param {string} options.connection - The connection state.
 * @param {string} options.language - The language.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildGravityWidget({ entry, readings = [], connection, language, now }) {
  if (!entry) {
    const key = connection === 'ok' ? 'emptyFermenting' : `connection_${connection}_hint`;
    return {
      ttl_seconds: TTL_SECONDS,
      components: [{ type: 'text', variant: 'body', text: t(key, language) }],
    };
  }
  const components = [
    {
      type: 'text',
      variant: 'caption',
      text: t('gravityCaption', language, {
        batch: titleOf(entry.batch),
        when: entry.reading ? ago(entry.reading.time, now, language) : t('never', language),
      }).slice(0, 120),
    },
    {
      type: 'value',
      value: entry.reading?.sg === null || !entry.reading ? '—' : formatGravity(entry.reading.sg),
      label: t('tileGravity', language),
      icon: 'droplet',
      color: entry.stable ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.PRIMARY,
    },
    {
      type: 'value',
      value: entry.abv === null ? '—' : entry.abv,
      ...(entry.abv === null ? {} : { unit: '%' }),
      label: t('tileAbv', language),
      icon: 'percent',
    },
    {
      type: 'value',
      value: entry.attenuation === null ? '—' : entry.attenuation,
      ...(entry.attenuation === null ? {} : { unit: '%' }),
      label: t('tileAttenuation', language),
      icon: 'trending-down',
    },
  ];
  const points = curveOf(readings);
  if (points.length > 0) {
    components.push({
      type: 'chart',
      chart_type: 'line',
      title: t('chartTitle', language),
      series: [{ name: t('chartSeries', language), points }],
    });
  } else {
    components.push({ type: 'text', variant: 'body', text: t('emptyCurve', language) });
  }
  return { ttl_seconds: GRAVITY_TTL_SECONDS, components };
}

const CONNECTION_COLOR = {
  ok: WIDGET_COLORS.SUCCESS,
  unconfigured: WIDGET_COLORS.WARNING,
  refused: WIDGET_COLORS.DANGER,
  scope: WIDGET_COLORS.DANGER,
  rate_limited: WIDGET_COLORS.WARNING,
  error: WIDGET_COLORS.DANGER,
  unknown: WIDGET_COLORS.NEUTRAL,
};

/**
 * @description The connection widget.
 * @param {object} options - Options.
 * @param {string} options.connection - The connection state.
 * @param {number} options.fermenting - Batches fermenting.
 * @param {number} options.conditioning - Batches conditioning.
 * @param {number} options.requests - Calls of the last hour.
 * @param {number} options.allowance - Calls allowed per hour.
 * @param {number} options.lastSuccessAt - Last successful reading (ms, 0: never).
 * @param {number} options.refreshMinutes - The reading interval.
 * @param {number} [options.pausedUntil] - End of a slow-down (ms, 0: none).
 * @param {string} options.language - The language.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildStatusWidget({
  connection,
  fermenting,
  conditioning,
  requests,
  allowance,
  lastSuccessAt,
  refreshMinutes,
  pausedUntil = 0,
  language,
  now,
}) {
  const components = [
    {
      type: 'value',
      value: fermenting,
      label: t('tileFermenting', language),
      icon: 'activity',
      color: fermenting > 0 ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
    },
    {
      type: 'value',
      value: conditioning,
      label: t('tileConditioning', language),
      icon: 'package',
    },
  ];
  const rows = [
    {
      label: t('rowConnection', language),
      value: t(`connection_${connection}`, language),
      color: CONNECTION_COLOR[connection] ?? WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowLastReading', language),
      value: ago(lastSuccessAt, now, language),
      color: WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowInterval', language),
      value: t('everyMinutes', language, { n: refreshMinutes }),
      color: WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowCalls', language),
      value: `${requests} / ${allowance}`,
      color: requests > allowance * 0.8 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
    },
  ];
  if (pausedUntil > now) {
    rows.push({
      label: t('rowPaused', language),
      value: t('inMinutes', language, { n: Math.ceil((pausedUntil - now) / 60000) }),
      color: WIDGET_COLORS.WARNING,
    });
  }
  components.push({ type: 'status', items: rows });
  if (connection !== 'ok' && connection !== 'unknown') {
    components.push({
      type: 'text',
      variant: 'body',
      text: t(`connection_${connection}_hint`, language),
    });
  }
  components.push({
    type: 'button',
    label: t('buttonRefresh', language),
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.REFRESH },
  });
  return { ttl_seconds: TTL_SECONDS, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  MAX_ITEMS,
  MAX_POINTS,
  formatTemperature,
  formatDate,
  titleOf,
  badgeOf,
  summaryOf,
  detailsOf,
  curveOf,
  buildFermentationWidget,
  buildGravityWidget,
  buildStatusWidget,
};
