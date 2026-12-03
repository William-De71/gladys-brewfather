// -----------------------------------------------------------------------------
// Scene triggers and scene actions.
//
// Triggers fire on a TRANSITION between two readings, never on a snapshot:
// the first reading of a batch or of a hydrometer only sets its baseline. The
// last values are kept in /data across restarts (state.js), so a change made
// while the integration restarted still fires once, and nothing fires twice.
//
//   per batch:      its status changes; the gravity becomes stable; a new
//                   step of the fermentation profile starts; one of its
//                   events (dry hop, bottling day…) comes due;
//   per hydrometer: its readings stop (none for N hours while its batch is
//                   active), then resume.
// A status the integration itself set (scene action) never fires: a scene
// bound to it would loop.
// -----------------------------------------------------------------------------

const TRIGGERS = {
  BATCH_STATUS_CHANGED: 'batch_status_changed',
  FERMENTATION_STABLE: 'fermentation_stable',
  FERMENTATION_STEP_STARTED: 'fermentation_step_started',
  BATCH_EVENT_DUE: 'batch_event_due',
  READINGS_STOPPED: 'readings_stopped',
  READINGS_RESUMED: 'readings_resumed',
};

const SCENE_ACTIONS = {
  SET_BATCH_STATUS: 'set_batch_status',
  REFRESH: 'refresh',
};

// An event of a batch older than this when first seen never fires.
const EVENT_LOOKBACK_MS = 6 * 60 * 60 * 1000;

/**
 * @description The scene events of a new reading of a batch.
 * @param {object|null} previous - The snapshot of the previous reading (null:
 *   first reading, nothing fires).
 * @param {object} batch - The parsed batch.
 * @param {object} context - Context.
 * @param {number} context.now - Now (ms).
 * @param {object|null} context.step - The current step of the profile.
 * @param {boolean} context.stable - The gravity is stable now.
 * @param {string} context.device - Gladys external id of its hydrometer ('' if none).
 * @param {number|null} context.gravity - Its last gravity.
 * @param {number|null} context.abv - Its ABV.
 * @param {number|null} context.attenuation - Its apparent attenuation.
 * @param {Function} [context.isExpected] - `(status) => boolean`: Gladys set it.
 * @returns {{ events: Array<{key: string, data: object}>, snapshot: object }} The events.
 */
function detectBatchEvents(previous, batch, context) {
  const snapshot = {
    status: batch.status,
    step: context.step?.index ?? null,
    stable: Boolean(context.stable),
    checkedAt: context.now,
  };
  const events = [];
  if (!previous) return { events, snapshot };
  const base = {
    device: context.device ?? '',
    batch_name: batch.name,
    batch_number: batch.number ?? 0,
  };

  if (previous.status !== batch.status && !context.isExpected?.(batch.status)) {
    events.push({
      key: TRIGGERS.BATCH_STATUS_CHANGED,
      data: { ...base, status: batch.status, previous_status: previous.status ?? '' },
    });
  }

  if (batch.status === 'Fermenting' && !previous.stable && snapshot.stable) {
    events.push({
      key: TRIGGERS.FERMENTATION_STABLE,
      data: {
        ...base,
        gravity: context.gravity,
        abv: context.abv,
        attenuation: context.attenuation,
      },
    });
  }

  if (
    batch.status === 'Fermenting' &&
    context.step &&
    previous.step !== undefined &&
    previous.step !== snapshot.step
  ) {
    const before = batch.steps.find((step) => step.index === previous.step);
    events.push({
      key: TRIGGERS.FERMENTATION_STEP_STARTED,
      data: {
        ...base,
        step_name: context.step.name,
        target_temperature: context.step.temp,
        previous_temperature: before?.temp ?? null,
      },
    });
  }

  const since = Math.max(previous.checkedAt ?? context.now, context.now - EVENT_LOOKBACK_MS);
  for (const event of batch.events) {
    if (event.at > since && event.at <= context.now) {
      events.push({
        key: TRIGGERS.BATCH_EVENT_DUE,
        data: { ...base, event_type: event.type, title: event.title.slice(0, 200) },
      });
    }
  }
  return { events, snapshot };
}

/**
 * @description The scene events of a hydrometer: readings stopped / resumed.
 * @param {object|null} previous - The previous snapshot (null: baseline).
 * @param {object} model - The hydrometer model `{ reading, batch }`.
 * @param {object} context - Context.
 * @param {number} context.now - Now (ms).
 * @param {number} context.silentHours - Hours without reading that count as stopped.
 * @param {string} context.device - Its Gladys external id.
 * @param {string} context.name - Its name.
 * @returns {{ events: Array<{key: string, data: object}>, snapshot: object }} The events.
 */
function detectHydrometerEvents(previous, model, context) {
  const active = ['Fermenting', 'Conditioning'].includes(model.batch?.status);
  const age = model.reading ? context.now - model.reading.time : Infinity;
  const silent = active && age > context.silentHours * 60 * 60 * 1000;
  const snapshot = { silent };
  const events = [];
  if (!previous) return { events, snapshot };
  const data = {
    device: context.device,
    device_name: context.name,
    batch_name: model.batch?.name ?? '',
    minutes_since_reading: Number.isFinite(age) ? Math.round(age / 60000) : -1,
  };
  if (!previous.silent && silent) events.push({ key: TRIGGERS.READINGS_STOPPED, data });
  if (previous.silent && !silent && Number.isFinite(age)) {
    events.push({ key: TRIGGERS.READINGS_RESUMED, data });
  }
  return { events, snapshot };
}

export { TRIGGERS, SCENE_ACTIONS, EVENT_LOOKBACK_MS, detectBatchEvents, detectHydrometerEvents };
