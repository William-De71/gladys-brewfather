// -----------------------------------------------------------------------------
// One Gladys device per HYDROMETER that sends its readings to Brewfather
// (iSpindel, Tilt, RAPT Pill, Float, Plaato…): unlike a batch, it stays from
// one brew to the next. Its features follow the batch it measures now (the
// Fermenting or Conditioning batch whose last reading it sent):
//
//   key                  category / type                 unit     notes
//   gravity              counter-sensor / decimal        -        specific gravity (SG)
//   temperature          temperature-sensor / decimal    celsius  of the hydrometer
//   abv                  counter-sensor / decimal        -        % ABV, (OG − SG) × 131.25
//   profile_temperature  temperature-sensor / decimal    celsius  the step of the profile now
//   batch                text / text                     -        "#12 Pale Ale · Fermenting"
//   step                 text / text                     -        "Primary · 19 °C"
//
// Gladys has no gravity category and accepts no unit on a counter sensor:
// the gravity and the ABV go without unit (the feature names say it).
// The feature keys, categories, types, units and bounds are forever (the
// Discovery "Update" button compares them): see test/structure.test.js.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { GRAVITY_RANGE } from './brewfather.js';
import { t } from './i18n.js';

const DEVICE_TYPE = 'hydrometer';

const readOnly = { read_only: true, has_feedback: false };
const text = { category: CATEGORIES.TEXT, type: TYPES.TEXT.TEXT, min: 0, max: 0, ...readOnly };
const temperature = {
  category: CATEGORIES.TEMPERATURE_SENSOR,
  type: TYPES.SENSOR.DECIMAL,
  unit: UNITS.CELSIUS,
  min: -10,
  max: 50,
  ...readOnly,
};

/**
 * @description The batch of a hydrometer in words: "#12 Pale Ale · Fermenting".
 * @param {object|null} batch - A parsed batch.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function batchText(batch, language) {
  if (!batch) return t('noBatch', language);
  const number = batch.number === null ? '' : `#${batch.number} `;
  return `${number}${batch.name} · ${t(`status_${batch.status}`, language)}`.slice(0, 200);
}

/**
 * @description The step of the profile in words: "Primary · 19 °C".
 * @param {object|null} step - A step.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function stepText(step, language) {
  if (!step) return t('noStep', language);
  return step.temp === null ? step.name : `${step.name} · ${step.temp} °C`;
}

// Order = order of the features in Gladys. `value` gives the state from the
// hydrometer model `{ reading, batch, abv, step }` (null: nothing to publish).
const FEATURES = [
  {
    key: 'gravity',
    category: CATEGORIES.COUNTER_SENSOR,
    type: TYPES.SENSOR.DECIMAL,
    min: GRAVITY_RANGE.min,
    max: GRAVITY_RANGE.max,
    ...readOnly,
    value: (m) => m.reading?.sg ?? null,
  },
  { key: 'temperature', ...temperature, value: (m) => m.reading?.temp ?? null },
  {
    key: 'abv',
    category: CATEGORIES.COUNTER_SENSOR,
    type: TYPES.SENSOR.DECIMAL,
    min: 0,
    max: 25,
    ...readOnly,
    value: (m) => m.abv ?? null,
  },
  {
    key: 'profile_temperature',
    ...temperature,
    value: (m) => m.step?.temp ?? null,
  },
  { key: 'batch', ...text, value: (m, language) => batchText(m.batch, language) },
  { key: 'step', ...text, value: (m, language) => stepText(m.step, language) },
];
const FEATURE_KEYS = FEATURES.map((feature) => feature.key);

/**
 * @description The ids of a hydrometer (`<type>:<device name>`, URI-encoded).
 * @param {object} gladys - The Gladys client (externalIds).
 * @param {string} key - The hydrometer key.
 * @returns {{ device: string, feature: Function }} The ids.
 */
function idsOf(gladys, key) {
  return gladys.externalIds(DEVICE_TYPE, encodeURIComponent(key));
}

/**
 * @description The name of a hydrometer: "iSpindel GREEN".
 * @param {object} model - A hydrometer model.
 * @returns {string} The name.
 */
const deviceName = (model) => `${model.sourceType} ${model.deviceId}`.slice(0, 100);

/**
 * @description The Discovery payload of a hydrometer.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - A hydrometer model.
 * @param {string} language - Language of the feature names.
 * @returns {object} The device.
 */
function buildDevice(gladys, model, language = 'en') {
  const ids = idsOf(gladys, model.key);
  return {
    name: deviceName(model),
    external_id: ids.device,
    model: `Brewfather · ${model.sourceType}`,
    should_poll: false,
    params: [{ name: 'BREWFATHER_SOURCE', value: model.sourceType }],
    features: FEATURES.map((feature) => {
      // eslint-disable-next-line no-unused-vars
      const { key, value, ...fields } = feature;
      return {
        ...fields,
        name: t(`feature_${key}`, language),
        external_id: ids.feature(key),
      };
    }),
  };
}

/**
 * @description The states of a hydrometer.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - A hydrometer model.
 * @param {string} language - Language of the text features.
 * @returns {Array<{device_feature_external_id: string, state?: number, text?: string}>} The states.
 */
function buildStates(gladys, model, language = 'en') {
  const ids = idsOf(gladys, model.key);
  return FEATURES.flatMap((feature) => {
    const state = feature.value(model, language);
    if (state === null || state === undefined) return [];
    const id = ids.feature(feature.key);
    // A text feature takes `text` (the host API refuses a string `state`).
    return [
      typeof state === 'string'
        ? { device_feature_external_id: id, text: state.slice(0, 200) }
        : { device_feature_external_id: id, state },
    ];
  });
}

/**
 * @description What Discovery would compare: a change republishes the list.
 * @param {object} gladys - The Gladys client.
 * @param {object[]} models - Hydrometer models.
 * @param {string} language - Language of the feature names.
 * @returns {string} A signature.
 */
function discoverySignature(gladys, models, language) {
  return JSON.stringify(
    models.map((model) => {
      const device = buildDevice(gladys, model, language);
      return [device.external_id, device.name, device.features.map((f) => f.name)];
    }),
  );
}

export {
  DEVICE_TYPE,
  FEATURES,
  FEATURE_KEYS,
  idsOf,
  deviceName,
  batchText,
  stepText,
  buildDevice,
  buildStates,
  discoverySignature,
};
