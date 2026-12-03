// -----------------------------------------------------------------------------
// Configuration of the Brewfather integration.
//
// Fields of the config_schema:
//   - `user_id`          the user id shown in Brewfather (Settings → API keys);
//   - `api_key`          an API key with the batches.read scope (and
//                        batches.write for the "set the batch status" action),
//                        a secret: never logged;
//   - `refresh_minutes`  how often the batches are read (select: 5, 10, 15 or
//                        30 minutes, 10 by default; 500 calls per hour allowed);
//   - `stable_hours`     the window of the "fermentation stable" trigger
//                        (select: 24, 48 or 72 hours, 48 by default);
//   - `silent_hours`     hours without a reading before "readings stopped"
//                        (1 to 48, 3 by default);
//   - `language`         language of the texts Gladys does not ask for in a
//                        language (feature names, batch and step texts):
//                        `auto` follows the last widget request, and guesses
//                        it from the timezone of Gladys until then.
//
// Internal key, outside the config_schema (stored with setConfig):
//   - `last_language`  language of the last widget request.
// -----------------------------------------------------------------------------

import { isLanguage } from './i18n.js';

const REFRESH_MINUTES = { options: [5, 10, 15, 30], default: 10 };
const STABLE_HOURS = { options: [24, 48, 72], default: 48 };
const SILENT_HOURS = { min: 1, max: 48, default: 3 };
const AUTO_LANGUAGE = 'auto';
const INTERNAL_KEYS = { language: 'last_language' };

/**
 * @description Normalize the raw config object from the host API.
 * @param {object} [rawConfig] - The raw config values.
 * @returns {{ userId: string, apiKey: string, refreshMinutes: number,
 *   stableHours: number, silentHours: number, language: string }} The config.
 */
function normalizeConfig(rawConfig = {}) {
  const config = rawConfig ?? {};
  const text = (value) =>
    typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const minutes = Number(config.refresh_minutes);
  const stable = Number(config.stable_hours);
  const silent = Number(config.silent_hours);
  return {
    userId: text(config.user_id),
    apiKey: text(config.api_key),
    refreshMinutes: REFRESH_MINUTES.options.includes(minutes) ? minutes : REFRESH_MINUTES.default,
    stableHours: STABLE_HOURS.options.includes(stable) ? stable : STABLE_HOURS.default,
    silentHours:
      config.silent_hours === undefined || config.silent_hours === '' || !Number.isFinite(silent)
        ? SILENT_HOURS.default
        : Math.max(SILENT_HOURS.min, Math.min(SILENT_HOURS.max, Math.round(silent))),
    language: isLanguage(config.language) ? config.language : AUTO_LANGUAGE,
  };
}

// Timezones of the countries speaking one of the languages of the
// integration; any other one is English. A guess for the first devices only:
// the first widget shown gives the real language.
const TIMEZONE_LANGUAGES = {
  fr: [
    'Europe/Paris',
    'Europe/Monaco',
    'Europe/Brussels',
    'Europe/Luxembourg',
    'Indian/Reunion',
    'Indian/Mayotte',
    'America/Guadeloupe',
    'America/Martinique',
    'America/Cayenne',
    'America/Miquelon',
    'Pacific/Noumea',
    'Pacific/Tahiti',
    'America/Montreal',
    'Africa/Abidjan',
    'Africa/Dakar',
    'Africa/Casablanca',
    'Africa/Algiers',
    'Africa/Tunis',
  ],
  de: ['Europe/Berlin', 'Europe/Busingen', 'Europe/Vienna', 'Europe/Zurich', 'Europe/Vaduz'],
  es: [
    'Europe/Madrid',
    'Atlantic/Canary',
    'Africa/Ceuta',
    'America/Mexico_City',
    'America/Bogota',
    'America/Lima',
    'America/Santiago',
    'America/Caracas',
    'America/Montevideo',
    'America/Asuncion',
    'America/La_Paz',
    'America/Guayaquil',
    'America/Havana',
    'America/Panama',
    'America/Costa_Rica',
    'America/Guatemala',
    'America/Santo_Domingo',
    'America/Puerto_Rico',
  ],
};

/**
 * @description The language guessed from a timezone, before any widget.
 * @param {string} timezone - IANA timezone of Gladys.
 * @returns {string} en, fr, de or es.
 * @example
 * guessLanguage('Europe/Paris'); // -> 'fr'
 */
function guessLanguage(timezone) {
  const zone = String(timezone ?? '');
  if (zone.startsWith('America/Argentina/')) return 'es';
  const found = Object.entries(TIMEZONE_LANGUAGES).find(([, zones]) => zones.includes(zone));
  return found ? found[0] : 'en';
}

/**
 * @description The stored language of the last widget request.
 * @param {object} [rawConfig] - The raw config values.
 * @param {string|null} fallback - The language when nothing valid is stored.
 * @returns {string|null} The language.
 */
function readLanguage(rawConfig, fallback) {
  const language = (rawConfig ?? {})[INTERNAL_KEYS.language];
  return isLanguage(language) ? language : fallback;
}

/**
 * @description The timezone of Gladys (TZ, set by the supervisor).
 * @returns {string} IANA timezone.
 */
function resolveTimezone() {
  return process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export {
  REFRESH_MINUTES,
  STABLE_HOURS,
  SILENT_HOURS,
  AUTO_LANGUAGE,
  INTERNAL_KEYS,
  normalizeConfig,
  guessLanguage,
  readLanguage,
  resolveTimezone,
};
