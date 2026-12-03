// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, batch and step texts, widget contents, toasts,
// messages of the Configuration screen. Vocabulary of the Gladys interface:
// appareil / Gerät / dispositivo, scène / Szene / escena; brewing words as
// home brewers say them: brassin / Sud / lote, densité / Stammwürze… (SG).
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // feature names (Discovery, device page)
  feature_gravity: {
    en: 'Gravity (SG)',
    fr: 'Densité (SG)',
    de: 'Dichte (SG)',
    es: 'Densidad (SG)',
  },
  feature_temperature: {
    en: 'Wort temperature',
    fr: 'Température du moût',
    de: 'Würzetemperatur',
    es: 'Temperatura del mosto',
  },
  feature_abv: {
    en: 'Alcohol (% ABV)',
    fr: 'Alcool (% vol.)',
    de: 'Alkohol (% vol.)',
    es: 'Alcohol (% vol.)',
  },
  feature_profile_temperature: {
    en: 'Profile temperature',
    fr: 'Température du profil',
    de: 'Profiltemperatur',
    es: 'Temperatura del perfil',
  },
  feature_batch: { en: 'Batch', fr: 'Brassin', de: 'Sud', es: 'Lote' },
  feature_step: {
    en: 'Fermentation step',
    fr: 'Étape de fermentation',
    de: 'Gärstufe',
    es: 'Etapa de fermentación',
  },
  noBatch: {
    en: 'No batch in progress',
    fr: 'Aucun brassin en cours',
    de: 'Kein laufender Sud',
    es: 'Ningún lote en curso',
  },
  noStep: { en: 'No step', fr: 'Aucune étape', de: 'Keine Stufe', es: 'Sin etapa' },

  // batch statuses (Brewfather)
  status_Planning: { en: 'Planning', fr: 'Planifié', de: 'Planung', es: 'Planificado' },
  status_Brewing: { en: 'Brewing', fr: 'Brassage', de: 'Brauen', es: 'Elaboración' },
  status_Fermenting: { en: 'Fermenting', fr: 'Fermentation', de: 'Gärung', es: 'Fermentando' },
  status_Conditioning: {
    en: 'Conditioning',
    fr: 'Garde',
    de: 'Reifung',
    es: 'Maduración',
  },
  status_Completed: { en: 'Completed', fr: 'Terminé', de: 'Fertig', es: 'Terminado' },
  status_Archived: { en: 'Archived', fr: 'Archivé', de: 'Archiviert', es: 'Archivado' },

  // widget: fermentation
  badgeSilent: { en: 'No reading', fr: 'Sans relevé', de: 'Kein Messwert', es: 'Sin lectura' },
  badgeStable: { en: 'Stable', fr: 'Stable', de: 'Stabil', es: 'Estable' },
  badgeFermenting: { en: 'Fermenting', fr: 'Fermente', de: 'Gärt', es: 'Fermentando' },
  summaryNoReading: {
    en: 'OG {og} · no reading yet',
    fr: 'DI {og} · pas encore de relevé',
    de: 'SW {og} · noch kein Messwert',
    es: 'DO {og} · aún sin lectura',
  },
  abvShort: { en: '{n} % ABV', fr: '{n} % vol.', de: '{n} % vol.', es: '{n} % vol.' },
  detailStyle: { en: 'Style', fr: 'Style', de: 'Stil', es: 'Estilo' },
  detailStatus: { en: 'Status', fr: 'Statut', de: 'Status', es: 'Estado' },
  detailOg: {
    en: 'Original gravity',
    fr: 'Densité initiale',
    de: 'Stammwürze',
    es: 'Densidad original',
  },
  detailOgEstimated: {
    en: 'Original gravity (planned)',
    fr: 'Densité initiale (prévue)',
    de: 'Stammwürze (geplant)',
    es: 'Densidad original (prevista)',
  },
  detailFgExpected: {
    en: 'Expected final gravity',
    fr: 'Densité finale attendue',
    de: 'Erwartete Restdichte',
    es: 'Densidad final esperada',
  },
  detailAttenuation: {
    en: 'Attenuation',
    fr: 'Atténuation',
    de: 'Vergärungsgrad',
    es: 'Atenuación',
  },
  detailDays: {
    en: 'Fermenting for',
    fr: 'En fermentation depuis',
    de: 'Gärt seit',
    es: 'Fermentando desde hace',
  },
  days: { en: '{n} day(s)', fr: '{n} jour(s)', de: '{n} Tag(en)', es: '{n} día(s)' },
  detailStep: { en: 'Step', fr: 'Étape', de: 'Stufe', es: 'Etapa' },
  until: { en: 'until {when}', fr: 'jusqu’au {when}', de: 'bis {when}', es: 'hasta el {when}' },
  detailNextStep: {
    en: 'Next step',
    fr: 'Étape suivante',
    de: 'Nächste Stufe',
    es: 'Siguiente etapa',
  },
  detailNextEvent: {
    en: 'Next reminder',
    fr: 'Prochain rappel',
    de: 'Nächste Erinnerung',
    es: 'Próximo recordatorio',
  },
  detailHydrometer: { en: 'Hydrometer', fr: 'Densimètre', de: 'Spindel', es: 'Densímetro' },
  detailTemperature: {
    en: 'Temperature',
    fr: 'Température',
    de: 'Temperatur',
    es: 'Temperatura',
  },
  detailBattery: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
  detailPressure: { en: 'Pressure', fr: 'Pression', de: 'Druck', es: 'Presión' },
  detailPh: { en: 'pH', fr: 'pH', de: 'pH', es: 'pH' },
  captionUpdated: {
    en: 'Updated {ago}',
    fr: 'Mis à jour {ago}',
    de: 'Aktualisiert {ago}',
    es: 'Actualizado {ago}',
  },
  captionUpdatedHidden: {
    en: 'Updated {ago} · {n} more not shown',
    fr: 'Mis à jour {ago} · {n} autre(s) non affiché(s)',
    de: 'Aktualisiert {ago} · {n} weitere ausgeblendet',
    es: 'Actualizado {ago} · {n} más sin mostrar',
  },
  emptyBatches: {
    en: 'No batch is fermenting or conditioning in Brewfather.',
    fr: 'Aucun brassin en fermentation ou en garde dans Brewfather.',
    de: 'In Brewfather gärt oder reift gerade kein Sud.',
    es: 'Ningún lote está fermentando o madurando en Brewfather.',
  },
  buttonRefresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },

  // widget: gravity
  emptyFermenting: {
    en: 'No batch is fermenting: the curve comes back with the next one.',
    fr: 'Aucun brassin en fermentation : la courbe revient avec le prochain.',
    de: 'Kein Sud gärt: Die Kurve kommt mit dem nächsten zurück.',
    es: 'Ningún lote fermenta: la curva vuelve con el siguiente.',
  },
  gravityCaption: {
    en: '{batch} · last reading {when}',
    fr: '{batch} · dernier relevé {when}',
    de: '{batch} · letzter Messwert {when}',
    es: '{batch} · última lectura {when}',
  },
  tileGravity: { en: 'Gravity', fr: 'Densité', de: 'Dichte', es: 'Densidad' },
  tileAbv: { en: 'Alcohol', fr: 'Alcool', de: 'Alkohol', es: 'Alcohol' },
  tileAttenuation: {
    en: 'Attenuation',
    fr: 'Atténuation',
    de: 'Vergärungsgrad',
    es: 'Atenuación',
  },
  chartTitle: {
    en: 'Gravity since the start',
    fr: 'Densité depuis le début',
    de: 'Dichte seit Beginn',
    es: 'Densidad desde el inicio',
  },
  chartSeries: { en: 'Gravity (SG)', fr: 'Densité (SG)', de: 'Dichte (SG)', es: 'Densidad (SG)' },
  emptyCurve: {
    en: 'No hydrometer reading for this batch yet.',
    fr: 'Pas encore de relevé de densimètre pour ce brassin.',
    de: 'Für diesen Sud gibt es noch keinen Spindel-Messwert.',
    es: 'Aún no hay lecturas del densímetro para este lote.',
  },

  // widget: status
  tileFermenting: { en: 'Fermenting', fr: 'En fermentation', de: 'In Gärung', es: 'Fermentando' },
  tileConditioning: { en: 'Conditioning', fr: 'En garde', de: 'In Reifung', es: 'Madurando' },
  rowConnection: {
    en: 'Brewfather API',
    fr: 'API Brewfather',
    de: 'Brewfather-API',
    es: 'API Brewfather',
  },
  rowLastReading: {
    en: 'Last reading',
    fr: 'Dernier relevé',
    de: 'Letzte Abfrage',
    es: 'Última lectura',
  },
  rowInterval: { en: 'Reading', fr: 'Relevé', de: 'Abfrage', es: 'Lectura' },
  rowCalls: {
    en: 'Calls this hour',
    fr: 'Appels cette heure',
    de: 'Aufrufe diese Stunde',
    es: 'Llamadas esta hora',
  },
  rowPaused: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
  everyMinutes: {
    en: 'every {n} min',
    fr: 'toutes les {n} min',
    de: 'alle {n} Min.',
    es: 'cada {n} min',
  },
  inMinutes: { en: 'in {n} min', fr: 'dans {n} min', de: 'in {n} Min.', es: 'en {n} min' },
  connection_ok: { en: 'Connected', fr: 'Connectée', de: 'Verbunden', es: 'Conectada' },
  connection_unknown: { en: 'Starting', fr: 'Démarrage', de: 'Startet', es: 'Iniciando' },
  connection_unconfigured: {
    en: 'Not configured',
    fr: 'Non configurée',
    de: 'Nicht eingerichtet',
    es: 'Sin configurar',
  },
  connection_refused: {
    en: 'Key refused',
    fr: 'Clé refusée',
    de: 'Schlüssel abgelehnt',
    es: 'Clave rechazada',
  },
  connection_scope: {
    en: 'Missing scope',
    fr: 'Droit manquant',
    de: 'Berechtigung fehlt',
    es: 'Falta un permiso',
  },
  connection_rate_limited: {
    en: 'Too many requests',
    fr: 'Trop de requêtes',
    de: 'Zu viele Anfragen',
    es: 'Demasiadas peticiones',
  },
  connection_error: {
    en: 'Unreachable',
    fr: 'Injoignable',
    de: 'Nicht erreichbar',
    es: 'Inaccesible',
  },
  connection_unknown_hint: {
    en: 'Waiting for the first reading of Brewfather.',
    fr: 'En attente du premier relevé Brewfather.',
    de: 'Warten auf die erste Abfrage von Brewfather.',
    es: 'Esperando la primera lectura de Brewfather.',
  },
  connection_unconfigured_hint: {
    en: 'Enter the user id and an API key of Brewfather (Settings → API keys, scope "Read Batches") in the configuration of the integration.',
    fr: 'Saisissez l’identifiant utilisateur et une clé d’API Brewfather (Paramètres → API keys, droit « Read Batches ») dans la configuration de l’intégration.',
    de: 'Geben Sie die Benutzer-ID und einen API-Schlüssel von Brewfather (Einstellungen → API keys, Berechtigung „Read Batches“) in der Konfiguration der Integration ein.',
    es: 'Introduzca el id de usuario y una clave de API de Brewfather (Ajustes → API keys, permiso «Read Batches») en la configuración de la integración.',
  },
  connection_refused_hint: {
    en: 'Brewfather refuses the user id or the API key: check both, or create a new key in Brewfather (Settings → API keys).',
    fr: 'Brewfather refuse l’identifiant utilisateur ou la clé d’API : vérifiez les deux, ou créez une nouvelle clé dans Brewfather (Paramètres → API keys).',
    de: 'Brewfather lehnt die Benutzer-ID oder den API-Schlüssel ab: Prüfen Sie beide oder legen Sie in Brewfather einen neuen Schlüssel an (Einstellungen → API keys).',
    es: 'Brewfather rechaza el id de usuario o la clave de API: compruebe ambos o cree una clave nueva en Brewfather (Ajustes → API keys).',
  },
  connection_scope_hint: {
    en: 'The API key lacks the "Read Batches" scope. Create a key with this scope (and "Edit Batches" for the status action) in Brewfather.',
    fr: 'La clé d’API n’a pas le droit « Read Batches ». Créez une clé avec ce droit (et « Edit Batches » pour l’action de statut) dans Brewfather.',
    de: 'Dem API-Schlüssel fehlt die Berechtigung „Read Batches“. Legen Sie in Brewfather einen Schlüssel mit dieser Berechtigung an (und „Edit Batches“ für die Status-Aktion).',
    es: 'La clave de API no tiene el permiso «Read Batches». Cree en Brewfather una clave con este permiso (y «Edit Batches» para la acción de estado).',
  },
  connection_rate_limited_hint: {
    en: 'Brewfather asks to slow down: the integration waits as long as it asks, then goes back to normal by itself.',
    fr: 'Brewfather demande de ralentir : l’intégration attend le temps demandé, puis revient d’elle-même au rythme normal.',
    de: 'Brewfather bittet um weniger Anfragen: Die Integration wartet so lange wie verlangt und kehrt dann von selbst zum normalen Takt zurück.',
    es: 'Brewfather pide reducir el ritmo: la integración espera lo que pide y vuelve sola al ritmo normal.',
  },
  connection_error_hint: {
    en: 'The Brewfather API does not answer. Check the Internet connection of Gladys; the integration tries again at every reading.',
    fr: 'L’API Brewfather ne répond pas. Vérifiez la connexion Internet de Gladys ; l’intégration réessaie à chaque relevé.',
    de: 'Die Brewfather-API antwortet nicht. Prüfen Sie die Internetverbindung von Gladys; die Integration versucht es bei jeder Abfrage erneut.',
    es: 'La API Brewfather no responde. Compruebe la conexión a Internet de Gladys; la integración lo reintenta en cada lectura.',
  },

  // relative times
  never: { en: 'never', fr: 'jamais', de: 'nie', es: 'nunca' },
  justNow: { en: 'just now', fr: 'à l’instant', de: 'gerade eben', es: 'ahora mismo' },
  minutesAgo: { en: '{n} min ago', fr: 'il y a {n} min', de: 'vor {n} Min.', es: 'hace {n} min' },
  hoursAgo: { en: '{n} h ago', fr: 'il y a {n} h', de: 'vor {n} Std.', es: 'hace {n} h' },
  daysAgo: { en: '{n} days ago', fr: 'il y a {n} jours', de: 'vor {n} Tagen', es: 'hace {n} días' },

  // Configuration screen (setConnectionStatus)
  statusUnconfigured: {
    en: 'Enter the user id and an API key created in Brewfather (Settings → API keys, scope "Read Batches").',
    fr: 'Saisissez l’identifiant utilisateur et une clé d’API créée dans Brewfather (Paramètres → API keys, droit « Read Batches »).',
    de: 'Geben Sie die Benutzer-ID und einen in Brewfather angelegten API-Schlüssel ein (Einstellungen → API keys, „Read Batches“).',
    es: 'Introduzca el id de usuario y una clave de API creada en Brewfather (Ajustes → API keys, permiso «Read Batches»).',
  },
  statusRefused: {
    en: 'Brewfather refuses the user id or the API key: check them in Settings → API keys.',
    fr: 'Brewfather refuse l’identifiant ou la clé d’API : vérifiez-les dans Paramètres → API keys.',
    de: 'Brewfather lehnt Benutzer-ID oder API-Schlüssel ab: Prüfen Sie sie unter Einstellungen → API keys.',
    es: 'Brewfather rechaza el id o la clave de API: compruébelos en Ajustes → API keys.',
  },
  statusScope: {
    en: 'The API key lacks the "Read Batches" scope: create a key with it in Brewfather.',
    fr: 'La clé d’API n’a pas le droit « Read Batches » : créez une clé avec ce droit dans Brewfather.',
    de: 'Dem API-Schlüssel fehlt „Read Batches“: Legen Sie in Brewfather einen Schlüssel damit an.',
    es: 'La clave de API no tiene el permiso «Read Batches»: cree una clave con él en Brewfather.',
  },
  statusRateLimited: {
    en: 'Brewfather asks to slow down: next reading in {n} min.',
    fr: 'Brewfather demande de ralentir : prochain relevé dans {n} min.',
    de: 'Brewfather bittet um weniger Anfragen: nächste Abfrage in {n} Min.',
    es: 'Brewfather pide reducir el ritmo: próxima lectura en {n} min.',
  },
  statusError: {
    en: 'The Brewfather API does not answer ({error}); next try at the next reading.',
    fr: 'L’API Brewfather ne répond pas ({error}) ; nouvel essai au prochain relevé.',
    de: 'Die Brewfather-API antwortet nicht ({error}); neuer Versuch bei der nächsten Abfrage.',
    es: 'La API Brewfather no responde ({error}); nuevo intento en la próxima lectura.',
  },
  statusOk: {
    en: '{fermenting} batch(es) fermenting, {conditioning} conditioning, {hydrometers} hydrometer(s), read every {minutes} min.',
    fr: '{fermenting} brassin(s) en fermentation, {conditioning} en garde, {hydrometers} densimètre(s), relevé toutes les {minutes} min.',
    de: '{fermenting} Sud/Sude in Gärung, {conditioning} in Reifung, {hydrometers} Spindel(n), Abfrage alle {minutes} Min.',
    es: '{fermenting} lote(s) fermentando, {conditioning} madurando, {hydrometers} densímetro(s), lectura cada {minutes} min.',
  },

  // toasts of the widget buttons
  toastRefreshed: {
    en: '{n} batch(es) in progress read.',
    fr: '{n} brassin(s) en cours relevé(s).',
    de: '{n} laufende(r) Sud/Sude abgefragt.',
    es: '{n} lote(s) en curso leído(s).',
  },
  toastFailed: {
    en: 'Brewfather: {error}',
    fr: 'Brewfather : {error}',
    de: 'Brewfather: {error}',
    es: 'Brewfather: {error}',
  },

  // "Test the connection" button
  testOk: {
    en: 'Connected. {count} batch(es) read, in progress: {list}',
    fr: 'Connexion réussie. {count} brassin(s) lu(s), en cours : {list}',
    de: 'Verbunden. {count} Sud/Sude gelesen, laufend: {list}',
    es: 'Conexión correcta. {count} lote(s) leído(s), en curso: {list}',
  },
  testNone: { en: 'none', fr: 'aucun', de: 'keiner', es: 'ninguno' },
  testBatch: {
    en: '{name} ({status}, {reading})',
    fr: '{name} ({status}, {reading})',
    de: '{name} ({status}, {reading})',
    es: '{name} ({status}, {reading})',
  },
  testNoHydrometer: {
    en: 'no hydrometer',
    fr: 'sans densimètre',
    de: 'ohne Spindel',
    es: 'sin densímetro',
  },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} language - The value.
 * @returns {boolean} A language.
 */
const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('minutesAgo', 'fr', { n: 3 }); // -> 'il y a 3 min'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("20,5", "20.5").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
const formatNumber = (n, language) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: 2 }).format(n);

/**
 * @description How long ago an instant was: "just now", "12 min ago".
 * @param {number} at - The instant, in ms (0: never).
 * @param {number} now - Now, in ms.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function ago(at, now, language) {
  if (!at) return t('never', language);
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return t('justNow', language);
  if (minutes < 60) return t('minutesAgo', language, { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('hoursAgo', language, { n: hours });
  return t('daysAgo', language, { n: Math.floor(hours / 24) });
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, ago };
