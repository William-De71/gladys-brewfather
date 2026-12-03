// -----------------------------------------------------------------------------
// The Brewfather data model: raw batches and readings of the API v2 -> plain,
// tolerant objects the rest of the integration reads.
//
// - A batch: id, number, name, status, original gravity (measured, else
//   estimated), estimated final gravity, fermentation start, the steps of its
//   fermentation profile, its events (dry hop, bottling day…).
// - A reading (Reading Object): time (ms), sg, temp (°C), type (iSpindel,
//   tilt, rapt…), id (the device name), battery, rssi, angle, pressure, ph.
// - The hydrometer of a reading: `<type>:<id>` (lower-case type), the key of
//   a Gladys device; a manual reading (no device id) has none.
// - ABV from the gravities: (OG − SG) × 131.25, the usual home-brewing formula.
// - The current step of the fermentation profile: each step lasts its ramp
//   then its time (days), one after the other from the fermentation start.
// Every value is optional: an absent or odd value is null, never a crash.
// -----------------------------------------------------------------------------

const STATUSES = ['Planning', 'Brewing', 'Fermenting', 'Conditioning', 'Completed', 'Archived'];
// The statuses the integration follows closely (readings, steps, events).
const ACTIVE_STATUSES = ['Fermenting', 'Conditioning'];
// The event types of a batch a scene can filter on.
const EVENT_TYPES = [
  'event-batch-dry-hop',
  'event-batch-ferm-step',
  'event-batch-ferm-completed',
  'event-batch-bottling-day',
  'event-batch-brew-day',
  'event-batch-brew-day-reminder',
  'event-batch-yeast-starter-reminder',
  'event-batch-date',
  'event-batch-general',
];
const DAY_MS = 24 * 60 * 60 * 1000;
// A gravity between these bounds is plausible (water 1.000, a strong wort 1.150).
const GRAVITY_RANGE = { min: 0.95, max: 1.2 };

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * @description A finite number, or null.
 * @param {unknown} value - The value.
 * @returns {number|null} The number.
 */
function num(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * @description A trimmed string, or null.
 * @param {unknown} value - The value.
 * @returns {string|null} The text.
 */
function str(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  return text || null;
}

/**
 * @description A gravity in SG, or null when implausible.
 * @param {unknown} value - The value.
 * @returns {number|null} The gravity, rounded to 0.0001.
 */
function gravity(value) {
  const n = num(value);
  if (n === null || n < GRAVITY_RANGE.min || n > GRAVITY_RANGE.max) return null;
  return Math.round(n * 10000) / 10000;
}

/**
 * @description The alcohol by volume between two gravities.
 * @param {number|null} og - Original gravity.
 * @param {number|null} sg - Current gravity.
 * @returns {number|null} ABV in %, rounded to 0.1 (null when unknown or negative).
 */
function abvOf(og, sg) {
  if (og === null || sg === null || og === undefined || sg === undefined) return null;
  const abv = (og - sg) * 131.25;
  if (!Number.isFinite(abv) || abv < -0.05) return null;
  return Math.max(0, Math.round(abv * 10) / 10);
}

/**
 * @description The apparent attenuation between two gravities.
 * @param {number|null} og - Original gravity.
 * @param {number|null} sg - Current gravity.
 * @returns {number|null} Attenuation in %, rounded to 1.
 */
function attenuationOf(og, sg) {
  if (og === null || sg === null || og <= 1) return null;
  const value = ((og - sg) / (og - 1)) * 100;
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : null;
}

/**
 * @description The steps of a fermentation profile, with their start and end.
 * @param {unknown} profile - `recipe.fermentation`.
 * @param {number|null} start - Fermentation start (ms).
 * @returns {Array<{name: string, type: string|null, temp: number|null, startAt: number|null, endAt: number|null}>} The steps.
 */
function parseSteps(profile, start) {
  const steps = Array.isArray(profile?.steps) ? profile.steps : [];
  let at = start;
  return steps.filter(isObject).map((step, index) => {
    const days = Math.max(0, num(step.stepTime) ?? 0) + Math.max(0, num(step.ramp) ?? 0);
    const startAt = at;
    const endAt = at === null ? null : at + days * DAY_MS;
    at = endAt;
    return {
      index,
      name: str(step.name) ?? str(step.type) ?? `#${index + 1}`,
      type: str(step.type),
      temp: num(step.stepTemp),
      startAt,
      endAt,
    };
  });
}

/**
 * @description The events of a batch still to come or just passed.
 * @param {unknown} list - `events`.
 * @returns {Array<{key: string, type: string, title: string, at: number}>} The events, by time.
 */
function parseEvents(list) {
  return (Array.isArray(list) ? list : [])
    .filter((event) => isObject(event) && event.active !== false)
    .map((event) => {
      const at = num(event.notifyTime) ?? num(event.time);
      const type = str(event.eventType) ?? 'event-batch-general';
      const title = str(event.title) ?? str(event.eventText) ?? type;
      return at === null ? null : { key: `${type}:${at}:${title}`.slice(0, 200), type, title, at };
    })
    .filter(Boolean)
    .sort((a, b) => a.at - b.at);
}

/**
 * @description A raw batch -> the model of the integration.
 * @param {object} raw - One batch of `GET /v2/batches`.
 * @returns {object|null} The batch, null without an id.
 */
function parseBatch(raw) {
  if (!isObject(raw)) return null;
  const id = str(raw._id);
  if (!id) return null;
  const recipe = isObject(raw.recipe) ? raw.recipe : {};
  const og = gravity(raw.measuredOg) ?? gravity(raw.estimatedOg) ?? gravity(recipe.og);
  const fermentationStart = num(raw.fermentationStartDate);
  return {
    id,
    number: num(raw.batchNo),
    name: str(raw.name) ?? str(recipe.name) ?? `Batch ${id.slice(0, 6)}`,
    recipe: str(recipe.name),
    style: isObject(recipe.style) ? str(recipe.style.name) : null,
    status: STATUSES.includes(raw.status) ? raw.status : (str(raw.status) ?? 'Planning'),
    brewDate: num(raw.brewDate),
    fermentationStart,
    og,
    ogMeasured: gravity(raw.measuredOg) !== null,
    estimatedFg: gravity(raw.estimatedFg) ?? gravity(recipe.fg),
    fg: gravity(raw.measuredFg),
    steps: parseSteps(recipe.fermentation, fermentationStart),
    events: parseEvents(raw.events),
  };
}

/**
 * @description Every batch of an answer (duplicates left out).
 * @param {unknown} list - The answer of `GET /v2/batches`.
 * @returns {object[]} The batches.
 */
function parseBatches(list) {
  const seen = new Set();
  const batches = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const batch = parseBatch(raw);
    if (!batch || seen.has(batch.id)) continue;
    seen.add(batch.id);
    batches.push(batch);
  }
  return batches;
}

/**
 * @description A raw reading -> the model of the integration.
 * @param {unknown} raw - A Reading Object.
 * @returns {object|null} The reading, null without a time.
 */
function parseReading(raw) {
  if (!isObject(raw)) return null;
  const time = num(raw.time);
  if (time === null) return null;
  const type = str(raw.type)?.toLowerCase() ?? 'unknown';
  const deviceId = str(raw.id);
  return {
    time,
    sg: gravity(raw.sg),
    temp: num(raw.temp),
    type,
    sourceType: str(raw.type) ?? 'unknown',
    deviceId,
    // A device reading names its hydrometer; a manual one does not.
    sensor: deviceId && type !== 'manual' ? `${type}:${deviceId}` : null,
    battery: num(raw.battery),
    rssi: num(raw.rssi),
    angle: num(raw.angle),
    pressure: num(raw.pressure),
    ph: num(raw.ph),
    comment: str(raw.comment),
  };
}

/**
 * @description The step of the fermentation profile at an instant.
 * @param {object} batch - A parsed batch.
 * @param {number} now - The instant (ms).
 * @returns {{current: object|null, next: object|null}} The steps.
 */
function stepAt(batch, now) {
  const steps = batch.steps.filter((step) => step.startAt !== null);
  if (steps.length === 0) return { current: null, next: null };
  const index = steps.findIndex((step) => now >= step.startAt && now < step.endAt);
  if (index === -1) {
    // Before the first step or after the last one.
    return now < steps[0].startAt
      ? { current: null, next: steps[0] }
      : { current: steps.at(-1), next: null };
  }
  return { current: steps[index], next: steps[index + 1] ?? null };
}

/**
 * @description Whether the gravity is stable: over the last `hours`, the
 * readings span the whole window and differ by `tolerance` at most.
 * @param {Array<{time: number, sg: number}>} history - Gravity readings.
 * @param {number} now - Now (ms).
 * @param {number} hours - The window.
 * @param {number} [tolerance] - The largest difference (SG).
 * @returns {boolean} Stable.
 */
function isStable(history, now, hours, tolerance = 0.001) {
  const from = now - hours * 60 * 60 * 1000;
  const points = history.filter((point) => point.sg !== null && point.time <= now);
  const window = points.filter((point) => point.time >= from);
  // A reading at (or before) the start of the window, and a recent one.
  const covered = points.some((point) => point.time <= from + 60 * 60 * 1000);
  if (!covered || window.length < 3) return false;
  const values = window.map((point) => point.sg);
  return Math.max(...values) - Math.min(...values) <= tolerance + 1e-9;
}

/**
 * @description A gravity as a brewer writes it: "1.012".
 * @param {number|null} sg - The gravity.
 * @returns {string} The text ("—" when unknown).
 */
const formatGravity = (sg) => (sg === null || sg === undefined ? '—' : sg.toFixed(3));

export {
  STATUSES,
  ACTIVE_STATUSES,
  EVENT_TYPES,
  DAY_MS,
  GRAVITY_RANGE,
  num,
  gravity,
  abvOf,
  attenuationOf,
  parseSteps,
  parseEvents,
  parseBatch,
  parseBatches,
  parseReading,
  stepAt,
  isStable,
  formatGravity,
};
