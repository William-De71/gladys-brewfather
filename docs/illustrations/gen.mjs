// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) wired to the fake Gladys of the
// SDK and the fake Brewfather API of the tests (test/helpers/fixtures.js: a
// Pale Ale fermenting with an iSpindel, an Oatmeal Stout conditioning with a
// Tilt), on a made-up Thursday, 3 December 2026 at 18:00 in Paris, with a
// made-up gravity curve of four days. Never real data.
// Written as JSON for render.js: node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { LANGUAGES } = await load('src/i18n.js');
const { fakeApi, T0, START, PALE_ALE } = await load('test/helpers/fixtures.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['fermentation', 'gravity', 'status'];
const QUARTER = 15 * 60 * 1000;

// A fermentation curve: lag, then the gravity drops from 1.052 towards 1.014.
const curve = [];
for (let time = START; time <= T0 - 10 * 60 * 1000; time += QUARTER) {
  const hours = (time - START) / 3600000;
  const progress = hours < 12 ? 0 : 1 - Math.exp(-(hours - 12) / 30);
  curve.push({ time, sg: Math.round((1.052 - 0.039 * progress) * 10000) / 10000, temp: 19.3 });
}

/**
 * @description One language: the three widgets.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents.
 */
async function contents(language) {
  const clock = { now: T0 - 5 * 60 * 1000 };
  const api = fakeApi();
  api.history[PALE_ALE._id] = curve;
  const gladys = createFakeGladys({ config: { user_id: 'illustration', api_key: 'illustration' } });
  createApp(gladys, {
    api,
    now: () => clock.now,
    statePath: null,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  clock.now = T0;
  const result = {};
  for (const key of WIDGET_KEYS) {
    result[key] = (await gladys.fake.widgetGet(key, { language, settings: {} })).data.content;
  }
  await gladys.fake.shutdown();
  return result;
}

const all = {};
for (const language of LANGUAGES) {
  all[language] = await contents(language);
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    contents: all,
    images: {},
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
