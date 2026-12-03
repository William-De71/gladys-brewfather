// -----------------------------------------------------------------------------
// The Brewfather integration: every handler, registered on a Gladys client.
//
//   - at the chosen interval (5 to 30 minutes), on the integration's own
//     clock: one request lists the 50 most recent batches (status, gravities,
//     fermentation profile, events), then one request per Fermenting or
//     Conditioning batch reads its last reading. Far below the 500 calls an
//     hour Brewfather allows (the status widget counts them);
//   - one Gladys device per hydrometer (device.js) seen in the last reading
//     of an active batch, kept from one brew to the next; only the changed
//     states are published (publishChangedStates, 30-minute heartbeat);
//   - the gravity of each batch is kept in /data (7 days) for the
//     "fermentation stable" trigger; the gravity curve widget reads every
//     reading of one batch, at most once per 10 minutes;
//   - scene triggers on transitions (events.js), two scene actions, three
//     widgets (widgets.js), one configuration button ("Test the connection").
//
// Transport: cloud (Brewfather API). index.js only creates the SDK client;
// the tests drive this module with the fake Gladys of the SDK and a fake API.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import {
  parseBatches,
  parseReading,
  stepAt,
  isStable,
  abvOf,
  attenuationOf,
  STATUSES,
  ACTIVE_STATUSES,
} from './brewfather.js';
import {
  createBrewfatherApi,
  KeyError,
  ScopeError,
  RateLimitError,
  ApiError,
  HOURLY_ALLOWANCE,
} from './brewfather-api.js';
import {
  buildDevice,
  buildStates,
  idsOf,
  deviceName,
  discoverySignature,
  FEATURE_KEYS,
} from './device.js';
import { TRIGGERS, SCENE_ACTIONS, detectBatchEvents, detectHydrometerEvents } from './events.js';
import {
  WIDGETS,
  WIDGET_ACTIONS,
  buildFermentationWidget,
  buildGravityWidget,
  buildStatusWidget,
} from './widgets.js';
import { createState, DEFAULT_PATH } from './state.js';
import { t, all, isLanguage } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
// The clock: the due reading is checked this often.
const TICK_MS = 30 * 1000;
// Active batches whose last reading is read at each reading, at most.
const MAX_ACTIVE = 10;
// A status Gladys set never fires the trigger within this delay.
const EXPECTED_MS = 30 * 60 * 1000;
// A refresh button or action reads again only past this delay.
const MIN_MANUAL_GAP_MS = 60 * 1000;
// A refused key is tried again this often (or as soon as it changes).
const REFUSED_RETRY_MS = 60 * 60 * 1000;
// The readings of a batch for the curve are kept this long.
const CURVE_CACHE_MS = 10 * 60 * 1000;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {object} [options.api] - A Brewfather API client (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {string|null} [options.statePath] - File of the state (null: memory).
 * @param {number} [options.tickMs] - Clock period, 0 for none (tests).
 * @param {string} [options.timezone] - IANA timezone (dates, language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    api = createBrewfatherApi(),
    now = () => Date.now(),
    statePath = DEFAULT_PATH,
    tickMs = TICK_MS,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  const state = createState({ path: statePath, logger });
  let config = normalizeConfig({});
  let language = null;
  let batches = [];
  // batch id -> parsed last reading (null: none).
  let readings = new Map();
  // hydrometer key -> model { key, sourceType, deviceId, reading, batch, abv, step }.
  let hydrometers = new Map();
  let lastDiscovery = null;
  let connection = 'unknown';
  let connectionDetail = null;
  let lastSuccessAt = 0;
  let lastAttemptAt = 0;
  let nextPollAt = 0;
  let pausedUntil = 0;
  let lastStatus = null;
  let polling = null;
  let timer = null;
  let running = Promise.resolve();
  // batch id -> { status, until } — statuses Gladys set.
  const expected = new Map();
  // batch id -> { at, readings } — the readings of the curve widget.
  const curves = new Map();
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const intervalMs = () => config.refreshMinutes * 60 * 1000;
  const active = () => batches.filter((batch) => ACTIVE_STATUSES.includes(batch.status));
  const models = () => [...hydrometers.values()];
  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const externalIdOf = (key) => idsOf(gladys, key).device;
  const byExternalId = (externalId) =>
    models().find((model) => externalIdOf(model.key) === externalId) ?? null;
  const hydrometerOf = (batch) => models().find((model) => model.batch?.id === batch.id) ?? null;

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer every hydrometer on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const list = models();
    const signature = discoverySignature(gladys, list, textLanguage());
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(
        list.map((model) => buildDevice(gladys, model, textLanguage())),
      );
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /**
   * @description Publish the changed states of the hydrometers the user created.
   * @param {object[]} list - Hydrometer models.
   */
  async function publishStates(list) {
    if (!gladys.connected) return;
    const created = createdIds();
    const states = list
      .filter((model) => created.has(externalIdOf(model.key)))
      .flatMap((model) => buildStates(gladys, model, textLanguage()));
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /** @description Ask Gladys to fetch the widgets again (10 s apart at least). */
  function refreshWidgets() {
    if (!gladys.connected) return;
    Object.values(WIDGETS).forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /**
   * @description The message of the current connection state.
   * @returns {{connected: boolean, message: object}|null} The status (null: unknown yet).
   */
  function statusMessage() {
    if (connection === 'unconfigured') {
      return { connected: false, message: all('statusUnconfigured') };
    }
    if (connection === 'refused') return { connected: false, message: all('statusRefused') };
    if (connection === 'scope') return { connected: false, message: all('statusScope') };
    if (connection === 'rate_limited') {
      return {
        connected: true,
        message: all('statusRateLimited', {
          n: Math.max(1, Math.ceil((pausedUntil - now()) / 60000)),
        }),
      };
    }
    if (connection === 'error') {
      return {
        connected: false,
        message: all('statusError', { error: connectionDetail ?? 'network' }),
      };
    }
    if (connection === 'ok') {
      return {
        connected: true,
        message: all('statusOk', {
          fermenting: batches.filter((b) => b.status === 'Fermenting').length,
          conditioning: batches.filter((b) => b.status === 'Conditioning').length,
          hydrometers: hydrometers.size,
          minutes: config.refreshMinutes,
        }),
      };
    }
    return null;
  }

  /** @description Show the state of the connection in the Configuration screen. */
  async function reportStatus() {
    const status = statusMessage();
    if (!status) return;
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event; a refusal is logged, never thrown.
   * @param {string} key - The trigger.
   * @param {object} data - Its data.
   */
  async function fire(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Readings -----------------------------------------------------------------

  /**
   * @description What the widgets and the triggers know of a batch.
   * @param {object} batch - A parsed batch.
   * @returns {object} The entry.
   */
  function entryOf(batch) {
    const reading = readings.get(batch.id) ?? null;
    const sg = reading?.sg ?? null;
    const { current, next } = stepAt(batch, now());
    const hydrometer = reading?.sensor ? state.hydrometer(reading.sensor) : null;
    return {
      batch,
      reading,
      abv: abvOf(batch.og, sg),
      attenuation: attenuationOf(batch.og, sg),
      step: batch.status === 'Fermenting' ? current : null,
      next: batch.status === 'Fermenting' ? next : null,
      nextEvent: batch.events.find((event) => event.at > now()) ?? null,
      stable:
        batch.status === 'Fermenting' &&
        isStable(state.history(batch.id), now(), config.stableHours),
      silent: Boolean(hydrometer?.silent),
    };
  }

  /**
   * @description Whether Gladys set this status of a batch.
   * @param {string} id - The batch.
   * @param {string} status - The status.
   * @returns {boolean} Set by Gladys.
   */
  function isExpected(id, status) {
    const entry = expected.get(id);
    if (!entry) return false;
    if (now() >= entry.until) {
      expected.delete(id);
      return false;
    }
    return entry.status === status;
  }

  /**
   * @description Take a new reading in: batches, last readings, hydrometers,
   * scene events, snapshots.
   * @param {object[]} rawBatches - The answer of the batch list.
   * @param {Map<string, object|null>} rawReadings - Batch id -> raw last reading.
   */
  async function ingest(rawBatches, rawReadings) {
    batches = parseBatches(rawBatches);
    readings = new Map(
      [...rawReadings.entries()].map(([id, raw]) => [id, raw ? parseReading(raw) : null]),
    );
    const events = [];
    const created = createdIds();

    for (const [id, reading] of readings) {
      if (reading) state.addReading(id, reading, now());
    }

    // The hydrometers: those of the active batches now, and those seen before.
    const next = new Map();
    for (const key of state.hydrometerKeys()) {
      const known = state.hydrometer(key);
      if (known?.sourceType && known?.deviceId) {
        next.set(key, { key, sourceType: known.sourceType, deviceId: known.deviceId });
      }
    }
    for (const batch of active()) {
      const reading = readings.get(batch.id);
      if (!reading?.sensor) continue;
      const current = next.get(reading.sensor);
      // Two batches on one hydrometer: the most recent reading wins.
      if (current?.reading && current.reading.time >= reading.time) continue;
      next.set(reading.sensor, {
        key: reading.sensor,
        sourceType: reading.sourceType,
        deviceId: reading.deviceId,
        reading,
        batch,
      });
    }
    for (const model of next.values()) {
      const entry = model.batch ? entryOf(model.batch) : null;
      model.reading = model.reading ?? null;
      model.batch = model.batch ?? null;
      model.abv = entry?.abv ?? null;
      model.step = entry?.step ?? null;
      const device = externalIdOf(model.key);
      const result = detectHydrometerEvents(state.hydrometer(model.key)?.snapshot ?? null, model, {
        now: now(),
        silentHours: config.silentHours,
        device,
        name: deviceName(model),
      });
      state.setHydrometer(model.key, {
        sourceType: model.sourceType,
        deviceId: model.deviceId,
        silent: result.snapshot.silent,
        snapshot: result.snapshot,
      });
      if (created.has(device)) events.push(...result.events);
    }
    hydrometers = next;

    for (const batch of batches) {
      const entry = entryOf(batch);
      const hydrometer = hydrometerOf(batch);
      const result = detectBatchEvents(state.batch(batch.id), batch, {
        now: now(),
        step: entry.step,
        stable: entry.stable,
        device: hydrometer ? externalIdOf(hydrometer.key) : '',
        gravity: entry.reading?.sg ?? null,
        abv: entry.abv,
        attenuation: entry.attenuation,
        isExpected: (status) => isExpected(batch.id, status),
      });
      state.setBatch(batch.id, result.snapshot);
      events.push(...result.events);
    }
    // An empty answer never wipes the trigger baselines.
    if (batches.length > 0) state.keepBatches(batches.map((batch) => batch.id));
    state.save();
    for (const event of events) await fire(event.key, event.data);
  }

  /**
   * @description Read the batches and the last reading of the active ones.
   * @param {string} reason - timer, manual, scan, connected.
   * @returns {Promise<boolean>} The reading worked.
   */
  function poll(reason = 'timer') {
    if (polling) return polling;
    polling = (async () => {
      lastAttemptAt = now();
      nextPollAt = now() + intervalMs();
      if (!api.hasCredentials()) {
        connection = 'unconfigured';
        await reportStatus();
        refreshWidgets();
        return false;
      }
      try {
        const rawBatches = await api.getBatches();
        const rawReadings = new Map();
        const list = parseBatches(rawBatches)
          .filter((batch) => ACTIVE_STATUSES.includes(batch.status))
          .slice(0, MAX_ACTIVE);
        for (const batch of list) rawReadings.set(batch.id, await api.getLastReading(batch.id));
        connection = 'ok';
        connectionDetail = null;
        pausedUntil = 0;
        lastSuccessAt = now();
        nextPollAt = now() + intervalMs();
        await ingest(rawBatches, rawReadings);
        logger.debug?.(`Read ${batches.length} batch(es), ${list.length} active (${reason})`);
        await publishDiscovery();
        await publishStates(models());
        return true;
      } catch (err) {
        handleError(err);
        return false;
      } finally {
        await reportStatus();
        refreshWidgets();
      }
    })().finally(() => {
      polling = null;
    });
    return polling;
  }

  /**
   * @description Record an API failure: refused key, missing scope, slow-down
   * or unreachable API.
   * @param {Error} err - The error.
   */
  function handleError(err) {
    if (err instanceof KeyError) {
      connection = err.reason === 'MISSING' ? 'unconfigured' : 'refused';
      pausedUntil = now() + REFUSED_RETRY_MS;
      nextPollAt = pausedUntil;
      logger.warn(`Brewfather refused the API key (${err.reason})`);
    } else if (err instanceof ScopeError) {
      // Never retried in a loop (API Terms §4): once an hour or a new key.
      connection = 'scope';
      pausedUntil = now() + REFUSED_RETRY_MS;
      nextPollAt = pausedUntil;
      logger.warn(err.message);
    } else if (err instanceof RateLimitError) {
      connection = 'rate_limited';
      pausedUntil = now() + Math.max(err.retryAfterMs, intervalMs());
      nextPollAt = pausedUntil;
      logger.warn(
        `Brewfather limits the requests: next reading in ${Math.ceil((pausedUntil - now()) / 60000)} min`,
      );
    } else {
      connection = 'error';
      connectionDetail = err instanceof ApiError ? `HTTP ${err.status}` : err.message?.slice(0, 80);
      logger.warn(`Brewfather reading failed: ${err.message}`);
    }
  }

  /** @description The clock: the due reading. */
  async function tick() {
    if (!gladys.connected || now() < pausedUntil) return;
    if (now() >= nextPollAt) await poll('timer');
  }

  /**
   * @description Read now, unless a reading was just made.
   * @param {string} reason - The reason.
   * @returns {Promise<boolean>} The reading worked (or a recent one did).
   */
  async function readSoon(reason) {
    if (now() - lastAttemptAt < MIN_MANUAL_GAP_MS && lastSuccessAt) return true;
    if (now() < pausedUntil && connection !== 'ok') return false;
    return poll(reason);
  }

  // --- Scene actions ----------------------------------------------------------------

  /**
   * @description The batch of a scene action: by number, else the one of the
   * hydrometer chosen.
   * @param {object} fields - The fields.
   * @returns {object} The parsed batch.
   */
  function requireBatch(fields) {
    const number = Number(fields.batch_number);
    if (
      fields.batch_number !== undefined &&
      fields.batch_number !== '' &&
      Number.isFinite(number)
    ) {
      const batch = batches.find((item) => item.number === number);
      if (!batch) throw new Error(`No recent Brewfather batch #${number}`);
      return batch;
    }
    if (fields.device) {
      const model = byExternalId(fields.device);
      if (!model?.batch) throw new Error('This hydrometer measures no batch in progress');
      return model.batch;
    }
    throw new Error('Choose a hydrometer or a batch number');
  }

  gladys.onSceneAction(SCENE_ACTIONS.SET_BATCH_STATUS, async (fields = {}) => {
    const status = STATUSES.find(
      (value) =>
        value.toLowerCase() ===
        String(fields.status ?? '')
          .trim()
          .toLowerCase(),
    );
    if (!status) throw new Error(`Unknown status "${String(fields.status ?? '').slice(0, 20)}"`);
    if (!api.hasCredentials()) throw new Error('Brewfather is not configured');
    const batch = requireBatch(fields);
    try {
      await api.setStatus(batch.id, status);
    } catch (err) {
      if (err instanceof ScopeError) {
        throw new Error('The Brewfather API key lacks the "Edit Batches" scope', { cause: err });
      }
      if (err instanceof KeyError || err instanceof RateLimitError) handleError(err);
      throw err;
    }
    expected.set(batch.id, { status, until: now() + EXPECTED_MS });
    nextPollAt = Math.min(nextPollAt, now() + MIN_MANUAL_GAP_MS);
    return { batch_name: batch.name, status };
  });

  gladys.onSceneAction(SCENE_ACTIONS.REFRESH, async () => {
    const ok = await readSoon('manual');
    if (!ok) throw new Error(`Brewfather reading failed (${connection})`);
    return {
      fermenting: batches.filter((batch) => batch.status === 'Fermenting').length,
      conditioning: batches.filter((batch) => batch.status === 'Conditioning').length,
    };
  });

  // --- Configuration button ----------------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    if (!api.hasCredentials()) return all('statusUnconfigured');
    const ok = await poll('manual');
    if (!ok) return statusMessage()?.message ?? all('statusError', { error: 'network' });
    return all((lang) => {
      const list =
        active()
          .map((batch) => {
            const reading = readings.get(batch.id);
            return t('testBatch', lang, {
              name: batch.name,
              status: t(`status_${batch.status}`, lang),
              reading: reading?.sensor
                ? `${reading.sourceType} ${reading.deviceId}`
                : t('testNoHydrometer', lang),
            });
          })
          .join(' · ') || t('testNone', lang);
      return t('testOk', lang, { count: batches.length, list }).slice(0, 2000);
    });
  });

  // --- Widgets ------------------------------------------------------------------------

  /**
   * @description Remember the language of the last widget request (the
   * feature names follow it when the configuration says "automatic").
   * @param {string} lang - The language of the request.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      publishDiscovery();
      publishStates(models());
    }
  }

  gladys.onWidgetGet(WIDGETS.FERMENTATION, async ({ language: lang, units } = {}) => {
    rememberLanguage(lang);
    return buildFermentationWidget({
      entries: active().map(entryOf),
      connection,
      lastSuccessAt,
      language: isLanguage(lang) ? lang : textLanguage(),
      units,
      timezone,
      now: now(),
    });
  });

  /**
   * @description The readings of a batch for the curve (cached 10 minutes).
   * @param {object} batch - The batch.
   * @returns {Promise<object[]>} Its parsed readings.
   */
  async function curveReadings(batch) {
    const cached = curves.get(batch.id);
    if (cached && now() - cached.at < CURVE_CACHE_MS) return cached.readings;
    try {
      const list = (await api.getReadings(batch.id)).map(parseReading).filter(Boolean);
      curves.set(batch.id, { at: now(), readings: list });
      return list;
    } catch (err) {
      logger.warn(`Unable to read the curve of ${batch.name}: ${err.message}`);
      if (err instanceof RateLimitError) handleError(err);
      // Without it, the gravity kept in /data still draws the last days.
      return cached?.readings ?? state.history(batch.id);
    }
  }

  gladys.onWidgetGet(WIDGETS.GRAVITY, async ({ settings = {}, language: lang } = {}) => {
    rememberLanguage(lang);
    const chosen = settings.device ? byExternalId(settings.device)?.batch : null;
    const batch = chosen ?? active().find((item) => item.status === 'Fermenting') ?? null;
    return buildGravityWidget({
      entry: batch ? entryOf(batch) : null,
      readings: batch && api.hasCredentials() ? await curveReadings(batch) : [],
      connection,
      language: isLanguage(lang) ? lang : textLanguage(),
      now: now(),
    });
  });

  gladys.onWidgetGet(WIDGETS.STATUS, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    return buildStatusWidget({
      connection,
      fermenting: batches.filter((batch) => batch.status === 'Fermenting').length,
      conditioning: batches.filter((batch) => batch.status === 'Conditioning').length,
      requests: api.requestsLastHour(),
      allowance: HOURLY_ALLOWANCE,
      lastSuccessAt,
      refreshMinutes: config.refreshMinutes,
      pausedUntil,
      language: isLanguage(lang) ? lang : textLanguage(),
      now: now(),
    });
  });

  /**
   * @description The buttons of the widgets ("Refresh" only).
   * @param {string} actionKey - The button.
   * @returns {Promise<object>} The toast.
   */
  async function widgetAction(actionKey) {
    if (actionKey !== WIDGET_ACTIONS.REFRESH) throw new Error(`Unknown button ${actionKey}`);
    const ok = await readSoon('manual');
    if (!ok) {
      return all((lang) => t('toastFailed', lang, { error: t(`connection_${connection}`, lang) }));
    }
    return all('toastRefreshed', { n: active().length });
  }
  gladys.onWidgetAction(WIDGETS.FERMENTATION, widgetAction);
  gladys.onWidgetAction(WIDGETS.GRAVITY, widgetAction);
  gladys.onWidgetAction(WIDGETS.STATUS, widgetAction);

  // --- Devices and configuration --------------------------------------------------

  gladys.onScanRequest(async () => {
    await poll('scan');
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async (device) => {
    const model = byExternalId(device.external_id);
    if (model) await publishStates([model]);
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async (device) => {
    const model = byExternalId(device.external_id);
    if (model) await publishStates([model]);
  });

  gladys.onConfigUpdated(async (raw) => {
    const previous = { ...config, language: textLanguage() };
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    api.setCredentials(config.userId, config.apiKey);
    const keyChanged = config.userId !== previous.userId || config.apiKey !== previous.apiKey;
    if (keyChanged) {
      connection = 'unknown';
      connectionDetail = null;
      pausedUntil = 0;
      lastStatus = null;
    }
    if (textLanguage() !== previous.language) {
      await publishDiscovery();
      await publishStates(models());
    }
    if (keyChanged || config.refreshMinutes !== previous.refreshMinutes) {
      nextPollAt = 0;
      await tick();
    } else {
      refreshWidgets();
    }
  });

  gladys.on('connected', async () => {
    const raw = gladys.config ?? {};
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    api.setCredentials(config.userId, config.apiKey);
    lastStatus = null;
    lastDiscovery = null;
    nextPollAt = 0;
    running = poll('connected');
    await running;
    if (tickMs > 0 && timer === null) {
      timer = setInterval(() => {
        running = tick().catch((err) => logger.error('Tick failed', err));
      }, tickMs);
      timer.unref?.();
    }
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    await running;
    state.save();
  });

  return {
    poll,
    tick,
    stop,
    state,
    batches: () => batches,
    hydrometers: () => models(),
    connection: () => connection,
    FEATURE_KEYS,
  };
}

export {
  ACTIONS,
  TICK_MS,
  MAX_ACTIVE,
  EXPECTED_MS,
  MIN_MANUAL_GAP_MS,
  REFUSED_RETRY_MS,
  CURVE_CACHE_MS,
  TRIGGERS,
  createApp,
};
